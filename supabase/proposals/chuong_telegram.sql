-- Chuông Telegram: ai nhắn tin cho một quản trị viên thì database báo cho Edge Function "bao-chu"; hàm đó gửi một tin vào Telegram của chủ chợ.
-- Đi cùng đường với thông báo đẩy (v17_push): chỉ gửi mã tin, nội dung do hàm đọc lại bằng bell_job. Chuông hỏng thì tin nhắn vẫn lưu bình thường.
-- Chỉ reo cho tin gửi tới tài khoản có vai trò admin. Tin thứ hai của cùng người trong vòng một phút thì không reo thêm. Cả ngày tối đa 300 lần reo.
-- Không thêm bảng nào, không lưu nội dung tin ở đâu khác. Cài hàm và đặt secrets: docs/CHUONG-TELEGRAM.md. Hoàn tác: chuong_telegram_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;
-- bell_key: để hàm bao-chu biết yêu cầu đến từ database này. bell_url: cùng dự án với hàm push, nên staging và Production tự đúng.
insert into private.app_secret values ('bell_key', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'));
insert into private.app_secret select 'bell_url', regexp_replace(value, '/push$', '/bao-chu') from private.app_secret where name = 'push_url';

create function private.bell_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_to uuid;
begin
  select case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end into v_to from public.conversations c where c.id = new.conversation_id;
  if exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then
    perform net.http_post(url := (select value from private.app_secret where name = 'bell_url'), body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-bell-key', (select value from private.app_secret where name = 'bell_key')), timeout_milliseconds := 10000);
  end if;
  return null;
exception when others then return null; -- chuông hỏng thì tin nhắn vẫn phải được lưu
end $$;
create trigger messages_bell after insert on public.messages for each row execute function private.bell_message();

-- Dành cho hàm bao-chu. Sai khóa: null. Không cần reo (tin đã đọc, người nhận không phải quản trị viên, vừa reo xong, hết lượt trong ngày): {"state": ...}.
-- Cần reo: {"state":"ring", name, text, kind, ref}. kind: text, image, voice, video, place. ref là mã cuộc trò chuyện, để nút trong Telegram mở đúng chỗ.
create function public.bell_job(p_key text, p_id uuid, p_all_day int default 300) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.messages; v_to uuid;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'bell_key') then return null; end if;
  select * into m from public.messages where id = p_id and read_at is null;
  if m.id is null then return jsonb_build_object('state', 'read'); end if;
  select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end into v_to from public.conversations c where c.id = m.conversation_id;
  if not exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then return jsonb_build_object('state', 'other'); end if;
  -- Vừa reo cho cuộc trò chuyện này chưa đầy một phút thì thôi: người ta hay gửi liền mấy tin ngắn.
  if exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at)
  then return jsonb_build_object('state', 'quiet'); end if;
  if not public.account_throttle('bell-ngay', least(greatest(p_all_day, 1), 5000), 86400) then return jsonb_build_object('state', 'limit'); end if;
  return jsonb_build_object('state', 'ring', 'ref', m.conversation_id, 'text', left(m.body, 600),
    'name', (select left(p.display_name, 60) from public.profiles p where p.id = m.sender_id),
    'kind', case when m.image_path is not null then 'image' when m.media_kind is not null then m.media_kind when m.place is not null then 'place' else 'text' end);
end $$;

revoke execute on function public.bell_job(text, uuid, int), private.bell_message() from public, anon, authenticated;
grant execute on function public.bell_job(text, uuid, int) to service_role;
commit;
