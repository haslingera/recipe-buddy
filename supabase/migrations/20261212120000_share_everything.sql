-- Sharing all your recipes: there are no roles any more (everyone in a collection can add and change its recipes), and
-- whoever leaves or is removed keeps a copy of everything, cookbooks included. Run once after 20261211120000_cookbooks.sql.

-- Everyone can edit; links to view become links to edit (one link per collection is enough)
update public.collection_members set role = 'editor' where role = 'viewer';
delete from public.invites v
where v.role = 'viewer'
  and exists (select 1 from public.invites e where e.collection_id = v.collection_id and e.role = 'editor');
update public.invites set role = 'editor' where role = 'viewer';

-- A copy of a collection's recipes and cookbooks for one person, in their own default collection. Their cookbooks of
-- the same name take the copies in; the others are copied. The recipes' cookbook lists follow the new ids.
create function public.give_copies_to(p_collection uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  home uuid;
  room integer;
  ids jsonb := '{}'::jsonb;
  cookbook record;
  target uuid;
begin
  home := public.home_collection(p_user);
  if home = p_collection then
    return;
  end if;
  for cookbook in
    select * from public.cookbooks where collection_id = p_collection and deleted_at is null
  loop
    select c.id into target from public.cookbooks c
    where c.collection_id = home and c.deleted_at is null and lower(c.name) = lower(cookbook.name)
    limit 1;
    if target is null then
      target := gen_random_uuid();
      insert into public.cookbooks (id, collection_id, name, description, created_at, updated_at)
      values (target, home, cookbook.name, cookbook.description, cookbook.created_at, clock_timestamp());
    end if;
    ids := ids || jsonb_build_object(cookbook.id::text, target::text);
  end loop;
  room := 2000 - (select count(*) from public.recipes where collection_id = home and deleted_at is null);
  insert into public.recipes (id, user_id, collection_id, data, image_path, created_at, updated_at)
  select gen_random_uuid(), p_user, home,
    jsonb_set(r.data, '{cookbookIds}', coalesce(
      (select jsonb_agg(ids ->> old) from jsonb_array_elements_text(coalesce(r.data -> 'cookbookIds', '[]'::jsonb)) old
       where ids ? old),
      '[]'::jsonb)),
    r.image_path, r.created_at, clock_timestamp()
  from public.recipes r
  where r.collection_id = p_collection and r.deleted_at is null
  order by r.updated_at desc
  limit greatest(room, 0);
end $$;

revoke execute on function public.give_copies_to from public, anon, authenticated;

create or replace function public.give_copies(p_collection uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  member record;
begin
  for member in
    select user_id from public.collection_members where collection_id = p_collection and role <> 'owner'
  loop
    perform public.give_copies_to(p_collection, member.user_id);
  end loop;
end $$;

-- Whoever leaves, or is removed by the owner, keeps a copy of everything as it is now
create or replace function public.remove_member(p_collection uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user <> auth.uid()
     and not exists (select 1 from public.collections where id = p_collection and owner_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  if not exists (
    select 1 from public.collection_members where collection_id = p_collection and user_id = p_user and role <> 'owner'
  ) then
    return;
  end if;
  perform public.give_copies_to(p_collection, p_user);
  delete from public.collection_members where collection_id = p_collection and user_id = p_user and role <> 'owner';
end $$;
