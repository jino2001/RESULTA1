grant usage on schema public to service_role;

grant all on table public.payment_logs to service_role;
grant all on table public.subscriptions to service_role;
grant select, update on table public.profiles to service_role;
