create table if not exists public.vault_debts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 counterparty text not null check(length(counterparty) between 1 and 100),
 direction text not null check(direction in ('owed','owing')),
 amount_bgl numeric(18,4) not null check(amount_bgl > 0 and amount_bgl <= 100000000),
 due_date date,
 settled boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.vault_debts enable row level security;
drop policy if exists "Own debts" on public.vault_debts;
create policy "Own debts" on public.vault_debts for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.vault_debts to authenticated;
revoke all on public.vault_debts from anon;
