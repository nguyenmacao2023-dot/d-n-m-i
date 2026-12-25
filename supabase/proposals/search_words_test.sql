-- Kiểm thử search_words.sql. Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['WA']) k;
create function t.co(k text, w text) returns boolean language sql security definer as $$ select search_text like '%' || private.fold(w) || '%' from public.listings where id = t.id(k) $$;
grant execute on function t.co(text, text) to anon, authenticated;
select t.login('WA');
select public.save_listing(t.id('w1'), t.data('9000', '+853 0000 5678', 'Quán Việt cần người') || '{"category_id":"viec-lam","category_data":{"jobType":"Thời vụ","position":"Phụ bếp","requirements":"Biết tiếng Quảng Đông","place":{"name":"Chợ Đỏ"}}}', '{}');
select public.save_listing(t.id('w2'), t.data('900', '+853 0000 5678', 'Bán máy cũ') || '{"category_id":"cong-nghe","category_data":{"deviceType":"Điện thoại","condition":"Mới","brand":"Samsung"}}', '{}');
select public.save_listing(t.id('w3'), t.data('900', '+853 0000 5678', 'Vé dịp Tết') || '{"category_id":"ve-may-bay","category_data":{"route":"Macao – Đà Nẵng","provider":"Air Macau"}}', '{}');
select t.is('tìm được theo công việc', t.co('w1', 'phụ bếp')); select t.is('theo yêu cầu và tên địa điểm', t.co('w1', 'quảng đông') and t.co('w1', 'chợ đỏ'));
select t.is('theo hãng', t.co('w2', 'samsung')); select t.is('theo tuyến bay và đơn vị', t.co('w3', 'da nang') and t.co('w3', 'air macau'));
select t.is('tên, nội dung, danh mục vẫn tìm được', t.co('w2', 'ban may') and t.co('w2', 'chắc chắn') and t.co('w2', 'cong nghe'));
update public.listings set category_data = category_data - 'brand' where id = t.id('w2'); select t.is('bỏ trường thì hết khớp', not t.co('w2', 'samsung'));
reset role;
-- Tin có sẵn: mô phỏng dòng cũ rồi tính lại như câu lệnh cuối của tệp; ngày đăng, hạn tin và ngày sửa không đổi.
create temp table truoc as select id, published_at, expires_at, updated_at, status, price from public.listings;
update public.listings set search_text = search_text;
select t.is('tính lại không đổi ngày đăng, hạn tin, ngày sửa', not exists (select 1 from truoc o join public.listings l using (id) where (o.published_at, o.expires_at, o.updated_at, o.status, o.price) is distinct from (l.published_at, l.expires_at, l.updated_at, l.status, l.price)));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
