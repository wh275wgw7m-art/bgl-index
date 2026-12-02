-- BUYNEPTUNE Neptune Vault Foundation
-- Run once in Supabase SQL Editor. All values represent in-game Growtopia units only.
create table if not exists public.vault_balances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  bgl numeric(18,4) not null default 0 check (bgl>=0 and bgl<=100000000),
  dl numeric(18,4) not null default 0 check (dl>=0 and dl<=100000000),
  wl numeric(18,4) not null default 0 check (wl>=0 and wl<=100000000),
  worlds_bgl numeric(18,4) not null default 0 check (worlds_bgl>=0 and worlds_bgl<=100000000),
  updated_at timestamptz not null default now()
);
create table if not exists public.vault_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_slug text not null check(length(item_slug) between 1 and 150 and item_slug ~ '^[a-z0-9-]+$'),
  quantity numeric(18,4) not null check(quantity>0 and quantity<=100000000),
  cost_per_item_bgl numeric(18,4) not null default 0 check(cost_per_item_bgl>=0 and cost_per_item_bgl<=100000000),
  created_at timestamptz not null default now(),
  unique (user_id,item_slug)
);
create table if not exists public.vault_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(length(btrim(title)) between 1 and 100),
  target_bgl numeric(18,4) not null check(target_bgl>0 and target_bgl<=100000000),
  saved_bgl numeric(18,4) not null default 0 check(saved_bgl>=0 and saved_bgl<=100000000),
  due_date date,
  created_at timestamptz not null default now()
);
create table if not exists public.vault_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recorded_on date not null default current_date,
  total_bgl numeric(20,4) not null check(total_bgl>=0),
  unique (user_id,recorded_on)
);
alter table public.vault_balances enable row level security;
alter table public.vault_holdings enable row level security;
alter table public.vault_goals enable row level security;
alter table public.vault_snapshots enable row level security;
drop policy if exists "Vault balances own" on public.vault_balances;
create policy "Vault balances own" on public.vault_balances for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists "Vault holdings own" on public.vault_holdings;
create policy "Vault holdings own" on public.vault_holdings for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists "Vault goals own" on public.vault_goals;
create policy "Vault goals own" on public.vault_goals for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists "Vault snapshots own" on public.vault_snapshots;
create policy "Vault snapshots own" on public.vault_snapshots for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.vault_balances,public.vault_holdings,public.vault_goals,public.vault_snapshots to authenticated;
revoke all on public.vault_balances,public.vault_holdings,public.vault_goals,public.vault_snapshots from anon;
