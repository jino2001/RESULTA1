alter table public.profiles
  add column if not exists contact_phone text;

grant select (contact_phone) on public.profiles to authenticated;
grant insert (contact_phone) on public.profiles to authenticated;
grant update (contact_phone) on public.profiles to authenticated;
