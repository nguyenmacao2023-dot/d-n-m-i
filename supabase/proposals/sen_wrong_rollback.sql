-- Hoàn tác sen_wrong.sql. Các câu đã gửi về mất theo; tắt nút trước (saiRoi: false trong js/core/config.js).
begin;
drop function public.report_sen(text, text, text), public.sen_wrong_list(), public.sen_wrong_done(uuid);
drop table private.sen_wrong;
commit;
