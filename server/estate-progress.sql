begin;
create table if not exists public.caviar_estate_progress (
  shopify_customer_id text primary key check (shopify_customer_id ~ '^gid://shopify/Customer/[0-9]+$'),
  timezone text not null check (length(timezone) between 1 and 80),
  revision integer not null default 0 check (revision >= 0),
  stage integer not null default 0 check (stage between 0 and 7),
  daily jsonb not null default '{"programId":"cm-intro-v1","days":{}}'
);
alter table public.caviar_estate_progress enable row level security;
revoke all on public.caviar_estate_progress from public, anon, authenticated, service_role;
grant select on public.caviar_estate_progress to service_role;
grant insert (shopify_customer_id, timezone) on public.caviar_estate_progress to service_role;
grant update (revision, stage, daily) on public.caviar_estate_progress to service_role;
commit;
notify pgrst, 'reload schema';
