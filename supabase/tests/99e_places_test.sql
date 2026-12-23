-- Kiểm thử quyền của phần đề xuất địa điểm. DX, DX2: thành viên; TG: thương gia; QL: quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['pl-DX','pl-DX2','pl-TG','pl-QL']) k;
insert into public.user_roles values (t.id('pl-TG'), 'merchant'), (t.id('pl-QL'), 'admin');
create function t.noi(p_more jsonb default '{}') returns jsonb language sql as $$ select '{"name":" Phở Thử ","kind":"quan-an","area":"taipa","address":"Rua do Cunha 1","latitude":22.1545,"longitude":113.5569}'::jsonb || p_more $$;
create function t.gui(k text, p_more jsonb default '{}') returns text language sql as $$ select t.code(format('select public.suggest_place(%L, %L)', t.id(k), t.noi(p_more))) $$;
grant execute on function t.noi(jsonb), t.gui(text, jsonb) to anon, authenticated;

select t.login('guest');
select t.is('khách không đề xuất được', t.gui('n1') = '42501');
select t.is('khách không gọi được hàm duyệt, danh sách', t.code('select * from public.admin_places()') = '42501' and t.code($$select public.review_place(t.id('n1'), 'approved')$$) = '42501' and t.code('select * from public.my_places()') = '42501');
select t.login('pl-DX');
select t.is('ghi thẳng vào bảng bị chặn', t.code($$insert into public.places (id, name, kind, area, address, latitude, longitude, status) values (t.id('n0'), 'Quán', 'quan-an', 'taipa', 'Rua 1', 22.15, 113.55, 'approved')$$) = '42501');
select t.is('không ghim nhà trọ', t.gui('n0', '{"kind":"nha-tro"}') = '23514');
select t.is('ngoài Macao', t.gui('n0', '{"latitude":21.03,"longitude":105.85}') = '23514');
select t.is('tên quá ngắn, thiếu tên, thiếu địa chỉ', t.gui('n0', '{"name":" a "}') = '23514' and t.gui('n0', '{"name":null}') = '23502' and t.gui('n0', '{"address":" "}') = '23514');
select t.is('gửi kèm trạng thái và dấu kiểm tra giả', t.gui('n1', jsonb_build_object('status', 'approved', 'checked_at', now(), 'submitted_by', t.id('pl-DX2'))) = 'ok');
select t.is('vẫn là đề xuất chờ duyệt của chính mình', (select status = 'pending' and name = 'Phở Thử' from public.my_places()));
select t.is('chưa duyệt thì chưa lên bản đồ', not exists (select id from public.places));
select t.is('gửi lại cùng mã không sinh thêm', t.gui('n1') = 'ok' and (select count(*) from public.my_places()) = 1);
select t.is('không tự duyệt', t.code($$select public.review_place(t.id('n1'), 'checked')$$) = '42501');
select t.is('không sửa, không xóa thẳng', t.code($$update public.places set name = 'x'$$) = '42501' and t.code('delete from public.places') = '42501');
select t.login('pl-DX2');
select t.is('người khác không thấy đề xuất', not exists (select 1 from public.my_places()));
select t.is('dùng mã của người khác bị từ chối', t.gui('n1') = '23505');
select t.login('pl-TG'); select t.is('thương gia không duyệt được', t.code($$select public.review_place(t.id('n1'), 'approved')$$) = '42501' and t.code('select * from public.admin_places()') = '42501');

select t.login('pl-QL');
select t.is('quản trị viên thấy đề xuất và người gửi', (select user_id = t.id('pl-DX') from public.admin_places() where id = t.id('n1')));
select t.is('quyết định lạ bị từ chối', t.code($$select public.review_place(t.id('n1'), 'owner')$$) = '22023' and t.code($$select public.review_place(t.id('n1'), null)$$) = '22023');
select t.is('duyệt', t.code($$select public.review_place(t.id('n1'), 'approved')$$) = 'ok');
select t.is('đã duyệt thì không từ chối ngược', t.code($$select public.review_place(t.id('n1'), 'rejected')$$) = 'P0002');
select t.login('guest');
select t.is('khách thấy nơi đã duyệt, chưa ghi đã kiểm tra', (select name = 'Phở Thử' and checked_at is null from public.places where id = t.id('n1')));
select t.is('API không lộ người đề xuất và lời nhắn', t.code('select submitted_by from public.places') = '42501' and t.code('select reply from public.places') = '42501' and t.code('select * from public.places') = '42501');
select t.login('pl-QL'); select t.is('đánh dấu đã kiểm tra thông tin', t.code($$select public.review_place(t.id('n1'), 'checked')$$) = 'ok');
select t.login('guest'); select t.is('nhãn đã kiểm tra hiện ra', (select checked_at is not null from public.places where id = t.id('n1')));

select t.login('pl-DX2'); select t.is('DX2 đề xuất', t.gui('n2') = 'ok');
select t.is('không báo cáo nơi chưa duyệt', t.code($$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('pl-DX2'), 'place', t.id('n2'), 'false_info')$$) = '23514');
select t.allowed('báo thông tin sai', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('pl-DX2'), 'place', t.id('n1'), 'false_info')$$);
select t.is('không tự ẩn', t.code($$select public.moderate_content('place', t.id('n1'), true)$$) = '42501');
select t.login('pl-QL');
select t.is('báo cáo tới quản trị viên', exists (select 1 from public.admin_reports(true) where target_type = 'place' and target_id = t.id('n1') and content like 'Phở Thử:%'));
select t.is('ẩn', t.code($$select public.moderate_content('place', t.id('n1'), true)$$) = 'ok');
select t.login('guest'); select t.is('ẩn rồi thì khách không thấy', not exists (select id from public.places));
select t.login('pl-QL'); select public.moderate_content('place', t.id('n1'), false);
select t.is('từ chối kèm lý do', t.code($$select public.review_place(t.id('n2'), 'rejected', ' Trùng ')$$) = 'ok');
select t.login('pl-DX2'); select t.is('người gửi đọc được lý do', (select status = 'rejected' and reply = 'Trùng' from public.my_places()));
do $$ begin for i in 3..6 loop perform public.suggest_place(t.id('n' || i), t.noi()); end loop; end $$;
select t.is('quá 5 lần một ngày thì chặn', t.gui('n7') = 'PT429');
reset role; delete from private.throttle; select t.login('pl-DX2');
select t.is('đề xuất thứ 5 đang chờ', t.gui('n7') = 'ok'); select t.is('quá 5 đề xuất đang chờ thì chặn', t.gui('n8') = 'CB005');

reset role; select set_config('request.jwt.claim.sub', '', false); delete from auth.users where id in (t.id('pl-DX'), t.id('pl-DX2'));
select t.is('xóa tài khoản: nơi đã duyệt ở lại không tên, đề xuất khác đi theo', (select count(*) = 1 and bool_and(submitted_by is null and id = t.id('n1')) from public.places));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
