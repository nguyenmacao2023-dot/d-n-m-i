-- Hoàn tác thuc_don.sql. Mọi thực đơn đã lưu mất theo; tắt giao diện trước (thucDon: false trong js/core/config.js).
begin;
drop function public.save_thuc_don(uuid, text, jsonb, boolean), public.delete_thuc_don(uuid);
drop table public.thuc_don;
drop function private.valid_thuc_don(jsonb), private.valid_thuc_don_names(jsonb);
delete from private.throttle where key like 'thuc-don-luu:%';
commit;
