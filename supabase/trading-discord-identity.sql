-- Run once in Supabase SQL Editor before enabling Discord-only identity.
begin;
alter table public.profiles add column if not exists discord_name text;
alter table public.profiles add column if not exists discord_username text;
alter table public.profiles add column if not exists discord_avatar text;
alter table public.chat_messages add column if not exists discord_avatar text;
create or replace function public.sync_trading_discord_profile() returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); m jsonb; n text; h text; a text;
begin
 if u is null then raise exception 'Sign in first'; end if;
 select identity_data into m from auth.identities where user_id=u and provider='discord' limit 1;
 if m is null then raise exception 'Discord sign-in required'; end if;
 n:=left(coalesce(nullif(m->>'global_name',''),nullif(m#>>'{custom_claims,global_name}',''),nullif(m->>'full_name',''),nullif(m->>'name',''),'Discord player'),80);
 h:=left(coalesce(nullif(m->>'preferred_username',''),nullif(m->>'username',''),nullif(m->>'user_name',''),nullif(m->>'name',''),n),80);
 a:=case when m->>'avatar_url' like 'https://cdn.discordapp.com/%' then m->>'avatar_url' else null end;
 insert into public.profiles(id,growid,discord_name,discord_username,discord_avatar)
 values(u,'D'||left(replace(u::text,'-',''),23),n,h,a)
 on conflict(id) do update set discord_name=excluded.discord_name,discord_username=excluded.discord_username,discord_avatar=excluded.discord_avatar;
end $$;
revoke all on function public.sync_trading_discord_profile() from public,anon;
grant execute on function public.sync_trading_discord_profile() to authenticated;
create or replace function public.send_chat_message(p_channel text,p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); g text; a text; mid bigint; b text:=trim(p_body);
begin
 if u is null then raise exception 'Sign in first'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 if exists(select 1 from public.chat_bans where user_id=u) then raise exception 'Chat access restricted'; end if;
 perform public.sync_trading_discord_profile();
 select discord_name,discord_avatar into g,a from public.profiles where id=u;
 if b is null or char_length(b) not between 1 and 500 or p_channel is null or p_channel not in ('general','requests') then raise exception 'Invalid message'; end if;
 if b ~* '(paypal|usdt|cashapp|https?://|discord\.gg|\$[0-9])' then raise exception 'Links and real-money advertisements are not allowed'; end if;
 if exists(select 1 from public.chat_messages where user_id=u and created_at>now()-interval '5 seconds') then raise exception 'Wait five seconds between messages'; end if;
 insert into public.chat_messages(user_id,growid,channel,body,discord_avatar) values(u,g,p_channel,b,a) returning id into mid;
 return mid;
end $$;
revoke all on function public.send_chat_message(text,text) from public,anon;
grant execute on function public.send_chat_message(text,text) to authenticated;

commit;
