-- Hoàn tác scam_reports.sql. Mọi lời báo và khiếu nại mất theo; tắt giao diện trước (luaDao: false trong js/core/config.js).
begin;
drop function public.scam_check(text), public.scam_report(text, text, text), public.scam_dispute(text, text), public.scam_admin_list(), public.scam_review(uuid, boolean), public.scam_resolve(uuid, boolean);
drop function private.scam_phone(text), private.scam_hash(text), private.scam_hint(text);
drop table private.scam_reports, private.scam_disputes;
delete from private.app_secret where name = 'scam_salt';
delete from private.throttle where key like 'scam-%';
commit;
