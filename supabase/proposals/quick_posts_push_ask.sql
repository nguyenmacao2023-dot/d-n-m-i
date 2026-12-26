-- Bot cần hỏi thêm thì báo điện thoại người gửi; người gửi trả lời và bot viết lại xong thì báo quản trị viên.
-- Chạy sau quick_posts_push.sql và quick_posts_answer.sql. Cài hàm push bản có loại quick_ask trước, chạy tệp này sau.
begin;
create function private.push_quick_draft() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.draft is null or (tg_op = 'UPDATE' and old.draft is not null) then return null; end if;
  if new.user_id is not null and coalesce(new.draft->>'ask_message', '') <> '' and new.draft->>'verdict' in ('ask', 'ready') then
    perform private.push_out(new.user_id, 'quick_ask', new.id);
  end if;
  if new.answered_at is not null then
    perform private.push_out(r.user_id, 'quick', r.user_id) from public.user_roles r where r.role = 'admin' and r.user_id is distinct from new.user_id;
  end if;
  return null;
end $$;
revoke execute on function private.push_quick_draft() from public, anon, authenticated;
create trigger quick_posts_push_draft after insert or update of draft on public.quick_posts for each row execute function private.push_quick_draft();

-- Chỉ thêm nhánh 'quick_ask', các nhánh khác giữ nguyên.
create or replace function public.push_job(p_key text, p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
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
  elsif p_kind = 'call' then
    -- Chỉ báo khi chuông còn đang reo. Cùng nhãn với cuộc trò chuyện nên tin "Cuộc gọi nhỡ" đến sau sẽ thay chỗ.
    select k.callee_id, jsonb_build_object('type', 'call', 'name', a.display_name, 'ref', k.conversation_id)
      into v_user, v_out from private.calls k left join public.public_authors a on a.id = k.caller_id
      where k.id = p_id and k.status = 'ringing' and k.created_at > now() - interval '40 seconds';
  elsif p_kind = 'quick' then
    -- p_id là quản trị viên. Chỉ gửi số tin đang chờ, không gửi nội dung. Trong 5 phút có thêm tin thì chỉ đổi con số, không reo lại.
    select p_id, jsonb_build_object('type', 'quick_waiting', 'name', count(*)::text, 'quiet', count(*) filter (where q.created_at > now() - interval '5 minutes') > 1)
      into v_user, v_out from public.quick_posts q
      where exists (select 1 from public.user_roles r where r.user_id = p_id and r.role = 'admin') having count(*) > 0;
  elsif p_kind = 'quick_ask' then
    -- p_id là tin chờ. Báo người gửi, chỉ kèm tiêu đề bản viết của chính họ.
    select q.user_id, jsonb_build_object('type', 'quick_ask', 'text', left(q.draft->>'title', 120), 'ref', q.id)
      into v_user, v_out from public.quick_posts q where q.id = p_id and coalesce(q.draft->>'ask_message', '') <> '';
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $function$;
commit;
