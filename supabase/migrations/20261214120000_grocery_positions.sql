-- Where a grocery item is in its list, so one can be written between two rows and everyone sees the same order. Compared
-- as plain text: when it was added (as the app writes `created_at`) for one added at the end, or a string between its
-- neighbours' for one written in between. Until now the list was in the order things were added, so that is where every
-- item starts. Run once after 20261213120000_groceries.sql.

alter table public.grocery_items add column position text;

update public.grocery_items
set position = to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

alter table public.grocery_items add constraint grocery_items_position check (char_length(position) <= 1000);

-- The same as before, with the position. An app that doesn't send one yet keeps the stored position, or a new item's
-- `created_at`, so its additions still go at the end
drop function public.save_grocery_item(uuid, uuid, text, double precision, text, uuid, text, timestamptz, timestamptz,
  timestamptz, timestamptz);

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
  p_deleted_at timestamptz,
  p_position text default null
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
    position, created_at, updated_at, deleted_at)
  values (p_id, p_collection_id, auth.uid(), btrim(p_name), p_amount, coalesce(p_unit, ''), p_recipe_id,
    nullif(btrim(p_recipe_title), ''), p_ticked_at,
    coalesce(p_position, previous.position, to_char(p_created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
    p_created_at, p_updated_at, p_deleted_at)
  on conflict (id) do update set
    collection_id = excluded.collection_id,
    name = excluded.name,
    amount = excluded.amount,
    unit = excluded.unit,
    recipe_id = excluded.recipe_id,
    recipe_title = excluded.recipe_title,
    ticked_at = excluded.ticked_at,
    position = excluded.position,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;
  delete from public.grocery_items
  where collection_id = p_collection_id and deleted_at < clock_timestamp() - interval '30 days';
  return true;
end $$;

revoke execute on function public.save_grocery_item from public, anon;
grant execute on function public.save_grocery_item to authenticated;
