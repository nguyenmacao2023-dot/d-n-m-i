-- Bỏ trần 30 câu mỗi người và 500 câu cả ứng dụng của Sen (chủ dự án yêu cầu ngày 26/12/2026). Vẫn phải đăng nhập.
-- Đã chạy trên Production và staging ngày 26/12/2026. Tiền AI từ đây không còn trần trong ứng dụng: theo dõi số dư ở XAI247.
-- Muốn đặt trần lại: chạy lại phần thân hàm trong sen_chat.sql bằng "create or replace".
create or replace function public.use_sen() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
end $$;
