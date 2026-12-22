-- Mở, sửa, xóa cửa hàng; gắn tin; ẩn cửa hàng. TG1, TG2: thương gia; KH: thành viên; QT: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['TG1','TG2','KH','QT']) k;
insert into public.user_roles values (t.id('TG1'), 'merchant'), (t.id('TG2'), 'merchant'), (t.id('QT'), 'admin');
create function t.shop(p jsonb default '{}') returns jsonb language sql stable as $$ select '{"name":" Quán Một ","store_type":"Quán ăn","area":"taipa","address":"Rua 1","phone":"+853 0000 0001"}'::jsonb || p $$;
create function t.hours(p text) returns text language sql stable as $$ select format('select public.save_store(t.id(''s1''), t.shop(jsonb_build_object(''opening_hours'', %L::jsonb)))', p) $$;
grant execute on function t.shop(jsonb), t.hours(text) to anon, authenticated;

select t.login('guest'); select t.is('khách không mở được', t.code($$select public.save_store(t.id('s0'), t.shop())$$) = '42501');
select t.login('KH'); select t.is('thành viên không mở được', t.code($$select public.save_store(t.id('s0'), t.shop())$$) = '42501');
select t.login('TG1');
select t.is('thương gia mở được', t.code($$select public.save_store(t.id('s1'), t.shop())$$) = 'ok');
select t.is('tên bỏ khoảng trắng, chủ đúng, chưa xác minh', exists (select 1 from public.stores where id = t.id('s1') and name = 'Quán Một' and owner_id = t.id('TG1') and not is_verified and not is_hidden));
select t.is('gửi lại cùng mã không sinh cửa hàng thứ hai: kết quả lệnh', t.code($$select public.save_store(t.id('s1'), t.shop('{"description":"mới"}'))$$) = 'ok');
select t.is('gửi lại cùng mã không sinh cửa hàng thứ hai', (select count(*) from public.stores where owner_id = t.id('TG1')) = 1);
select t.is('dữ liệu gửi kèm không tự nâng quyền: kết quả lệnh', t.code($$select public.save_store(t.id('s1'), t.shop('{"is_verified":true,"is_hidden":true,"follower_count":99,"owner_id":"00000000-0000-0000-0000-000000000001"}'))$$) = 'ok');
select t.is('dữ liệu gửi kèm không tự nâng quyền', exists (select 1 from public.stores where id = t.id('s1') and owner_id = t.id('TG1') and not is_verified and not is_hidden and follower_count = 0));
select t.denied('tự bỏ ẩn', $$update public.stores set is_hidden = false where id = t.id('s1')$$);

select t.is('giờ đúng dạng, hai ca, nửa đêm', t.code(t.hours('[[],[["10:30","14:30"],["17:00","23:30"]],[["00:00","24:00"]],[["18:00","02:00"]],[],[],[]]')) = 'ok');
select t.is('giờ sai: ' || h, t.code(t.hours(h)) = '23514') from unnest(array['[1,2,3,4,5,6,7]', '[[],[],[]]', '"x"', '[[["99:99","10:00"]],[],[],[],[],[],[]]', '[[["09:00"]],[],[],[],[],[],[]]', '[[["09:00","10:00"],["11:00","12:00"],["13:00","14:00"],["15:00","16:00"]],[],[],[],[],[],[]]', '[{},[],[],[],[],[],[]]', '[[["24:00","10:00"]],[],[],[],[],[],[]]']) h;
select t.is('từ chối: ' || d::text, t.code(format('select public.save_store(t.id(''s1''), t.shop(%L))', d)) = '23514') from unnest(array[
  '{"phone":"abc"}', '{"whatsapp":"--------"}', '{"facebook_url":"https://facebook.com.xau.example/x"}', '{"facebook_url":"https://facebook.com@xau.example/"}', '{"zalo_url":"https://xau.example/zalo.me/"}', '{"tiktok_url":"http://tiktok.com/x"}', '{"messenger_url":"javascript:alert(1)"}',
  '{"logo_url":"https://xau.example/a.jpg"}', '{"logo_url":"00000000-0000-0000-0000-000000000001/a.jpg"}', '{"name":"A"}', '{"latitude":22.1}', '{"area":"hong-kong"}']::jsonb[]) d;
select t.is('liên kết và ảnh đúng thì nhận', t.code(format('select public.save_store(t.id(''s1''), t.shop(%L))', jsonb_build_object('facebook_url', 'https://www.facebook.com/quan', 'zalo_url', 'https://zalo.me/85300000001', 'messenger_url', 'https://m.me/quan', 'tiktok_url', 'https://vt.tiktok.com/abc/', 'logo_url', t.id('TG1') || '/logo.jpg'))) = 'ok');

select t.is('gắn tin vào cửa hàng mình: kết quả lệnh', t.code($$select public.save_listing(t.id('tin-s1'), t.data('5') || jsonb_build_object('store_id', t.id('s1')), '{}')$$) = 'ok');
select t.is('gắn tin vào cửa hàng mình', (select store_id from public.listings where id = t.id('tin-s1')) = t.id('s1'));
select t.is('bản cũ không gửi store_id thì giữ nguyên: kết quả lệnh', t.code($$select public.save_listing(t.id('tin-s1'), t.data('6'), '{}')$$) = 'ok');
select t.is('bản cũ không gửi store_id thì giữ nguyên', (select store_id from public.listings where id = t.id('tin-s1')) = t.id('s1'));
select t.is('tối đa 3 cửa hàng', t.code($$select public.save_store(t.id('s2'), t.shop())$$) = 'ok' and t.code($$select public.save_store(t.id('s3'), t.shop())$$) = 'ok' and t.code($$select public.save_store(t.id('s4'), t.shop())$$) = 'CB002');
select t.is('đủ 3 vẫn sửa được', t.code($$select public.save_store(t.id('s1'), t.shop('{"description":"sửa"}'))$$) = 'ok');

select t.login('TG2');
select t.is('người khác không ghi đè được: kết quả lệnh', t.code($$select public.save_store(t.id('s1'), t.shop('{"name":"Chiếm"}'))$$) = '23505');
select t.is('người khác không ghi đè được', (select name from public.stores where id = t.id('s1')) = 'Quán Một');
select t.denied('người khác không xóa được', $$delete from public.stores where id = t.id('s1')$$);
select t.is('không gắn tin vào cửa hàng người khác', t.code($$select public.save_listing(t.id('tin-gia'), t.data('5') || jsonb_build_object('store_id', t.id('s1')), '{}')$$) = '42501');

reset role; select set_config('request.jwt.claim.sub', '', false); update public.stores set is_verified = true where id = t.id('s1');
select t.login('TG1');
select t.is('sửa giờ không mất dấu xác minh: kết quả lệnh', t.code($$select public.save_store(t.id('s1'), t.shop('{"description":"x"}'))$$) = 'ok');
select t.is('sửa giờ không mất dấu xác minh', (select is_verified from public.stores where id = t.id('s1')));
select t.is('đổi tên thì mất dấu xác minh: kết quả lệnh', t.code($$select public.save_store(t.id('s1'), t.shop('{"name":"Tên khác"}'))$$) = 'ok');
select t.is('đổi tên thì mất dấu xác minh', not (select is_verified from public.stores where id = t.id('s1')));

select t.login('KH');
select t.is('thành viên theo dõi và báo cáo', t.code($$insert into public.store_follows (user_id, store_id) values (t.id('KH'), t.id('s1'))$$) = 'ok' and t.code($$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('KH'), 'store', t.id('s1'), 'spam')$$) = 'ok');
select t.is('thành viên không ẩn được', t.code($$select public.moderate_content('store', t.id('s1'), true)$$) = '42501');
select t.login('QT');
select t.is('quản trị viên thấy nội dung báo cáo', exists (select 1 from public.admin_reports(true) where target_type = 'store' and target_id = t.id('s1') and content like 'Tên khác%' and owner_id = t.id('TG1') and is_hidden = false));
select t.is('quản trị viên ẩn', t.code($$select public.moderate_content('store', t.id('s1'), true)$$) = 'ok');
select t.is('ẩn cửa hàng không có thật', t.code($$select public.moderate_content('store', t.id('khong-co'), true)$$) = 'P0002');
select t.login('guest'); select t.is('khách không thấy cửa hàng ẩn và tin của nó', not exists (select 1 from public.stores where id = t.id('s1')) and not exists (select 1 from public.listings where id = t.id('tin-s1')) and exists (select 1 from public.stores where id = t.id('s2')));
select t.login('TG1');
select t.is('chủ vẫn thấy', exists (select 1 from public.stores where id = t.id('s1') and is_hidden));
select t.denied('chủ không xóa để mở lại', $$delete from public.stores where id = t.id('s1')$$);
select t.login('QT'); select t.is('hiện lại', t.code($$select public.moderate_content('store', t.id('s1'), false)$$) = 'ok');
select t.login('TG1');
select t.allowed('chủ xóa được, kể cả khi có người theo dõi và báo cáo', $$delete from public.stores where id = t.id('s1')$$);
select t.is('tin còn nguyên và về tên cá nhân', exists (select 1 from public.listings where id = t.id('tin-s1') and store_id is null and status = 'published'));
select t.is('xóa rồi mở lại được', t.code($$select public.save_store(t.id('s5'), t.shop())$$) = 'ok');
reset role; select t.is('không còn theo dõi mồ côi', not exists (select 1 from public.store_follows where store_id = t.id('s1')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
