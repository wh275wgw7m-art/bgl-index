-- Neptune Vault 2.0: private trade journal, run once after the foundation migration.
-- Journal entries are records ONLY. They never change currency balances or holdings.
create table if not exists public.vault_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_slug text not null check (length(item_slug) between 1 and 150 and item_slug ~ '^[a-z0-9-]+$'),
  side text not null check (side in ('buy','sell')),
  quantity numeric(18,4) not null check(quantity > 0 and quantity <= 100000000),
  price_per_item_bgl numeric(18,4) not null check(price_per_item_bgl >= 0 and price_per_item_bgl <= 100000000),
  note text not null default '' check (length(note) <= 200),
  traded_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists vault_trades_user_date_idx on public.vault_trades (user_id, traded_on desc, created_at desc);
alter table public.vault_trades enable row level security;
drop policy if exists "Vault trades own" on public.vault_trades;
create policy "Vault trades own" on public.vault_trades for all to authenticated
 using (user_id=(select auth.uid()))
 with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.vault_trades to authenticated;
revoke all on public.vault_trades from anon;
