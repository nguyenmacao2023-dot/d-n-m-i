-- Kiểm thử room_location.sql. Chưa vá thì có mục hỏng: máy chủ giữ nguyên điểm chính xác chưa được xác nhận. CHUTRO chủ trọ.
reset role; truncate t.log; delete from private.throttle;
insert into auth.users (id) values (t.id('CHUTRO'));
create function t.tin_tro(p jsonb, cat text default 'tim-tro', gia text default '2000') returns jsonb language sql as $$ select t.data(gia) || jsonb_build_object('category_id', cat, 'category_data', jsonb_build_object('roomType', 'Phòng riêng', 'place', p)) $$;
create function t.noi_tin(k text) returns jsonb language sql as $$ select category_data -> 'place' from public.listings where id = t.id(k) $$;
grant execute on function t.tin_tro(jsonb, text, text), t.noi_tin(text) to anon, authenticated;
-- Tin đã đăng từ trước, có ghim chính xác và không có dấu xác nhận. Ghi bằng quyền chủ database, tắt trigger, để giống dữ liệu cũ.
set session_replication_role = replica;
insert into public.listings (id, owner_id, category_id, title, description, price, currency, area, category_data, status, published_at)
  values (t.id('cu'), t.id('CHUTRO'), 'tim-tro', 'Phòng cũ', 'Phòng cũ đã ghim', 1500, 'MOP', 'taipa', '{"roomType":"Phòng riêng","place":{"name":"Cũ","lat":22.20561,"lng":113.54789}}', 'published', now());
set session_replication_role = origin;

select t.login('CHUTRO');
select public.save_listing(t.id('gan'), t.tin_tro('{"name":"Gần chợ","lat":22.20561,"lng":113.54789,"near":true,"url":"https://maps.app.goo.gl/x"}'), '{}');
select t.is('gần đúng: máy chủ tự làm tròn và bỏ liên kết', t.noi_tin('gan') = '{"name":"Gần chợ","lat":22.206,"lng":113.547,"near":true}');
select public.save_listing(t.id('gan'), t.tin_tro(t.noi_tin('gan'), gia => '2100'), '{}');
select t.is('gần đúng: lưu lại không lệch thêm', t.noi_tin('gan') = '{"name":"Gần chợ","lat":22.206,"lng":113.547,"near":true}');
select public.save_listing(t.id('khong'), t.tin_tro('{"name":"Nhà A","lat":22.20561,"lng":113.54789}'), '{}');
select t.is('điểm chính xác chưa xác nhận: chỉ còn tên', t.noi_tin('khong') = '{"name":"Nhà A"}');
select public.save_listing(t.id('lk'), t.tin_tro('{"name":"Nhà A","url":"https://maps.app.goo.gl/x"}'), '{}');
select t.is('liên kết chưa xác nhận: bỏ', t.noi_tin('lk') = '{"name":"Nhà A"}');
select public.save_listing(t.id('dung'), t.tin_tro('{"lat":22.20561,"lng":113.54789,"exact":true}'), '{}');
select t.is('đã xác nhận: giữ nguyên', t.noi_tin('dung') = '{"lat":22.20561,"lng":113.54789,"exact":true}');
select public.save_listing(t.id('meo'), t.tin_tro('{"lat":"22.20561","lng":113.54789,"near":true}'), '{}');
select t.is('gần đúng nhưng tọa độ là chữ: bỏ tọa độ', not t.noi_tin('meo') ?| array['lat', 'lng', 'url']);
select public.save_listing(t.id('haidau'), t.tin_tro('{"lat":22.20561,"lng":113.54789,"near":true,"exact":true}'), '{}');
select t.is('có cả hai dấu: theo mức kín hơn', t.noi_tin('haidau') = '{"lat":22.206,"lng":113.547,"near":true}');
select public.save_listing(t.id('ban'), t.tin_tro('{"lat":22.20561,"lng":113.54789}', 'thanh-ly'), '{}');
select t.is('tin bán đồ: không đổi gì', t.noi_tin('ban') = '{"lat":22.20561,"lng":113.54789}');
select public.save_listing(t.id('ban'), t.tin_tro('{"lat":22.20561,"lng":113.54789}'), '{}');
select t.is('đổi tin bán thành tin trọ: ghim không tự theo', not t.noi_tin('ban') ?| array['lat', 'lng', 'url']);
select public.save_listing(t.id('trong'), t.data('2000') || '{"category_id":"tim-tro","category_data":{"roomType":"Phòng riêng"}}', '{}');
select t.is('tin trọ không ghi địa điểm vẫn đăng được', (select category_data = '{"roomType":"Phòng riêng"}' from public.listings where id = t.id('trong')));
select public.save_listing(t.id('cu'), t.tin_tro('{"name":"Cũ","lat":22.20561,"lng":113.54789}', gia => '1700'), '{}');
select t.is('tin cũ sửa giá: địa điểm cũ còn nguyên', (select price = 1700 and category_data -> 'place' = '{"name":"Cũ","lat":22.20561,"lng":113.54789}' from public.listings where id = t.id('cu')));
select public.save_listing(t.id('cu'), t.tin_tro('{"name":"Cũ","lat":22.19,"lng":113.54}'), '{}');
select t.is('tin cũ đổi ghim mà chưa xác nhận: chỉ còn tên', t.noi_tin('cu') = '{"name":"Cũ"}');
select t.is('ghi thẳng vào bảng cũng qua kiểm tra', t.code($$update public.listings set category_data = '{"place":{"lat":22.20561,"lng":113.54789}}' where id = t.id('dung')$$) = 'ok' and not t.noi_tin('dung') ?| array['lat', 'lng', 'url']);
select t.login('guest');
select t.is('khách đọc API không thấy điểm chính xác của tin gần đúng', (select category_data::text !~ '22\.2056|113\.5478' from public.listings where id = t.id('gan')));
reset role;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
