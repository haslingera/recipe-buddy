-- Phase 7: who added a recipe to a shared collection ("Added by Lena"). The recipe's `user_id` already says who added
-- it (set when it is first saved, never changed after); this answers the names that go with it. Run once after
-- 20261208120000_sent_recipes.sql.

-- The name of everyone in the account's collections, and of everyone who added a recipe still in one of them (someone
-- who has left since), per collection. People without a name are left out.
create function public.collection_names()
returns table (collection_id uuid, user_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select distinct x.collection_id, x.user_id, p.name
  from (
    select others.collection_id, others.user_id
    from public.collection_members mine
    join public.collection_members others on others.collection_id = mine.collection_id
    where mine.user_id = auth.uid()
    union
    select r.collection_id, r.user_id
    from public.collection_members mine
    join public.recipes r on r.collection_id = mine.collection_id
    where mine.user_id = auth.uid() and r.user_id is not null and r.deleted_at is null
  ) x
  join public.profiles p on p.user_id = x.user_id;
$$;

revoke execute on function public.collection_names from public, anon;
grant execute on function public.collection_names to authenticated;
