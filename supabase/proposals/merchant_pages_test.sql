-- Kiểm thử merchant_pages.sql. CHU, KHAC: thương gia; KH: thành viên; SEP: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
select exists (select 1 from information_schema.columns where table_name = 'stores' and column_name = 'price_list') as da_va \gset
\if :da_va
\else
  select 'LỖI: chưa có trang cửa hàng theo nghề, cho nổi và số liệu';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['CHU','CHU2','KHAC','KH9','SEP']) k on conflict do nothing;
insert into public.user_roles values (t.id('CHU'), 'merchant'), (t.id('CHU2'), 'merchant'), (t.id('KHAC'), 'merchant'), (t.id('SEP'), 'admin') on conflict do nothing;
create function t.quan(p jsonb default '{}') returns jsonb language sql stable as $$ select '{"name":"Trọ Một","store_type":"Nhà trọ","area":"taipa","address":"Rua 1","phone":"+853 0000 0001"}'::jsonb || p $$;
grant execute on function t.quan(jsonb) to anon, authenticated;

select t.login('CHU');
select public.save_store(t.id('q1'), t.quan('{"latitude":22.19,"longitude":113.54}'));
select t.is('chưa xác minh thì không cho nổi', t.code($$select public.boost_store(t.id('q1'))$$) = 'CB012');
select t.is('mở cửa hàng: mặc định chưa có gì', (select not area_only and price_list = '[]' and gallery = '{}' and boost_until is null and latitude is not null from public.stores where id = t.id('q1')));
select t.is('chủ không tự đặt giờ nổi', t.code($$update public.stores set boost_until = now() + interval '1 year' where id = t.id('q1')$$) = '42501');
select t.is('chủ không tự đặt ngày đã dùng', t.code($$update public.stores set boost_day = null where id = t.id('q1')$$) = '42501');

select t.is('chủ ghi dòng hôm nay, bảng giá, ảnh', t.code(format($$update public.stores set today_note = '  Còn 2 giường  ', price_list = '[{"n":"Giường trên","p":"1200"}]', gallery = array[%L] where id = t.id('q1')$$, t.id('CHU') || '/a.jpg')) = 'ok');
select t.is('dòng hôm nay được gọn lại và ghi giờ', (select today_note = 'Còn 2 giường' and today_at > now() - interval '1 minute' from public.stores where id = t.id('q1')));
select t.is('bảng giá sai dạng: ' || v, t.code(format('update public.stores set price_list = %L where id = t.id(''q1'')', v)) = '23514')
  from unnest(array['{}', '[1]', '[{"n":"","p":"1"}]', '[{"n":"A"}]', '[{"n":"A","p":1}]', '[{"n":"A","p":"1","x":"y"}]']) v;
select t.is('ảnh của người khác thì từ chối', t.code(format($$update public.stores set gallery = array[%L] where id = t.id('q1')$$, t.id('KHAC') || '/a.jpg')) = '23514');
select t.is('dòng hôm nay quá dài thì từ chối', t.code($$update public.stores set today_note = repeat('a', 121) where id = t.id('q1')$$) = '23514');
select public.save_store(t.id('q1'), t.quan('{"area_only":true,"latitude":22.19,"longitude":113.54}'));
select t.is('làm tại nhà: máy chủ bỏ ghim và địa chỉ', (select area_only and latitude is null and longitude is null and address = '' and price_list <> '[]' from public.stores where id = t.id('q1')));
select public.save_store(t.id('q1'), t.quan());
select t.is('bản cũ không gửi area_only thì giữ nguyên', (select area_only and address = '' from public.stores where id = t.id('q1')));
update public.stores set verify_asked_at = '2000-01-01' where id = t.id('q1');
select t.is('xin xác minh: giờ do máy chủ ghi', (select verify_asked_at > now() - interval '1 minute' from public.stores where id = t.id('q1')));

select t.login('KHAC');
select t.denied('người khác không sửa được trang', $$update public.stores set today_note = 'x' where id = t.id('q1')$$);
select t.login('SEP'); select public.set_store_verified(t.id('q1'), true);
select t.is('xác minh xong thì hết chờ', (select verify_asked_at is null and is_verified from public.stores where id = t.id('q1')));
select t.login('KHAC');
select t.is('người khác không cho nổi hộ được', t.code($$select public.boost_store(t.id('q1'))$$) = '42501');
select t.login('CHU2'); select public.save_store(t.id('q2'), t.quan());
select t.login('SEP'); select public.set_store_verified(t.id('q2'), true);
select t.login('CHU2');
select t.is('chưa ghim vị trí thì máy chủ cũng không cho nổi', t.code($$select public.boost_store(t.id('q2'))$$) = 'CB014');
select public.save_store(t.id('q2'), t.quan('{"store_type":"Dịch vụ tại nhà","latitude":22.19,"longitude":113.54}'));
select t.is('dịch vụ tại nhà chưa tích thì không cho nổi', t.code($$select public.boost_store(t.id('q2'))$$) = 'CB014');
select t.login('CHU');
select t.is('đã xác minh: cho nổi được', t.code($$select public.boost_store(t.id('q1'))$$) = 'ok');
select t.is('sáng đúng 24 giờ', (select boost_until between now() + interval '23 hours 59 minutes' and now() + interval '24 hours' from public.stores where id = t.id('q1')));
select t.is('một ngày chỉ một lượt', t.code($$select public.boost_store(t.id('q1'))$$) = 'CB013');
select t.login('guest'); select t.is('khách đọc được giờ nổi', (select boost_until is not null from public.stores where id = t.id('q1')));
select t.is('khách không gọi được cho nổi', t.code($$select public.boost_store(t.id('q1'))$$) = '42501');
select t.login('CHU'); select public.save_store(t.id('q1'), t.quan('{"name":"Trọ Đổi Tên"}'));
select t.is('đổi tên: mất dấu xác minh và thôi nổi', (select not is_verified and boost_until is null from public.stores where id = t.id('q1')));

-- Số liệu
select t.login('KH9');
select public.log_store_hit(t.id('q1'), 'view'); select public.log_store_hit(t.id('q1'), 'view'); select public.log_store_hit(t.id('q1'), 'contact'); select public.log_store_hit(t.id('q1'), 'la');
select t.login('CHU'); select public.log_store_hit(t.id('q1'), 'view');
select t.is('một người một lần mỗi ngày, chủ không được đếm, loại lạ bỏ qua', (select views = 1 and contacts = 1 and directions = 0 from public.store_stats where store_id = t.id('q1')));
select t.login('KHAC'); select t.is('người khác không xem được số liệu', not exists (select 1 from public.store_stats where store_id = t.id('q1')));
select t.denied('không tự sửa số liệu', $$update public.store_stats set views = 999$$);
select t.login('guest'); select t.is('khách không đọc được số liệu', t.code($$select * from public.store_stats$$) = '42501');
select public.log_store_hit(t.id('q1'), 'direction');
reset role;
-- Khách tự khai thêm địa chỉ giả ở đầu chuỗi: chỉ địa chỉ cuối (do máy chủ nối vào) mới tính.
select t.login('guest');
select set_config('request.headers', '{"x-forwarded-for":"10.0.0.1, 203.0.113.7"}', true), public.log_store_hit(t.id('q1'), 'contact');
select set_config('request.headers', '{"x-forwarded-for":"10.0.0.2, 203.0.113.7"}', true), public.log_store_hit(t.id('q1'), 'contact');
reset role;
select t.is('đổi địa chỉ giả không đếm thêm được', (select contacts = 2 from public.store_stats where store_id = t.id('q1')));
select t.is('khách được đếm', (select directions = 1 from public.store_stats where store_id = t.id('q1')));
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
