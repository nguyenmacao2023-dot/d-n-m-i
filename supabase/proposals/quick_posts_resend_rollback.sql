-- Hoàn tác quick_posts_resend.sql: gửi lại lại tạo thêm một tin chờ như trước. Không mất dữ liệu.
begin;
drop trigger quick_posts_resent on public.quick_posts;
drop function private.skip_resent_quick_post();
commit;
