-- Neptune AI Beta: SERVER-ENFORCED free tier quotas, no conversation/portfolio storage.
-- Run in Supabase SQL Editor after vault tables exist.
create table if not exists public.vault_ai_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 usage_day date not null,
 request_count integer not null default 0 check (request_count between 0 and 5),
 primary key (user_id,usage_day)
);
create table if not exists public.vault_ai_global_usage (
 usage_day date primary key,
 request_count integer not null default 0 check (request_count between 0 and 120)
);
alter table public.vault_ai_usage enable row level security;
alter table public.vault_ai_global_usage enable row level security;
-- No public policies: even logged-in visitors cannot read, edit or bypass quota tables.
revoke all on public.vault_ai_usage, public.vault_ai_global_usage from anon, authenticated;
grant select,insert,update on public.vault_ai_usage, public.vault_ai_global_usage to service_role;
create or replace function public.claim_vault_ai_quota(p_user_id uuid)
returns table(allowed boolean, remaining integer)
language plpgsql security definer set search_path = ''
as $$
declare today_utc date := (now() at time zone 'UTC')::date;
declare used_user integer := 0;
declare used_global integer := 0;
begin
 if p_user_id is null then
  return query select false, 0;
  return;
 end if;
 -- Serialize concurrent claims, including users competing for global cap.
 perform pg_catalog.pg_advisory_xact_lock(24681739);
 select request_count into used_user from public.vault_ai_usage
 where user_id=p_user_id and usage_day=today_utc;
 select request_count into used_global from public.vault_ai_global_usage
 where usage_day=today_utc;
 if coalesce(used_user,0)>=5 or coalesce(used_global,0)>=120 then
  return query select false, greatest(0,5-coalesce(used_user,0));
  return;
 end if;
 insert into public.vault_ai_usage(user_id,usage_day,request_count)
 values(p_user_id,today_utc,1)
 on conflict(user_id,usage_day) do update
 set request_count=public.vault_ai_usage.request_count+1;
 insert into public.vault_ai_global_usage(usage_day,request_count)
 values(today_utc,1)
 on conflict(usage_day) do update
 set request_count=public.vault_ai_global_usage.request_count+1;
 return query select true, greatest(0,4-coalesce(used_user,0));
end $$;
revoke all on function public.claim_vault_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.claim_vault_ai_quota(uuid) to service_role;
