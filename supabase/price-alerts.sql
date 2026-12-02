begin;
create table public.price_alerts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 item_slug text not null check (length(item_slug) between 1 and 200),
 direction text not null check (direction in ('below','above')),
 target numeric not null check (target > 0 and target <= 1000000000),
 created_at timestamptz not null default now(),
 triggered_at timestamptz,
 triggered_price numeric,
 sample_at timestamptz
);
alter table public.price_alerts enable row level security;
revoke all on public.price_alerts from anon, authenticated;
grant select, delete on public.price_alerts to authenticated;
grant insert(item_slug,direction,target) on public.price_alerts to authenticated;
grant update(item_slug,direction,target) on public.price_alerts to authenticated;
create policy alert_read on public.price_alerts for select to authenticated using (user_id=auth.uid());
create policy alert_create on public.price_alerts for insert to authenticated with check (user_id=auth.uid());
create policy alert_edit on public.price_alerts for update to authenticated using (user_id=auth.uid() and triggered_at is null) with check (user_id=auth.uid() and triggered_at is null);
create policy alert_delete on public.price_alerts for delete to authenticated using (user_id=auth.uid());
create index price_alerts_pending on public.price_alerts(item_slug) where triggered_at is null;
create function public.evaluate_price_alerts(prices jsonb, observed_at timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
 if observed_at < now()-interval '2 hours' or observed_at > now()+interval '5 minutes' then raise exception 'Invalid sample time'; end if;
 update public.price_alerts a set triggered_at=now(), triggered_price=p.price, sample_at=observed_at
 from jsonb_to_recordset(prices) as p(slug text,price numeric)
 where a.item_slug=p.slug and a.triggered_at is null and a.created_at<=observed_at and p.price>=0
 and ((a.direction='below' and p.price<=a.target) or (a.direction='above' and p.price>=a.target));
 get diagnostics n=row_count; return n;
end $$;
revoke all on function public.evaluate_price_alerts(jsonb,timestamptz) from public, anon, authenticated;
grant execute on function public.evaluate_price_alerts(jsonb,timestamptz) to service_role;
commit;