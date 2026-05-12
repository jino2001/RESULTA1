create table if not exists public.contract_clause_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  document_type text not null default 'generic',
  title text not null,
  category text default 'ზოგადი',
  clauses jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists contract_clause_library_user_id_idx
  on public.contract_clause_library (user_id);

create index if not exists contract_clause_library_document_type_idx
  on public.contract_clause_library (document_type);

create or replace function public.set_contract_clause_library_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_contract_clause_library_updated_at
  on public.contract_clause_library;

create trigger set_contract_clause_library_updated_at
before update on public.contract_clause_library
for each row
execute function public.set_contract_clause_library_updated_at();

alter table public.contract_clause_library enable row level security;

drop policy if exists "Users can select own contract clauses"
  on public.contract_clause_library;
create policy "Users can select own contract clauses"
  on public.contract_clause_library
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own contract clauses"
  on public.contract_clause_library;
create policy "Users can insert own contract clauses"
  on public.contract_clause_library
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own contract clauses"
  on public.contract_clause_library;
create policy "Users can update own contract clauses"
  on public.contract_clause_library
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own contract clauses"
  on public.contract_clause_library;
create policy "Users can delete own contract clauses"
  on public.contract_clause_library
  for delete
  using (auth.uid() = user_id);
