-- Kiểm thử quanh_day.sql. NDA quản trị viên, NDL người chia sẻ, NDF theo dõi NDL, NDX người lạ, NDB bị NDL chặn.
select to_regprocedure('public.near_put(jsonb)') is null as chua \gset
\if :chua
  select 'LỖI: chưa có Quanh đây';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
insert into auth.users (id) select t.id(k) from unnest(array['NDA','NDL','NDF','NDX','NDB']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('NDA'), 'admin');
insert into private.push_devices values ('https://fcm.googleapis.com/fcm/send/QA', t.id('NDA'), repeat('B', 87), repeat('a', 22));
insert into public.user_follows values (t.id('NDF'), t.id('NDL')), (t.id('NDB'), t.id('NDL')); insert into public.user_blocks values (t.id('NDL'), t.id('NDB'));
create or replace function t.dem_bao(loai text) returns bigint language sql security definer as $$ select count(*) from net.sent where body->>'kind' = loai $$;
create or replace function t.khoa() returns text language sql security definer as $$ select value from private.app_secret where name = 'push_key' $$;
create function t.qd(them jsonb default '{}') returns jsonb language sql immutable as $$ select '{"mood":"nhau","body":"Trên bar vui lắm anh em","lat":22.19123,"lng":113.55234,"hours":2,"adult":true}'::jsonb || them $$;
create function t.qd_gui(them jsonb default '{}') returns text language sql as $$ select t.code(format('select public.near_put(%L::jsonb)', t.qd(them))) $$;
create function t.qd_dem() returns int language sql stable as $$ select jsonb_array_length(public.near_list()->'items') $$;
create function t.qd_luot() returns uuid language sql stable security definer as $$ select id from private.near where user_id = t.id('NDL') $$;
grant execute on function t.qd(jsonb), t.qd_gui(jsonb), t.qd_dem(), t.qd_luot() to anon, authenticated; revoke execute on function t.khoa() from public;

select t.login('guest'); select t.is('khách không xem, không gửi được', t.qd_gui() = '42501' and t.code('select public.near_list()') = '42501');
select t.login('NDL'); select t.is('chưa xác nhận 18 tuổi, thời gian lạ, ngoài Macao: từ chối', t.qd_gui('{"adult":false}') = 'CB023' and t.qd_gui('{"hours":9}') = '22023' and t.qd_gui('{"lat":10}') = '23514');
select t.is('số nhà, số phòng, số điện thoại: từ chối', t.qd_gui('{"body":"Qua phòng 302 nha"}') = 'CB021' and t.qd_gui('{"body":"Nhậu ở nhà mình"}') = 'CB021' and t.qd_gui('{"body":"gọi 6234 5678"}') = 'CB021' and t.qd_gui('{"spot":"Lầu 5"}') = 'CB021');
select t.is('gửi được', t.qd_gui() = 'ok'); reset role;
select t.is('điểm thật không được lưu: lệch về ô, trong vòng 200 m', (select (lat, lng) is distinct from (22.19123::float8, 113.55234::float8) and abs(lat - 22.19123) < 0.0012 and abs(lng - 113.55234) < 0.0013 from private.near));
select t.is('gọi AI đọc chữ', t.dem_bao('near') = 1);
select t.login('NDF'); select t.is('người theo dõi thấy', t.qd_dem() = 1); select t.login('NDX'); select t.is('người lạ không thấy', t.qd_dem() = 0 and t.code(format('select public.near_say(%L, ''like'')', t.qd_luot())) = 'P0002' and public.near_story(t.qd_luot()) = '[]');
select t.login('NDB'); select t.is('người bị chặn không thấy dù đang theo dõi', t.qd_dem() = 0); select t.is('không đọc thẳng bảng', t.code('select * from private.near') = '42501' and t.code('select public.near_brain_next(''x'')') = '42501' and t.code('select private.near_sweep()') = '42501');
select t.login('NDF'); select public.near_say(t.qd_luot(), 'like'), public.near_say(t.qd_luot(), 'join'); select public.near_say(t.qd_luot(), 'reply', 'Chờ em với'); select t.is('thích, lên đây, đáp', public.near_list()->'items'->0 @> '{"likes":1,"joins":1,"talks":1,"held":""}'); select public.near_say(t.qd_luot(), 'like'); select t.is('bấm lần nữa thì bỏ thích', public.near_list()->'items'->0 @> '{"likes":0}');
select t.is('không viết chuyện thay chủ, không gửi lời xấu', t.code(format('select public.near_say(%L, ''note'', ''giả'')', t.qd_luot())) = '42501' and t.code(format('select public.near_say(%L, ''reply'', ''cho vay nhanh'')', t.qd_luot())) = 'CB022');
select t.login('NDL'); select t.is('không tự thích mình', t.code(format('select public.near_say(%L, ''like'')', t.qd_luot())) = '42501'); select t.is('ảnh phải của mình', t.code(format('select public.near_say(%L, ''note'', '''', %L)', t.qd_luot(), t.id('NDF') || '/a.jpg')) = '42501');
select public.near_say(t.qd_luot(), 'note', 'Gọi thêm mồi', t.id('NDL') || '/a.jpg', 'Cảng ngoài'); select t.is('viết tiếp chuyện', jsonb_array_length(public.near_story(t.qd_luot())) = 3); -- join, reply, note
select public.near_move(t.qd_luot(), 22.1551, 113.5571); select t.is('đi sang khu khác', (public.near_list()->'items'->0->>'lat')::float8 between 22.153 and 22.157); select t.login('NDF'); select public.near_move(t.qd_luot(), 22.19, 113.55); select t.is('không dời chỗ của người khác', (public.near_list()->'items'->0->>'lat')::float8 < 22.16); select t.login('NDL');
select t.is('thêm giờ, tối đa sáu giờ', public.near_more() > now() + interval '170 minutes' and (select max(e) from (select public.near_more() e from generate_series(1, 1)) x) <= now() + interval '6 hours'); reset role;

select public.near_brain_next(t.khoa()) as doc \gset
select t.is('AI chỉ nhận chữ', :'doc' ~ 'Gọi thêm mồi' and :'doc' !~ '22\.1' and :'doc' !~ '113\.' and :'doc' !~ t.id('NDL')::text);
select t.is('đọc rồi thì thôi; sai khóa không có gì', public.near_brain_next(t.khoa()) = '[]' and public.near_brain_next('sai') is null and public.near_trash('sai') is null);
select public.near_brain_save(t.khoa(), array[t.qd_luot()]); select t.login('NDF'); select t.is('AI thấy xấu thì ẩn', t.qd_dem() = 0); select t.login('NDL'); select t.is('chủ biết đang bị giữ', public.near_list()->'items'->0->>'held' = 'ai');
select t.is('thành viên không xem được phần quản trị', t.code('select public.near_admin()') = '42501' and t.code(format('select public.near_review(%L, true)', t.qd_luot())) = '42501');
select t.login('NDA'); select t.is('chủ chợ thấy chữ, không thấy vị trí', jsonb_array_length(public.near_admin()->'held') = 1 and public.near_admin()::text !~ '113\.' and (public.admin_office()->>'held')::int = 1); select public.near_review(t.qd_luot(), true);
select t.login('NDF'); select t.is('cho hiện lại', t.qd_dem() = 1); select public.near_report(t.qd_luot(), 'quấy rối'); select t.is('chủ chợ đã xem là ổn thì báo thêm không tự ẩn', t.qd_dem() = 1);
select t.login('NDL'); select t.is('lời xấu thì giữ ngay', t.qd_gui('{"body":"Ai cần vay nhanh ới","all":true}') = 'ok'); select t.login('NDX'); select t.is('bị giữ thì không ai thấy', t.qd_dem() = 0);
select t.login('NDL'); select t.qd_gui('{"all":true,"spot":"Bar Sky"}'); reset role; select t.is('tên quán thì giữ đúng chỗ quán', (select lat = 22.19123 and spot = 'Bar Sky' from private.near)); select t.is('đổi lượt thì chuyện và ảnh cũ mất, ảnh vào thùng rác', (select count(*) from private.near_talk) = 0 and public.near_trash(t.khoa()) = array[t.id('NDL') || '/a.jpg']);
select t.is('xóa ảnh xong thì thùng rác trống', public.near_trash(t.khoa(), array[t.id('NDL') || '/a.jpg']) = '{}');
select t.login('NDX'); select t.is('mở cho mọi người thì người lạ thấy', t.qd_dem() = 1); select public.near_report(t.qd_luot(), 'lừa đảo'); select t.is('báo cáo thì ẩn ngay', t.qd_dem() = 0); select t.login('NDA'); select t.is('chủ chợ thấy lý do', public.near_admin()->'held'->0->>'reasons' ~ 'lừa đảo'); select public.near_review(t.qd_luot(), false); select t.login('NDL'); select t.is('bỏ thì mất hẳn', t.qd_dem() = 0);

select t.qd_gui('{"all":true}'); reset role; update private.cats set is_on = false where desk = 'near'; select t.login('NDX'); select t.is('công tắc tắt: không ai thấy, không ai gửi', t.qd_dem() = 0 and (public.near_list()->>'off')::boolean and t.qd_gui() = 'CB020'); reset role; update private.cats set is_on = true;
update private.cats set is_on = false where desk = 'land'; delete from private.near; select t.login('NDL'); select t.is('Thổ địa nghỉ: vẫn chặn số nhà', t.qd_gui('{"body":"Qua phòng 302"}') = 'CB021' and t.qd_gui('{"all":true}') = 'ok'); reset role; select t.is('Thổ địa nghỉ: AI không đọc', public.near_brain_next(t.khoa()) = '[]'); update private.cats set is_on = true;
update private.near set ends_at = now() - interval '1 second'; select t.login('NDX'); select t.is('hết giờ là hết thấy ngay', t.qd_dem() = 0); select t.login('NDL'); select t.is('chủ cũng hết', t.qd_dem() = 0 and public.near_more() is null); reset role; select private.near_sweep(); select t.is('máy chủ tự xóa hẳn', (select count(*) from private.near) = 0);
select t.login('NDL'); select t.qd_gui(); select public.near_off(); reset role; select t.is('tắt là xóa', (select count(*) from private.near) = 0);
select t.login('NDL'); select t.qd_gui(); reset role; delete from auth.users where id = t.id('NDL'); select t.is('xóa tài khoản thì mất theo', (select count(*) from private.near) = 0 and (select count(*) from private.near_reports) = 0);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
