-- Chợ Tốt Macao V17: chat giữa người mua và người bán, chặn, báo cáo chat, siết quyền của khách.
-- Chạy SAU 20261222200000_v17_accounts.sql. Dùng lại bảng conversations và messages có sẵn (đang trống). Không xóa dữ liệu.
begin;

-- ---------------------------------------------------------------- 1. Bảng
alter table public.conversations
  add column listing_title text not null default '',  -- giữ tên tin để còn đọc được khi tin đã xóa
  add column last_message_at timestamptz;
-- Mỗi người mua chỉ có một cuộc trò chuyện với người bán cho mỗi tin, bấm bao nhiêu lần cũng vậy.
create unique index conversations_one_per_listing on public.conversations (listing_id, buyer_id, seller_id);
create index conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc);

alter table public.messages
  add column client_id uuid not null,                 -- mã do máy người gửi tạo, gửi lại sau khi mất mạng không bị lặp
  add constraint message_length check (char_length(btrim(body)) between 1 and 2000);
create unique index messages_client_idx on public.messages (conversation_id, sender_id, client_id);
create index messages_thread_idx on public.messages (conversation_id, created_at desc, id desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);
create index messages_unread_idx on public.messages (conversation_id) where read_at is null;

create table public.user_blocks (
  blocker_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint no_self_block check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- Mỗi lần quản trị viên mở đoạn chat bị báo cáo đều để lại dấu vết.
create table private.chat_access_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null, report_id uuid not null, created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- 2. Quyền. Đọc: chỉ người trong cuộc. Ghi: chỉ qua các hàm ở mục 3.
alter table public.user_blocks enable row level security;
alter table private.chat_access_log enable row level security;
revoke all on public.conversations, public.messages, public.user_blocks, private.chat_access_log from public, anon, authenticated;
drop policy "buyer starts conversation" on public.conversations;
drop policy "participants send messages" on public.messages;
drop policy "participants read conversations" on public.conversations;
drop policy "participants read messages" on public.messages;
-- Người bán chưa thấy gì cho đến khi có tin nhắn đầu tiên.
create policy "participants read conversations" on public.conversations for select to authenticated
  using (buyer_id = (select auth.uid()) or (seller_id = (select auth.uid()) and last_message_at is not null));
create policy "participants read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)));
create policy "read own blocks" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "block as self" on public.user_blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "unblock own" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));
grant select on public.conversations, public.messages to authenticated;
grant select, insert (blocker_id, blocked_id), delete on public.user_blocks to authenticated;

-- Khách chỉ cần đọc. RLS vốn đã chặn khách ghi; bỏ luôn quyền ghi thừa mà Supabase cấp mặc định để có hai lớp khóa.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
revoke select on public.favorites, public.store_follows from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- ---------------------------------------------------------------- 3. Hàm chat. Người gửi luôn là auth.uid(), không nhận từ trình duyệt.
create function private.is_blocked(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where (blocker_id, blocked_id) in ((p_a, p_b), (p_b, p_a)))
$$;

-- Báo cho máy của một người biết có thay đổi. Chỉ gửi mã cuộc trò chuyện, không gửi nội dung; máy nhận tự tải lại qua RLS.
create function private.ping(p_user uuid, p_event text, p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('conversation_id', p_conversation), p_event, 'user:' || p_user::text, true);
exception when others then null; -- báo tức thì hỏng thì tin nhắn vẫn phải được lưu, máy nhận tự hỏi lại định kỳ
end $$;

create function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_owner uuid; v_title text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select id into v_id from public.conversations where listing_id = p_listing and buyer_id = v_me;
  if v_id is not null then return v_id; end if;
  select owner_id, title into v_owner, v_title from public.listings where id = p_listing and status = 'published' and not is_hidden;
  if v_owner is null then raise exception 'Tin không còn hiển thị' using errcode = 'P0002'; end if;
  if v_owner = v_me then raise exception 'Đây là tin của bạn' using errcode = '22023'; end if;
  if private.is_blocked(v_me, v_owner) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0)); -- đếm và ghi không bị chen ngang
  if (select count(*) from public.conversations where buyer_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Mở quá nhiều cuộc trò chuyện' using errcode = 'PT429';
  end if;
  insert into public.conversations (listing_id, buyer_id, seller_id, listing_title) values (p_listing, v_me, v_owner, v_title)
    on conflict (listing_id, buyer_id, seller_id) do nothing returning id into v_id;
  if v_id is null then select id into v_id from public.conversations where listing_id = p_listing and buyer_id = v_me; end if;
  return v_id;
end $$;

create function public.send_message(p_conversation uuid, p_body text, p_client_id uuid) returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_me uuid := auth.uid(); v_other uuid; v_id uuid; v_at timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select case when c.buyer_id = v_me then c.seller_id else c.buyer_id end into v_other from public.conversations c
    where c.id = p_conversation and (c.buyer_id = v_me or (c.seller_id = v_me and c.last_message_at is not null));
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  -- Gửi lại đúng tin đã lưu thì trả về tin cũ, không ghi thêm.
  select m.id, m.created_at into v_id, v_at from public.messages m where m.conversation_id = p_conversation and m.sender_id = v_me and m.client_id = p_client_id;
  if v_id is null then
    if private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
    if (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 minute') >= 20
      or (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 day') >= 1000 then
      raise exception 'Gửi quá nhanh' using errcode = 'PT429';
    end if;
    -- clock_timestamp: thứ tự theo lúc ghi thật, kể cả khi phải chờ khóa.
    insert into public.messages (conversation_id, sender_id, body, client_id, created_at) values (p_conversation, v_me, btrim(p_body), p_client_id, clock_timestamp())
      returning messages.id, messages.created_at into v_id, v_at;
    update public.conversations c set last_message_at = v_at, updated_at = v_at where c.id = p_conversation;
    perform private.ping(v_other, 'message', p_conversation);
    perform private.ping(v_me, 'message', p_conversation); -- các máy khác của người gửi
  end if;
  return query select v_id, v_at;
end $$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_other uuid;
begin
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id);
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  update public.messages set read_at = now() where conversation_id = p_conversation and sender_id = v_other and read_at is null;
  if found then
    perform private.ping(v_other, 'read', p_conversation);
    perform private.ping(v_me, 'read', p_conversation);
  end if;
end $$;

-- Hộp thư của người gọi, hoặc một cuộc trò chuyện khi có p_id. Tin đã ẩn hay gỡ thì chỉ còn tên, không còn ảnh và liên kết.
create function public.my_conversations(p_id uuid default null) returns table (id uuid, listing_id uuid, listing_title text, listing_image text, other_id uuid, other_name text,
  is_seller boolean, last_body text, last_mine boolean, last_message_at timestamptz, unread int, is_blocked boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, l.id, c.listing_title, (select i.storage_path from public.listing_images i where i.listing_id = l.id order by i.sort_order limit 1),
    o.id, case when me.id = c.buyer_id then coalesce(s.name, o.display_name) else o.display_name end, me.id = c.seller_id,
    left(m.body, 200), m.sender_id = me.id, c.last_message_at,
    (select count(*)::int from public.messages u where u.conversation_id = c.id and u.sender_id <> me.id and u.read_at is null),
    exists (select 1 from public.user_blocks b where b.blocker_id = me.id and b.blocked_id = o.id)
  from (select auth.uid() as id) me
  join public.conversations c on me.id = c.buyer_id or (me.id = c.seller_id and c.last_message_at is not null)
  join public.profiles o on o.id = case when me.id = c.buyer_id then c.seller_id else c.buyer_id end
  left join public.listings l on l.id = c.listing_id and ((l.status = 'published' and not l.is_hidden) or l.owner_id = me.id)
  left join public.stores s on s.id = l.store_id
  left join lateral (select x.body, x.sender_id from public.messages x where x.conversation_id = c.id order by x.created_at desc, x.id desc limit 1) m on true
  where (p_id is null and c.last_message_at is not null) or c.id = p_id
  order by c.last_message_at desc nulls last limit 100
$$;

create function public.unread_messages() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.conversations c join public.messages m on m.conversation_id = c.id
  where auth.uid() in (c.buyer_id, c.seller_id) and m.sender_id <> auth.uid() and m.read_at is null
$$;

-- ---------------------------------------------------------------- 4. Kênh báo tức thì: mỗi người chỉ nghe được kênh của mình, không ai tự phát được.
create policy "listen to own channel" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'user:' || (select auth.uid())::text);

-- ---------------------------------------------------------------- 5. Báo cáo chat
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('post', 'comment', 'profile', 'listing', 'store', 'conversation', 'message'));

create or replace function private.check_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  case new.target_type
    when 'post' then select author_id into v_owner from public.posts where id = new.target_id and private.can_view_post(id);
    when 'comment' then select author_id into v_owner from public.post_comments where id = new.target_id and status = 'published' and private.can_view_post(post_id);
    when 'profile' then select id into v_owner from public.profiles where id = new.target_id;
    when 'listing' then select owner_id into v_owner from public.listings where id = new.target_id and status = 'published' and not is_hidden; new.listing_id := new.target_id;
    when 'store' then select owner_id into v_owner from public.stores where id = new.target_id; new.store_id := new.target_id;
    -- Chat: chỉ người trong cuộc báo cáo được, và chỉ khi đã có tin của người kia.
    when 'conversation' then select m.sender_id into v_owner from public.conversations c join public.messages m on m.conversation_id = c.id
      where c.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id) and m.sender_id <> new.reporter_id limit 1;
    when 'message' then select m.sender_id into v_owner from public.messages m join public.conversations c on c.id = m.conversation_id
      where m.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id);
    else null;
  end case;
  if v_owner is null then raise exception 'Không tìm thấy nội dung cần báo cáo' using errcode = '23514'; end if;
  if v_owner = new.reporter_id then raise exception 'Không thể tự báo cáo nội dung của mình' using errcode = '23514'; end if;
  if new.reason = 'other' and coalesce(btrim(new.details), '') = '' then raise exception 'Hãy ghi rõ lý do' using errcode = '23514'; end if;
  return new;
end $$;

-- Quản trị viên không có quyền đọc bảng messages. Báo cáo một tin thì chỉ thấy tin đó; báo cáo cả cuộc trò chuyện thì mở bằng admin_report_chat.
create or replace function public.admin_reports(p_open boolean default true) returns table (id uuid, target_type text, target_id uuid, reason text, details text, status text, created_at timestamptz,
  reporter_name text, owner_id uuid, owner_name text, content text, is_hidden boolean, post_id uuid, listing_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query
    select r.id, r.target_type::text, r.target_id, r.reason::text, r.details, r.status::text, r.created_at, w.display_name, x.owner_id, o.display_name, left(x.content, 200), x.is_hidden, x.post_id, x.listing_id
    from public.reports r
    left join public.profiles w on w.id = r.reporter_id
    left join lateral (
      select l.owner_id, l.title as content, l.is_hidden, null::uuid as post_id, l.id as listing_id from public.listings l where r.target_type = 'listing' and l.id = r.target_id
      union all select p.author_id, p.content, p.status = 'hidden', p.id, p.listing_id from public.posts p where r.target_type = 'post' and p.id = r.target_id
      union all select c.author_id, c.content, c.status = 'hidden', c.post_id, cp.listing_id from public.post_comments c join public.posts cp on cp.id = c.post_id where r.target_type = 'comment' and c.id = r.target_id
      union all select f.id, f.display_name, null, null, null from public.profiles f where r.target_type = 'profile' and f.id = r.target_id
      union all select m.sender_id, m.body, null, null, null from public.messages m where r.target_type = 'message' and m.id = r.target_id
      union all select case when v.buyer_id = r.reporter_id then v.seller_id else v.buyer_id end, v.listing_title, null, null, null from public.conversations v where r.target_type = 'conversation' and v.id = r.target_id
    ) x on true
    left join public.profiles o on o.id = x.owner_id
    where (r.status in ('open', 'reviewing')) = p_open order by r.created_at desc limit 100;
end $$;

-- Chỉ 20 tin cuối trước lúc báo cáo, chỉ khi báo cáo còn mở, và có ghi nhật ký.
create function public.admin_report_chat(p_report uuid) returns table (sender_name text, body text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_chat uuid; v_at timestamptz;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select r.target_id, r.created_at into v_chat, v_at from public.reports r where r.id = p_report and r.target_type = 'conversation' and r.status in ('open', 'reviewing');
  if v_chat is null then raise exception 'Không có báo cáo đang mở' using errcode = 'P0002'; end if;
  insert into private.chat_access_log (admin_id, report_id) values (auth.uid(), p_report);
  return query select z.display_name, z.body, z.created_at from (
    select p.display_name, m.body, m.created_at, m.id from public.messages m join public.profiles p on p.id = m.sender_id
    where m.conversation_id = v_chat and m.created_at <= v_at order by m.created_at desc, m.id desc limit 20) z order by z.created_at, z.id;
end $$;

-- ---------------------------------------------------------------- 6. Ai gọi được hàm nào
revoke execute on function private.is_blocked(uuid, uuid), private.ping(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function public.start_conversation(uuid), public.send_message(uuid, text, uuid), public.mark_conversation_read(uuid), public.my_conversations(uuid), public.unread_messages(), public.admin_report_chat(uuid)
  from public, anon, authenticated;
grant execute on function public.start_conversation(uuid), public.send_message(uuid, text, uuid), public.mark_conversation_read(uuid), public.my_conversations(uuid), public.unread_messages(), public.admin_report_chat(uuid) to authenticated;

commit;
