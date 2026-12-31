-- Hoàn tác push_lang_tl.sql: về lại ba ngôn ngữ ban đầu. Máy đang lưu 'id', 'tl' chuyển về 'en' (thông báo tiếng Anh) rồi mới siết lại ràng buộc; không xóa máy nào.
begin;
update private.push_devices set lang = 'en' where lang in ('id', 'tl');
alter table private.push_devices drop constraint if exists push_lang_known;
alter table private.push_devices add constraint push_lang_known check (lang in ('vi', 'zh-CN', 'en'));
commit;
