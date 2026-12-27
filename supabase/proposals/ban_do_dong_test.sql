-- Kiểm thử ban_do_dong.sql. BDA quản trị viên, BDL người chia sẻ và làm nghề, BDF theo dõi BDL, BDX người lạ, BDB bị BDL chặn.
select to_regprocedure('public.near_track(uuid, float8, float8)') is null as chua \gset
\if :chua
  select 'LỖI: chưa có Đi theo mình và loại mới';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['BDA','BDL','BDF','BDX','BDB']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('BDA'), 'admin');
insert into public.user_follows values (t.id('BDF'), t.id('BDL')), (t.id('BDB'), t.id('BDL')); insert into public.user_blocks values (t.id('BDL'), t.id('BDB'));
create function t.bd_cho(k text, them jsonb default '{}') returns text language sql as $$ select t.code(format('select public.suggest_spot(%L, %L::jsonb)', t.id(k), '{"name":"Cô Hương sửa đồ","kind":"sua-do","area":"peninsula","about":"Lên gấu","price":"từ 30 MOP","hours":"18:00 tới 22:00","latitude":22.20123,"longitude":113.54321}'::jsonb || them)) $$;
create function t.bd_di(them jsonb default '{}') returns text language sql as $$ select t.code(format('select public.near_put(%L::jsonb)', '{"mood":"dao","body":"Đi dạo phố","lat":22.19123,"lng":113.55234,"hours":2,"adult":true,"live":true,"all":true}'::jsonb || them)) $$;
create function t.di_luot() returns uuid language sql stable security definer as $$ select id from private.near where user_id = t.id('BDL') $$;
create function t.di_xem() returns jsonb language sql stable as $$ select public.near_list()->'items'->0 $$;
create function t.di_dung(la float8) returns boolean language sql stable as $$ select coalesce((t.di_xem()->>'lat')::float8 = la and (t.di_xem()->>'is_exact')::boolean, false) $$;
grant execute on function t.bd_cho(text, jsonb), t.bd_di(jsonb), t.di_luot(), t.di_xem(), t.di_dung(float8) to anon, authenticated;

select t.login('BDL');
select t.is('làm nghề tại nhà gửi được', t.bd_cho('c1', '{"is_mine":true,"is_home":true,"address":"Rua 5, 3A"}') = 'ok'); reset role;
select t.is('tại nhà: làm tròn, bỏ địa chỉ, không hỏi thêm', (select latitude <> 22.20123 and abs(latitude - 22.20123) < 0.0012 and address = '' and ask = '' and owner_id = t.id('BDL') and is_home from public.places where id = t.id('c1')));
select t.login('BDL'); select t.is('tại nhà mà ghi số phòng thì từ chối', t.bd_cho('c2', '{"is_mine":true,"is_home":true,"about":"phòng 302"}') = 'CB021');
select t.is('mách người khác thì không ghi là tại nhà được', t.bd_cho('c3', '{"is_home":true,"kind":"ve-bay","address":"Rua 1","name":"Vé rẻ"}') = 'ok'); select t.is('loại tự gõ phải có chữ', t.bd_cho('c4', '{"kind":"khac"}') = '23514' and t.bd_cho('c4', '{"kind":"khac","kind_text":"Bán lọ hoa","is_mine":true}') = 'ok'); select t.is('không nhận loại lạ, nhà trọ', t.bd_cho('c5', '{"kind":"nha-tro"}') = '23514');
reset role; select t.is('chỗ của người khác không gắn chủ', (select owner_id is null and not is_home and latitude = 22.20123 from public.places where id = t.id('c3')));
select t.login('BDL'); select t.is('đề xuất của tôi có giá và giờ', public.my_spots() @> '[{"price":"từ 30 MOP","is_home":true,"is_mine":true}]');
select t.login('BDA'); select public.review_spot(t.id('c1'), 'checked', '', '{"name":"Cô Hương","address":"Rua 5","price":"từ 35 MOP","latitude":22.20123,"owner_id":null,"is_home":false}'); select public.review_spot(t.id('c3'), 'approved');
reset role; select t.is('quản trị viên sửa cũng không lộ địa chỉ nhà', (select name = 'Cô Hương' and price = 'từ 35 MOP' and address = '' and is_home and latitude <> 22.20123 and owner_id = t.id('BDL') from public.places where id = t.id('c1')));
select t.login('guest'); select t.is('khách thấy hình người làm nghề, không thấy ai mách chỗ', (select array_agg(place_id) from public.spot_people()) = array[t.id('c1')] and t.code('select submitted_by from public.places') = '42501');
select t.login('BDB'); select t.is('người bị chặn không thấy người làm nghề', (select count(*) from public.spot_people()) = 0);
select t.login('BDX'); select t.is('người khác không gỡ được', t.code(format('select public.drop_spot(%L)', t.id('c1'))) = 'P0002'); select t.login('BDL'); select t.is('không rút chỗ đã duyệt của quán khác', t.code(format('select public.drop_spot(%L)', t.id('c3'))) = 'P0002'); select public.drop_spot(t.id('c1')); reset role; select t.is('tự gỡ được', not exists (select 1 from public.places where id = t.id('c1')));

select t.login('BDL'); select t.is('đi theo mình: gửi được, nửa giờ cũng được', t.bd_di('{"hours":0.5}') = 'ok' and t.bd_di() = 'ok'); select t.is('mình thấy đúng điểm mình', t.di_dung(22.19123));
select t.login('BDX'); select t.is('người lạ thấy khu, không thấy điểm', (t.di_xem()->>'is_live')::boolean and not t.di_dung(22.19123) and t.di_xem()::text !~ '22\.19123|113\.55234' and t.di_xem()->'pals' = 'null');
select public.near_ask(t.di_luot()); select t.is('xin rồi thì chờ', t.di_xem()->>'asked' = 'ask' and not t.di_dung(22.19123)); select t.is('không tự đồng ý được', t.code(format('select public.near_answer(%L, true)', t.id('BDX'))) = 'P0002');
select t.login('BDB'); select t.is('người bị chặn không xin được', t.code(format('select public.near_ask(%L)', t.di_luot())) = 'P0002');
select t.login('BDL'); select t.is('chủ thấy ai xin', t.di_xem()->'pals'->0->>'state' = 'ask' and (public.near_track(t.di_luot(), 22.19555, 113.55111)->>'asks')::int = 1); select public.near_answer(t.id('BDX'), true);
select t.login('BDX'); select t.is('đồng ý rồi thì thấy điểm mới nhất', t.di_dung(22.19555)); select t.is('người khác không dời hộ', public.near_track(t.di_luot(), 22.15, 113.55) is null and t.di_dung(22.19555));
select t.login('BDF'); select t.is('chưa được đồng ý thì người theo dõi cũng chỉ thấy khu', not t.di_dung(22.19555) and t.di_xem()->>'asked' = '');
reset role; update private.near set moved_at = now() - interval '16 minutes'; select t.login('BDX'); select t.is('mười lăm phút không cập nhật thì hết thấy điểm', not t.di_dung(22.19555));
select t.login('BDL'); select public.near_track(t.di_luot(), 22.19666, 113.55); select public.near_pause(t.di_luot()); select t.login('BDX'); select t.is('gần nhà thì ẩn hẳn', t.di_xem()->'lat' = 'null' and t.di_xem()->>'is_paused' = 'true'); reset role; select t.is('gần nhà: điểm bị xóa', (select x_lat is null from private.near));
select t.login('BDL'); select public.near_track(t.di_luot(), 22.19777, 113.55); select t.login('BDX'); select t.is('đi tiếp thì hiện lại', t.di_dung(22.19777)); select t.login('BDL'); select public.near_answer(t.id('BDX'), false); select t.login('BDX'); select public.near_ask(t.di_luot()); select t.is('rút lại thì thôi, không xin lại được', not t.di_dung(22.19777) and t.di_xem()->>'asked' = 'no');
select t.is('ngoài Macao thì không nhận', t.login('BDL') is null or t.code(format('select public.near_track(%L, 10, 113.55)', t.di_luot())) = '23514');
select t.login('BDL'); select public.near_move(t.di_luot(), 22.1551, 113.5571); reset role; select t.is('chọn khu tay thì thôi đi theo', (select not is_live and x_lat is null from private.near));
select t.login('BDL'); select t.bd_di('{"open":true}'); select t.login('BDX'); select t.is('chủ tự mở đúng điểm thì ai cũng thấy', t.di_dung(22.19123));
select t.login('BDL'); select t.is('chọn người mà chưa chọn ai', t.bd_di('{"pick":true}') = 'CB024' and t.bd_di(jsonb_build_object('pick', true, 'pals', jsonb_build_array(t.id('BDB')))) = 'CB024'); select t.bd_di(jsonb_build_object('pick', true, 'pals', jsonb_build_array(t.id('BDX'))));
select t.login('BDX'); select t.is('người được chọn thấy đúng điểm', t.di_dung(22.19123)); select t.login('BDF'); select t.is('người theo dõi không được chọn thì không thấy gì', t.di_xem() is null); select t.is('khách, người thường không đọc thẳng', t.code('select * from private.near_pals') = '42501'); select t.login('guest'); select t.is('khách không dùng được', t.code(format('select public.near_track(%L, 22.19, 113.55)', t.di_luot())) = '42501');
select t.login('BDL'); select public.near_off(); reset role; select t.is('tắt là mất hết', (select count(*) from private.near) = 0 and (select count(*) from private.near_pals) = 0);
select t.id('BDL') as u \gset
delete from auth.users where id = :'u'; select t.is('xóa tài khoản thì chỗ làm nghề đi theo', (select count(*) from public.places where owner_id = :'u') = 0);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
