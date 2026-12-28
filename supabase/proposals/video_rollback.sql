-- Hoàn tác video.sql. Tệp đã tải lên Cloudflare R2 không mất theo: xóa trong bảng điều khiển của R2 nếu cần.
begin;
drop function public.video_attach(uuid, uuid, uuid);
drop function public.video_detach(uuid, uuid);
drop function public.video_reserve(uuid, text, int, int);
drop function public.video_ready(uuid, uuid);
drop function public.video_sweep(int);
drop function public.video_forget(uuid);
drop table public.videos;
commit;
