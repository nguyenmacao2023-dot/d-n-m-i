-- ĐỀ XUẤT, mới áp dụng ở CHỢ MACAO STAGING. Không chạy trên CHỢ MACAO khi chưa được duyệt; xem docs/GOI-THOAI.md.
-- Gọi thoại giữa hai người đã chấp nhận trò chuyện. Tiếng nói đi thẳng giữa hai máy (WebRTC, luôn mã hóa); database chỉ giữ trạng thái cuộc gọi và chuyển lời mời kết nối.
-- Chạy SAU 20261224030000_v17_places.sql. Thêm hai bảng riêng tư, một cột; thay hàm push_job để báo cuộc gọi đến. Không sửa dữ liệu cũ.
-- Hoàn tác: calls_rollback.sql.
begin;

-- ---------------------------------------------------------------- 1. Bảng. Ở schema private: trình duyệt không đọc hay ghi thẳng được.
create table private.calls (
  id uuid primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references public.profiles(id) on delete cascade,
  callee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended')),
  -- Lời mời và lời đáp kết nối có chứa địa chỉ mạng của hai máy: chỉ đưa cho người bên kia, và xóa ngay khi cuộc gọi kết thúc.
  offer text check (char_length(offer) <= 20000 and offer like 'v=0%'),
  answer text check (char_length(answer) <= 20000 and answer like 'v=0%'),
  created_at timestamptz not null default clock_timestamp(),
  answered_at timestamptz,
  ended_at timestamptz,
  seen_at timestamptz not null default clock_timestamp(), -- lần cuối một trong hai máy báo còn đang gọi
  constraint call_two_people check (caller_id <> callee_id),
  constraint call_clean_end check (status <> 'ended' or (offer is null and answer is null and ended_at is not null))
);
create index calls_live_idx on private.calls (status) where status <> 'ended';
create index calls_caller_idx on private.calls (caller_id, created_at desc);
create index calls_callee_idx on private.calls (callee_id, created_at desc);
create index calls_conversation_idx on private.calls (conversation_id);
create table private.call_off (user_id uuid primary key references public.profiles(id) on delete cascade); -- ai đã tắt nhận cuộc gọi
alter table private.calls enable row level security;
alter table private.call_off enable row level security;
revoke all on private.calls, private.call_off from public, anon, authenticated;

-- Mỗi cuộc gọi để lại một dòng trong khung chat: media_kind = 'call', media_seconds là số giây đã nói, 0 là chưa ai nghe.
-- call_id bắt buộc với loại này, và send_message không ghi cột đó, nên không ai tự tạo được dòng "đã gọi".
alter table public.messages
  add column call_id uuid unique,
  drop constraint message_media_kind,
  drop constraint message_media_seconds,
  drop constraint message_length,
  add constraint message_media_kind check ((media_path is null) = (media_kind is null or media_kind = 'call')
    and (media_kind is null or (media_kind = 'video' and media_seconds between 0 and 61) or (media_kind = 'voice' and media_seconds between 0 and 121) or (media_kind = 'call' and media_seconds between 0 and 86400))),
  add constraint message_media_seconds check ((media_kind is null) = (media_seconds is null)),
  add constraint message_call check ((media_kind is not distinct from 'call') = (call_id is not null) and (call_id is null or (body = '' and num_nonnulls(image_path, media_path, place) = 0))),
  add constraint message_length check (char_length(btrim(body)) <= 2000 and (num_nonnulls(image_path, media_path, place, call_id) > 0 or btrim(body) <> ''));

-- ---------------------------------------------------------------- 2. Việc nội bộ
create function private.ping_call(p_user uuid, p_call uuid, p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('conversation_id', p_conversation, 'call_id', p_call), 'call', 'user:' || p_user::text, true);
exception when others then null; -- báo tức thì hỏng thì hai máy vẫn tự hỏi lại
end $$;

-- Kết thúc và ghi vào khung chat. p_seen: người nhận đã biết (đã nghe hoặc tự từ chối) nên không tính là chưa đọc.
create function private.close_call(p_call uuid, p_seen boolean, p_at timestamptz default clock_timestamp()) returns void
language plpgsql security definer set search_path = '' as $$
declare k private.calls;
begin
  select * into k from private.calls where id = p_call and status <> 'ended' for update;
  if k.id is null then return; end if;
  update private.calls set status = 'ended', ended_at = p_at, offer = null, answer = null where id = k.id;
  insert into public.messages (conversation_id, sender_id, body, client_id, call_id, media_kind, media_seconds, read_at, created_at)
    values (k.conversation_id, k.caller_id, '', k.id, k.id, 'call', case when k.answered_at is null then 0 else least(86400, greatest(1, extract(epoch from p_at - k.answered_at)::int)) end, case when p_seen then now() end, clock_timestamp());
  update public.conversations set last_message_at = clock_timestamp(), updated_at = clock_timestamp() where id = k.conversation_id;
  perform private.ping_call(k.caller_id, k.id, k.conversation_id);
  perform private.ping_call(k.callee_id, k.id, k.conversation_id);
  perform private.ping(k.caller_id, 'message', k.conversation_id);
  perform private.ping(k.callee_id, 'message', k.conversation_id);
end $$;

-- Máy tắt ngang thì không ai báo kết thúc: reo quá 50 giây, máy gọi im lặng 20 giây khi còn đang reo, hoặc cả hai máy im lặng 90 giây khi đang nói, thì tự đóng.
create function private.sweep_calls() returns void
language plpgsql security definer set search_path = '' as $$
declare k record;
begin
  for k in select id, status, seen_at from private.calls where (status = 'ringing' and (created_at < now() - interval '50 seconds' or seen_at < now() - interval '20 seconds')) or (status = 'active' and seen_at < now() - interval '90 seconds') order by id for update skip locked loop
    perform private.close_call(k.id, k.status = 'active', case when k.status = 'active' then k.seen_at else clock_timestamp() end);
  end loop;
end $$;

-- ---------------------------------------------------------------- 3. Gọi, nghe, kết thúc. Người gọi luôn là auth.uid().
-- Trả về 'ringing' hoặc 'busy' (người kia đang có cuộc gọi khác; cuộc này được ghi là gọi nhỡ).
create function public.start_call(p_id uuid, p_conversation uuid, p_offer text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_other uuid; k private.calls;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id) and last_message_at is not null;
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform private.sweep_calls();
  -- Khóa cả hai người theo một thứ tự cố định: hai bên gọi nhau cùng lúc thì chỉ một cuộc được tạo.
  perform pg_advisory_xact_lock(hashtextextended('call:' || least(v_me, v_other)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('call:' || greatest(v_me, v_other)::text, 0));
  select * into k from private.calls where id = p_id;
  if k.id is not null then -- gửi lại sau khi mất mạng
    if k.caller_id <> v_me then raise exception 'Không phải cuộc gọi của bạn' using errcode = '42501'; end if;
    return k.status;
  end if;
  if private.is_blocked(v_me, v_other) or not exists (select 1 from private.chat_pairs where low = least(v_me, v_other) and high = greatest(v_me, v_other) and status = 'accepted') then
    raise exception 'Không gọi được cho người này' using errcode = 'CB001';
  end if;
  if exists (select 1 from private.call_off where user_id = v_other) then raise exception 'Người này không nhận cuộc gọi' using errcode = 'CB006'; end if;
  if exists (select 1 from private.calls where status <> 'ended' and v_me in (caller_id, callee_id)) then raise exception 'Bạn đang có cuộc gọi khác' using errcode = 'CB007'; end if;
  if (select count(*) from private.calls where caller_id = v_me and callee_id = v_other and answered_at is null and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Gọi quá nhiều lần' using errcode = 'PT429';
  end if;
  perform private.count_action('call', 30, 3600);
  insert into private.calls (id, conversation_id, caller_id, callee_id, offer) values (p_id, p_conversation, v_me, v_other, p_offer);
  if exists (select 1 from private.calls where status <> 'ended' and id <> p_id and v_other in (caller_id, callee_id)) then
    perform private.close_call(p_id, false);
    return 'busy';
  end if;
  perform private.ping_call(v_other, p_id, p_conversation);
  perform private.push_out(v_other, 'call', p_id);
  return 'ringing';
end $$;

-- Cuộc gọi đang reo cho tôi, kèm lời mời kết nối.
create function public.incoming_call() returns table (id uuid, conversation_id uuid, offer text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.sweep_calls();
  return query select k.id, k.conversation_id, k.offer from private.calls k where k.callee_id = auth.uid() and k.status = 'ringing' and not private.is_blocked(k.caller_id, k.callee_id) order by k.created_at desc limit 1;
end $$;

-- Hỏi trạng thái, đồng thời báo máy này còn đang gọi. Khi còn reo thì chỉ tính máy của người gọi. Lời đáp chỉ đưa cho người gọi.
create function public.call_state(p_id uuid) returns table (status text, answer text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.sweep_calls();
  update private.calls k set seen_at = clock_timestamp() where k.id = p_id and ((k.status = 'active' and k.callee_id = auth.uid()) or (k.status <> 'ended' and k.caller_id = auth.uid()));
  return query select k.status, case when k.caller_id = auth.uid() then k.answer end from private.calls k where k.id = p_id and auth.uid() in (k.caller_id, k.callee_id);
end $$;

-- true: máy này nghe. false: cuộc gọi đã hết, hoặc máy khác của tôi đã nghe trước.
create function public.answer_call(p_id uuid, p_answer text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare k private.calls;
begin
  select * into k from private.calls where id = p_id and callee_id = auth.uid() for update;
  if k.id is null then raise exception 'Không phải cuộc gọi của bạn' using errcode = '42501'; end if;
  if k.status = 'active' then return k.answer = p_answer; end if; -- gửi lại sau khi mất mạng
  if k.status = 'ended' or private.is_blocked(k.caller_id, k.callee_id) then return false; end if;
  if p_answer is null then raise exception 'Thiếu lời đáp' using errcode = '22023'; end if;
  update private.calls set status = 'active', answer = p_answer, answered_at = clock_timestamp(), seen_at = clock_timestamp() where id = p_id;
  perform private.ping_call(k.caller_id, p_id, k.conversation_id);
  perform private.ping_call(k.callee_id, p_id, k.conversation_id); -- máy khác của người nghe thôi reo
  return true;
end $$;

-- Hủy, từ chối hoặc gác máy. Người gọi hủy khi chưa ai nghe thì thành cuộc gọi nhỡ. Gọi lại nhiều lần không sao.
create function public.end_call(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare k private.calls;
begin
  select * into k from private.calls where id = p_id and auth.uid() in (caller_id, callee_id) for update;
  if k.id is null then raise exception 'Không phải cuộc gọi của bạn' using errcode = '42501'; end if;
  perform private.close_call(p_id, k.status = 'active' or k.callee_id = auth.uid());
end $$;

create function public.accepts_calls() returns boolean
language sql stable security definer set search_path = '' as $$ select auth.uid() is not null and not exists (select 1 from private.call_off where user_id = auth.uid()) $$;
create function public.set_accepts_calls(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_on then delete from private.call_off where user_id = auth.uid(); else insert into private.call_off values (auth.uid()) on conflict do nothing; end if;
end $$;

-- Chặn ai thì cuộc gọi đang có với người đó dừng ngay.
create function private.block_ends_call() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.close_call(k.id, true) from private.calls k where k.status <> 'ended' and (k.caller_id, k.callee_id) in ((new.blocker_id, new.blocked_id), (new.blocked_id, new.blocker_id));
  return null;
end $$;
create trigger block_ends_call after insert on public.user_blocks for each row execute function private.block_ends_call();

-- ---------------------------------------------------------------- 4. Thông báo đẩy. Giữ nguyên bản đang chạy, thêm một nhánh 'call'.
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
  elsif p_kind = 'call' then
    -- Chỉ báo khi chuông còn đang reo. Cùng nhãn với cuộc trò chuyện nên tin "Cuộc gọi nhỡ" đến sau sẽ thay chỗ.
    select k.callee_id, jsonb_build_object('type', 'call', 'name', a.display_name, 'ref', k.conversation_id)
      into v_user, v_out from private.calls k left join public.public_authors a on a.id = k.caller_id
      where k.id = p_id and k.status = 'ringing' and k.created_at > now() - interval '40 seconds';
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $$;

-- ---------------------------------------------------------------- 5. Ai gọi được hàm nào
revoke execute on function private.ping_call(uuid, uuid, uuid), private.close_call(uuid, boolean, timestamptz), private.sweep_calls(), private.block_ends_call(),
  public.start_call(uuid, uuid, text), public.incoming_call(), public.call_state(uuid), public.answer_call(uuid, text), public.end_call(uuid), public.accepts_calls(), public.set_accepts_calls(boolean) from public, anon, authenticated;
grant execute on function public.start_call(uuid, uuid, text), public.incoming_call(), public.call_state(uuid), public.answer_call(uuid, text), public.end_call(uuid), public.accepts_calls(), public.set_accepts_calls(boolean) to authenticated;

commit;
notify pgrst, 'reload schema';
