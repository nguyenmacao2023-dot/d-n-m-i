-- Hoàn tác bot_ho_tro.sql. Tin bot đã gửi vẫn nằm trong cuộc trò chuyện như tin thường; chỉ mất dấu "tin nào là bot nói". Chuông Telegram không bị ảnh hưởng.
begin;
drop function public.bot_job(text, uuid, int, int), public.bot_say(text, uuid, text, boolean);
drop table private.bot_said, private.bot_talk;
commit;
notify pgrst, 'reload schema';
