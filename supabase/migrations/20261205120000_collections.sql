-- Phase 7, part 1: collections. Every recipe belongs to one collection; an account starts with its own ("My recipes",
-- `is_default`, named in the app's language while `name` is null). Who may see and change a recipe follows from the
-- collection's members and their roles. Run once after 20261203120000_account_and_sync.sql.

-- Collections ----------------------------------------------------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- Null for the default collection until it is renamed: the app names it in the reader's language
  name text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  constraint collections_name check (name is null or char_length(name) between 1 and 60),
  constraint collections_named check (is_default or name is not null)
);

-- One default per account
create unique index collections_one_default on public.collections (owner_id) where is_default;

create table public.collection_members (
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (collection_id, user_id)
);

create index collection_members_user on public.collection_members (user_id);

alter table public.collections enable row level security;
alter table public.collection_members enable row level security;

-- Whether the signed-in account is in a collection (and, with `editing`, may change its recipes). Security definer, so
-- policies can ask without seeing every membership themselves.
create function public.in_collection(p_collection uuid, p_editing boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.collection_members m
    where m.collection_id = p_collection and m.user_id = auth.uid()
      and (not p_editing or m.role in ('owner', 'editor'))
  );
$$;

revoke execute on function public.in_collection from public, anon;
grant execute on function public.in_collection to authenticated;

create policy "Members: read collections" on public.collections for select to authenticated
  using (public.in_collection(id));
create policy "Members: read members" on public.collection_members for select to authenticated
  using (public.in_collection(collection_id));

-- Changes go through the functions below only
revoke all on public.collections, public.collection_members from anon, authenticated;
grant select on public.collections, public.collection_members to authenticated;

-- Recipes in collections -----------------------------------------------------------------------------------------------

alter table public.recipes add column collection_id uuid references public.collections (id) on delete cascade;

-- Every account that has recipes gets its default collection now, with its recipes in it
insert into public.collections (owner_id, is_default)
select distinct user_id, true from public.recipes;
insert into public.collection_members (collection_id, user_id, role)
select id, owner_id, 'owner' from public.collections;
update public.recipes r set collection_id = c.id from public.collections c where c.owner_id = r.user_id and c.is_default;

alter table public.recipes alter column collection_id set not null;
create index recipes_collection_synced on public.recipes (collection_id, synced_at);
drop index public.recipes_user_synced;

-- `user_id` now says who added the recipe. Deleting that account no longer deletes recipes in other people's
-- collections; its own collections (and their recipes) go with it.
alter table public.recipes alter column user_id drop not null;
alter table public.recipes drop constraint recipes_user_id_fkey;
alter table public.recipes add constraint recipes_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

-- Who added a recipe stays as it is, except that it goes when that account is deleted (the `set null` above)
create or replace function public.recipes_touch() returns trigger language plpgsql as $$
begin
  new.synced_at := clock_timestamp();
  if new.user_id is not null then
    new.user_id := old.user_id;
  end if;
  return new;
end $$;

drop policy "Own recipes: read" on public.recipes;
drop policy "Own recipes: add" on public.recipes;
drop policy "Own recipes: change" on public.recipes;

create policy "Members: read recipes" on public.recipes for select to authenticated
  using (public.in_collection(collection_id));
create policy "Editors: add recipes" on public.recipes for insert to authenticated
  with check (public.in_collection(collection_id, true));
-- Moving a recipe needs the right to edit both collections: `using` checks where it was, `with check` where it goes
create policy "Editors: change recipes" on public.recipes for update to authenticated
  using (public.in_collection(collection_id, true)) with check (public.in_collection(collection_id, true));

-- At most 2000 recipes per collection (counted when a recipe arrives in one, new or moved)
create or replace function public.recipes_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or new.collection_id is distinct from old.collection_id)
     and (select count(*) from public.recipes where collection_id = new.collection_id and deleted_at is null) >= 2000 then
    raise exception 'recipe_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger recipes_limit on public.recipes;
create trigger recipes_limit before insert or update of collection_id on public.recipes
  for each row execute function public.recipes_limit();

-- save_recipe now says which collection the recipe is in. Moving is saving it with another collection.
drop function public.save_recipe(uuid, jsonb, text, timestamptz, timestamptz, timestamptz);

create function public.save_recipe(
  p_id uuid,
  p_collection_id uuid,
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
  if found and previous.updated_at = p_updated_at and previous.deleted_at is not distinct from p_deleted_at
     and previous.collection_id = p_collection_id then
    -- This version is already here
    return query select true, null::text;
    return;
  end if;
  insert into public.recipes as r (id, collection_id, data, image_path, created_at, updated_at, deleted_at)
  values (p_id, p_collection_id, p_data, p_image_path, p_created_at, p_updated_at, p_deleted_at)
  on conflict (id) do update set
    collection_id = excluded.collection_id,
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

-- Managing collections -------------------------------------------------------------------------------------------------

-- The collections the account is in, with its role in each. Creates its default collection the first time.
create function public.my_collections()
returns table (id uuid, name text, is_default boolean, role text, owner_id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  created uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (select 1 from public.collections c where c.owner_id = me and c.is_default) then
    insert into public.collections (owner_id, is_default) values (me, true)
    on conflict do nothing
    returning collections.id into created;
    if created is not null then
      insert into public.collection_members (collection_id, user_id, role) values (created, me, 'owner');
    end if;
  end if;
  return query
    select c.id, c.name, c.is_default, m.role, c.owner_id, c.created_at
    from public.collection_members m join public.collections c on c.id = m.collection_id
    where m.user_id = me
    order by c.is_default desc, c.created_at;
end $$;

-- A new collection of the account's own (at most 20). The app chooses the id, so it can switch to it at once.
create function public.create_collection(p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if (select count(*) from public.collections where owner_id = me) >= 20 then
    raise exception 'collection_limit' using errcode = 'P0001';
  end if;
  insert into public.collections (id, owner_id, name) values (p_id, me, btrim(p_name));
  insert into public.collection_members (collection_id, user_id, role) values (p_id, me, 'owner');
end $$;

-- Only its owner renames a collection
create function public.rename_collection(p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.collections set name = btrim(p_name) where id = p_id and owner_id = auth.uid();
  if not found then
    raise exception 'not_allowed';
  end if;
end $$;

-- Only its owner deletes a collection, never the default one. Its recipes move into the owner's default collection,
-- each with a new change time, so every device takes the move.
create function public.delete_collection(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  home uuid;
begin
  if not exists (select 1 from public.collections where id = p_id and owner_id = me and not is_default) then
    raise exception 'not_allowed';
  end if;
  select id into home from public.collections where owner_id = me and is_default;
  update public.recipes set collection_id = home, updated_at = clock_timestamp() where collection_id = p_id;
  delete from public.collections where id = p_id;
end $$;

revoke execute on function public.my_collections, public.create_collection, public.rename_collection,
  public.delete_collection from public, anon;
grant execute on function public.my_collections, public.create_collection, public.rename_collection,
  public.delete_collection to authenticated;

-- Photos -------------------------------------------------------------------------------------------------------------

-- Photos are no longer in a folder per account but stored by their name alone (`<uuid>.jpg`, never reused), so a
-- recipe keeps its photo when it moves between collections. Whoever may see a recipe may load its photo.

create function public.photo_visible(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r where r.image_path = p_name and public.in_collection(r.collection_id)
  );
$$;

-- A photo can go once no recipe the account may not change uses it (so also once no recipe uses it at all)
create function public.photo_removable(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.recipes r where r.image_path = p_name and not public.in_collection(r.collection_id, true)
  );
$$;

revoke execute on function public.photo_visible, public.photo_removable from public, anon;
grant execute on function public.photo_visible, public.photo_removable to authenticated;

drop policy "Own photos: read" on storage.objects;
drop policy "Own photos: add" on storage.objects;
drop policy "Own photos: remove" on storage.objects;

create policy "Recipe photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.photo_visible(name));
-- Uploaded before the recipe that uses it is saved; names are random and a photo is never replaced
create policy "Recipe photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and name ~ '^[A-Za-z0-9-]{1,64}(\.jpg)?$');
create policy "Recipe photos: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.photo_removable(name));

-- Deleting the account -------------------------------------------------------------------------------------------------

-- The photos of the account's own collections, for the app to remove before it deletes the account (which deletes
-- those collections and their recipes)
create function public.my_photos() returns table (image_path text)
language sql stable security definer set search_path = '' as $$
  select r.image_path from public.recipes r join public.collections c on c.id = r.collection_id
  where c.owner_id = auth.uid() and r.image_path is not null;
$$;

revoke execute on function public.my_photos from public, anon;
grant execute on function public.my_photos to authenticated;
