-- Kiểm thử salary_unit.sql (chạy trên database đã có saved_searches.sql). Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'listings' and column_name = 'pay_month') as da_va \gset
\if :da_va
\else
  select 'LỖI: chưa có cột pay_month, 45 MOP mỗi giờ vẫn xếp dưới 9.000 MOP mỗi tháng';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['LA','LB']) k on conflict do nothing;
create function t.viec(k text, p_price text, p_per text) returns void language sql as $$
  select public.save_listing(t.id(k), t.data(coalesce(p_price, '1'), '+853 0000 5678', 'Việc ' || k) || jsonb_build_object('category_id', 'viec-lam', 'price', p_price::numeric,
    'category_data', jsonb_strip_nulls(jsonb_build_object('jobKind', 'Tuyển người', 'jobType', 'Toàn thời gian', 'payPer', p_per))), '{}') $$;
create function t.thang(k text) returns numeric language sql security definer as $$ select pay_month from public.listings where id = t.id(k) $$;
create function t.hop(k text, r text) returns boolean language sql security definer as $$ select private.fits_search(l, r::jsonb) from public.listings l where id = t.id(k) $$;
grant execute on function t.viec(text, text, text), t.thang(text), t.hop(text, text) to anon, authenticated;

select t.login('LA');
select t.viec('l-gio', '45', 'giờ'); select t.viec('l-ngay', '400', 'ngày'); select t.viec('l-tuan', '2200', 'tuần'); select t.viec('l-thang', '9000', 'tháng');
select t.login('LB');
select t.viec('l-cu', '8000', null); select t.viec('l-hoi', null, null);
select public.save_listing(t.id('l-phong'), t.data('3000', '+853 0000 5678', 'Phòng theo ngày') || '{"category_id":"tim-tro","category_data":{"roomType":"Phòng riêng","payPer":"ngày"}}', '{}');
select t.is('giờ × 208, ngày × 26, tuần × 52/12, tháng × 1', (t.thang('l-gio'), t.thang('l-ngay'), t.thang('l-tuan'), t.thang('l-thang')) = (9360::numeric, 10400::numeric, 9533.33, 9000::numeric));
select t.is('tin việc làm không ghi đơn vị: coi là lương tháng', t.thang('l-cu') = 8000);
select t.is('tin không ghi lương và tin danh mục khác: trống', t.thang('l-hoi') is null and t.thang('l-phong') is null);
-- Đúng câu sắp xếp ứng dụng gửi: price_group, pay_month. Người đọc là khách chưa đăng nhập.
select t.login('guest');
select t.is('khách xếp lương tăng dần theo tháng, tin không ghi lương nằm cuối',
  (select array_agg(title order by price_group, pay_month, published_at desc, id) from public.listings where category_id = 'viec-lam' and id in (t.id('l-gio'), t.id('l-ngay'), t.id('l-tuan'), t.id('l-thang'), t.id('l-cu'), t.id('l-hoi')))
  = array['Việc l-cu', 'Việc l-thang', 'Việc l-gio', 'Việc l-tuan', 'Việc l-ngay', 'Việc l-hoi']);
select t.is('khách lọc lương từ 9.200 mỗi tháng: ra tin theo giờ, ngày, tuần; không ra tin 9.000 mỗi tháng',
  (select array_agg(title order by title) from public.listings where category_id = 'viec-lam' and currency = 'MOP' and pay_month >= 9200 and title like 'Việc l-%') = array['Việc l-gio', 'Việc l-ngay', 'Việc l-tuan']);
select t.login('LA');
select t.viec('l-gio', '45', 'ngày'); select t.is('đổi đơn vị thì tính lại', t.thang('l-gio') = 1170);
select t.viec('l-gio', '50', 'giờ'); select t.is('đổi lương thì tính lại', t.thang('l-gio') = 10400);
select t.viec('l-gio', '45', 'giờ');
select t.denied('không ai tự ghi được cột này', format('update public.listings set pay_month = 1 where id = %L', t.id('l-gio')));
reset role;
select t.is('số tiền lớn nhất ứng dụng nhận vẫn lưu được', (select round(999999999999 * 208.0, 2)) = 207999999999792 and not exists (select 1 from public.listings where pay_month is not null and pay_month <> round(pay_month, 2)));
-- Chuông báo tin của tìm kiếm đã lưu: có "payMonth" thì so theo tháng, không có thì như cũ.
select t.is('tìm kiếm đã lưu có payMonth: lương từ 9.200 khớp tin 45 mỗi giờ, không khớp tin 9.000 mỗi tháng',
  t.hop('l-gio', '{"cats":["viec-lam"],"currency":"MOP","min":9200,"payMonth":true}') and not t.hop('l-thang', '{"cats":["viec-lam"],"currency":"MOP","min":9200,"payMonth":true}'));
select t.is('có payMonth: mức trên cũng so theo tháng, tin không ghi lương không khớp',
  t.hop('l-thang', '{"currency":"MOP","max":9100,"payMonth":true}') and not t.hop('l-gio', '{"currency":"MOP","max":9100,"payMonth":true}') and not t.hop('l-hoi', '{"min":1,"payMonth":true}'));
select t.is('tìm kiếm lưu từ trước (không có payMonth): so với số người đăng ghi, như cũ',
  not t.hop('l-gio', '{"cats":["viec-lam"],"currency":"MOP","min":9200}') and t.hop('l-gio', '{"cats":["viec-lam"],"currency":"MOP","max":50}') and t.hop('l-thang', '{"min":9000,"max":9000}'));
select t.is('payMonth không đổi cách so giá của danh mục khác', t.hop('l-phong', '{"min":3000,"max":3000,"payMonth":true}'));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
