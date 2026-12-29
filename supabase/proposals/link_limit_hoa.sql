-- Sửa link_limit.sql: viết hoa tên máy, hay chèn "?…" trước "#/", vẫn hiện thẻ mà không bị đếm nên gắn được quá ba lần.
-- Chạy sau link_limit.sql; chỉ thay một hàm, không đụng bảng hay dữ liệu. Web chỉ nhận link viết thẳng (js/services/links.js).
-- Hoàn tác: link_limit_hoa_rollback.sql (chạy trước link_limit_rollback.sql). Kiểm thử: link_limit_hoa_test.sql.
-- ĐÃ áp dụng trên STAGING ngày 30/12/2026 (v17_link_limit_hoa). CHƯA áp dụng trên Production.
begin;
create or replace function private.limit_comment_links() returns trigger
language plpgsql security definer set search_path = '' as $$
-- Tên máy viết hoa vẫn ra thẻ, và phần trước dấu # tùy ý ("/?a#/tin/…") cũng vậy: đếm hết, không phân biệt hoa thường.
declare v_link constant text := 'https?://(d-n-m-i-tau\.vercel\.app|d-n-m-i-git-preview-ui-nguyenmacao\.vercel\.app|localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?/([^[:space:]]*#/)?(tin|cua-hang|bai|dia-diem|co-quan|su-kien|phap-luat|ban-do|xe-buyt/tuyen)/';
begin
  -- Bình luận ẩn danh dùng chung một tài khoản nên không đếm theo tài khoản được. Gửi lại đúng câu cũ (mạng chập chờn) thì không tính thêm.
  if new.content ~* v_link and new.author_id <> '00000000-0000-4000-8000-00000000a0a0'
    and (select count(*) from public.post_comments c where c.post_id = new.post_id and c.author_id = new.author_id and c.status = 'published'
      and c.client_id is distinct from new.client_id and c.content ~* v_link) >= 3
  then raise exception 'Mỗi bài chỉ gắn được ba lần' using errcode = 'CB015'; end if;
  return new;
end $$;
commit;
