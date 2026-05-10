create table if not exists public.payment_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  order_id text not null unique,
  payment_id text,
  provider text not null default 'flitt',
  plan text,
  amount integer not null default 0,
  currency text not null default 'GEL',
  status text not null default 'created',
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  provider text not null default 'flitt',
  plan text not null default 'basic',
  status text not null default 'inactive',
  current_period_start timestamptz,
  current_period_end timestamptz,
  order_id text,
  payment_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

alter table public.profiles
add column if not exists subscription_status text default 'inactive';

alter table public.profiles
add column if not exists subscription_plan text default 'free';

alter table public.profiles
add column if not exists subscription_expires_at timestamptz;

alter table public.payment_logs enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "Users can read own subscription" on public.subscriptions;
create policy "Users can read own subscription"
on public.subscriptions
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can read own payment logs" on public.payment_logs;
create policy "Users can read own payment logs"
on public.payment_logs
for select
to authenticated
using (auth.uid() = user_id);
