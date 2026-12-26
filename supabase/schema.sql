-- Run this in the Supabase SQL editor if save/load meal plans fails.

create table if not exists public.saved_meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_name text not null,
  plan_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_meal_plans_user_id_idx on public.saved_meal_plans (user_id);

alter table public.saved_meal_plans enable row level security;

drop policy if exists "Users can read own meal plans" on public.saved_meal_plans;
create policy "Users can read own meal plans"
  on public.saved_meal_plans for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own meal plans" on public.saved_meal_plans;
create policy "Users can insert own meal plans"
  on public.saved_meal_plans for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own meal plans" on public.saved_meal_plans;
create policy "Users can update own meal plans"
  on public.saved_meal_plans for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own meal plans" on public.saved_meal_plans;
create policy "Users can delete own meal plans"
  on public.saved_meal_plans for delete
  using (auth.uid() = user_id);

create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  age integer not null default 0,
  gender text not null default '',
  height numeric not null default 0,
  weight numeric not null default 0,
  goals jsonb not null default '[]'::jsonb,
  activity text not null default '',
  cooking_time text not null default '',
  meals_per_day integer not null default 3,
  loved_foods jsonb not null default '[]'::jsonb,
  disliked_foods jsonb not null default '[]'::jsonb,
  diet_type text not null default '',
  allergies jsonb not null default '[]'::jsonb,
  conditions jsonb not null default '[]'::jsonb,
  budget text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "Users can read own preferences" on public.user_preferences;
create policy "Users can read own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own preferences" on public.user_preferences;
create policy "Users can insert own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own preferences" on public.user_preferences;
create policy "Users can update own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id);


-- User profiles: one row per user, created automatically at signup.

create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  plans_generated integer default 0,
  swaps_used integer default 0,
  is_paid boolean default false,
  razorpay_payment_id text
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles for update
  using (auth.uid() = id);

-- Users may only edit these two columns. Usage and payment columns must be written by the server.
revoke update on public.user_profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.user_profiles to authenticated;

-- If this function fails, signup fails with "Database error saving new user".
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
