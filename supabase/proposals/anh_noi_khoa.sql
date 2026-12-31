-- Ảnh đã gửi cho một nơi trong danh mục (anh_noi.sql) không tráo được: cùng cách soat_loi_1230.sql mục 6 làm cho places.photo.
-- Người gửi xóa được tệp trong thư mục mình rồi tải tệp khác đúng tên đó: ảnh quản trị viên đã duyệt đổi thành ảnh khác.
-- Chạy sau anh_noi.sql (đã chạy trên staging). Chỉ thêm một hàm và một quy tắc kho, không đụng bảng hay dữ liệu.
-- Hoàn tác: anh_noi_khoa_rollback.sql (chạy trước anh_noi_rollback.sql). Kiểm thử: anh_noi_khoa_test.sql.
-- ĐÃ áp dụng trên STAGING ngày 30/12/2026 (v17_anh_noi_khoa). CHƯA áp dụng trên Production.
begin;
-- Tệp còn đó thì quy tắc này cho qua, để kho báo "đã có" (gửi lại sau khi mất mạng).
create function private.is_shot_locked(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.place_shots s where s.path = p_name)
     and not exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = p_name)
$$;
revoke execute on function private.is_shot_locked(text) from public, anon, authenticated;
grant execute on function private.is_shot_locked(text) to authenticated;
create policy "shot photos cannot be swapped" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'listing-images' or not private.is_shot_locked(name));
commit;
