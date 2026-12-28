-- Giọng nói của Sen (api/giong): đếm số chữ đã đọc trong ngày, để không dùng quá hạn mức miễn phí của Vercel. Quá mức thì Vercel khóa mọi hàm của web tới 30 ngày.
-- Cả chợ 4.000 chữ cái một ngày (khoảng 8 phút tiếng, 5 phút máy chạy; cả tháng chưa tới 3 trong 4 giờ miễn phí), mỗi người 2.500. Hết lượt thì Sen đọc bằng giọng có sẵn của điện thoại.
-- Chỉ lưu ngày, ai, bao nhiêu chữ; không lưu câu nói. Hoàn tác: voice_limit_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;

create table private.voice_use (day date not null, user_id uuid not null references auth.users (id) on delete cascade, chars int not null check (chars >= 0), primary key (day, user_id));
revoke all on private.voice_use from public, anon, authenticated;

create function public.use_voice(p_chars int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_day date := (now() at time zone 'Asia/Macau')::date;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_chars is null or p_chars not between 1 and 300 then raise exception 'Câu không hợp lệ' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('voice_use', 0)); -- hai câu cùng lúc không lách qua mức chung
  if (select coalesce(sum(chars), 0) from private.voice_use where day = v_day) + p_chars > 4000
    or (select coalesce(sum(chars), 0) from private.voice_use where day = v_day and user_id = v_me) + p_chars > 2500
  then raise exception 'Hết lượt đọc hôm nay' using errcode = 'PT429'; end if;
  insert into private.voice_use as u (day, user_id, chars) values (v_day, v_me, p_chars) on conflict (day, user_id) do update set chars = u.chars + excluded.chars;
  delete from private.voice_use where day < v_day - 31;
end $$;
revoke execute on function public.use_voice(int) from public, anon;
grant execute on function public.use_voice(int) to authenticated;
commit;
