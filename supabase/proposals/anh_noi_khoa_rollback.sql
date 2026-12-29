-- Hoàn tác anh_noi_khoa.sql. Không mất dữ liệu; ảnh đã gửi lại tráo được như trước.
begin;
drop policy "shot photos cannot be swapped" on storage.objects;
drop function private.is_shot_locked(text);
commit;
