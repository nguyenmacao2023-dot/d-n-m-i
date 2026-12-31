-- Hoàn tác noi_tieng.sql. Các tiếng đã tick mất theo; cửa hàng, nơi trên bản đồ và mọi thứ khác giữ nguyên. Tắt giao diện trước (noiTieng: false trong js/core/config.js).
begin;
drop function public.spoken_at(text, uuid);
drop function public.spoken_list();
drop function public.set_place_tongues(uuid, text[]);
drop function public.set_store_tongues(uuid, text[]);
drop function private.clean_tongues(text[]);
drop table private.place_tongues;
drop table private.store_tongues;
delete from private.throttle where key like 'tongues:%';
commit;
