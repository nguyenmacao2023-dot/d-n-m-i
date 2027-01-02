-- Kiểm thử saved_searches_smart.sql: từ đồng nghĩa Việt – Anh – Trung trong tìm kiếm lưu, không gộp sai dấu ('pho' ≠ 'phong'), giữ nguyên payMonth, khóa quyền hàm private.
select to_regprocedure('private.search_synonyms(text)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có mở rộng đồng nghĩa cho tìm kiếm lưu';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) values (t.id('SSM')) on conflict do nothing;

select t.login('SSM');
select public.save_listing(t.id('ss1'), t.data('50', '+853 0000 5678', 'Tuyển phục vụ ở Taipa') || '{"category_id":"viec-lam","area":"taipa","category_data":{"jobKind":"Tuyển người","jobType":"Toàn thời gian","payPer":"giờ"}}', '{}');
select public.save_listing(t.id('ss2'), t.data('3800', '+853 0000 5678', 'Cho thuê phòng ở Taipa') || '{"category_id":"tim-tro","area":"taipa","category_data":{"roomKind":"Cho thuê","roomType":"Phòng riêng","payPer":"tháng"}}', '{}');
select public.save_listing(t.id('ss3'), t.data('180', '+853 0000 5678', 'Làm móng đẹp') || '{"category_id":"lam-dep","area":"peninsula","category_data":{}}', '{}');
select public.save_listing(t.id('ss4'), t.data('3500', '+853 0000 5678', 'Phòng trọ mới') || '{"category_id":"tim-tro","area":"peninsula","category_data":{"roomKind":"Cho thuê","roomType":"Phòng riêng","payPer":"tháng"}}', '{}');
reset role;

select t.is('waiter khớp Tuyển phục vụ',
  (select private.fits_search(l, '{"words":[{"w":"waiter"}]}'::jsonb) from public.listings l where id = t.id('ss1')));
select t.is('服務員 khớp Tuyển phục vụ',
  (select private.fits_search(l, '{"words":[{"w":"服務員"}]}'::jsonb) from public.listings l where id = t.id('ss1')));
select t.is('美甲 khớp Làm móng đẹp',
  (select private.fits_search(l, '{"words":[{"w":"美甲"}]}'::jsonb) from public.listings l where id = t.id('ss3')));
select t.is('氹仔 khớp tin ở Taipa',
  (select private.fits_search(l, '{"words":[{"w":"氹仔"}]}'::jsonb) from public.listings l where id = t.id('ss2')));
select t.is('pho không khớp nhầm Phòng trọ mới',
  (select not private.fits_search(l, '{"words":[{"w":"pho"}]}'::jsonb) from public.listings l where id = t.id('ss4')));
select t.is('giữ nguyên lọc lương theo tháng (payMonth)',
  (select private.fits_search(l, '{"cats":["viec-lam"],"currency":"MOP","min":9200,"payMonth":true}'::jsonb) from public.listings l where id = t.id('ss1')));
select t.is('hàm private.search_synonyms không mở cho anon/authenticated',
  not has_function_privilege('anon', 'private.search_synonyms(text)', 'execute')
  and not has_function_privilege('authenticated', 'private.search_synonyms(text)', 'execute'));

delete from public.listings where id in (t.id('ss1'), t.id('ss2'), t.id('ss3'), t.id('ss4'));
delete from auth.users where id = t.id('SSM');
delete from private.throttle;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
