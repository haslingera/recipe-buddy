-- Cookbooks: curated lists of recipes within a collection. A recipe can be in several; which ones is part of the
-- recipe's own data (`cookbookIds`), so this table only holds the cookbooks themselves. Synced like recipes: the newer
-- change wins, a deleted one stays as a mark, devices download what changed since they last looked.
-- Run once after 20261210120000_sent_links.sql.

create table public.cookbooks (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp(),
  constraint cookbooks_name check (char_length(name) between 1 and 60 or deleted_at is not null),
  constraint cookbooks_description check (description is null or char_length(description) <= 200)
);

create index cookbooks_collection_synced on public.cookbooks (collection_id, synced_at);

alter table public.cookbooks enable row level security;

create policy "Members: read cookbooks" on public.cookbooks for select to authenticated
  using (public.in_collection(collection_id));

-- Changes go through save_cookbook only
revoke all on public.cookbooks from anon, authenticated;
grant select on public.cookbooks to authenticated;

create function public.cookbooks_touch() returns trigger language plpgsql as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end $$;

create trigger cookbooks_touch before update on public.cookbooks for each row execute function public.cookbooks_touch();

-- Saves a cookbook as the device has it, unless the account has a newer change. At most 100 per collection.
create function public.save_cookbook(
  p_id uuid,
  p_collection_id uuid,
  p_name text,
  p_description text,
  p_created_at timestamptz,
  p_updated_at timestamptz,
  p_deleted_at timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  previous public.cookbooks%rowtype;
begin
  if not public.in_collection(p_collection_id, true) then
    raise exception 'not_allowed';
  end if;
  select * into previous from public.cookbooks where id = p_id;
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
     and (select count(*) from public.cookbooks where collection_id = p_collection_id and deleted_at is null) >= 100 then
    raise exception 'cookbook_limit' using errcode = 'P0001';
  end if;
  insert into public.cookbooks as c (id, collection_id, name, description, created_at, updated_at, deleted_at)
  values (p_id, p_collection_id, btrim(p_name), nullif(btrim(p_description), ''), p_created_at, p_updated_at, p_deleted_at)
  on conflict (id) do update set
    collection_id = excluded.collection_id,
    name = excluded.name,
    description = excluded.description,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;
  return true;
end $$;

revoke execute on function public.save_cookbook from public, anon;
grant execute on function public.save_cookbook to authenticated;

-- Deleting a collection moves its cookbooks along with its recipes into the owner's default collection
create or replace function public.delete_collection(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  home uuid;
begin
  if not exists (select 1 from public.collections where id = p_id and owner_id = me and not is_default) then
    raise exception 'not_allowed';
  end if;
  perform public.give_copies(p_id);
  select id into home from public.collections where owner_id = me and is_default;
  update public.recipes set collection_id = home, updated_at = clock_timestamp() where collection_id = p_id;
  update public.cookbooks set collection_id = home, updated_at = clock_timestamp() where collection_id = p_id;
  delete from public.collections where id = p_id;
end $$;
