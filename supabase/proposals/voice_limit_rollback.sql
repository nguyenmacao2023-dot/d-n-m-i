-- Hoàn tác voice_limit.sql. Sen quay về giọng có sẵn của điện thoại.
begin;
drop function public.use_voice(int);
drop table private.voice_use;
commit;
