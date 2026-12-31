-- Gắn mục trong chợ (tin, quán, địa điểm, xe buýt, pháp luật…) vào bình luận: mỗi người tối đa ba lần trong một bài, để không ai rải quảng cáo.
-- Mục gắn là link của chính web nằm trong chữ (js/services/links.js), nên chỉ cần đếm bình luận có link đó. Tin nhắn riêng không giới hạn.
-- Chỉ thêm một hàm và một chốt. Không sửa dữ liệu cũ. Hoàn tác: link_limit_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;

create function private.limit_comment_links() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_link constant text := 'https?://(d-n-m-i-tau\.vercel\.app|d-n-m-i-git-preview-ui-nguyenmacao\.vercel\.app|localhost|127\.0\.0\.1)(:[0-9]+)?/(#/)?(tin|cua-hang|bai|dia-diem|co-quan|su-kien|phap-luat|ban-do|xe-buyt/tuyen)/';
begin
  -- Bình luận ẩn danh dùng chung một tài khoản nên không đếm theo tài khoản được. Gửi lại đúng câu cũ (mạng chập chờn) thì không tính thêm.
  if new.content ~ v_link and new.author_id <> '00000000-0000-4000-8000-00000000a0a0'
    and (select count(*) from public.post_comments c where c.post_id = new.post_id and c.author_id = new.author_id and c.status = 'published'
      and c.client_id is distinct from new.client_id and c.content ~ v_link) >= 3
  then raise exception 'Mỗi bài chỉ gắn được ba lần' using errcode = 'CB015'; end if;
  return new;
end $$;
revoke execute on function private.limit_comment_links() from public, anon, authenticated;
create trigger c_limit_links before insert on public.post_comments for each row execute function private.limit_comment_links();
commit;
