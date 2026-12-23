-- Hoàn tác supabase/migrations/20261224040000_v17_calls.sql. XÓA lịch sử cuộc gọi, kể cả các dòng cuộc gọi trong khung chat. Tin nhắn khác giữ nguyên.
begin;
drop trigger block_ends_call on public.user_blocks;
drop function private.block_ends_call(), public.start_call(uuid, uuid, text), public.incoming_call(), public.call_state(uuid), public.answer_call(uuid, text), public.end_call(uuid), public.accepts_calls(), public.set_accepts_calls(boolean),
  private.sweep_calls(), private.close_call(uuid, boolean, timestamptz), private.ping_call(uuid, uuid, uuid);
delete from public.messages where media_kind = 'call';
alter table public.messages drop constraint message_call, drop constraint message_media_kind, drop constraint message_media_seconds, drop constraint message_length, drop column call_id,
  add constraint message_media_kind check ((media_path is null) = (media_kind is null) and (media_kind is null or (media_kind = 'video' and media_seconds between 0 and 61) or (media_kind = 'voice' and media_seconds between 0 and 121))),
  add constraint message_media_seconds check ((media_path is null) = (media_seconds is null)),
  add constraint message_length check (char_length(btrim(body)) <= 2000 and (num_nonnulls(image_path, media_path, place) > 0 or btrim(body) <> ''));
drop table private.calls, private.call_off;
create or replace function public.push_job(p_key text, p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid; v_out jsonb;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'push_key') then return null; end if;
  if p_kind = 'message' then
    select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end,
        jsonb_build_object('type', 'message', 'name', a.display_name, 'text', left(m.body, 160), 'ref', c.id,
          'kind', case when m.image_path is not null then 'image' when m.place is not null then 'place' else m.media_kind end,
          'request', exists (select 1 from private.chat_pairs p where p.low = least(c.buyer_id, c.seller_id) and p.high = greatest(c.buyer_id, c.seller_id) and p.status = 'pending' and p.requester_id = m.sender_id),
          -- Vừa báo cho cuộc trò chuyện này chưa đầy một phút thì không rung thêm.
          'quiet', exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at))
      into v_user, v_out from public.messages m join public.conversations c on c.id = m.conversation_id left join public.public_authors a on a.id = m.sender_id
      where m.id = p_id and m.read_at is null;
  elsif p_kind = 'notification' then
    select n.recipient_id, jsonb_build_object('type', n.type, 'name', case when n.type::text = 'listing_new' then coalesce(s.name, a.display_name) else a.display_name end,
        'text', left(case when n.type::text like 'listing_%' then l.title else k.content end, 160), 'ref', n.id, 'actor', n.actor_id, 'post', p.id, 'listing', p.listing_id)
      into v_user, v_out from public.notifications n left join public.public_authors a on a.id = n.actor_id left join public.posts p on p.id = n.post_id left join public.listings l on l.id = p.listing_id
        left join public.stores s on s.id = l.store_id left join public.post_comments k on k.id = n.comment_id
      where n.id = p_id and n.read_at is null;
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $$;
commit;
notify pgrst, 'reload schema';
