-- Kiểm thử saved_searches.sql. SK người tìm, SB người tìm thứ hai, SD SE người đăng, ST chủ cửa hàng.
select to_regclass('public.saved_searches') is null as chua \gset
\if :chua
  select 'LỖI: chưa có chỗ giữ tìm kiếm, nên không báo được tin mới';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
insert into auth.users (id) select t.id(k) from unnest(array['SK','SB','SD','SE','ST']) k; insert into public.user_roles values (t.id('ST'), 'merchant');
insert into private.push_devices values ('https://fcm.googleapis.com/fcm/send/sk', t.id('SK'), repeat('B', 87), repeat('a', 22));
create function t.luu(p_hash text, p_rule text) returns text language sql as $$ select t.code(format('insert into public.saved_searches (hash, rule) values (%L, %L)', p_hash, p_rule)) $$;
create function t.phong(k text, p_gia text, p_them jsonb default '{}', p_ten text default 'Phòng trọ sạch sẽ') returns void language sql as $$
  select public.save_listing(t.id(k), t.data(p_gia, '+853 0000 5678', p_ten) || '{"category_id":"tim-tro","description":"Gần trạm xe buýt"}' || jsonb_build_object('category_data', '{"roomType":"Phòng riêng"}'::jsonb || p_them), '{}') $$;
-- Cho thời gian trôi rồi chạy một lượt: mọi mốc cũ lùi lại p_lui, tin vừa đăng coi như đăng hai phút trước.
create function t.quay(p_lui interval default '4 hours') returns int language plpgsql security definer as $$ begin
  update public.saved_searches set checked_at = checked_at - p_lui, told_at = told_at - p_lui;
  update public.listings set published_at = published_at - case when published_at > now() - interval '1 minute' then interval '2 minutes' else p_lui end;
  return private.tell_saved_searches(); end $$;
create function t.dem(k text) returns bigint language sql security definer as $$ select count(*) from public.saved_searches where user_id = t.id(k) $$;
create function t.hop(k text) returns text language sql security definer as $$ select coalesce(string_agg(l.title, '|' order by n.created_at, l.title), '') from public.notifications n join public.posts p on p.id = n.post_id join public.listings l on l.id = p.listing_id where n.recipient_id = t.id(k) and n.type::text = 'listing_match' $$;
create function t.khop(k text, r text) returns boolean language sql security definer as $$ select private.fits_search(l, r::jsonb) from public.listings l where id = t.id(k) $$;
grant execute on function t.luu(text, text), t.phong(text, text, jsonb, text), t.quay(interval), t.hop(text), t.khop(text, text), t.dem(text) to anon, authenticated;

-- ---- 1. Quyền
select t.login('guest'); select t.is('khách không đọc, không ghi', t.code('select hash from public.saved_searches') = '42501' and t.luu('#/danh-muc/tim-tro', '{}') = '42501');
select t.login('SK');
select t.is('lưu được', t.luu('#/danh-muc/tim-tro?khu=taipa&max=3000&currency=MOP', '{"cats":["tim-tro"],"area":"taipa","currency":"MOP","max":3000}') = 'ok');
select t.is('lưu trùng thì không thành hai', t.luu('#/danh-muc/tim-tro?khu=taipa&max=3000&currency=MOP', '{}') = '23505');
select t.is('địa chỉ lạ, điều kiện sai dạng, quá dài: không nhận', t.luu('https://evil.example', '{}') = '23514' and t.luu('#/danh-muc/x', '[]') = '23514' and t.luu('#/danh-muc/x', json_build_object('a', repeat('x', 7000))::text) = '23514');
select t.is('không lưu hộ người khác', t.code(format('insert into public.saved_searches (user_id, hash, rule) values (%L, ''#/danh-muc/am-thuc'', ''{}'')', t.id('SB'))) = '42501');
select t.is('không tự đặt giờ báo, không sửa', t.code('insert into public.saved_searches (hash, rule, told_at) values (''#/danh-muc/x'', ''{}'', now())') = '42501' and t.code('update public.saved_searches set rule = ''{}''') = '42501' and t.code('select rule from public.saved_searches') = '42501');
select t.login('SB'); select t.is('không thấy, không xóa của người khác', (select count(hash) = 0 from public.saved_searches)); delete from public.saved_searches where user_id = t.id('SK');
select t.is('tối đa 10', (select string_agg(t.luu('#/danh-muc/n' || g, '{"cats":["khong-co"]}'), ',' order by g) from generate_series(1, 11) g) = repeat('ok,', 10) || 'CB008'); delete from public.saved_searches where hash <> '#/danh-muc/n1';
select t.is('người khác vẫn còn', t.dem('SK') = 1);

-- ---- 2. Báo
select t.login('SD'); select t.phong('s-p1', '2500'); select t.is('đăng tin không tự báo ngay', t.hop('SK') = '');
select t.is('lượt chạy: có tin hợp thì báo một lần', t.quay() = 1 and t.hop('SK') = 'Phòng trọ sạch sẽ'); select t.is('đẩy ra máy đã bật', t.da_bao() = 1);
reset role; select t.is('gói đẩy có tên tin và đường tới tin', (select t.viec('notification', id) @> jsonb_build_object('type', 'listing_match', 'text', 'Phòng trọ sạch sẽ', 'listing', t.id('s-p1')) from public.notifications where recipient_id = t.id('SK')));
select t.is('chạy lại không báo lại tin cũ', t.quay() = 0 and t.da_bao() = 1); select t.is('không hợp thì không báo', t.hop('SB') = '');
select t.login('SD'); select t.phong('s-p2', '9000', '{}', 'Phòng trọ quá giá'); select t.is('quá giá thì không báo', t.quay() = 0 and t.hop('SK') = 'Phòng trọ sạch sẽ');
select t.phong('s-p3', '2000', '{}', 'Phòng trọ thứ ba'); select t.is('lời báo chưa đọc: chuyển sang tin mới, không reo thêm', t.quay() = 0 and t.hop('SK') = 'Phòng trọ thứ ba' and t.da_bao() = 1);
select t.login('SK'); update public.notifications set read_at = now() where recipient_id = t.id('SK'); select t.login('SD'); select t.phong('s-p4', '2100', '{}', 'Phòng trọ thứ tư');
select t.is('chưa đủ 3 tiếng thì chờ', t.quay('1 hour') = 0 and t.da_bao() = 1); select t.is('đủ 3 tiếng thì báo tin đã chờ', t.quay() = 1 and t.hop('SK') = 'Phòng trọ thứ ba|Phòng trọ thứ tư' and t.da_bao() = 2);
update public.listings set status = 'sold' where id = t.id('s-p4'); select t.is('bán rồi thì gỡ lời báo', t.hop('SK') = 'Phòng trọ thứ ba');
select t.phong('s-p5', '2200', '{}', 'Phòng trọ thứ năm'); update public.listings set status = 'draft' where id = t.id('s-p5'); select t.is('tin không còn hiện thì không báo', t.quay() = 0);
select t.login('SK'); select t.phong('s-cua-minh', '2300', '{}', 'Phòng của chính SK'); select t.is('không báo tin của mình', t.quay() = 0);
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('SK'), t.id('SE')); select t.login('SE'); select t.phong('s-chan', '2300', '{}', 'Phòng của người bị chặn'); select t.is('đã chặn nhau thì không báo', t.quay() = 0);
select t.login('SB'); insert into public.user_follows (follower_id, following_id) values (t.id('SB'), t.id('SD')); select t.is('SB tìm mọi phòng', t.luu('#/danh-muc/tim-tro', '{"cats":["tim-tro"]}') = 'ok'); select t.login('SD'); select t.phong('s-p6', '8000', '{}', 'Phòng trọ thứ sáu');
select t.is('đã được báo vì theo dõi người đăng thì thôi', t.quay() = 0 and t.hop('SB') = '');
select t.login('SB'); delete from public.saved_searches; delete from public.user_follows where follower_id = t.id('SB'); select t.login('SD'); select t.phong('s-p7', '8100', '{}', 'Phòng trọ thứ bảy'); select t.is('tắt chuông thì thôi', t.quay() = 0 and t.hop('SB') = '');
-- Điều kiện hỏng của một người không chặn lượt chạy của người khác.
select t.login('SB'); select t.is('điều kiện vô nghĩa vẫn lưu', t.luu('#/danh-muc/a', '{"cats":5,"fields":{"a":1}}') = 'ok' and t.luu('#/danh-muc/b', '{"min":"abc"}') = 'ok' and t.luu('#/danh-muc/c', '{"words":[{"w":"("},{"w":null}]}') = 'ok');
select t.login('SD'); select t.phong('s-p8', '2400', '{}', 'Phòng trọ thứ tám'); reset role; update public.notifications set read_at = now(); select t.is('người khác vẫn được báo', t.quay() = 1 and t.hop('SK') like '%thứ tám' and t.hop('SB') = '');

-- ---- 3. Từng loại điều kiện. Chuỗi điều kiện ở đây là đúng thứ ruleOf (js/services/search-rule.js) soạn ra; tests/dot-ba.test.mjs đối chiếu.
select t.login('SD');
select t.phong('s-q', '2800', '{"roomKind":"Cho thuê","amenities":["Wifi","Bếp","Máy giặt"],"moveIn":"2027-01-05"}');
select public.save_listing(t.id('s-viec'), t.data('9000', '+853 0000 5678', 'Quán Việt cần người') || '{"category_id":"viec-lam","description":"Làm ở Taipa","category_data":{"jobKind":"Tuyển người","jobType":"Toàn thời gian","board":"Bao ăn ở","payPer":"tháng","position":"Phụ bếp"}}', '{}');
select public.save_listing(t.id('s-pho'), t.data('45', '+853 0000 5678', 'Phở bò tái') || '{"category_id":"am-thuc","description":"Bán mỗi sáng","area":"cotai","category_data":{"dishType":"Phở & Bún"}}', '{}');
select public.save_listing(t.id('s-tang'), t.data('0', '+853 0000 5678', 'Tặng bàn học') || '{"area":"coloane"}', '{}');
select t.is('lọc phòng: giá, khu, tiện nghi, ngày vào ở', t.khop('s-q', '{"cats":["tim-tro"],"area":"taipa","currency":"MOP","max":3000,"fields":[{"k":"roomKind","in":["Cho thuê"],"orNone":true},{"k":"moveIn","until":"2027-01-10"},{"k":"amenities","has":["Wifi","Bếp"]}]}'));
select t.is('thiếu một tiện nghi, vào ở muộn hơn, khác khu, khác loại tiền: không', not t.khop('s-q', '{"fields":[{"k":"amenities","has":["Wifi","Thang máy"]}]}') and not t.khop('s-q', '{"fields":[{"k":"moveIn","until":"2027-01-04"}]}') and not t.khop('s-q', '{"area":"cotai"}') and not t.khop('s-q', '{"currency":"HKD","max":3000}'));
select t.is('tin cũ thiếu trường tính theo giá trị ngầm', t.khop('s-p1', '{"fields":[{"k":"roomKind","in":["Cho thuê"],"orNone":true}]}') and not t.khop('s-p1', '{"fields":[{"k":"roomKind","in":["Cần thuê"]}]}') and not t.khop('s-p1', '{"fields":[{"k":"moveIn","until":"2027-01-10"}]}'));
select t.is('việc: bao ăn tính cả bao ăn ở', t.khop('s-viec', '{"cats":["viec-lam"],"fields":[{"k":"board","in":["Bao ăn","Bao ăn ở"]}]}') and not t.khop('s-viec', '{"fields":[{"k":"board","in":["Không bao"]}]}'));
select t.is('từ khóa: trọn từ, không báo "phòng" cho người tìm "phở"', t.khop('s-pho', '{"words":[{"w":"pho"}]}') and not t.khop('s-q', '{"words":[{"w":"pho"}]}') and t.khop('s-q', '{"words":[{"w":"phong"},{"w":"tro"}]}') and not t.khop('s-q', '{"words":[{"w":"phong"},{"w":"nha"}]}'));
select t.is('từ khóa trúng khu vực hoặc lựa chọn của tin', t.khop('s-q', '{"words":[{"w":"phong"},{"w":"taipa","areas":["taipa"]}]}') and not t.khop('s-pho', '{"words":[{"w":"pho"},{"w":"taipa","areas":["taipa"]}]}') and t.khop('s-q', '{"words":[{"w":"rieng","data":{"roomType":["Phòng riêng"]}}]}'));
select t.is('miễn phí', t.khop('s-tang', '{"cats":["thanh-ly"],"free":true}') and not t.khop('s-pho', '{"free":true}'));
select t.is('tin cá nhân không phải tin cửa hàng, không có bản đồ', not t.khop('s-pho', '{"store":true}') and not t.khop('s-pho', '{"store":true,"map":true}'));
update public.listings set is_available = false where id = t.id('s-pho'); select t.is('hết món', not t.khop('s-pho', '{"available":true}') and t.khop('s-q', '{"available":true}'));
update public.listings set category_data = category_data || '{"deadline":"2020-01-01"}' where id = t.id('s-viec'); select t.is('quá hạn nộp', not t.khop('s-viec', '{"available":true}'));
select t.login('ST'); select public.save_store(t.id('s-quan'), t.shop()); select public.save_listing(t.id('s-mon'), t.data('30', '+853 0000 5678', 'Cơm tấm sườn') || jsonb_build_object('category_id', 'am-thuc', 'store_id', t.id('s-quan'), 'category_data', '{"dishType":"Cơm & Xôi"}'::jsonb), '{}');
select t.is('tin của cửa hàng: khớp cả tên cửa hàng', t.khop('s-mon', '{"store":true}') and t.khop('s-mon', (select jsonb_build_object('words', jsonb_build_array(jsonb_build_object('w', split_part(regexp_replace(private.fold(name), '[^a-z0-9]+', ' ', 'g'), ' ', 1))))::text from public.stores where id = t.id('s-quan'))));

-- ---- 4. Xóa tài khoản
reset role; delete from auth.users where id = t.id('SK'); select t.is('xóa tài khoản là hết', not exists (select 1 from public.saved_searches where user_id = t.id('SK')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
