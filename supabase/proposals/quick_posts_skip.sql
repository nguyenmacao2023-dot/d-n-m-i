-- Bot hỏi thêm mà người gửi không có gì để bổ sung: xóa câu hỏi, giữ nguyên bản AI đã viết. Không gọi AI. Chạy sau quick_posts_answer.sql.
create function public.skip_quick_question(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.quick_posts set draft = draft || '{"ask_message": "", "skipped": true}' where id = p_id and user_id = auth.uid() and draft is not null;
  if not found then raise exception 'Không tìm thấy' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.skip_quick_question(uuid) from public, anon;
grant execute on function public.skip_quick_question(uuid) to authenticated;
