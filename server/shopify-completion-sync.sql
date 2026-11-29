begin;

create table if not exists public.shopify_game_completions (
  shopify_customer_id text not null check (shopify_customer_id ~ '^gid://shopify/Customer/[0-9]+$'),
  program_id text not null check (program_id = 'cm-intro-v1'),
  first_verified_at timestamptz not null default now(),
  primary key (shopify_customer_id, program_id)
);

alter table public.shopify_game_completions enable row level security;
revoke all on public.shopify_game_completions from public, anon, authenticated, service_role;
grant select (shopify_customer_id, program_id), insert (shopify_customer_id, program_id)
  on public.shopify_game_completions to service_role;

commit;
