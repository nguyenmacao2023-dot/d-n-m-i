-- Hoàn tác sen_messenger.sql. Tắt webhook trên Meta for Developers (hoặc gỡ hàm sen-messenger) trước; ngữ cảnh trò chuyện đang giữ mất theo.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname = 'v17-messenger-sweep'; end if; end $$;
drop function public.messenger_take(text, text, text, text, int, int), public.messenger_keep(text, text, text), private.messenger_sweep();
drop table private.messenger_chat, private.messenger_seen, private.messenger_day;
delete from private.cats where desk = 'messenger';
commit;
