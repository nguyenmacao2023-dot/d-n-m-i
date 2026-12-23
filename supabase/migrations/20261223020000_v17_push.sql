-- Thông báo đẩy. Database báo cho Edge Function "push"; hàm đó mã hóa rồi gửi tới máy người nhận. Không xóa dữ liệu.
-- Tin nhắn và thông báo vẫn được lưu bình thường kể cả khi phần đẩy hỏng.
begin;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net with schema extensions; end if;
end $$;

-- ---------------------------------------------------------------- 1. Máy đã bật thông báo
create table private.push_devices (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  lang text not null default 'vi',
  saved_at timestamptz not null default now(),
  -- Máy chủ sẽ gửi yêu cầu tới địa chỉ này, nên chỉ nhận dịch vụ đẩy của các trình duyệt.
  constraint push_endpoint_known check (char_length(endpoint) <= 1000 and endpoint ~ '^https://((fcm|android)\.googleapis\.com|[a-z0-9-]+\.google\.com/fcm|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  constraint push_keys_form check (p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth ~ '^[A-Za-z0-9_-]{22}$'),
  constraint push_lang_known check (lang in ('vi', 'zh-CN', 'en'))
);
create index push_devices_user_idx on private.push_devices (user_id, saved_at desc);
alter table private.push_devices enable row level security;
revoke all on private.push_devices from public, anon, authenticated;

-- push_key: để Edge Function biết yêu cầu đến từ database này. Cặp khóa ký do Edge Function tạo ở lần chạy đầu, lưu ở dòng push_vapid.
insert into private.app_secret values
  ('push_key', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex')),
  ('push_url', 'https://oblkqkabncxrkmldsckv.supabase.co/functions/v1/push');

create function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  -- Mỗi trình duyệt có một địa chỉ. Người khác đăng nhập trên máy đó thì máy chuyển sang người mới.
  insert into private.push_devices as d (endpoint, user_id, p256dh, auth, lang) values (p_endpoint, v_me, p_p256dh, p_auth, p_lang)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, saved_at = now();
  delete from private.push_devices where endpoint in (select x.endpoint from private.push_devices x where x.user_id = v_me order by x.saved_at desc, x.endpoint = p_endpoint desc offset 10);
end $$;
create function public.remove_push_device(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from private.push_devices where endpoint = p_endpoint and user_id = auth.uid() $$;

-- ---------------------------------------------------------------- 2. Báo cho Edge Function
-- Chỉ gửi loại và mã; nội dung do Edge Function đọc lại. pg_net gửi sau khi giao dịch đã lưu xong.
create function private.push_out(p_user uuid, p_kind text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.push_devices where user_id = p_user) then
    perform net.http_post(url := (select value from private.app_secret where name = 'push_url'), body := jsonb_build_object('kind', p_kind, 'id', p_id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')), timeout_milliseconds := 10000);
  end if;
exception when others then null; -- đẩy hỏng thì tin nhắn vẫn phải được lưu
end $$;

create function private.push_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push_out((select case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end from public.conversations c where c.id = new.conversation_id), 'message', new.id);
  return null;
end $$;
create trigger messages_push after insert on public.messages for each row execute function private.push_message();

create function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push_out(new.recipient_id, 'notification', new.id);
  return null;
end $$;
-- Lượt thích chỉ hiện trong ứng dụng, để điện thoại không reo liên tục.
create trigger notifications_push after insert on public.notifications for each row when (new.type::text <> 'like') execute function private.push_notification();

-- Người dùng tự gửi thử tới các máy của mình. false: chưa có máy nào bật.
create function public.test_push() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('push-test:' || v_me::text, 10, 3600) then raise exception 'Gửi thử quá nhiều' using errcode = 'PT429'; end if;
  perform private.push_out(v_me, 'test', v_me);
  return exists (select 1 from private.push_devices where user_id = v_me);
end $$;

-- ---------------------------------------------------------------- 3. Dành cho Edge Function
-- Sai khóa thì trả về null. Tin đã được đọc thì không còn máy nào cần báo.
create function public.push_job(p_key text, p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid; v_out jsonb;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'push_key') then return null; end if;
  if p_kind = 'message' then
    select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end,
        jsonb_build_object('type', 'message', 'name', a.display_name, 'text', left(m.body, 160), 'ref', c.id,
          -- Vừa báo cho cuộc trò chuyện này chưa đầy một phút thì không rung thêm.
          'quiet', exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at))
      into v_user, v_out from public.messages m join public.conversations c on c.id = m.conversation_id left join public.public_authors a on a.id = m.sender_id
      where m.id = p_id and m.read_at is null;
  elsif p_kind = 'notification' then
    select n.recipient_id, jsonb_build_object('type', n.type, 'name', a.display_name, 'text', left(k.content, 160), 'ref', n.id, 'actor', n.actor_id, 'post', p.id, 'listing', p.listing_id)
      into v_user, v_out from public.notifications n left join public.public_authors a on a.id = n.actor_id left join public.posts p on p.id = n.post_id left join public.post_comments k on k.id = n.comment_id
      where n.id = p_id and n.read_at is null;
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $$;
create function public.push_drop(p_endpoints text[]) returns void
language sql security definer set search_path = '' as $$ delete from private.push_devices where endpoint = any (p_endpoints) $$;
-- Cặp khóa ký: trả về cặp đang dùng. Chưa có thì nhận cặp mới gửi vào; hai máy chủ cùng tạo thì cặp tới trước được giữ.
create function public.push_vapid(p_new text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if p_new is not null then insert into private.app_secret values ('push_vapid', p_new) on conflict (name) do nothing; end if;
  return (select value from private.app_secret where name = 'push_vapid');
end $$;

-- ---------------------------------------------------------------- 4. Ai gọi được hàm nào
revoke execute on function public.save_push_device(text, text, text, text), public.remove_push_device(text), public.test_push(), public.push_job(text, text, uuid), public.push_drop(text[]), public.push_vapid(text),
  private.push_out(uuid, text, uuid), private.push_message(), private.push_notification() from public, anon, authenticated;
grant execute on function public.save_push_device(text, text, text, text), public.remove_push_device(text), public.test_push() to authenticated;
grant execute on function public.push_job(text, text, uuid), public.push_drop(text[]), public.push_vapid(text) to service_role;

commit;
