-- Trợ lý Sen trò chuyện: mỗi người 30 câu một ngày, cả ứng dụng 500 câu một ngày (trần tiền AI, kể cả khi có người tạo nhiều tài khoản).
-- Hàm sen gọi trước khi tốn tiền AI. Đổi trần thì sửa hai con số bên dưới.
create function public.use_sen() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('sen', 30, 86400);
  if not public.account_throttle('sen:all', 500, 86400) then raise exception 'Hết lượt hôm nay' using errcode = 'PT429'; end if;
end $$;
revoke execute on function public.use_sen() from public, anon;
grant execute on function public.use_sen() to authenticated;
