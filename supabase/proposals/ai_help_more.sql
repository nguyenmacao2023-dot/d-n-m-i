-- Nút Viết hộ: từ 5 lên 15 lần một ngày mỗi người, vì xin viết gọn hơn, kỹ hơn cũng tính một lần. Trần chung cả web (200) giữ nguyên trong hàm viet-giup.
-- Chạy sau ai_help.sql. Hoàn tác: chạy lại phần thân của ai_help.sql với create or replace.
create or replace function public.use_ai_help() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('ai_help', 15, 86400);
end $$;
