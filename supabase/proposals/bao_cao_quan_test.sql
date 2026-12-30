-- Kiểm thử bao_cao_quan.sql: đếm ngôn ngữ giao diện của người xem, mỗi người một lần mỗi ngày, không lưu gì định danh, chỉ chủ và quản trị viên đọc.
-- BQC: chủ quán. BQK, BQL: khách có tài khoản. BQA: quản trị viên.
select to_regprocedure('public.log_store_lang(uuid, text)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa ghi được khách đọc bằng tiếng gì';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['BQC','BQK','BQL','BQA']) k on conflict do nothing;
insert into public.user_roles values (t.id('BQC'), 'merchant'), (t.id('BQA'), 'admin') on conflict do nothing;
select t.login('BQC'); select public.save_store(t.id('bq1'), '{"name":"Phở Bà Sáu","store_type":"Nhà hàng Việt Nam","area":"peninsula","address":"Rua 1","phone":"+853 0000 0001"}');
reset role; create function t.bq() returns jsonb language sql stable security definer as $$ select langs from public.store_stats where store_id = t.id('bq1') $$; grant execute on function t.bq() to anon, authenticated;

select t.login('BQC'); select public.log_store_lang(t.id('bq1'), 'vi');
select t.is('chủ xem quán mình thì không đếm', t.bq() is null);
select t.login('BQK'); select public.log_store_hit(t.id('bq1'), 'view'); select public.log_store_lang(t.id('bq1'), 'id'); select public.log_store_lang(t.id('bq1'), 'id'); select public.log_store_lang(t.id('bq1'), 'vi');
select t.is('một người một lần mỗi ngày, đổi tiếng cũng không đếm thêm', t.bq() = '{"id":1}');
reset role; select t.is('lượt xem và ngôn ngữ nằm chung một dòng của ngày', (select views = 1 and langs = '{"id":1}' from public.store_stats where store_id = t.id('bq1')));
select t.login('BQL'); select public.log_store_lang(t.id('bq1'), 'zh-CN');
select public.log_store_lang(t.id('bq1'), null);
select t.is('chữ lạ, chữ trống thì bỏ qua', t.code($$select public.log_store_lang(t.id('bq1'), 'xx'), public.log_store_lang(t.id('bq1'), '<script>'), public.log_store_lang(gen_random_uuid(), 'vi')$$) = 'ok' and t.bq() = '{"id":1,"zh-CN":1}');
select t.is('người xem không đọc, không sửa được số liệu', not exists (select 1 from public.store_stats) and t.code($$update public.store_stats set langs = '{"vi":999}'$$) = '42501');
select t.login('guest');
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7"}', true), public.log_store_lang(t.id('bq1'), 'tl');
select set_config('request.headers', '{"x-forwarded-for":"10.0.0.9, 203.0.113.7"}', true), public.log_store_lang(t.id('bq1'), 'tl');
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.8"}', true), public.log_store_lang(t.id('bq1'), 'tl');
select t.is('khách: mỗi mạng một lần mỗi ngày, đổi địa chỉ giả không đếm thêm', t.bq() = '{"id":1,"tl":2,"zh-CN":1}');
select t.is('khách không đọc được số liệu', t.code('select * from public.store_stats') = '42501');
select t.login('BQC'); select t.is('chủ đọc được ngôn ngữ của khách quán mình', (select langs = '{"id":1,"tl":2,"zh-CN":1}' from public.store_stats where store_id = t.id('bq1')));
select t.is('chủ không tự sửa được', t.code($$update public.store_stats set langs = '{"vi":999}'$$) = '42501');
select t.login('BQA'); select t.is('quản trị viên đọc được', (select count(*) = 1 from public.store_stats where store_id = t.id('bq1')));
reset role;
select t.is('dấu băm không chứa mã tài khoản hay địa chỉ mạng', (select bool_and(who ~ '^[0-9a-f]{32}$') and count(*) = 4 from private.store_hits where kind = 'lang'));
select t.is('số liệu chỉ có ngày và con số theo thứ tiếng', (select array_agg(column_name::text order by column_name::text) = array['contacts', 'day', 'directions', 'langs', 'store_id', 'views'] from information_schema.columns where table_schema = 'public' and table_name = 'store_stats'));
select t.is('cột chỉ nhận dạng bảng đếm', t.code($$update public.store_stats set langs = '[]'$$) = '23514');
update public.stores set is_hidden = true where id = t.id('bq1'); select t.login('BQA'); select public.log_store_lang(t.id('bq1'), 'en'); reset role;
select t.is('cửa hàng đang ẩn thì không đếm', t.bq() = '{"id":1,"tl":2,"zh-CN":1}');
drop function t.bq();
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
