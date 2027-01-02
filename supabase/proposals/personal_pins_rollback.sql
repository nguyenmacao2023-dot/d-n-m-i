-- Hoàn tác personal_pins.sql. Tắt giao diện đồng bộ trước (banDoDongBo: false trong js/core/config.js).
-- Tệp ảnh trong bucket personal-pins phải xóa bằng trang Storage của Supabase TRƯỚC khi chạy tệp này.
begin;
drop policy "personal pins: owner upload" on storage.objects;
drop policy "personal pins: owner read" on storage.objects;
drop policy "personal pins: owner delete" on storage.objects;
delete from storage.buckets where id = 'personal-pins';
drop function public.merge_personal_pins(jsonb), public.delete_personal_pin(uuid), public.save_personal_pin(uuid, jsonb), public.my_personal_pins();
drop function private.personal_pin_can_upload(text);
drop table private.personal_pins;
delete from private.throttle where key like 'pin:%';
commit;
