-- SettleUp account profiles and owner-scoped cloud state.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists profiles_created_at_idx on public.profiles (created_at desc);
create index if not exists user_data_updated_at_idx on public.user_data (updated_at desc);

-- This narrowly scoped SECURITY DEFINER helper allows RLS policies to check
-- admin status without recursively querying profiles under its own RLS policy.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id = (select auth.uid())
      and profile.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- New accounts always receive the least-privileged role. Re-running this
-- trigger never resets an existing administrator's role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'user')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill accounts that existed before the signup trigger was installed.
insert into public.profiles (id, email, role)
select id, email, 'user'
from auth.users
on conflict (id) do update set email = excluded.email;

alter table public.profiles enable row level security;
alter table public.user_data enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
revoke all on table public.user_data from anon, authenticated;
grant select, insert, update on table public.user_data to authenticated;

-- Remove the earlier owner-only policy names too, so PostgreSQL's permissive
-- policy OR behavior cannot leave an unintended policy behind after migration.
drop policy if exists "Users can read their own data" on public.user_data;
drop policy if exists "Users can insert their own data" on public.user_data;
drop policy if exists "Users can update their own data" on public.user_data;
drop policy if exists "user_data_select_owner_or_admin" on public.user_data;
drop policy if exists "user_data_insert_owner" on public.user_data;
drop policy if exists "user_data_update_owner" on public.user_data;
drop policy if exists "profiles_select_self_or_admin" on public.profiles;

create policy "profiles_select_self_or_admin"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id or (select public.is_admin()));

create policy "user_data_select_owner_or_admin"
  on public.user_data
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select public.is_admin()));

create policy "user_data_insert_owner"
  on public.user_data
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_data_update_owner"
  on public.user_data
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- After signing up and confirming the email, replace the example with your
-- account address and run this separately to grant your own admin role.
-- update public.profiles
-- set role = 'admin'
-- where lower(email) = lower('YOUR_EMAIL@example.com');
