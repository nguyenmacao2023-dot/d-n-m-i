-- Hoàn tác anh_noi.sql. Danh sách ảnh bà con gửi mất; tệp ảnh trong kho còn nguyên.
begin;
drop function public.add_shot(uuid, text, text, text), public.shots(), public.admin_shots(), public.show_shot(uuid), public.drop_shot(uuid);
drop table public.place_shots;
commit;
