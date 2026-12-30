-- Thông báo đẩy bằng tiếng Indonesia: cho phép máy lưu ngôn ngữ 'id'. Trước khi chạy tệp này, bảng chỉ nhận 'vi', 'zh-CN', 'en';
-- máy dùng tiếng Indonesia tạm đăng ký là 'en' (js/services/push.js) nên nhận thông báo tiếng Anh.
-- Chạy xong thì triển khai lại Edge Function "push" (đã có sẵn bộ chữ id). Máy đã lưu 'en' tự đổi sang 'id' ở lần đăng ký lại kế tiếp.
-- Không xóa, không sửa dòng nào. Hoàn tác: push_lang_id_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;
alter table private.push_devices drop constraint push_lang_known;
alter table private.push_devices add constraint push_lang_known check (lang in ('vi', 'zh-CN', 'en', 'id'));
commit;
