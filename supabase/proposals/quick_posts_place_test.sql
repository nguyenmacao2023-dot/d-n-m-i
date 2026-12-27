-- PK: người gửi, PQ: quản trị viên.
reset role; truncate t.log; truncate public.quick_posts; insert into auth.users (id) select t.id(k) from unnest(array['PK','PQ']) k;
insert into public.user_roles values (t.id('PQ'), 'admin');
create function t.dat(b text, p jsonb) returns text language sql as $$ select t.code(format('select public.submit_quick_post_at(%L, %L, p_place => %L)', b, '62123456', p)) $$;
grant execute on function t.dat(text, jsonb) to anon, authenticated;
select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('khách không gọi được', t.dat('Bán tủ lạnh còn mới', null) = '42501');
select t.login('PK');
select t.is('gần đúng thì gửi được', t.dat('Bán tủ lạnh gần đúng', '{"lat": 22.20471, "lng": 113.54812, "near": true, "name": "Ba Đèn"}') = 'ok');
select t.is('chính xác thì gửi được', t.dat('Bán tủ lạnh chính xác', '{"lat": 22.20471, "lng": 113.54812, "exact": true}') = 'ok');
select t.is('không gắn vị trí vẫn gửi được', t.dat('Bán tủ lạnh không gắn', null) = 'ok');
select t.is('ngoài Macao hay sai kiểu thì từ chối', t.dat('Bán tủ lạnh ở xa', '{"lat": 21.0, "lng": 105.8}') = '22P02' and t.dat('Bán tủ lạnh hỏng', '{"lat": "x"}') = '22P02');
reset role;
select 'LỖI: ' || name from t.log where not ok; -- chưa vá thì dừng ở đây vì chưa có cột place
select t.is('gần đúng: điểm thật không được lưu', (select place = '{"lat": 22.206, "lng": 113.547, "near": true, "name": "Ba Đèn"}' from public.quick_posts where body like '%gần đúng'));
select t.is('chính xác: giữ đúng điểm, có dấu đồng ý', (select place = '{"lat": 22.20471, "lng": 113.54812, "exact": true}' from public.quick_posts where body like '%chính xác'));
select t.is('không gắn thì trống', (select place is null from public.quick_posts where body like '%không gắn') and (select count(*) = 3 from public.quick_posts));
select t.login('PQ');
select t.is('tách tin giữ vị trí theo đoạn chữ', (select public.split_quick_post(id, '[{"shots":[],"body":"Bán tủ lạnh một","draft":{}},{"shots":[],"body":"Bán tủ lạnh hai","draft":{}}]') = 2 from public.admin_quick_posts() where body like '%chính xác'));
select t.is('cả hai phần đều có vị trí', (select count(*) = 2 from public.admin_quick_posts() where body in ('Bán tủ lạnh một', 'Bán tủ lạnh hai') and place ? 'exact'));
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
