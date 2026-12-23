-- Food preferences (Settings › Food preferences): one row per account with its diet, what it always leaves out and what it
-- doesn't like. Only for the account itself, never for the people it shares recipes with. Deleted with the account.
-- Run once after 20261214120000_grocery_positions.sql.

create table public.food_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- { diet, without, dislikes } as the app keeps them (src/lib/diet/diet.ts)
  data jsonb not null,
  -- When they were last changed, on the device that changed them. The most recent change wins.
  updated_at timestamptz not null,
  constraint food_preferences_data check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8000)
);

alter table public.food_preferences enable row level security;

create policy "Own food preferences: read" on public.food_preferences for select to authenticated
  using (user_id = (select auth.uid()));

-- Changes go through save_food_preferences only
revoke all on public.food_preferences from anon, authenticated;
grant select on public.food_preferences to authenticated;

-- Saves the account's own preferences unless it has a newer change of them. Answers whether they were saved.
create function public.save_food_preferences(p_data jsonb, p_updated_at timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  insert into public.food_preferences as f (user_id, data, updated_at)
  values (auth.uid(), p_data, p_updated_at)
  on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at
    where f.updated_at <= excluded.updated_at;
  return found;
end $$;

revoke execute on function public.save_food_preferences from public, anon;
grant execute on function public.save_food_preferences to authenticated;
