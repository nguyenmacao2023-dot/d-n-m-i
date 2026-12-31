-- Kiểm tra lừa đảo (#/kiem-tra-lua-dao): bà con báo một số điện thoại đã lừa mình, người khác tra số đó trước khi chuyển tiền.
-- Báo sai là hại người thật, nên:
--   1. Lời báo nằm ở hàng chờ; quản trị viên duyệt rồi mới được tính.
--   2. Cảnh báo công khai chỉ hiện khi có từ 3 TÀI KHOẢN KHÁC NHAU báo, đã được duyệt, trong 90 ngày gần nhất.
--   3. Công khai chỉ có con số và kiểu lừa. Lời mô tả và người báo chỉ quản trị viên thấy.
--   4. Chủ số gửi được "Số này là của tôi, báo sai"; quản trị viên gỡ được mọi lời báo của một số.
-- Số điện thoại KHÔNG lưu nguyên: chỉ lưu SHA-256 của (muối trong private.app_secret + số), như cách login_handle băm tên đăng nhập, và vài số cuối để quản trị viên phân biệt.
-- Lộ riêng bảng này thì không lộ danh sách số. Lộ cả database (cả muối) thì dò lại được, vì số điện thoại ít khả năng; đừng coi đây là mã hóa.
-- Tra cứu có giới hạn lượt, chống quét cả dải số: thành viên 30 lượt một giờ, khách 10 lượt một giờ theo địa chỉ mạng.
-- Chưa áp dụng ở đâu. Hoàn tác: scam_reports_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Bật giao diện: luaDao trong js/core/config.js.
begin;

insert into private.app_secret values ('scam_salt', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex')) on conflict (name) do nothing;

create table private.scam_reports (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  phone_hint text not null check (char_length(phone_hint) between 5 and 16), -- mã nước và ba số cuối, ví dụ "+853 •••821"
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('coc', 'phi-viec', 'giay-to', 'chuyen-khoan', 'hang', 'khac')),
  details text not null check (char_length(details) between 10 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  unique (phone_hash, user_id)); -- mỗi tài khoản báo một số một lần
create index scam_reports_user on private.scam_reports (user_id);
create index scam_reports_wait on private.scam_reports (status, created_at);
create index scam_reports_reviewer on private.scam_reports (reviewed_by) where reviewed_by is not null;

create table private.scam_disputes (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  phone_hint text not null check (char_length(phone_hint) between 5 and 16),
  user_id uuid not null references auth.users (id) on delete cascade,
  note text not null check (char_length(note) between 10 and 500),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  unique (phone_hash, user_id));
create index scam_disputes_user on private.scam_disputes (user_id);

alter table private.scam_reports enable row level security;
alter table private.scam_disputes enable row level security;
revoke all on private.scam_reports, private.scam_disputes from public, anon, authenticated;

-- Số đã chuẩn hóa: +853 và 8 số, +84 và 9 hay 10 số, +86 và 10 hay 11 số, +852 và 8 số. Bỏ khoảng trắng, chấm, gạch, ngoặc; dạng khác thì từ chối.
create function private.scam_phone(p_phone text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := regexp_replace(coalesce(p_phone, ''), '[\s.()\-]', '', 'g');
begin
  if v !~ '^\+(853[0-9]{8}|84[1-9][0-9]{8,9}|86[1-9][0-9]{9,10}|852[2-9][0-9]{7})$' then raise exception 'Số điện thoại không hợp lệ' using errcode = '22023'; end if;
  return v;
end $$;
create function private.scam_hash(p_phone text) returns text
language sql stable security definer set search_path = '' as $$
  select encode(sha256(convert_to((select value from private.app_secret where name = 'scam_salt') || p_phone, 'UTF8')), 'hex')
$$;
create function private.scam_hint(p_phone text) returns text
language sql immutable set search_path = '' as $$
  select substring(p_phone from '^\+(?:853|852|84|86)') || ' •••' || right(p_phone, 3)
$$;

-- Tra một số. Dưới ngưỡng thì trả về 0 và không kèm kiểu lừa nào, để một hai lời báo (kể cả đã duyệt) không bêu tên ai.
-- mine: chính người hỏi đã báo số này chưa (chỉ nói về lời báo của họ).
create function public.scam_check(p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_hash text := private.scam_hash(private.scam_phone(p_phone)); v_count int; v_kinds jsonb; v_ip text;
begin
  if v_me is not null then perform private.count_action('scam-check', 30, 3600);
  else
    v_ip := coalesce(nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''), '?');
    if not public.account_throttle('scam-check:' || md5(v_ip), 10, 3600) then raise exception 'Tra quá nhiều lượt' using errcode = 'PT429'; end if;
  end if;
  select count(distinct r.user_id) into v_count from private.scam_reports r where r.phone_hash = v_hash and r.status = 'approved' and r.created_at > now() - interval '90 days';
  if v_count >= 3 then
    select coalesce(jsonb_agg(k.kind order by k.n desc, k.kind), '[]') into v_kinds
    from (select r.kind, count(*) as n from private.scam_reports r where r.phone_hash = v_hash and r.status = 'approved' and r.created_at > now() - interval '90 days' group by r.kind) k;
  else v_count := 0; v_kinds := '[]';
  end if;
  return jsonb_build_object('count', v_count, 'kinds', v_kinds, 'days', 90,
    'mine', v_me is not null and exists (select 1 from private.scam_reports r where r.phone_hash = v_hash and r.user_id = v_me));
end $$;

-- Báo một số: phải đăng nhập, mỗi tài khoản một lần cho một số, tối đa 5 lời báo một ngày. Vào hàng chờ, chưa được tính.
create function public.scam_report(p_phone text, p_kind text, p_details text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_phone text; v_details text := btrim(coalesce(p_details, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v_phone := private.scam_phone(p_phone);
  if p_kind is null or p_kind not in ('coc', 'phi-viec', 'giay-to', 'chuyen-khoan', 'hang', 'khac') or char_length(v_details) not between 10 and 500
  then raise exception 'Lời báo không hợp lệ' using errcode = '22023'; end if;
  if exists (select 1 from private.scam_reports r where r.phone_hash = private.scam_hash(v_phone) and r.user_id = v_me)
  then raise exception 'Bạn đã báo số này rồi' using errcode = '23505'; end if;
  perform private.count_action('scam-report', 5, 86400);
  insert into private.scam_reports (phone_hash, phone_hint, user_id, kind, details) values (private.scam_hash(v_phone), private.scam_hint(v_phone), v_me, p_kind, v_details);
end $$;

-- "Số này là của tôi, báo sai": gửi về quản trị viên. Gửi lại cho cùng một số thì không thêm dòng.
create function public.scam_dispute(p_phone text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_phone text; v_note text := btrim(coalesce(p_note, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v_phone := private.scam_phone(p_phone);
  if char_length(v_note) not between 10 and 500 then raise exception 'Lời nhắn không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('scam-dispute', 3, 86400);
  insert into private.scam_disputes (phone_hash, phone_hint, user_id, note) values (private.scam_hash(v_phone), private.scam_hint(v_phone), v_me, v_note)
    on conflict (phone_hash, user_id) do nothing;
end $$;

-- Quản trị viên: lời báo đang chờ và đang được tính (để gỡ), cùng các khiếu nại báo sai còn mở. same: số tài khoản đã báo cùng số đó; approved: trong đó bao nhiêu đã duyệt.
create function public.scam_admin_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reports', (select coalesce(jsonb_agg(to_jsonb(x) order by x.status desc, x.created_at), '[]') from (
      select r.id, r.phone_hint, r.kind, r.details, r.status, r.created_at, r.user_id, p.display_name as reporter_name,
        (select count(*) from private.scam_reports s where s.phone_hash = r.phone_hash) as same,
        (select count(*) from private.scam_reports s where s.phone_hash = r.phone_hash and s.status = 'approved') as approved
      from private.scam_reports r left join public.profiles p on p.id = r.user_id
      where r.status in ('pending', 'approved') order by r.status desc, r.created_at limit 300) x),
    'disputes', (select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at), '[]') from (
      select d.id, d.phone_hint, d.note, d.created_at, d.user_id, p.display_name as sender_name,
        (select count(*) from private.scam_reports s where s.phone_hash = d.phone_hash and s.status = 'approved') as approved,
        (select count(*) from private.scam_reports s where s.phone_hash = d.phone_hash and s.status = 'pending') as pending
      from private.scam_disputes d left join public.profiles p on p.id = d.user_id
      where d.status = 'open' order by d.created_at limit 100) y));
end $$;

-- Duyệt, từ chối, hoặc gỡ một lời báo đã duyệt (đưa về "rejected").
create function public.scam_review(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  update private.scam_reports set status = case when p_approve then 'approved' else 'rejected' end, reviewed_at = now(), reviewed_by = auth.uid() where id = p_id;
  if not found then raise exception 'Không còn lời báo này' using errcode = 'P0002'; end if;
end $$;

-- Xử lý một khiếu nại báo sai. p_remove: gỡ mọi lời báo của số đó (cả đang chờ lẫn đã duyệt); không thì chỉ đóng khiếu nại.
create function public.scam_resolve(p_dispute uuid, p_remove boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_hash text;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  update private.scam_disputes set status = 'closed' where id = p_dispute returning phone_hash into v_hash;
  if v_hash is null then raise exception 'Không còn khiếu nại này' using errcode = 'P0002'; end if;
  if p_remove then update private.scam_reports set status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid() where phone_hash = v_hash and status <> 'rejected'; end if;
end $$;

revoke execute on function private.scam_phone(text), private.scam_hash(text), private.scam_hint(text) from public, anon, authenticated;
revoke execute on function public.scam_check(text), public.scam_report(text, text, text), public.scam_dispute(text, text), public.scam_admin_list(), public.scam_review(uuid, boolean), public.scam_resolve(uuid, boolean) from public, anon;
grant execute on function public.scam_check(text) to anon, authenticated;
grant execute on function public.scam_report(text, text, text), public.scam_dispute(text, text), public.scam_admin_list(), public.scam_review(uuid, boolean), public.scam_resolve(uuid, boolean) to authenticated;
commit;
