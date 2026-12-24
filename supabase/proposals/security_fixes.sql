-- ĐÃ áp dụng vào staging ngày 24/12/2026 (v17_security_fixes). CHƯA áp dụng vào CHỢ MACAO (Production), chờ chủ dự án duyệt riêng. Thử ở máy: bash supabase/tests/run_local.sh
-- Vá các lỗi tìm thấy khi rà soát bảo mật ngày 24/12/2026 (docs/BAO-MAT.md). Chạy SAU audit_fixes.sql. Không xóa dữ liệu.
-- Mục 1 tính lại hai số đếm bị lệch; các mục khác chỉ siết quyền. Người dùng bình thường không thấy gì khác. Hoàn tác: security_fixes_rollback.sql.
begin;

-- 1. Tin đã lưu và theo dõi cửa hàng: Supabase cấp sẵn quyền UPDATE mà ứng dụng không dùng. Số đếm chỉ đổi khi thêm và xóa dòng, nên thêm dòng ở
--    tin của mình, sửa dòng sang tin người khác rồi xóa đi là số của mình tăng, số của họ giảm (cả xuống âm), lặp bao nhiêu lần cũng được.
revoke update on public.favorites, public.store_follows from authenticated;
update public.listings l set favorite_count = n.c from (select x.id, (select count(*) from public.favorites f where f.listing_id = x.id) as c from public.listings x) n where n.id = l.id and l.favorite_count <> n.c;
update public.stores s set follower_count = n.c from (select x.id, (select count(*) from public.store_follows f where f.store_id = x.id) as c from public.stores x) n where n.id = s.id and s.follower_count <> n.c;

-- 2. Tệp tải lên phải nằm ngay trong thư mục của mình và có đuôi ảnh, video hoặc âm thanh. Tệp trong thư mục con làm hàm xóa tài khoản không dọn hết ảnh nên báo lỗi mãi.
create policy "files sit directly in own folder" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('listing-images', 'post-images', 'chat-images', 'chat-media') or name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|mp4|webm|mov|m4a|ogg|mp3)$');
-- Đường dẫn ảnh ghi trong tin và bài cũng vậy, để "../" không trỏ ra ngoài kho. not valid: dòng cũ giữ nguyên, chỉ dòng mới bị kiểm tra.
alter table public.listing_images add constraint listing_image_path_shape check (storage_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') not valid;
alter table public.post_media add constraint post_media_path_shape check (storage_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') not valid;

-- 3. Cột chữ chưa có giới hạn, hoặc giới hạn chỉ đếm sau khi cắt khoảng trắng (điện thoại: chỉ đếm chữ số), nên ghi thẳng qua API được hàng MB dấu cách mỗi dòng.
--    Tên và tiêu đề nằm trong mọi danh sách: một dòng như vậy làm trang chủ của mọi người phải tải thêm chừng ấy.
--    Trước khi áp dụng, đếm dòng cũ vượt mức (chỉ đọc); dòng nào có thì chủ của nó phải rút ngắn mới sửa tiếp được:
--      select (select count(*) from public.listings where char_length(title) > 200 or char_length(location_label) > 200) as tin,
--        (select count(*) from public.profiles where char_length(display_name) > 100 or char_length(avatar_url) > 300 or char_length(phone) > 40 or char_length(whatsapp) > 40) as ho_so,
--        (select count(*) from public.stores where char_length(name) > 120 or char_length(phone) > 40 or char_length(whatsapp) > 40 or char_length(logo_url) > 300 or char_length(cover_url) > 300) as cua_hang,
--        (select count(*) from public.listing_contacts where char_length(phone) > 40 or char_length(whatsapp) > 40) as lien_he;
alter table public.listings add constraint listing_location_length check (char_length(location_label) <= 200) not valid;
alter table public.profiles add constraint profile_contact_length check (char_length(phone) <= 40 and char_length(whatsapp) <= 40) not valid;
alter table public.listings add constraint listing_title_raw_length check (char_length(title) <= 200) not valid;
alter table public.profiles add constraint profile_name_raw_length check (char_length(display_name) <= 100 and char_length(avatar_url) <= 300) not valid;
alter table public.stores add constraint store_raw_length check (char_length(name) <= 120 and char_length(phone) <= 40 and char_length(whatsapp) <= 40 and char_length(logo_url) <= 300 and char_length(cover_url) <= 300) not valid;
alter table public.listing_contacts add constraint listing_contact_raw_length check (char_length(phone) <= 40 and char_length(whatsapp) <= 40) not valid;

-- 4. Theo dõi, bỏ, theo dõi lại: mỗi lần điện thoại người kia reo một lần. Nay mỗi cặp người chỉ reo một lần mỗi ngày; lời báo trong ứng dụng vẫn như cũ.
create or replace function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.type::text = 'follow' and not public.account_throttle('follow-push:' || new.actor_id || ':' || new.recipient_id, 1, 86400) then return null; end if;
  perform private.push_out(new.recipient_id, 'notification', new.id);
  return null;
end $$;

commit;
