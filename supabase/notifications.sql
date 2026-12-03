begin;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('price','offer','request','test')),
  title text not null,
  body text not null,
  path text not null check (path ~ '^/(alerts|trading|notifications)/([?][^[:cntrl:]]*)?$'),
  channel text check (channel in ('push','discord')),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_history on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread on public.notifications(user_id) where read_at is null;
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
drop policy if exists notification_owner on public.notifications;
create policy notification_owner on public.notifications for select to authenticated using (user_id = auth.uid());

create table if not exists public.notification_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  secret text not null
);
create index if not exists notification_device_owner on public.notification_devices(user_id);
alter table public.notification_devices enable row level security;
revoke all on public.notification_devices from anon, authenticated;

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  discord_id text not null check (discord_id ~ '^[0-9]{17,22}$')
);
alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from anon, authenticated;
grant select(user_id) on public.notification_preferences to authenticated;
drop policy if exists notification_preference_owner on public.notification_preferences;
create policy notification_preference_owner on public.notification_preferences for select to authenticated using (user_id = auth.uid());

create table if not exists public.notification_config (
  singleton boolean primary key default true check (singleton),
  push_public_key text,
  discord_enabled boolean not null default false
);
alter table public.notification_config enable row level security;
revoke all on public.notification_config from anon, authenticated;
grant select on public.notification_config to anon, authenticated;
grant select, insert, update on public.notification_config to service_role;
drop policy if exists notification_config_read on public.notification_config;
create policy notification_config_read on public.notification_config for select to anon, authenticated using (true);

-- The delivery worker can provision a persistent identity on its first run.
-- This relation is inaccessible to signed-in users and browser clients.
create table if not exists public.notification_push_identity (
  singleton boolean primary key default true check (singleton),
  public_key text not null,
  private_key text not null
);
alter table public.notification_push_identity enable row level security;
revoke all on public.notification_push_identity from public, anon, authenticated;
grant select, insert on public.notification_push_identity to service_role;

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('push','discord')),
  recipient uuid not null,
  attempts integer not null default 0,
  next_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text,
  unique(notification_id, channel, recipient)
);
create index if not exists notification_delivery_pending
  on public.notification_deliveries(channel, next_at) where finished_at is null;
alter table public.notification_deliveries enable row level security;
revoke all on public.notification_deliveries from anon, authenticated;

create or replace function public.read_notifications(p_through timestamptz, p_id uuid default null)
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and created_at <= p_through
    and (p_id is null or id = p_id);
$$;

create or replace function public.set_notification_device(p_endpoint text, p_p256dh text, p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or length(p_endpoint) > 2048 or p_endpoint is null
    or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]com|[a-z0-9-]+[.]wns[.]windows[.]com)/[^[:space:]]+$'
  then raise exception 'Unsupported push service'; end if;
  if p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_secret is null or p_secret !~ '^[A-Za-z0-9_-]{22}$'
  then raise exception 'Invalid push subscription'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 81));
  if (select count(*) from public.notification_devices where user_id = u and endpoint <> p_endpoint) >= 10
  then raise exception 'Device limit reached'; end if;
  insert into public.notification_devices(user_id, endpoint, p256dh, secret)
  values (u, p_endpoint, p_p256dh, p_secret)
  on conflict(endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, secret = excluded.secret;
end;
$$;

create or replace function public.has_notification_device(p_endpoint text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select from public.notification_devices where endpoint = p_endpoint and user_id = auth.uid());
$$;

create or replace function public.remove_notification_device(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.notification_devices where endpoint = p_endpoint and user_id = auth.uid();
$$;

create or replace function public.set_discord_notifications(p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); discord_user text;
begin
  if u is null then raise exception 'Sign in first'; end if;
  if not p_enabled then
    delete from public.notification_preferences where user_id = u;
    return;
  end if;
  if not exists (select from public.notification_config where discord_enabled)
  then raise exception 'Discord delivery is awaiting setup'; end if;
  select provider_id into discord_user from auth.identities
  where user_id = u and provider = 'discord' order by created_at desc limit 1;
  if discord_user is null then raise exception 'Sign in with Discord first'; end if;
  insert into public.notification_preferences(user_id, discord_id) values (u, discord_user)
  on conflict(user_id) do update set discord_id = excluded.discord_id;
end;
$$;

create or replace function public.queue_notification_delivery()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.channel is null or new.channel = 'push' then
    insert into public.notification_deliveries(notification_id, channel, recipient)
    select new.id, 'push', id from public.notification_devices where user_id = new.user_id;
  end if;
  if new.channel is null or new.channel = 'discord' then
    insert into public.notification_deliveries(notification_id, channel, recipient)
    select new.id, 'discord', user_id from public.notification_preferences where user_id = new.user_id;
  end if;
  return new;
end;
$$;
drop trigger if exists queue_notification_delivery on public.notifications;
create trigger queue_notification_delivery after insert on public.notifications
for each row execute function public.queue_notification_delivery();

create or replace function public.test_notification(p_channel text)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or p_channel is null or p_channel not in ('push','discord') then raise exception 'Invalid test'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 82));
  if exists (select from public.notifications where user_id = u and kind = 'test'
    and channel = p_channel and created_at > now() - interval '2 minutes')
  then raise exception 'Wait two minutes before sending another test'; end if;
  if (p_channel = 'push' and not exists (select from public.notification_devices where user_id = u))
    or (p_channel = 'discord' and not exists (select from public.notification_preferences where user_id = u))
  then raise exception 'Enable this channel first'; end if;
  insert into public.notifications(user_id, kind, title, body, path, channel)
  values (u, 'test', 'BUYNEPTUNE test notification', 'Your notification channel is working.', '/notifications/', p_channel);
end;
$$;

create or replace function public.claim_notification_deliveries(p_channel text)
returns table(id uuid, notification_id uuid, title text, body text, path text, endpoint text, p256dh text, secret text, discord_id text, attempts integer)
language sql security definer set search_path = '' as $$
  with picked as (
    select q.id from public.notification_deliveries q
    where q.channel = p_channel and q.finished_at is null and q.next_at <= now()
    order by q.next_at limit 50 for update skip locked
  ), claimed as (
    update public.notification_deliveries q
    set attempts = q.attempts + 1, next_at = now() + interval '10 minutes'
    from picked where q.id = picked.id
    returning q.*
  )
  select c.id, n.id, n.title, n.body, n.path, d.endpoint, d.p256dh, d.secret, pref.discord_id, c.attempts
  from claimed c join public.notifications n on n.id = c.notification_id
  left join public.notification_devices d on c.channel = 'push' and d.id = c.recipient and d.user_id = n.user_id
  left join public.notification_preferences pref on c.channel = 'discord' and pref.user_id = n.user_id;
$$;

create or replace function public.finish_notification_delivery(p_id uuid, p_attempt integer, p_outcome text, p_delay integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare delivery public.notification_deliveries%rowtype;
begin
  if p_outcome is null or p_outcome not in ('sent','skipped','expired','blocked','retry') then raise exception 'Invalid outcome'; end if;
  update public.notification_deliveries
  set outcome = p_outcome,
      finished_at = case when p_outcome <> 'retry' or attempts >= 6 then now() end,
      next_at = now() + pg_catalog.make_interval(secs => greatest(60, least(86400, p_delay)))
  where id = p_id and attempts = p_attempt and finished_at is null
  returning * into delivery;
  if found and p_outcome = 'expired' and delivery.channel = 'push' then
    delete from public.notification_devices d using public.notifications n
    where n.id = delivery.notification_id and n.user_id = d.user_id and d.id = delivery.recipient;
  end if;
end;
$$;

create or replace function public.notify_price_alert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id, kind, title, body, path)
  values (new.user_id, 'price', 'Price target reached',
    pg_catalog.initcap(replace(new.item_slug, '-', ' ')) || ' reached ' || round(new.triggered_price, 4) || ' BGL.',
    '/alerts/');
  return new;
end;
$$;
drop trigger if exists price_alert_notification on public.price_alerts;
create trigger price_alert_notification after update of triggered_at on public.price_alerts
for each row when (old.triggered_at is null and new.triggered_at is not null)
execute function public.notify_price_alert();

create table if not exists public.offer_watches (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_name text not null check (length(trim(item_name)) between 1 and 200),
  offer_type text not null check (offer_type in ('buy','sell')),
  primary key (user_id, item_name, offer_type)
);
create index if not exists offer_watch_match on public.offer_watches(item_name, offer_type);
alter table public.offer_watches enable row level security;
revoke all on public.offer_watches from anon, authenticated;
grant select, delete on public.offer_watches to authenticated;
grant insert(item_name, offer_type) on public.offer_watches to authenticated;
drop policy if exists offer_watch_owner on public.offer_watches;
create policy offer_watch_owner on public.offer_watches for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify_watched_offer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and new.expires_at > now() then
    insert into public.notifications(user_id, kind, title, body, path)
    select w.user_id, 'offer',
      case new.offer_type when 'buy' then 'New buying offer' else 'New selling offer' end,
      new.item_name || ' · ' || new.price_bgl || ' BGL',
      '/trading/?offer=' || new.id::text
    from public.offer_watches w
    where w.item_name = new.item_name and w.offer_type = new.offer_type::text and w.user_id <> new.user_id
      and not exists (
        select from public.notifications n where n.user_id = w.user_id and n.kind = 'offer'
          and n.created_at > now() - interval '5 minutes'
          and n.body = new.item_name || ' · ' || new.price_bgl || ' BGL'
          and n.title = case new.offer_type when 'buy' then 'New buying offer' else 'New selling offer' end
      );
  end if;
  return new;
end;
$$;
drop trigger if exists watched_offer_notification on public.listings;
create trigger watched_offer_notification after insert on public.listings
for each row execute function public.notify_watched_offer();

create table if not exists public.trade_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null,
  requester_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_name text not null,
  state text not null default 'pending' check (state in ('pending','accepted','declined','withdrawn')),
  created_at timestamptz not null default now(),
  unique(listing_id, requester_id),
  check (requester_id <> owner_id)
);
create index if not exists trade_request_receiver on public.trade_requests(owner_id, created_at desc);
create index if not exists trade_request_sender on public.trade_requests(requester_id, created_at desc);
alter table public.trade_requests enable row level security;
revoke all on public.trade_requests from anon, authenticated;
grant select on public.trade_requests to authenticated;
drop policy if exists trade_request_participants on public.trade_requests;
create policy trade_request_participants on public.trade_requests for select to authenticated
using (owner_id = auth.uid() or requester_id = auth.uid());

create or replace function public.request_trade(p_listing text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid(); offer public.listings%rowtype; listing_id public.listings.id%type;
begin
  if u is null then raise exception 'Sign in first'; end if;
  if p_listing is null or length(p_listing) > 64 then raise exception 'Invalid offer'; end if;
  listing_id := p_listing;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 83));
  if (select count(*) from public.trade_requests where requester_id = u and created_at > now() - interval '1 hour') >= 10
  then raise exception 'Hourly request limit reached'; end if;
  select * into offer from public.listings where id = listing_id and status = 'active' and expires_at > now() for share;
  if not found or offer.user_id = u then raise exception 'Offer unavailable'; end if;
  insert into public.trade_requests(listing_id, requester_id, owner_id, item_name)
  values (offer.id::text, u, offer.user_id, offer.item_name);
exception when unique_violation then raise exception 'You already requested this offer';
end;
$$;

create or replace function public.respond_to_trade_request(p_id uuid, p_state text)
returns void language plpgsql security definer set search_path = '' as $$
declare req public.trade_requests%rowtype; listing_id public.listings.id%type;
begin
  select * into req from public.trade_requests where id = p_id and state = 'pending'
  and ((owner_id = auth.uid() and p_state in ('accepted','declined')) or
       (requester_id = auth.uid() and p_state = 'withdrawn')) for update;
  if not found then raise exception 'Request unavailable'; end if;
  if p_state = 'accepted' then
    listing_id := req.listing_id;
    perform 1 from public.listings where id = listing_id and status = 'active' and expires_at > now() for share;
    if not found then raise exception 'The offer is no longer active'; end if;
  end if;
  update public.trade_requests set state = p_state where id = p_id;
end;
$$;

create or replace function public.trade_request_contacts(p_ids uuid[])
returns table(user_id uuid, contact text)
language sql security definer set search_path = '' as $$
  select distinct p.id, coalesce(nullif(to_jsonb(p)->>'discord_username', ''), nullif(p.growid, ''))
  from public.trade_requests r
  join public.profiles p on p.id = case when r.owner_id = auth.uid() then r.requester_id else r.owner_id end
  where r.id = any(p_ids) and auth.uid() in (r.owner_id, r.requester_id);
$$;

create or replace function public.notify_trade_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare recipient uuid; heading text;
begin
  if tg_op = 'INSERT' then
    recipient := new.owner_id;
    heading := 'New trade request';
  elsif new.state = 'withdrawn' then
    recipient := new.owner_id;
    heading := 'Trade request withdrawn';
  else
    recipient := new.requester_id;
    heading := 'Trade request ' || new.state;
  end if;
  insert into public.notifications(user_id, kind, title, body, path)
  values (recipient, 'request', heading, new.item_name, '/trading/?request=' || new.id::text);
  return new;
end;
$$;
drop trigger if exists trade_request_notification on public.trade_requests;
create trigger trade_request_notification after insert or update of state on public.trade_requests
for each row execute function public.notify_trade_request();

revoke all on function public.read_notifications(timestamptz,uuid), public.set_notification_device(text,text,text),
  public.remove_notification_device(text), public.has_notification_device(text), public.set_discord_notifications(boolean), public.test_notification(text),
  public.request_trade(text), public.respond_to_trade_request(uuid,text), public.trade_request_contacts(uuid[])
  from public, anon, authenticated;
grant execute on function public.read_notifications(timestamptz,uuid), public.set_notification_device(text,text,text),
  public.remove_notification_device(text), public.has_notification_device(text), public.set_discord_notifications(boolean), public.test_notification(text),
  public.request_trade(text), public.respond_to_trade_request(uuid,text), public.trade_request_contacts(uuid[]) to authenticated;

revoke all on function public.queue_notification_delivery(), public.notify_price_alert(),
  public.notify_watched_offer(), public.notify_trade_request(), public.claim_notification_deliveries(text),
  public.finish_notification_delivery(uuid,integer,text,integer) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(text),
  public.finish_notification_delivery(uuid,integer,text,integer) to service_role;
notify pgrst, 'reload schema';
commit;
