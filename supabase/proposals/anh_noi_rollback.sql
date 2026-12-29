-- Hoàn tác anh_noi.sql. Danh sách ảnh bà con gửi mất; tệp ảnh trong kho còn nguyên.
begin;
-- Quy tắc của anh_noi_khoa.sql đọc bảng này: còn để lại thì mọi lượt tải ảnh đều hỏng.
drop policy if exists "shot photos cannot be swapped" on storage.objects;
drop function if exists private.is_shot_locked(text);
drop function public.add_shot(uuid, text, text, text), public.shots(), public.admin_shots(), public.show_shot(uuid), public.drop_shot(uuid);
drop table public.place_shots;
commit;
