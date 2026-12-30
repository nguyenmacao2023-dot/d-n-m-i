-- Hoàn tác chuong_telegram.sql. Không mất tin nhắn nào; chỉ thôi báo sang Telegram. Hàm bao-chu và secrets gỡ riêng (docs/CHUONG-TELEGRAM.md).
begin;
drop trigger messages_bell on public.messages;
drop function private.bell_message(), public.bell_job(text, uuid, int);
delete from private.app_secret where name in ('bell_key', 'bell_url');
commit;
