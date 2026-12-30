-- Hoàn tác luong_nghe.sql. Mọi bản báo lương mất theo; tắt giao diện trước (luongNghe: false trong js/core/config.js).
begin;
drop function public.luong_bao(text, text, int, boolean, boolean, boolean, int, text), public.luong_xoa(text), public.luong_cua_toi(), public.luong_xem(text, text);
drop table private.luong_nghe;
delete from private.throttle where key like 'luong-%';
commit;
