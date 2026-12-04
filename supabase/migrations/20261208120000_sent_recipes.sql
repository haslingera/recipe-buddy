-- Phase 7, part 3: sending one recipe as a link. The link opens a copy of the recipe as it was when sent (its photo
-- too), which anyone with the link can read, signed in or not, and save a copy of. Later changes to the recipe, or
-- deleting it, don't touch it; the link works for good, until the sender's account is deleted. Run once after
-- 20261207120000_reusable_invite_links.sql.

create table public.sent_recipes (
  id uuid primary key default gen_random_uuid(),
  -- Only the hash of the link's code is kept: the table alone opens no recipe
  token_hash text not null unique,
  sender_id uuid not null references auth.users (id) on delete cascade,
  -- The sender's name when it was sent, shown as "From Andreas"
  sender_name text not null,
  -- The recipe's fields as the app stores them (src/types/recipe.ts), without the sender's notes and rating
  data jsonb not null,
  -- The photo's name in the public bucket "sent" (a copy of its own, so the recipe's own photo can go)
  image_path text,
  created_at timestamptz not null default now(),
  constraint sent_recipes_data_size check (pg_column_size(data) <= 200000),
  constraint sent_recipes_image_path check (image_path ~ '^[A-Za-z0-9-]{1,64}\.jpg$')
);

create index sent_recipes_sender on public.sent_recipes (sender_id, created_at);

-- Read and written through the functions below only
alter table public.sent_recipes enable row level security;
revoke all on public.sent_recipes from anon, authenticated;

-- Makes the link to a copy of a recipe. Answers the link's code. At most 50 a day per account.
create function public.send_recipe(p_data jsonb, p_image_path text) returns text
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
  insert into public.sent_recipes (token_hash, sender_id, sender_name, data, image_path)
  values (public.invite_hash(token), me, name, p_data - 'notes' - 'rating', p_image_path);
  return token;
end $$;

-- The recipe of a link, for anyone who has it
create function public.sent_recipe(p_token text)
returns table (sender_name text, data jsonb, image_path text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.sender_name, s.data, s.image_path, s.created_at
  from public.sent_recipes s where s.token_hash = public.invite_hash(p_token);
$$;

-- The photos of the account's sent recipes, for the app to remove before it deletes the account
create function public.my_sent_photos() returns table (image_path text)
language sql stable security definer set search_path = '' as $$
  select s.image_path from public.sent_recipes s where s.sender_id = auth.uid() and s.image_path is not null;
$$;

revoke execute on function public.send_recipe, public.my_sent_photos from public, anon;
grant execute on function public.send_recipe, public.my_sent_photos to authenticated;
revoke execute on function public.sent_recipe from public;
grant execute on function public.sent_recipe to anon, authenticated;

-- Photos of sent recipes: public, as the link's page shows them to anyone (their names are random and unlisted)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sent', 'sent', true, 2097152, array['image/jpeg']);

create policy "Sent photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'sent' and name ~ '^[A-Za-z0-9-]{1,64}\.jpg$');
create policy "Sent photos: remove own" on storage.objects for delete to authenticated
  using (bucket_id = 'sent' and owner_id = auth.uid()::text);
