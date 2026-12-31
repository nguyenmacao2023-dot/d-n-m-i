-- Hoàn tác bao_cao_quan.sql. Số đếm theo ngôn ngữ mất theo; lượt xem, bấm gọi, hỏi đường giữ nguyên. Tắt giao diện trước (ngonNguKhach: false trong js/core/config.js).
begin;
drop function public.log_store_lang(uuid, text);
delete from private.store_hits where kind = 'lang';
alter table public.store_stats drop column langs;
commit;
