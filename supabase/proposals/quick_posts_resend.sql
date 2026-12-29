-- Đăng nhanh: gửi lại sau khi mất câu trả lời không tạo thêm tin chờ trùng. CHƯA áp dụng ở đâu. Chạy sau quick_posts_account.sql.
-- Hoàn tác: quick_posts_resend_rollback.sql. Kiểm thử: quick_posts_resend_test.sql.
-- Cùng người, nội dung và ảnh y hệt trong 10 phút thì bỏ lần sau, hàm gửi vẫn báo đã nhận. Đặt ở trigger để không phải thay
-- submit_quick_post, submit_quick_post_at và bản web không phải đổi gì. Người đã hết lượt trong ngày vẫn bị báo "gửi quá nhiều".
-- Tin AI đã kịp tách thành nhiều phần thì không nhận ra được nữa.
begin;

create function private.skip_resent_quick_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Chỉ lần gửi mới (giờ của giao dịch này, chưa có bản viết): các phần do split_quick_post thêm thì giữ hết.
  if new.draft is null and new.created_at = now() and exists (select 1 from public.quick_posts q
      where q.user_id is not distinct from new.user_id and q.created_at > now() - interval '10 minutes'
        and q.body = new.body and q.phone = new.phone and q.seller = new.seller and q.source = new.source
        and q.images = new.images and q.shots = new.shots) then
    return null;
  end if;
  return new;
end $$;
revoke all on function private.skip_resent_quick_post() from public, anon, authenticated;
create trigger quick_posts_resent before insert on public.quick_posts for each row execute function private.skip_resent_quick_post();

commit;
