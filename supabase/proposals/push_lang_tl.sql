-- Thông báo đẩy bằng tiếng Indonesia và Filipino: cho phép máy lưu ngôn ngữ 'id' và 'tl'.
-- Đã chạy trên staging ngày 30/12/2026; CHƯA chạy trên Production.
-- Tệp này gồm luôn việc của push_lang_id.sql: chạy riêng tệp này là đủ, đã chạy push_lang_id.sql rồi thì chạy thêm vẫn được.
-- Trước khi chạy, máy dùng hai tiếng này tạm đăng ký là 'en' (js/services/push.js) nên nhận thông báo tiếng Anh.
-- Chạy xong thì triển khai lại Edge Function "push" (đã có sẵn bộ chữ id, tl). Máy đã lưu 'en' tự đổi ở lần đăng ký lại kế tiếp (trong một tuần).
-- Không xóa, không sửa dòng nào. Hoàn tác: push_lang_tl_rollback.sql.
begin;
alter table private.push_devices drop constraint if exists push_lang_known;
alter table private.push_devices add constraint push_lang_known check (lang in ('vi', 'zh-CN', 'en', 'id', 'tl'));
commit;
