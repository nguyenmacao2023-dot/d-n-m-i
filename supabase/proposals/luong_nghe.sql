-- Lương thật của nghề mình (#/luong-nghe): người lao động báo ẩn danh mức lương của mình; web chỉ hiện KHOẢNG lương của một nghề khi đủ người báo.
-- Giữ kín từng bản báo:
--   1. Bảng nằm trong schema private, bật RLS, không có quy tắc nào mở, thu hồi mọi quyền: không ai đọc được từng dòng qua API, kể cả người đã đăng nhập.
--   2. Mỗi người chỉ ghi, sửa, xóa và xem lại bản CỦA MÌNH qua hàm (luong_bao, luong_xoa, luong_cua_toi).
--   3. Người khác chỉ có hàm luong_xem, trả số liệu GỘP của một nghề và tự áp ngưỡng: nhóm dưới 5 bản báo thì chỉ trả về còn thiếu mấy người, không kèm con số lương nào.
--   4. Khoảng lương và phí môi giới làm tròn tới 100 MOP, để thêm một người vào nhóm không làm lộ con số chính xác của người đó khi so hai lần hỏi.
--   5. Tỷ lệ bao ăn, bao ở, tăng ca trả đủ chỉ trả ra khi nhóm có từ 10 bản báo, và làm tròn tới 10%.
--   6. Không có cột chữ tự do nào: không tên người, không tên chủ, không tên công ty. Nghề và khu vực là danh sách cố định. Không hỏi quốc tịch: chưa dùng ở đâu thì không thu thập.
-- Chống báo bậy ở mức vừa phải: mỗi tài khoản một bản cho mỗi nghề; tài khoản tạo chưa đủ 24 giờ thì bản báo chưa được tính; bỏ 5% hai đầu khi tính khoảng; mỗi tài khoản ghi tối đa 10 lượt một ngày.
-- Chưa chống được: người lập nhiều tài khoản rồi chờ qua 24 giờ, và người báo sai nghề hay sai lương trong khoảng cho phép.
-- Xóa tài khoản thì bản báo mất theo (on delete cascade vào auth.users, như các bảng khác).
-- Chưa áp dụng ở đâu. Hoàn tác: luong_nghe_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Bật giao diện: luongNghe trong js/core/config.js.
begin;

create table private.luong_nghe (
  user_id uuid not null references auth.users (id) on delete cascade,
  job text not null check (job in ('phuc-vu', 'bep', 'don-phong', 'giup-viec', 'bao-ve', 'xay-dung', 'ban-hang', 'lam-dep', 'khac')),
  area text not null check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  pay int not null check (pay between 3000 and 60000), -- lương một tháng, MOP
  meals boolean not null,    -- có bao ăn
  housing boolean not null,  -- có bao ở
  overtime boolean not null, -- tăng ca có được trả đủ
  fee int check (fee between 0 and 150000), -- phí môi giới đã trả, MOP; không bắt buộc
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, job)); -- mỗi tài khoản một bản cho mỗi nghề
create index luong_nghe_job on private.luong_nghe (job, area);
alter table private.luong_nghe enable row level security;
revoke all on private.luong_nghe from public, anon, authenticated;

-- Báo hoặc sửa bản của mình cho một nghề. Giá trị ngoài danh sách hay ngoài khoảng thì từ chối, không tự sửa giùm.
create function public.luong_bao(p_job text, p_area text, p_pay int, p_meals boolean, p_housing boolean, p_overtime boolean, p_fee int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_job is null or p_job not in ('phuc-vu', 'bep', 'don-phong', 'giup-viec', 'bao-ve', 'xay-dung', 'ban-hang', 'lam-dep', 'khac')
    or p_area is null or p_area not in ('peninsula', 'taipa', 'cotai', 'coloane')
    or p_pay is null or p_pay not between 3000 and 60000
    or p_meals is null or p_housing is null or p_overtime is null
    or p_fee not between 0 and 150000
  then raise exception 'Bản báo lương không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('luong-bao', 10, 86400);
  insert into private.luong_nghe as l (user_id, job, area, pay, meals, housing, overtime, fee)
    values (v_me, p_job, p_area, p_pay, p_meals, p_housing, p_overtime, p_fee)
    on conflict (user_id, job) do update set area = excluded.area, pay = excluded.pay, meals = excluded.meals, housing = excluded.housing, overtime = excluded.overtime,
      fee = excluded.fee, updated_at = now();
end $$;

-- Xóa bản của mình cho một nghề. Không có bản nào thì báo rõ.
create function public.luong_xoa(p_job text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  delete from private.luong_nghe where user_id = v_me and job = p_job;
  if not found then raise exception 'Không còn bản báo này' using errcode = 'P0002'; end if;
end $$;

-- Các bản của chính mình, để sửa. counted: bản đã được tính vào số gộp chưa (tài khoản đủ 24 giờ).
create function public.luong_cua_toi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('job', l.job, 'area', l.area, 'pay', l.pay, 'meals', l.meals, 'housing', l.housing, 'overtime', l.overtime, 'fee', l.fee,
      'counted', not coalesce(u.created_at > now() - interval '24 hours', false)) order by l.job), '[]')
    from private.luong_nghe l join auth.users u on u.id = l.user_id where l.user_id = v_me);
end $$;

-- Số liệu gộp của một nghề, ở một khu (không ghi khu, hoặc khu đó chưa đủ 5 bản, thì tính cả Macao).
-- Dưới ngưỡng: chỉ { enough: false, job, need }. Đủ: số người báo, khoảng 25–75 và mức giữa (bỏ 5% hai đầu, làm tròn 100 MOP), tỷ lệ bao ăn, bao ở, tăng ca trả đủ,
-- khoảng phí môi giới (chỉ khi đủ 5 người có điền), và lương của chính người hỏi nếu họ đã báo nghề này.
-- Có giới hạn lượt hỏi, để không ai hỏi dồn dập mà dò: thành viên 120 lượt một giờ, khách 60 lượt một giờ theo địa chỉ mạng.
create function public.luong_xem(p_job text, p_area text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_ip text; v_n int; v_area text := p_area; v record;
begin
  if p_job is null or p_job not in ('phuc-vu', 'bep', 'don-phong', 'giup-viec', 'bao-ve', 'xay-dung', 'ban-hang', 'lam-dep', 'khac')
    or p_area not in ('peninsula', 'taipa', 'cotai', 'coloane')
  then raise exception 'Nghề hoặc khu vực không hợp lệ' using errcode = '22023'; end if;
  if v_me is not null then perform private.count_action('luong-xem', 120, 3600);
  else
    v_ip := coalesce(nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''), '?');
    if not public.account_throttle('luong-xem:' || md5(v_ip), 60, 3600) then raise exception 'Hỏi quá nhiều lượt' using errcode = 'PT429'; end if;
  end if;

  -- Bản được tính: đúng nghề, tài khoản đã đủ 24 giờ. Tài khoản không ghi ngày tạo thì coi là cũ.
  if v_area is not null then
    select count(*) into v_n from private.luong_nghe l join auth.users u on u.id = l.user_id
      where l.job = p_job and l.area = v_area and not coalesce(u.created_at > now() - interval '24 hours', false);
    if v_n < 5 then v_area := null; end if; -- khu chưa đủ người: lùi về cả Macao
  end if;
  with r as (
    select l.pay, l.meals, l.housing, l.overtime, l.fee from private.luong_nghe l join auth.users u on u.id = l.user_id
    where l.job = p_job and (v_area is null or l.area = v_area) and not coalesce(u.created_at > now() - interval '24 hours', false)),
  n as (select count(*)::int as n, count(fee)::int as fees from r),
  p as (select pay, row_number() over (order by pay) as rn from r),   -- bỏ 5% hai đầu (n / 20 là phép chia lấy phần nguyên)
  f as (select fee, row_number() over (order by fee) as rn from r where fee is not null)
  select n.n, n.fees,
    (select percentile_cont(0.25) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as low,
    (select percentile_cont(0.5) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as mid,
    (select percentile_cont(0.75) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as high,
    (select percentile_cont(0.25) within group (order by f.fee) from f where f.rn > n.fees / 20 and f.rn <= n.fees - n.fees / 20) as fee_low,
    (select percentile_cont(0.75) within group (order by f.fee) from f where f.rn > n.fees / 20 and f.rn <= n.fees - n.fees / 20) as fee_high,
    (select count(*) filter (where meals) from r) as meals, (select count(*) filter (where housing) from r) as housing, (select count(*) filter (where overtime) from r) as overtime
  into v from n;
  if v.n < 5 then return jsonb_build_object('enough', false, 'job', p_job, 'need', 5 - v.n); end if;
  return jsonb_build_object('enough', true, 'job', p_job, 'area', v_area, 'fallback', p_area is not null and v_area is null, 'count', v.n,
    'low', (round(v.low::numeric / 100) * 100)::int, 'mid', (round(v.mid::numeric / 100) * 100)::int, 'high', (round(v.high::numeric / 100) * 100)::int,
    -- Ba tỷ lệ chỉ trả ra khi nhóm có từ 10 bản, làm tròn tới 10%: ở nhóm nhỏ, tỷ lệ đổi theo từng người mới vào sẽ làm lộ câu trả lời của người đó.
    'meals', case when v.n >= 10 then (round(v.meals * 10.0 / v.n) * 10)::int end, 'housing', case when v.n >= 10 then (round(v.housing * 10.0 / v.n) * 10)::int end, 'overtime', case when v.n >= 10 then (round(v.overtime * 10.0 / v.n) * 10)::int end,
    'fee', case when v.fees >= 5 then jsonb_build_object('low', (round(v.fee_low::numeric / 100) * 100)::int, 'high', (round(v.fee_high::numeric / 100) * 100)::int, 'count', v.fees) end,
    'mine', (select l.pay from private.luong_nghe l where l.user_id = v_me and l.job = p_job));
end $$;

revoke execute on function public.luong_bao(text, text, int, boolean, boolean, boolean, int), public.luong_xoa(text), public.luong_cua_toi(), public.luong_xem(text, text) from public, anon;
grant execute on function public.luong_xem(text, text) to anon, authenticated;
grant execute on function public.luong_bao(text, text, int, boolean, boolean, boolean, int), public.luong_xoa(text), public.luong_cua_toi() to authenticated;
commit;
