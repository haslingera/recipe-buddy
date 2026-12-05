-- The grocery list: one per collection, shared by everyone in it. Each thing put on it is a row of its own (the app shows
-- those of the same name and unit as one), so two people adding at once never overwrite each other. Synced like
-- cookbooks: the newer change wins, a removed one stays as a mark, devices download what changed since they last looked.
-- Run once after 20261212120000_share_everything.sql.

create table public.grocery_items (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- Who put it on the list ("Added by Lena"); null once that account is gone
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null,
  amount double precision,
  unit text not null default '',
  recipe_id uuid,
  recipe_title text,
  ticked_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp(),
  constraint grocery_items_name check (char_length(name) between 1 and 200 or deleted_at is not null),
  constraint grocery_items_unit check (char_length(unit) <= 40),
  constraint grocery_items_recipe_title check (recipe_title is null or char_length(recipe_title) <= 300)
);

create index grocery_items_collection_synced on public.grocery_items (collection_id, synced_at);

alter table public.grocery_items enable row level security;

create policy "Members: read grocery items" on public.grocery_items for select to authenticated
  using (public.in_collection(collection_id));

-- Changes go through save_grocery_item only
revoke all on public.grocery_items from anon, authenticated;
grant select on public.grocery_items to authenticated;

create function public.grocery_items_touch() returns trigger language plpgsql as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end $$;

create trigger grocery_items_touch before update on public.grocery_items
  for each row execute function public.grocery_items_touch();

-- Saves an item as the device has it, unless the account has a newer change. Who added it stays as it was. At most 500
-- on a list. Items removed a month ago are forgotten, so the marks don't pile up.
create function public.save_grocery_item(
  p_id uuid,
  p_collection_id uuid,
  p_name text,
  p_amount double precision,
  p_unit text,
  p_recipe_id uuid,
  p_recipe_title text,
  p_ticked_at timestamptz,
  p_created_at timestamptz,
  p_updated_at timestamptz,
  p_deleted_at timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  previous public.grocery_items%rowtype;
begin
  if not public.in_collection(p_collection_id, true) then
    raise exception 'not_allowed';
  end if;
  select * into previous from public.grocery_items where id = p_id;
  if found and not public.in_collection(previous.collection_id, true) then
    raise exception 'not_allowed';
  end if;
  if found and previous.updated_at > p_updated_at then
    return false;
  end if;
  if found and previous.updated_at = p_updated_at and previous.deleted_at is not distinct from p_deleted_at
     and previous.collection_id = p_collection_id then
    return true;
  end if;
  if not found and p_deleted_at is null
     and (select count(*) from public.grocery_items where collection_id = p_collection_id and deleted_at is null) >= 500 then
    raise exception 'grocery_limit' using errcode = 'P0001';
  end if;
  insert into public.grocery_items as g (id, collection_id, user_id, name, amount, unit, recipe_id, recipe_title, ticked_at,
    created_at, updated_at, deleted_at)
  values (p_id, p_collection_id, auth.uid(), btrim(p_name), p_amount, coalesce(p_unit, ''), p_recipe_id,
    nullif(btrim(p_recipe_title), ''), p_ticked_at, p_created_at, p_updated_at, p_deleted_at)
  on conflict (id) do update set
    collection_id = excluded.collection_id,
    name = excluded.name,
    amount = excluded.amount,
    unit = excluded.unit,
    recipe_id = excluded.recipe_id,
    recipe_title = excluded.recipe_title,
    ticked_at = excluded.ticked_at,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;
  delete from public.grocery_items
  where collection_id = p_collection_id and deleted_at < clock_timestamp() - interval '30 days';
  return true;
end $$;

revoke execute on function public.save_grocery_item from public, anon;
grant execute on function public.save_grocery_item to authenticated;
