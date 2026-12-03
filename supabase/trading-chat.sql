-- Run in Supabase SQL Editor. Public channels are readable by signed-in users only.
begin;
create table if not exists public.chat_messages (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 growid text not null, channel text not null check(channel in ('general','buying','selling','requests')),
 body text not null check(char_length(body) between 1 and 500),
 created_at timestamptz not null default now()
);
create index if not exists chat_channel_time on public.chat_messages(channel,id desc);
create index if not exists chat_user_time on public.chat_messages(user_id,created_at desc);
create table if not exists public.chat_bans(user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.chat_reports(message_id bigint references public.chat_messages(id) on delete cascade, reporter_id uuid references auth.users(id) on delete cascade, reason text not null check(char_length(reason) between 1 and 500), created_at timestamptz default now(), primary key(message_id,reporter_id));
alter table public.chat_messages enable row level security;
alter table public.chat_bans enable row level security;
alter table public.chat_reports enable row level security;
revoke all on public.chat_messages,public.chat_bans,public.chat_reports from anon,authenticated;
grant select on public.chat_messages to authenticated;
grant insert on public.chat_reports to authenticated;
drop policy if exists chat_read on public.chat_messages;
create policy chat_read on public.chat_messages for select to authenticated using(true);
drop policy if exists chat_report on public.chat_reports;
create policy chat_report on public.chat_reports for insert to authenticated with check(reporter_id=auth.uid());
create or replace function public.send_chat_message(p_channel text,p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); g text; mid bigint; b text:=trim(p_body);
begin
 if u is null then raise exception 'Sign in first'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 if exists(select 1 from public.chat_bans where user_id=u) then raise exception 'Chat access restricted'; end if;
 select growid into g from public.profiles where id=u;
 if g is null or trim(g)='' then raise exception 'Save your GrowID first'; end if;
 if b is null or char_length(b) not between 1 and 500 or p_channel is null or p_channel not in ('general','buying','selling','requests') then raise exception 'Invalid message'; end if;
 if b ~* '(paypal|usdt|cashapp|https?://|discord\.gg|\$[0-9])' then raise exception 'Links and real-money advertisements are not allowed'; end if;
 if exists(select 1 from public.chat_messages where user_id=u and created_at>now()-interval '5 seconds') then raise exception 'Wait five seconds between messages'; end if;
 insert into public.chat_messages(user_id,growid,channel,body) values(u,g,p_channel,b) returning id into mid;
 return mid;
end $$;
revoke all on function public.send_chat_message(text,text) from public,anon;
grant execute on function public.send_chat_message(text,text) to authenticated;
do $$ begin if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then alter publication supabase_realtime add table public.chat_messages; end if; end $$;
commit;
-- Moderation: inspect public.chat_reports in Table Editor; delete abusive messages or insert user_id into chat_bans as administrator.
