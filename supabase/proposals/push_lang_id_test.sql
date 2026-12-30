-- Kiểm thử push_lang_id.sql: máy lưu được ngôn ngữ 'id', ngôn ngữ lạ vẫn bị từ chối. PA: thành viên.
reset role; truncate t.log;
select pg_get_constraintdef(oid) like '%''id''%' as da_va from pg_constraint where conname = 'push_lang_known' and conrelid = 'private.push_devices'::regclass \gset
\if :da_va
\else
  select 'LỖI: bảng máy nhận thông báo chưa nhận ngôn ngữ id';
  \quit
\endif
insert into auth.users (id) values (t.id('PA')) on conflict do nothing;
create or replace function t.luu_may(k text, ngon_ngu text) returns text language plpgsql as $$
begin perform t.login(k); return t.code(format('select public.save_push_device(%L, %L, %L, %L)', 'https://fcm.googleapis.com/fcm/send/thu-id', repeat('A', 87), repeat('B', 22), ngon_ngu)); end $$;
select t.is('lưu được máy tiếng Indonesia', t.luu_may('PA', 'id') = 'ok');
reset role;
select t.is('dòng đã lưu mang ngôn ngữ id', exists (select 1 from private.push_devices where endpoint = 'https://fcm.googleapis.com/fcm/send/thu-id' and lang = 'id'));
select t.is('ba ngôn ngữ cũ vẫn lưu được', t.luu_may('PA', 'vi') = 'ok' and t.luu_may('PA', 'zh-CN') = 'ok' and t.luu_may('PA', 'en') = 'ok');
select t.is('ngôn ngữ lạ vẫn bị từ chối', t.luu_may('PA', 'fr') = '23514' and t.luu_may('PA', 'ID') = '23514');
reset role;
delete from private.push_devices where endpoint = 'https://fcm.googleapis.com/fcm/send/thu-id';
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
