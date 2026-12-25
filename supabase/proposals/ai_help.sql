-- Nút "Viết giúp mình": mỗi người 5 lần một ngày. Hàm viet-giup gọi trước khi tốn tiền AI.
create function public.use_ai_help() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('ai_help', 5, 86400);
end $$;
revoke execute on function public.use_ai_help() from public, anon;
grant execute on function public.use_ai_help() to authenticated;
