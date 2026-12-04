-- Phase 7, part 2: invite links work like a group link in other apps. There is one link per collection and role, anyone
-- who opens it can join (up to the 10 people a collection holds), and it works until its owner cancels it; inviting
-- again shares the same link. Its code is now kept for the owner to share again; looking a link up still goes by its
-- hash. Run once after 20261206120000_sharing.sql.

alter table public.invites add column token text;
-- A link no longer runs out
alter table public.invites alter column expires_at set default 'infinity';

-- Links made before this can't be shared again (only their hash was kept), so they go
delete from public.invites where token is null and used_at is null;

-- The open link of a collection of the account's own for this role, made if there is none
create or replace function public.create_invite(p_collection uuid, p_role text) returns text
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
  select i.token into token from public.invites i
  where i.collection_id = p_collection and i.role = p_role and i.used_at is null and i.expires_at > now()
    and i.token is not null
  order by i.created_at desc limit 1;
  if token is not null then
    return token;
  end if;
  token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into public.invites (collection_id, token_hash, token, role)
  values (p_collection, public.invite_hash(token), token, p_role);
  return token;
end $$;

-- Joins the collection of a link; the link stays for others. Someone in it already keeps their role.
create or replace function public.accept_invite(p_token text) returns uuid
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
  -- Links made before this were used once and ran out after 7 days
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
  return invite.collection_id;
end $$;
