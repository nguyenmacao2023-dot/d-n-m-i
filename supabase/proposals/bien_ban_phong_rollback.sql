-- Hoàn tác bien_ban_phong.sql. Mọi biên bản chung, hạng mục và xác nhận mất theo; tắt giao diện trước (bienBanChung: false trong js/core/config.js).
-- Biên bản mức 1 nằm trên máy người dùng nên không bị ảnh hưởng. Tệp ảnh trong bucket room-records phải xóa bằng trang Storage của Supabase TRƯỚC khi chạy tệp này:
-- còn tệp thì lệnh xóa bucket bên dưới dừng lại, không có gì bị gỡ dở dang.
begin;
drop policy "room records: parties upload" on storage.objects;
drop policy "room records: parties read" on storage.objects;
drop policy "room records: parties discard unlocked" on storage.objects;
delete from storage.buckets where id = 'room-records';
drop function public.room_record_save(uuid, jsonb), public.room_record_item(uuid, text, text, jsonb), public.room_record_item_drop(uuid, text, text), public.room_record_invite(uuid), public.room_record_join(text),
  public.room_record_confirm(uuid, text), public.room_record_get(uuid), public.my_room_records(), public.room_record_delete(uuid), public.room_records_of_owner(uuid);
drop function private.room_can_upload(text), private.room_photo_locked(text);
drop table private.room_record_confirms, private.room_record_items, private.room_records;
drop function private.room_guard(), private.room_party(text), private.room_locked(uuid, text);
delete from private.throttle where key like 'room:%';
commit;
