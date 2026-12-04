-- Phase 7: the account's list of sent recipes, where a link can be shared again or stopped. Run once after
-- 20261209120000_added_by.sql.

-- The code is kept for the sender to share the link again (looking a link up still goes by its hash). Links made
-- before this have none: they work, but can't be shared again from the list. A stopped link keeps only its title and
-- when it was stopped, for the list and for the page someone sees who opens it.
alter table public.sent_recipes add column token text;
alter table public.sent_recipes add column stopped_at timestamptz;

create or replace function public.send_recipe(p_data jsonb, p_image_path text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  name text;
  token text;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  select p.name into name from public.profiles p where p.user_id = me;
  if name is null then
    raise exception 'name_missing';
  end if;
  if (select count(*) from public.sent_recipes where sender_id = me and created_at > now() - interval '1 day') >= 50 then
    raise exception 'send_limit' using errcode = 'P0001';
  end if;
  token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into public.sent_recipes (token_hash, token, sender_id, sender_name, data, image_path)
  values (public.invite_hash(token), token, me, name, p_data - 'notes' - 'rating', p_image_path);
  return token;
end $$;

-- The recipe of a link, for anyone who has it. A stopped link answers who sent it, without the recipe.
drop function public.sent_recipe(text);
create function public.sent_recipe(p_token text)
returns table (sender_name text, data jsonb, image_path text, created_at timestamptz, stopped boolean)
language sql stable security definer set search_path = '' as $$
  select s.sender_name, case when s.stopped_at is null then s.data end, s.image_path, s.created_at, s.stopped_at is not null
  from public.sent_recipes s where s.token_hash = public.invite_hash(p_token);
$$;

-- The account's sent recipes, newest first. A stopped one stays in the list for 30 days.
create function public.my_sent_recipes()
returns table (id uuid, token text, title text, image_path text, created_at timestamptz, stopped_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.token, s.data ->> 'title', s.image_path, s.created_at, s.stopped_at
  from public.sent_recipes s
  where s.sender_id = auth.uid() and (s.stopped_at is null or s.stopped_at > now() - interval '30 days')
  order by s.created_at desc;
$$;

-- Stops a link: nobody can open the recipe any more. Its contents and photo go; answers the photo's name, for the app to
-- remove from the bucket. Stopping a stopped link does nothing.
create function public.stop_sent_recipe(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  photo text;
  found_row boolean;
begin
  select true, s.image_path into found_row, photo
  from public.sent_recipes s where s.id = p_id and s.sender_id = auth.uid() and s.stopped_at is null for update;
  if not coalesce(found_row, false) then
    return null;
  end if;
  update public.sent_recipes
  set stopped_at = now(), data = jsonb_build_object('title', data ->> 'title'), image_path = null, token = null
  where id = p_id;
  return photo;
end $$;

revoke execute on function public.send_recipe, public.my_sent_recipes, public.stop_sent_recipe from public, anon;
grant execute on function public.send_recipe, public.my_sent_recipes, public.stop_sent_recipe to authenticated;
revoke execute on function public.sent_recipe from public;
grant execute on function public.sent_recipe to anon, authenticated;
