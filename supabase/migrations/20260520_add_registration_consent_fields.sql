alter table public.profiles
  add column if not exists privacy_policy_version text default '2026-05-19';

alter table public.profiles
  add column if not exists terms_version text default '2026-05-19';

alter table public.profiles
  add column if not exists privacy_accepted_at timestamptz;

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

alter table public.profiles
  add column if not exists marketing_consent boolean default false;

alter table public.profiles
  add column if not exists marketing_consent_at timestamptz;

alter table public.profiles
  add column if not exists signup_ip text;

alter table public.profiles
  add column if not exists signup_user_agent text;

grant select (
  privacy_policy_version,
  terms_version,
  privacy_accepted_at,
  terms_accepted_at,
  marketing_consent,
  marketing_consent_at,
  signup_ip,
  signup_user_agent
) on public.profiles to authenticated;

grant update (
  privacy_policy_version,
  terms_version,
  privacy_accepted_at,
  terms_accepted_at,
  marketing_consent,
  marketing_consent_at,
  signup_ip,
  signup_user_agent
) on public.profiles to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'Users can read own profile consent metadata'
  ) then
    execute 'create policy "Users can read own profile consent metadata"
      on public.profiles
      for select
      to authenticated
      using (auth.uid() = id)';
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'Users can update own profile consent metadata'
  ) then
    execute 'create policy "Users can update own profile consent metadata"
      on public.profiles
      for update
      to authenticated
      using (auth.uid() = id)
      with check (auth.uid() = id)';
  end if;
end
$$;
