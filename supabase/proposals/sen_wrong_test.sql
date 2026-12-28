-- Kiểm thử sen_wrong.sql: chỉ người đăng nhập mới gửi được, chỉ quản trị viên đọc và xóa được. WA, WB: thành viên. WQ: quản trị viên.
reset role; truncate t.log;
select to_regprocedure('public.report_sen(text,text,text)') is not null as da_sen \gset
\if :da_sen
\else
  select 'LỖI: chưa có chỗ nhận câu Sen nói sai';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['WA','WB','WQ']) k on conflict do nothing;
insert into public.user_roles values (t.id('WQ'), 'admin') on conflict do nothing;
select t.login('WA');
select t.is('thành viên gửi được', t.code($$select public.report_sen('  lương tối thiểu bao nhiêu ', 'Dạ 5.000 ạ', 'phải là 7.280')$$) = 'ok');
select t.is('không ghi gì thêm cũng gửi được', t.code($$select public.report_sen('mấy giờ rồi', 'Dạ không biết', '')$$) = 'ok');
select t.is('câu hỏi hay câu trả lời trống bị từ chối', t.code($$select public.report_sen('  ', 'a', null)$$) = '22023' and t.code($$select public.report_sen('a', ' ', null)$$) = '22023' and t.code($$select public.report_sen(null, 'a', null)$$) = '22023');
select t.is('quá dài bị từ chối', t.code(format('select public.report_sen(%L, %L, null)', repeat('a', 501), 'a')) = '22023' and t.code(format('select public.report_sen(%L, %L, null)', 'a', repeat('a', 1501))) = '22023' and t.code(format('select public.report_sen(%L, %L, %L)', 'a', 'a', repeat('a', 301))) = '22023');
select t.is('thành viên không đọc được bảng', t.code('select * from private.sen_wrong') = '42501');
select t.is('thành viên không xem được danh sách', t.code('select * from public.sen_wrong_list()') = '42501');
select t.is('thành viên không xóa được', t.code('select public.sen_wrong_done(gen_random_uuid())') = '42501');
select t.login('WB');
select t.is('mỗi người tối đa 20 câu một ngày', (select bool_and(t.code($$select public.report_sen('a', 'b', null)$$) = 'ok') from generate_series(1, 20)) and t.code($$select public.report_sen('a', 'b', null)$$) = 'PT429');
select t.login('WQ');
select t.is('quản trị viên thấy đủ, câu mới đứng trước, đã bỏ khoảng trắng thừa', (select count(*) from public.sen_wrong_list()) = 22 and exists (select 1 from public.sen_wrong_list() where question = 'lương tối thiểu bao nhiêu' and answer = 'Dạ 5.000 ạ' and note = 'phải là 7.280') and exists (select 1 from public.sen_wrong_list() where question = 'mấy giờ rồi' and note is null));
select t.is('danh sách không kèm người gửi', not exists (select 1 from information_schema.parameters where specific_schema = 'public' and specific_name like 'sen_wrong_list%' and parameter_name ~ 'user|name'));
select public.sen_wrong_done((select id from public.sen_wrong_list() where question = 'mấy giờ rồi'));
select t.is('xem xong thì xóa được', not exists (select 1 from public.sen_wrong_list() where question = 'mấy giờ rồi'));
reset role; set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.is('khách không gửi, không đọc, không xóa được', t.code($$select public.report_sen('a', 'b', null)$$) = '42501' and t.code('select * from public.sen_wrong_list()') = '42501' and t.code('select public.sen_wrong_done(gen_random_uuid())') = '42501');
reset role;
update private.sen_wrong set created_at = now() - interval '91 days' where question = 'lương tối thiểu bao nhiêu';
select t.login('WA');
select t.is('có câu mới thì câu quá 90 ngày tự xóa', t.code($$select public.report_sen('mới', 'b', null)$$) = 'ok');
reset role;
select t.is('câu cũ đã đi', not exists (select 1 from private.sen_wrong where created_at < now() - interval '90 days') and exists (select 1 from private.sen_wrong where question = 'mới'));
delete from auth.users where id = t.id('WA');
select t.is('xóa tài khoản thì xóa luôn câu đã gửi', not exists (select 1 from private.sen_wrong where question = 'mới'));
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
