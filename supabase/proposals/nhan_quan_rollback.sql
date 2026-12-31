-- Hoàn tác nhan_quan.sql. Mọi yêu cầu nhận quán (kể cả đã duyệt) mất theo; tắt giao diện trước (nhanQuan: false trong js/core/config.js).
-- Vai trò thương gia đã cấp khi duyệt thì GIỮ NGUYÊN: muốn thu lại thì đổi vai trò từng người trong trang Quản trị.
begin;
drop function public.claim_state(uuid), public.claim_place(uuid, text, text, uuid), public.drop_claim(uuid), public.admin_claims(), public.review_claim(uuid, boolean, text);
drop function private.claim_store(uuid, uuid);
drop table private.place_claims;
delete from private.throttle where key like 'claim:%';
commit;
