-- Kiểm thử voice_limit.sql: đăng nhập mới dùng được, mỗi người và cả chợ đều có mức mỗi ngày. VA, VB, VC, VD: thành viên.
reset role; truncate t.log;
select to_regprocedure('public.use_voice(int)') is not null as da_va \gset
\if :da_va
\else
  select 'LỖI: chưa có chốt lượt đọc';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['VA','VB','VC','VD']) k on conflict do nothing;
create or replace function t.doc(k text, chu int, lan int) returns text language plpgsql as $$
declare r text; begin perform t.login(k); for i in 1..lan loop r := t.code(format('select public.use_voice(%s)', chu)); end loop; return r; end $$;
select t.is('mỗi người đọc được 2.500 chữ', t.doc('VA', 250, 10) = 'ok');
select t.is('quá 2.500 thì hết lượt', t.doc('VA', 1, 1) = 'PT429');
select t.is('người khác vẫn đọc được', t.doc('VB', 200, 5) = 'ok');
select t.is('cả chợ còn 500', t.doc('VC', 250, 2) = 'ok');
select t.is('cả chợ đủ 4.000 thì ai cũng hết lượt', t.doc('VD', 1, 1) = 'PT429');
reset role;
update private.voice_use set day = day - 1;
select t.is('sang ngày mới thì có lượt lại', t.doc('VA', 300, 1) = 'ok');
select t.is('số chữ vô lý bị từ chối', t.doc('VA', 0, 1) = '22023' and t.doc('VA', 301, 1) = '22023' and t.doc('VA', -5, 1) = '22023');
select t.is('không xem được ai đọc bao nhiêu', t.code('select * from private.voice_use') = '42501');
reset role; set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.is('khách không dùng được', t.code('select public.use_voice(10)') = '42501');
reset role;
select t.is('có số đếm của VC', exists (select 1 from private.voice_use where user_id = t.id('VC')));
delete from auth.users where id = t.id('VC');
select t.is('xóa tài khoản thì xóa luôn số đếm', not exists (select 1 from private.voice_use where user_id = t.id('VC')));
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
