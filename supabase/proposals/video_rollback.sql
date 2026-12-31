-- Hoàn tác video.sql. Tệp đã tải lên không mất theo (Supabase không cho xóa kho bằng SQL):
-- xóa kho "videos" trong Storage, hoặc trong bảng điều khiển R2.
begin;
drop function public.video_attach(uuid, uuid, uuid);
drop function public.video_detach(uuid, uuid);
drop function public.video_reserve(uuid, text, int, int, text);
drop function public.video_ready(uuid, uuid);
drop function public.video_sweep(int);
drop function public.video_forget(uuid);
drop table public.videos;
commit;
