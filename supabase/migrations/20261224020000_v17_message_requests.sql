-- Chợ Tốt Macao V17: yêu cầu trò chuyện (tối đa 2 tin mở đầu trước khi người nhận chấp nhận), gửi video, tin thoại và vị trí.
-- Chạy SAU 20261224010000_v17_direct_chat.sql. Không xóa dữ liệu. Các cuộc trò chuyện đã có tin nhắn được coi là đã chấp nhận.
-- Giao diện cũ vẫn chạy được: tham số mới đều có giá trị mặc định, người nhận trả lời thì tự tính là chấp nhận.
begin;

-- ---------------------------------------------------------------- 1. Trạng thái giữa hai người. Theo CẶP NGƯỜI chứ không theo cuộc trò chuyện,
-- nên mở thêm cuộc mới qua tin đăng khác không có thêm lượt nhắn. Nằm ở schema private: trình duyệt không đọc hay ghi được.
create table private.chat_pairs (
  low uuid not null references auth.users(id) on delete cascade,
  high uuid not null references auth.users(id) on delete cascade,
  requester_id uuid not null,                       -- người nhắn trước
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  sent int not null default 0,                      -- số tin người nhắn trước đã gửi khi còn chờ
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (low, high),
  constraint pair_order check (low < high),
  constraint pair_requester check (requester_id in (low, high))
);
create index chat_pairs_high_idx on private.chat_pairs (high);
alter table private.chat_pairs enable row level security;
revoke all on private.chat_pairs from public, anon, authenticated;
insert into private.chat_pairs (low, high, requester_id, status, decided_at)
  select distinct on (least(buyer_id, seller_id), greatest(buyer_id, seller_id)) least(buyer_id, seller_id), greatest(buyer_id, seller_id), buyer_id, 'accepted', now()
  from public.conversations where last_message_at is not null;

-- ---------------------------------------------------------------- 2. Tin nhắn có video, tin thoại, vị trí
-- Vị trí: { name, address?, lat?, lng? }. Không nhận thêm trường lạ.
create function private.valid_place(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(p) = 'object' and p - array['name', 'address', 'lat', 'lng'] = '{}'::jsonb
    and jsonb_typeof(p->'name') = 'string' and char_length(btrim(p->>'name')) between 1 and 120
    and (not p ? 'address' or (jsonb_typeof(p->'address') = 'string' and char_length(p->>'address') <= 200))
    and p ? 'lat' = p ? 'lng'
    and (not p ? 'lat' or case when jsonb_typeof(p->'lat') = 'number' and jsonb_typeof(p->'lng') = 'number'
      then (p->>'lat')::numeric between -90 and 90 and (p->>'lng')::numeric between -180 and 180 else false end), false)
$$;
alter table public.messages
  add column media_path text,
  add column media_kind text,
  add column media_seconds int,
  add column place jsonb,
  add constraint message_media_own check (media_path ~ ('^' || sender_id::text || '/[A-Za-z0-9_-]+\.(mp4|webm|mov|m4a|ogg|mp3)$')),
  add constraint message_media_kind check ((media_path is null) = (media_kind is null) and (media_kind is null or (media_kind = 'video' and media_seconds between 0 and 61) or (media_kind = 'voice' and media_seconds between 0 and 121))),
  add constraint message_media_seconds check ((media_path is null) = (media_seconds is null)),
  add constraint message_place check (place is null or private.valid_place(place)),
  add constraint message_one_attachment check (num_nonnulls(image_path, media_path, place) <= 1),
  drop constraint message_length,
  add constraint message_length check (char_length(btrim(body)) <= 2000 and (num_nonnulls(image_path, media_path, place) > 0 or btrim(body) <> ''));
create unique index messages_media_idx on public.messages (media_path) where media_path is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('chat-media', 'chat-media', false, 20971520, array['video/mp4', 'video/webm', 'video/quicktime', 'audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg']) on conflict (id) do nothing;

-- ---------------------------------------------------------------- 3. Gửi tin
drop function public.send_message(uuid, text, uuid, text);
create function public.send_message(p_conversation uuid, p_body text, p_client_id uuid, p_image text default null, p_media text default null, p_kind text default null, p_seconds int default null, p_place jsonb default null)
  returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_me uuid := auth.uid(); v_other uuid; v_id uuid; v_at timestamptz; v_pair private.chat_pairs;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select case when c.buyer_id = v_me then c.seller_id else c.buyer_id end into v_other from public.conversations c
    where c.id = p_conversation and (c.buyer_id = v_me or (c.seller_id = v_me and (c.last_message_at is not null or c.seller_opened))); -- hai người cùng mở thì ai gửi trước cũng được
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  -- Gửi lại đúng tin đã lưu thì trả về tin cũ, không ghi thêm và không tính thêm lượt.
  select m.id, m.created_at into v_id, v_at from public.messages m where m.conversation_id = p_conversation and m.sender_id = v_me and m.client_id = p_client_id;
  if v_id is null then
    if private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
    if (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 minute') >= 20
      or (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 day') >= 1000 then
      raise exception 'Gửi quá nhanh' using errcode = 'PT429';
    end if;
    -- Hai người nhắn cho nhau cùng lúc: ai ghi trước là người nhắn trước, người kia thành ra trả lời, tức là chấp nhận.
    insert into private.chat_pairs (low, high, requester_id) values (least(v_me, v_other), greatest(v_me, v_other), v_me) on conflict do nothing;
    select * into v_pair from private.chat_pairs x where x.low = least(v_me, v_other) and x.high = greatest(v_me, v_other) for update;
    if v_pair.status <> 'accepted' then
      if v_pair.requester_id <> v_me then
        update private.chat_pairs x set status = 'accepted', decided_at = now() where x.low = v_pair.low and x.high = v_pair.high;
      else
        if v_pair.status = 'declined' then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if; -- không nói rõ là bị từ chối
        if v_pair.sent >= 2 then raise exception 'Đã gửi đủ 2 tin mở đầu' using errcode = 'CB003'; end if;
        if num_nonnulls(p_image, p_media, p_place) > 0 then raise exception 'Tin mở đầu chỉ gồm chữ' using errcode = 'CB004'; end if;
        update private.chat_pairs x set sent = x.sent + 1 where x.low = v_pair.low and x.high = v_pair.high;
      end if;
    end if;
    if p_image is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-images' and o.name = p_image)
      or p_media is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-media' and o.name = p_media) then
      raise exception 'Chưa có tệp này trong kho' using errcode = '22023';
    end if;
    -- clock_timestamp: thứ tự theo lúc ghi thật, kể cả khi phải chờ khóa.
    insert into public.messages (conversation_id, sender_id, body, client_id, image_path, media_path, media_kind, media_seconds, place, created_at)
      values (p_conversation, v_me, btrim(coalesce(p_body, '')), p_client_id, p_image, p_media, p_kind, p_seconds, p_place, clock_timestamp())
      returning messages.id, messages.created_at into v_id, v_at;
    update public.conversations c set last_message_at = v_at, updated_at = v_at where c.id = p_conversation;
    perform private.ping(v_other, 'message', p_conversation);
    perform private.ping(v_me, 'message', p_conversation); -- các máy khác của người gửi
  end if;
  return query select v_id, v_at;
end $$;

-- ---------------------------------------------------------------- 4. Chấp nhận hoặc từ chối. Chỉ người NHẬN yêu cầu gọi được.
create function public.respond_chat_request(p_conversation uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_other uuid; v_pair private.chat_pairs;
begin
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id) and last_message_at is not null;
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  select * into v_pair from private.chat_pairs where low = least(v_me, v_other) and high = greatest(v_me, v_other) for update;
  if v_pair.low is null or v_pair.requester_id = v_me then raise exception 'Chỉ người nhận mới trả lời được yêu cầu' using errcode = '42501'; end if;
  if v_pair.status = 'accepted' then
    if p_accept then return; end if;
    raise exception 'Hai bên đã trò chuyện, hãy dùng Chặn' using errcode = '22023';
  end if;
  if p_accept and private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  update private.chat_pairs set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now() where low = v_pair.low and high = v_pair.high;
  if p_accept then perform private.ping(v_other, 'message', p_conversation); end if; -- từ chối thì không báo cho người gửi
  perform private.ping(v_me, 'read', p_conversation);
end $$;

-- ---------------------------------------------------------------- 5. Mở cuộc trò chuyện: người đã bị từ chối không mở thêm được cuộc mới
create function private.is_declined(p_requester uuid, p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.chat_pairs where low = least(p_requester, p_other) and high = greatest(p_requester, p_other) and requester_id = p_requester and status = 'declined')
$$;
create or replace function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_owner uuid; v_title text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select id into v_id from public.conversations where listing_id = p_listing and buyer_id = v_me;
  if v_id is not null then return v_id; end if;
  select owner_id, title into v_owner, v_title from public.listings where id = p_listing and status = 'published' and not is_hidden;
  if v_owner is null then raise exception 'Tin không còn hiển thị' using errcode = 'P0002'; end if;
  if v_owner = v_me then raise exception 'Đây là tin của bạn' using errcode = '22023'; end if;
  if private.is_blocked(v_me, v_owner) or private.is_declined(v_me, v_owner) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0)); -- đếm và ghi không bị chen ngang
  if (select count(*) from public.conversations where buyer_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Mở quá nhiều cuộc trò chuyện' using errcode = 'PT429';
  end if;
  insert into public.conversations (listing_id, buyer_id, seller_id, listing_title) values (p_listing, v_me, v_owner, v_title)
    on conflict (listing_id, buyer_id, seller_id) do nothing returning id into v_id;
  if v_id is null then select id into v_id from public.conversations where listing_id = p_listing and buyer_id = v_me; end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------- 6. Hộp thư
-- state: new chưa nhắn; waiting mình đang chờ người kia; request người kia đang chờ mình; open trò chuyện bình thường; declined mình đã từ chối;
-- closed người kia không nhận tin (không nói rõ vì từ chối hay chặn). left_count: số tin mở đầu còn lại.
drop function public.my_conversations(uuid);
create function public.my_conversations(p_id uuid default null) returns table (id uuid, listing_id uuid, listing_title text, listing_image text, other_id uuid, other_name text,
  is_seller boolean, last_body text, last_mine boolean, last_message_at timestamptz, unread int, is_blocked boolean, state text, left_count int, last_kind text)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select c.*, me.id as me, case when me.id = c.buyer_id then c.seller_id else c.buyer_id end as other
    from (select auth.uid() as id) me join public.conversations c on me.id = c.buyer_id or (me.id = c.seller_id and (c.last_message_at is not null or c.seller_opened))
    where (p_id is null and c.last_message_at is not null) or c.id = p_id
  ), told as (
    select v.*, exists (select 1 from public.user_blocks b where b.blocker_id = v.me and b.blocked_id = v.other) as i_block, p.sent,
      case when exists (select 1 from public.user_blocks b where b.blocker_id = v.other and b.blocked_id = v.me) then 'closed'
        when p.low is null then 'new' when p.status = 'accepted' then 'open'
        when p.requester_id = v.me then case p.status when 'pending' then 'waiting' else 'closed' end
        when p.status = 'pending' then 'request' else 'declined' end as state
    from mine v left join private.chat_pairs p on p.low = least(v.me, v.other) and p.high = greatest(v.me, v.other)
  ), ranked as (
    -- Yêu cầu của người lạ không được đẩy các cuộc trò chuyện thật ra khỏi danh sách.
    select v.*, row_number() over (partition by v.state = 'request' order by v.last_message_at desc) as place_no from told v
    where p_id is not null or (v.state <> 'declined' and not (v.state = 'request' and v.i_block))
  )
  select c.id, l.id, c.listing_title, (select i.storage_path from public.listing_images i where i.listing_id = l.id order by i.sort_order limit 1),
    o.id, case when c.me = c.buyer_id then coalesce(s.name, o.display_name) else o.display_name end, c.me = c.seller_id,
    left(m.body, 200), m.sender_id = c.me, c.last_message_at,
    (select count(*)::int from public.messages u where u.conversation_id = c.id and u.sender_id <> c.me and u.read_at is null),
    c.i_block, c.state, case c.state when 'new' then 2 when 'waiting' then greatest(2 - c.sent, 0) end,
    case when m.image_path is not null then 'image' when m.place is not null then 'place' else m.media_kind end
  from ranked c
  join public.profiles o on o.id = c.other
  left join public.listings l on l.id = c.listing_id and ((l.status = 'published' and not l.is_hidden) or l.owner_id = c.me)
  left join public.stores s on s.id = l.store_id
  left join lateral (select x.body, x.sender_id, x.image_path, x.media_kind, x.place from public.messages x where x.conversation_id = c.id order by x.created_at desc, x.id desc limit 1) m on true
  where c.place_no <= 100
  order by c.last_message_at desc nulls last
$$;

-- Người mình đã từ chối hoặc chặn thì không còn làm sáng số tin chưa đọc.
create or replace function public.unread_messages() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.conversations c join public.messages m on m.conversation_id = c.id
  where auth.uid() in (c.buyer_id, c.seller_id) and m.sender_id <> auth.uid() and m.read_at is null
    and not private.is_declined(m.sender_id, auth.uid())
    and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.sender_id)
$$;

-- Xem một yêu cầu chưa chấp nhận thì người gửi chưa thấy "Đã xem".
create or replace function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_other uuid;
begin
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id);
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  if exists (select 1 from private.chat_pairs where low = least(v_me, v_other) and high = greatest(v_me, v_other) and requester_id = v_other and status <> 'accepted') then return; end if;
  update public.messages set read_at = now() where conversation_id = p_conversation and sender_id = v_other and read_at is null;
  if found then
    perform private.ping(v_other, 'read', p_conversation);
    perform private.ping(v_me, 'read', p_conversation);
  end if;
end $$;

-- ---------------------------------------------------------------- 7. Quản trị viên mở nội dung bị báo cáo, nay kèm video, tin thoại, vị trí
drop function public.admin_report_chat(uuid);
create function public.admin_report_chat(p_report uuid) returns table (sender_name text, body text, created_at timestamptz, image_path text, media_path text, media_kind text, media_seconds int, place jsonb)
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select * into r from public.reports x where x.id = p_report and x.target_type in ('conversation', 'message') and x.status in ('open', 'reviewing');
  if r.id is null then raise exception 'Không có báo cáo đang mở' using errcode = 'P0002'; end if;
  insert into private.chat_access_log (admin_id, report_id) values (auth.uid(), p_report);
  return query select z.display_name, z.body, z.created_at, z.image_path, z.media_path, z.media_kind, z.media_seconds, z.place from (
    select p.display_name, m.* from public.messages m join public.profiles p on p.id = m.sender_id
    where (r.target_type = 'message' and m.id = r.target_id) or (r.target_type = 'conversation' and m.conversation_id = r.target_id and m.created_at <= r.created_at)
    order by m.created_at desc, m.id desc limit 20) z order by z.created_at, z.id;
end $$;

-- ---------------------------------------------------------------- 8. Tệp video và tin thoại: cùng quy tắc với ảnh trong chat
create or replace function private.can_view_chat_image(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.messages m join public.conversations c on c.id = m.conversation_id where (m.image_path = p_name or m.media_path = p_name) and auth.uid() in (c.buyer_id, c.seller_id))
    or (private.is_admin() and exists (select 1 from public.messages m join public.reports r on r.status in ('open', 'reviewing')
        and ((r.target_type = 'message' and r.target_id = m.id) or (r.target_type = 'conversation' and r.target_id = m.conversation_id
          and m.id in (select y.id from public.messages y where y.conversation_id = m.conversation_id and y.created_at <= r.created_at order by y.created_at desc, y.id desc limit 20)))
      where (m.image_path = p_name or m.media_path = p_name) and exists (select 1 from private.chat_access_log l where l.report_id = r.id and l.admin_id = auth.uid())))
$$;
create or replace function private.chat_image_sent(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.messages where image_path = p_name or media_path = p_name) $$;
-- Mỗi người: tối đa 30 tệp mỗi giờ và 200 MB tổng cộng.
create function private.can_upload_chat_media() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0) < 209715200 and count(*) filter (where o.created_at > now() - interval '1 hour') < 30
  from storage.objects o where o.bucket_id = 'chat-media' and o.name collate "C" >= auth.uid()::text || '/' and o.name collate "C" < auth.uid()::text || '0'
$$;
create policy "chat media: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chat media: upload quota" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'chat-media' or (select private.can_upload_chat_media()));
create policy "chat media: participants read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and ((storage.foldername(name))[1] = auth.uid()::text or private.can_view_chat_image(name)));
create policy "chat media: discard unsent" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text and not private.chat_image_sent(name));

-- ---------------------------------------------------------------- 9. Thông báo đẩy: thêm loại nội dung, và cho biết đây là yêu cầu trò chuyện để không hiện nội dung của người lạ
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

-- ---------------------------------------------------------------- 10. Ai gọi được hàm nào
revoke execute on function public.send_message(uuid, text, uuid, text, text, text, int, jsonb), public.respond_chat_request(uuid, boolean), public.my_conversations(uuid), public.admin_report_chat(uuid),
  private.is_declined(uuid, uuid), private.can_upload_chat_media(), private.valid_place(jsonb) from public, anon, authenticated;
grant execute on function public.send_message(uuid, text, uuid, text, text, text, int, jsonb), public.respond_chat_request(uuid, boolean), public.my_conversations(uuid), public.admin_report_chat(uuid), private.can_upload_chat_media() to authenticated;

commit;
notify pgrst, 'reload schema';
