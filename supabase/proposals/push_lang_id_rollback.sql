-- Hoàn tác push_lang_id.sql. Máy đang lưu 'id' chuyển về 'en' (thông báo tiếng Anh) rồi mới siết lại ràng buộc; không xóa máy nào.
begin;
update private.push_devices set lang = 'en' where lang = 'id';
alter table private.push_devices drop constraint push_lang_known;
alter table private.push_devices add constraint push_lang_known check (lang in ('vi', 'zh-CN', 'en'));
commit;
