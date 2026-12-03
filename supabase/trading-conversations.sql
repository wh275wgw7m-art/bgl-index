begin;

alter table public.chat_messages add column if not exists reply_id bigint references public.chat_messages(id) on delete set null;
alter table public.chat_messages add column if not exists mentions text[] not null default '{}';
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('price','offer','request','test','mention'));
alter table public.notifications drop constraint if exists notifications_channel_check;
alter table public.notifications add constraint notifications_channel_check
  check (channel in ('push','discord','inbox'));

create table if not exists public.chat_push_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.chat_push_preferences enable row level security;
revoke all on public.chat_push_preferences from anon, authenticated;
grant select, insert, delete on public.chat_push_preferences to authenticated;
drop policy if exists own_chat_push on public.chat_push_preferences;
create policy own_chat_push on public.chat_push_preferences to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.send_general_chat(p_body text, p_reply bigint, p_mentions uuid[])
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid(); message_id bigint; target record; names text[] := '{}';
begin
  if sender is null then raise exception 'Sign in first'; end if;
  if coalesce(cardinality(p_mentions), 0) > 5 then raise exception 'Mention up to five players per message'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(sender::text,0));
  if p_reply is not null then
    perform 1 from public.chat_messages where id = p_reply and channel = 'general' for key share;
    if not found then raise exception 'The original message is unavailable'; end if;
  end if;
  message_id := public.send_chat_message('general', p_body);
  for target in
    select id, coalesce(nullif(discord_name,''), growid) as name
    from public.profiles where id = any(p_mentions) and id <> sender
  loop
    if strpos(p_body, '@' || target.name) > 0 then
      names := array_append(names, target.name);
      insert into public.notifications(user_id, kind, title, body, path, channel)
      values (target.id, 'mention', 'You were mentioned in General Chat',
        'Open BUYNEPTUNE to read the message.', '/trading/?chat=' || message_id,
        case when exists (select from public.chat_push_preferences where user_id = target.id)
          then 'push' else 'inbox' end);
    end if;
  end loop;
  update public.chat_messages set reply_id = p_reply, mentions = names where id = message_id;
  return message_id;
end;
$$;
revoke all on function public.send_general_chat(text,bigint,uuid[]) from public, anon;
grant execute on function public.send_general_chat(text,bigint,uuid[]) to authenticated;

alter table public.trade_requests add column if not exists asking_price numeric;
create table if not exists public.trade_request_messages (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.trade_requests(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists trade_request_messages_thread on public.trade_request_messages(request_id, id desc);
alter table public.trade_request_messages enable row level security;
revoke all on public.trade_request_messages from anon, authenticated;
grant select on public.trade_request_messages to authenticated;
drop policy if exists trade_message_participants on public.trade_request_messages;
create policy trade_message_participants on public.trade_request_messages for select to authenticated
using (exists (select from public.trade_requests r where r.id = request_id
  and auth.uid() in (r.owner_id,r.requester_id)));

create or replace function public.send_trade_message(p_request uuid, p_body text, p_initial boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid(); thread public.trade_requests%rowtype; body_text text := btrim(p_body);
begin
  if sender is null then raise exception 'Sign in first'; end if;
  if body_text is null or char_length(body_text) not between 1 and 500 then raise exception 'Enter a message of up to 500 characters'; end if;
  if body_text ~* '(paypal|usdt|cashapp|https?://|discord[.]gg|[$][0-9])' then raise exception 'Links and real-money advertisements are not allowed'; end if;
  if exists (select from public.chat_bans where user_id = sender) then raise exception 'Chat access restricted'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(sender::text,84));
  select * into thread from public.trade_requests where id = p_request
    and sender in (owner_id,requester_id) and state in ('pending','accepted') for share;
  if not found then raise exception 'Conversation unavailable'; end if;
  if exists (select from public.trade_request_messages where sender_id = sender and created_at > now() - interval '5 seconds')
    then raise exception 'Wait five seconds between messages'; end if;
  insert into public.trade_request_messages(request_id,sender_id,body) values (p_request,sender,body_text);
  if not (p_initial and thread.requester_id = sender and not exists (
    select from public.trade_request_messages where request_id = p_request and sender_id <> sender
  ) and (select count(*) from public.trade_request_messages where request_id = p_request) = 1) then
    insert into public.notifications(user_id,kind,title,body,path)
    values (case when sender = thread.owner_id then thread.requester_id else thread.owner_id end,
      'request','New trade message',thread.item_name,'/trading/?request=' || p_request);
  end if;
end;
$$;
revoke all on function public.send_trade_message(uuid,text,boolean) from public, anon;
-- Only the opening RPC can suppress the duplicate notification for an initial message.
create or replace function public.reply_to_trade(p_request uuid, p_body text)
returns void language sql security definer set search_path = '' as $$
  select public.send_trade_message(p_request,p_body,false);
$$;
revoke all on function public.reply_to_trade(uuid,text) from public, anon;
grant execute on function public.reply_to_trade(uuid,text) to authenticated;

create or replace function public.open_trade_conversation(p_listing text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid(); thread_id uuid; listing_key public.listings.id%type;
begin
  listing_key := p_listing;
  perform public.request_trade(p_listing);
  update public.trade_requests r set asking_price = l.price_bgl
    from public.listings l where l.id = listing_key and r.listing_id = p_listing and r.requester_id = sender
    returning r.id into thread_id;
  perform public.send_trade_message(thread_id,p_body,true);
  return thread_id;
end;
$$;
revoke all on function public.open_trade_conversation(text,text) from public, anon;
grant execute on function public.open_trade_conversation(text,text) to authenticated;

notify pgrst, 'reload schema';
commit;
