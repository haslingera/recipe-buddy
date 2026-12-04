-- Phase 7, part 2: sharing a collection. People are invited with a link (one per invite, used once, valid 7 days) and
-- are in it as editors (add, change and delete recipes) or viewers (read and cook). Only the owner invites, changes roles
-- and removes people; anyone else can leave. Everyone in a collection is known to the others by a name they choose;
-- email addresses are never shown. Run once after 20261205120000_collections.sql.

-- Names ---------------------------------------------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  updated_at timestamptz not null default now(),
  constraint profiles_name check (char_length(name) between 1 and 40)
);

-- Read and written through the functions below only
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;

create function public.my_name() returns text
language sql stable security definer set search_path = '' as $$
  select name from public.profiles where user_id = auth.uid();
$$;

create function public.set_my_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  insert into public.profiles (user_id, name) values (auth.uid(), btrim(p_name))
  on conflict (user_id) do update set name = excluded.name, updated_at = now();
end $$;

revoke execute on function public.my_name, public.set_my_name from public, anon;
grant execute on function public.my_name, public.set_my_name to authenticated;

-- Invites -------------------------------------------------------------------------------------------------------------

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- Only the hash of the link's code is kept, so the table alone opens no collection
  token_hash text not null unique,
  role text not null check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);

create index invites_collection on public.invites (collection_id);

alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;

create function public.invite_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

revoke execute on function public.invite_hash from public, anon, authenticated;

-- A new invite link to a collection of the account's own. Answers the link's code, which is stored only as a hash.
create function public.create_invite(p_collection uuid, p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text;
begin
  if not exists (select 1 from public.collections where id = p_collection and owner_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  if p_role not in ('editor', 'viewer') then
    raise exception 'not_allowed';
  end if;
  -- The invite says who it is from
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'name_missing';
  end if;
  -- Old ones are only kept a while, so a used or expired link can still say what became of it
  delete from public.invites where collection_id = p_collection and expires_at < now() - interval '30 days';
  if (select count(*) from public.invites where collection_id = p_collection and used_at is null and expires_at > now()) >= 20 then
    raise exception 'invite_limit' using errcode = 'P0001';
  end if;
  token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into public.invites (collection_id, token_hash, role) values (p_collection, public.invite_hash(token), p_role);
  return token;
end $$;

-- The open invites of a collection of the account's own
create function public.collection_invites(p_collection uuid)
returns table (id uuid, role text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.role, i.created_at, i.expires_at
  from public.invites i join public.collections c on c.id = i.collection_id
  where i.collection_id = p_collection and c.owner_id = auth.uid() and i.used_at is null and i.expires_at > now()
  order by i.created_at;
$$;

create function public.cancel_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites i using public.collections c
  where i.id = p_id and c.id = i.collection_id and c.owner_id = auth.uid();
end $$;

-- What an invite link opens, for its page. Anyone with the link may ask, signed in or not. `status` is open, used,
-- expired or gone (cancelled, or the collection was deleted); `member` says the account asking is in it already.
create function public.invite_info(p_token text)
returns table (
  status text,
  collection_id uuid,
  collection_name text,
  is_default boolean,
  owner_name text,
  people text[],
  recipe_count integer,
  role text,
  member boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  invite public.invites%rowtype;
begin
  select * into invite from public.invites where token_hash = public.invite_hash(p_token);
  if not found then
    return query select 'gone'::text, null::uuid, null::text, null::boolean, null::text, null::text[], null::integer,
      null::text, false;
    return;
  end if;
  return query
    select
      case when invite.used_at is not null then 'used' when invite.expires_at <= now() then 'expired' else 'open' end,
      c.id,
      c.name,
      c.is_default,
      (select p.name from public.profiles p where p.user_id = c.owner_id),
      array(
        select coalesce(p.name, '?') from public.collection_members m
        left join public.profiles p on p.user_id = m.user_id
        where m.collection_id = c.id order by m.role = 'owner' desc, m.joined_at
      ),
      (select count(*)::integer from public.recipes r where r.collection_id = c.id and r.deleted_at is null),
      invite.role,
      exists (select 1 from public.collection_members m where m.collection_id = c.id and m.user_id = auth.uid())
    from public.collections c where c.id = invite.collection_id;
end $$;

-- Joins the collection of an open invite, which is used up by it. Someone in it already keeps their role and leaves
-- the invite open. At most 10 people per collection.
create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.invites%rowtype;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  select * into invite from public.invites where token_hash = public.invite_hash(p_token) for update;
  if not found then
    raise exception 'invite_gone' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.collection_members where collection_id = invite.collection_id and user_id = me) then
    return invite.collection_id;
  end if;
  if invite.used_at is not null then
    raise exception 'invite_used' using errcode = 'P0001';
  end if;
  if invite.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;
  if (select count(*) from public.collection_members where collection_id = invite.collection_id) >= 10 then
    raise exception 'member_limit' using errcode = 'P0001';
  end if;
  insert into public.collection_members (collection_id, user_id, role) values (invite.collection_id, me, invite.role);
  update public.invites set used_at = now(), used_by = me where id = invite.id;
  return invite.collection_id;
end $$;

revoke execute on function public.create_invite, public.collection_invites, public.cancel_invite, public.accept_invite
  from public, anon;
grant execute on function public.create_invite, public.collection_invites, public.cancel_invite, public.accept_invite
  to authenticated;
revoke execute on function public.invite_info from public;
grant execute on function public.invite_info to anon, authenticated;

-- People -------------------------------------------------------------------------------------------------------------

-- Everyone in a collection the account is in, the owner first
create function public.collection_people(p_collection uuid)
returns table (user_id uuid, name text, role text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.name, m.role, m.user_id = auth.uid()
  from public.collection_members m left join public.profiles p on p.user_id = m.user_id
  where m.collection_id = p_collection and public.in_collection(p_collection)
  order by m.role = 'owner' desc, m.joined_at;
$$;

-- The owner changes what someone else may do
create function public.set_member_role(p_collection uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_role not in ('editor', 'viewer')
     or not exists (select 1 from public.collections where id = p_collection and owner_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  update public.collection_members set role = p_role
  where collection_id = p_collection and user_id = p_user and role <> 'owner';
end $$;

-- The owner removes someone, or someone leaves. The owner never leaves their own collection (they delete it).
create function public.remove_member(p_collection uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user <> auth.uid()
     and not exists (select 1 from public.collections where id = p_collection and owner_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  delete from public.collection_members where collection_id = p_collection and user_id = p_user and role <> 'owner';
end $$;

revoke execute on function public.collection_people, public.set_member_role, public.remove_member from public, anon;
grant execute on function public.collection_people, public.set_member_role, public.remove_member to authenticated;

-- Collections, with who is in them --------------------------------------------------------------------------------------

-- An account's default collection, created the first time it is needed
create function public.home_collection(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  home uuid;
begin
  select id into home from public.collections where owner_id = p_user and is_default;
  if home is null then
    insert into public.collections (owner_id, is_default) values (p_user, true)
    on conflict do nothing
    returning id into home;
    if home is null then
      select id into home from public.collections where owner_id = p_user and is_default;
    else
      insert into public.collection_members (collection_id, user_id, role) values (home, p_user, 'owner');
    end if;
  end if;
  return home;
end $$;

revoke execute on function public.home_collection from public, anon, authenticated;

-- The collections the account is in, now with the owner's name and the names of everyone else in each
drop function public.my_collections();

create function public.my_collections()
returns table (
  id uuid,
  name text,
  is_default boolean,
  role text,
  owner_id uuid,
  owner_name text,
  others text[],
  created_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.home_collection(me);
  return query
    select c.id, c.name, c.is_default, m.role, c.owner_id,
      (select p.name from public.profiles p where p.user_id = c.owner_id),
      array(
        select coalesce(p.name, '?') from public.collection_members o
        left join public.profiles p on p.user_id = o.user_id
        where o.collection_id = c.id and o.user_id <> me order by o.role = 'owner' desc, o.joined_at
      ),
      c.created_at
    from public.collection_members m join public.collections c on c.id = m.collection_id
    where m.user_id = me
    order by (c.is_default and c.owner_id = me) desc, c.created_at;
end $$;

revoke execute on function public.my_collections from public, anon;
grant execute on function public.my_collections to authenticated;

-- Before a shared collection goes, everyone else in it gets a copy of its recipes in their own default collection (as
-- far as there is room), so nobody loses what they cooked from. The copies use the same photos.
create function public.give_copies(p_collection uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  member record;
  home uuid;
  room integer;
begin
  for member in
    select user_id from public.collection_members where collection_id = p_collection and role <> 'owner'
  loop
    home := public.home_collection(member.user_id);
    room := 2000 - (select count(*) from public.recipes where collection_id = home and deleted_at is null);
    insert into public.recipes (id, user_id, collection_id, data, image_path, created_at, updated_at)
    select gen_random_uuid(), member.user_id, home, r.data, r.image_path, r.created_at, clock_timestamp()
    from public.recipes r
    where r.collection_id = p_collection and r.deleted_at is null
    order by r.updated_at desc
    limit greatest(room, 0);
  end loop;
end $$;

revoke execute on function public.give_copies from public, anon, authenticated;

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
  delete from public.collections where id = p_id;
end $$;

-- Deleting an account deletes its collections; the people it shared them with keep copies
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  owned record;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  for owned in select id from public.collections where owner_id = auth.uid() loop
    perform public.give_copies(owned.id);
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

-- The photos the app removes before deleting the account: only those no copy someone else keeps uses
create or replace function public.my_photos() returns table (image_path text)
language sql stable security definer set search_path = '' as $$
  select distinct r.image_path from public.recipes r join public.collections c on c.id = r.collection_id
  where c.owner_id = auth.uid() and r.image_path is not null
    and not exists (
      select 1 from public.collection_members m where m.collection_id = c.id and m.role <> 'owner'
    );
$$;
