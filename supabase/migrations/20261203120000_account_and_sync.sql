-- Phase 6: account and sync. Run once in the Supabase SQL editor (or with `supabase db push`).
-- Every account sees and changes only its own recipes and photos (row level security). The app writes recipes only
-- through `save_recipe`, which lets the most recent change win.

-- Recipes ------------------------------------------------------------------------------------------------------------

create table public.recipes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The recipe's fields except id, imagePath and the times below, as the app stores them (src/types/recipe.ts)
  data jsonb not null,
  -- The photo's name, stored in the bucket "photos" at <user_id>/<image_path>
  image_path text,
  created_at timestamptz not null,
  -- When the recipe was last changed, on the device that changed it. The most recent change wins.
  updated_at timestamptz not null,
  -- A deleted recipe stays as a mark without its contents, so every device learns of the delete
  deleted_at timestamptz,
  -- When this row last changed here (the server's clock): devices download what changed since they last looked
  synced_at timestamptz not null default clock_timestamp(),
  constraint recipes_data_size check (pg_column_size(data) <= 200000),
  constraint recipes_image_path check (image_path ~ '^[A-Za-z0-9-]{1,64}(\.jpg)?$')
);

create index recipes_user_synced on public.recipes (user_id, synced_at);

alter table public.recipes enable row level security;

create policy "Own recipes: read" on public.recipes for select to authenticated using (user_id = auth.uid());
create policy "Own recipes: add" on public.recipes for insert to authenticated with check (user_id = auth.uid());
create policy "Own recipes: change" on public.recipes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.recipes from anon;
grant select, insert, update on public.recipes to authenticated;

-- Every change gets the server's time, for the downloads
create function public.recipes_touch() returns trigger language plpgsql as $$
begin
  new.synced_at := clock_timestamp();
  new.user_id := old.user_id;
  return new;
end $$;

create trigger recipes_touch before update on public.recipes for each row execute function public.recipes_touch();

-- At most 2000 recipes per account, so an account can't fill the database (fires for every save of a new id)
create function public.recipes_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.recipes where id = new.id)
     and (select count(*) from public.recipes where user_id = new.user_id and deleted_at is null) >= 2000 then
    raise exception 'recipe_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger recipes_limit before insert on public.recipes for each row execute function public.recipes_limit();

-- Saves a recipe unless the account already has a more recent change of it. Answers whether it was saved, and the
-- photo it no longer uses (for the app to delete from the bucket).
create function public.save_recipe(
  p_id uuid,
  p_data jsonb,
  p_image_path text,
  p_created_at timestamptz,
  p_updated_at timestamptz,
  p_deleted_at timestamptz
) returns table (saved boolean, unused_photo text)
language plpgsql security invoker set search_path = '' as $$
declare
  previous public.recipes%rowtype;
begin
  select * into previous from public.recipes where id = p_id;
  if found and previous.updated_at > p_updated_at then
    return query select false, null::text;
    return;
  end if;
  if found and previous.updated_at = p_updated_at and previous.deleted_at is not distinct from p_deleted_at then
    -- This version is already here
    return query select true, null::text;
    return;
  end if;
  insert into public.recipes as r (id, data, image_path, created_at, updated_at, deleted_at)
  values (p_id, p_data, p_image_path, p_created_at, p_updated_at, p_deleted_at)
  on conflict (id) do update set
    data = excluded.data,
    image_path = excluded.image_path,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;
  return query select true,
    case when previous.image_path is distinct from p_image_path then previous.image_path end;
end $$;

revoke execute on function public.save_recipe from public, anon;
grant execute on function public.save_recipe to authenticated;

-- Photos -------------------------------------------------------------------------------------------------------------

-- Private, JPEG only, at most 2 MB each (the app sends at most 1600 px wide)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg']);

create policy "Own photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Own photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Own photos: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Deleting the account -------------------------------------------------------------------------------------------------

-- The app removes the account's photos first; deleting the user deletes its recipes with it
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.delete_account from public, anon;
grant execute on function public.delete_account to authenticated;

-- Import limit ---------------------------------------------------------------------------------------------------------

-- How often each visitor (an account, or a hashed address for those without one) had the language model read a
-- recipe today. Only the app's server reaches it, with the secret key.
create table public.import_counts (
  key text not null,
  day date not null default current_date,
  count integer not null default 0,
  primary key (key, day)
);

alter table public.import_counts enable row level security;
revoke all on public.import_counts from anon, authenticated;

-- Counts one import and answers whether it is within the day's limit
create function public.count_import(p_key text, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  total integer;
begin
  delete from public.import_counts where day < current_date - 1;
  insert into public.import_counts as c (key, day, count) values (p_key, current_date, 1)
  on conflict (key, day) do update set count = c.count + 1
  returning count into total;
  return total <= p_limit;
end $$;

revoke execute on function public.count_import from public, anon, authenticated;
grant execute on function public.count_import to service_role;
