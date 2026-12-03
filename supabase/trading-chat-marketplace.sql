begin;
create or replace function public.send_chat_message(p_channel text,p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); g text; mid bigint; b text:=trim(p_body);
begin
 if u is null then raise exception 'Sign in first'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 if exists(select 1 from public.chat_bans where user_id=u) then raise exception 'Chat access restricted'; end if;
 select growid into g from public.profiles where id=u;
 if g is null or trim(g)='' then raise exception 'Save your GrowID first'; end if;
 if b is null or char_length(b) not between 1 and 500 or p_channel is null or p_channel not in ('general','requests') then raise exception 'Invalid message'; end if;
 if b ~* '(paypal|usdt|cashapp|https?://|discord\.gg|\$[0-9])' then raise exception 'Links and real-money advertisements are not allowed'; end if;
 if exists(select 1 from public.chat_messages where user_id=u and created_at>now()-interval '5 seconds') then raise exception 'Wait five seconds between messages'; end if;
 insert into public.chat_messages(user_id,growid,channel,body) values(u,g,p_channel,b) returning id into mid;
 return mid;
end $$;
revoke all on function public.send_chat_message(text,text) from public,anon;
grant execute on function public.send_chat_message(text,text) to authenticated;

commit;
