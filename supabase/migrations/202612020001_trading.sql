begin;

create table public.trade_items (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,120}$')
);

insert into public.trade_items (slug) values
  ('neptune-s-armor'),
  ('neptune-s-chariot'),
  ('neptune-s-crown'),
  ('neptune-s-pendant'),
  ('neptune-s-trident'),
  ('neptune-s-gauntlet'),
  ('phoenix-armor'),
  ('phoenix-crown'),
  ('phoenix-feet'),
  ('phoenix-hair'),
  ('phoenix-mantle'),
  ('phoenix-pacifier'),
  ('phoenix-paraglider'),
  ('phoenix-scarf'),
  ('phoenix-sickles'),
  ('phoenix-sword'),
  ('phoenix-wings'),
  ('noble-phoenix'),
  ('golden-angel-wings'),
  ('teeny-golden-wings'),
  ('golden-silk-scarf'),
  ('golden-heart-aura'),
  ('golden-heart-glasses'),
  ('golden-heart-shirt'),
  ('golden-heartthrob-helm'),
  ('golden-diaper'),
  ('golden-air-robinsons'),
  ('golden-love-bug'),
  ('golden-pegasus'),
  ('golden-talaria'),
  ('golden-heartbow'),
  ('golden-heartstaff'),
  ('golden-heartsword'),
  ('golden-stained-glass-scepter'),
  ('hovernator-drone-golden'),
  ('da-vinci-wings'),
  ('golden-heartbreak-wings'),
  ('golden-sunset-cape'),
  ('nightmare-devil-wings'),
  ('golden-diamond-necklace'),
  ('ultraviolet-aura'),
  ('ultraviolet-sword'),
  ('draconic-wings'),
  ('draconic-soul-aura'),
  ('dancemaster-s-crown'),
  ('hellfire-horns-ruby'),
  ('astro-shades-red'),
  ('morty-the-diamond-elephant'),
  ('rayman-s-fist'),
  ('nightking-s-cape-midnight-blue'),
  ('weather-machine-pagoda'),
  ('fishing-hat'),
  ('hellfire-horns-black'),
  ('hellfire-horns-blue'),
  ('hellfire-horns-orange'),
  ('horns-of-growganoth'),
  ('ghastly-robe'),
  ('dueling-star-fighter-imperial-enforcer'),
  ('dueling-star-fighter-rebel-raider'),
  ('genie-s-lamp-blue'),
  ('genie-s-lamp-green'),
  ('genie-s-lamp-red'),
  ('genie-s-lamp-yellow'),
  ('riding-world-lock-green-light'),
  ('riding-world-lock-purple-light'),
  ('riding-world-lock-white-light'),
  ('riding-world-lock-yellow-light'),
  ('astro-shades-green'),
  ('astro-shades-orange'),
  ('astro-shades-purple'),
  ('eivor-s-tattoos'),
  ('morty-the-gray-elephant'),
  ('morty-the-orange-elephant'),
  ('morty-the-pink-elephant'),
  ('crystal-infused-sword'),
  ('emerald-pickaxe'),
  ('galactic-destructor-blue'),
  ('galactic-destructor-green'),
  ('galactic-destructor-purple'),
  ('galactic-destructor-red'),
  ('hovernator-drone-black'),
  ('hovernator-drone-red'),
  ('hovernator-drone-white'),
  ('legendary-katana'),
  ('mini-peng'),
  ('sun-blade'),
  ('dragon-warrior-s-shield-crimson'),
  ('dragon-warrior-s-shield-diamond'),
  ('dragon-warrior-s-shield-purple'),
  ('dragon-warrior-s-shield-silver'),
  ('legendary-dragon-knight-s-wings'),
  ('money-aura'),
  ('nightking-s-cape-black'),
  ('nightking-s-cape-dark-purple'),
  ('nightking-s-cape-dark-red'),
  ('wolf-spirit'),
  ('cursed-spirit-pendant-blue'),
  ('cursed-spirit-pendant-green'),
  ('cursed-spirit-pendant-purple'),
  ('cursed-spirit-pendant-red'),
  ('demonic-soul-aura'),
  ('possessing-scarf'),
  ('immortal-sonic-buster-katana'),
  ('burning-pearl-spinner'),
  ('pet-mech-robot'),
  ('growie-award'),
  ('golden-dragon-statue'),
  ('mint-julep'),
  ('magplant-5000'),
  ('growscan-9000'),
  ('royal-lock');

create table public.trade_offers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_slug text not null references public.trade_items(slug),
  side text not null check (side in ('buy', 'sell')),
  price_bgl numeric not null check (price_bgl between 0.0001 and 1000000 and scale(price_bgl) <= 4),
  quantity integer not null check (quantity between 1 and 100000),
  grow_id text not null check (grow_id ~ '^[A-Za-z0-9]{1,24}$'),
  note text not null default '' check (char_length(note) <= 240),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  hidden boolean not null default false
);

create index trade_offers_board on public.trade_offers (created_at desc, id) where not hidden;
create index trade_offers_item on public.trade_offers (item_slug, side, expires_at) where not hidden;
create index trade_offers_owner on public.trade_offers (owner_id, created_at desc);

create table public.trade_reports (
  id bigint generated always as identity primary key,
  offer_id uuid not null,
  reporter_id uuid default auth.uid() references auth.users(id) on delete set null,
  reason text not null check (char_length(btrim(reason)) between 5 and 300),
  offer_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (offer_id, reporter_id)
);

alter table public.trade_items enable row level security;
alter table public.trade_offers enable row level security;
alter table public.trade_reports enable row level security;

revoke all on public.trade_items, public.trade_offers, public.trade_reports from public, anon, authenticated;
grant select on public.trade_offers to anon, authenticated;
grant insert (item_slug, side, price_bgl, quantity, grow_id, note),
  update (item_slug, side, price_bgl, quantity, grow_id, note),
  delete on public.trade_offers to authenticated;
grant insert (offer_id, reason) on public.trade_reports to authenticated;

create policy trade_offers_active on public.trade_offers for select to anon, authenticated
  using (not hidden and expires_at > now());
create policy trade_offers_own_read on public.trade_offers for select to authenticated
  using (owner_id = (select auth.uid()));
create policy trade_offers_create on public.trade_offers for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy trade_offers_edit on public.trade_offers for update to authenticated
  using (owner_id = (select auth.uid()) and not hidden and expires_at > now())
  with check (owner_id = (select auth.uid()) and not hidden and expires_at > now());
create policy trade_offers_delete on public.trade_offers for delete to authenticated
  using (owner_id = (select auth.uid()));
create view public.trade_active_offers with (security_invoker = true) as
  select * from public.trade_offers where not hidden and expires_at > now();
revoke all on public.trade_active_offers from public, anon, authenticated;
grant select on public.trade_active_offers to anon, authenticated;

create policy trade_reports_create on public.trade_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

create function public.trade_capture_report() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select to_jsonb(o) into new.offer_snapshot from public.trade_offers o
  where o.id = new.offer_id and not o.hidden and o.expires_at > now()
    and o.owner_id <> new.reporter_id;
  if not found then
    raise exception 'Only active offers from other traders can be reported';
  end if;
  return new;
end;
$$;
revoke all on function public.trade_capture_report() from public, anon, authenticated;
create trigger trade_capture_report before insert on public.trade_reports
  for each row execute function public.trade_capture_report();

create function public.trade_item_summary(item text)
returns table (highest_buy numeric, lowest_sell numeric, active_count bigint)
language sql stable security invoker set search_path = '' as $$
  select max(price_bgl) filter (where side = 'buy'),
         min(price_bgl) filter (where side = 'sell'), count(*)
  from public.trade_offers
  where item_slug = item and not hidden and expires_at > now();
$$;
revoke all on function public.trade_item_summary(text) from public;
grant execute on function public.trade_item_summary(text) to anon, authenticated;

commit;
