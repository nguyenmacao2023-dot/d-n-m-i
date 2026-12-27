-- Kiểm thử ban_do_viet.sql. BA quản trị viên, BT và BK thành viên.
select to_regprocedure('public.suggest_spot(uuid,jsonb)') is null as chua \gset
\if :chua
  select 'LỖI: chưa có bản đồ người Việt';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; delete from public.places; delete from public.reports;
insert into auth.users (id) select t.id(k) from unnest(array['BA','BT','BK']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('BA'), 'admin');
create function t.cho_viet(them jsonb default '{}') returns jsonb language sql stable as $$ select '{"name":" Sạp rau Lan ","kind":"rau-thit","area":"peninsula","address":"","about":"Rau muống","latitude":22.2,"longitude":113.55}'::jsonb || them $$;
create function t.cho_dong(k text) returns public.places language sql stable security definer as $$ select * from public.places where id = t.id(k) $$;
grant execute on function t.cho_viet(jsonb), t.cho_dong(text) to anon, authenticated;
select t.login('guest'); select t.is('khách không gửi, không mách được', t.code('select public.suggest_spot(t.id(''n1''), t.cho_viet())') = '42501' and t.code('select public.add_tip(t.id(''m1''), ''pho'', ''Phở'', ''Ngon lắm'')') = '42501');
select t.login('BT'); select public.suggest_spot(t.id('n1'), t.cho_viet());
select t.is('gửi được, chờ duyệt, Thổ địa hỏi ảnh', (t.cho_dong('n1')).status = 'pending' and (t.cho_dong('n1')).ask = 'photo' and (t.cho_dong('n1')).name = 'Sạp rau Lan' and public.my_spots()->0->>'ask' = 'photo');
select t.is('ảnh của người khác không dùng được', t.code(format('select public.suggest_spot(t.id(''n9''), t.cho_viet(''{"photo":"%s/a.jpg"}''))', t.id('BK'))) = '42501');
select t.is('loại lạ, ngoài Macao thì từ chối', t.code('select public.suggest_spot(t.id(''n9''), t.cho_viet(''{"kind":"nha-tro"}''))') = '23514' and t.code('select public.suggest_spot(t.id(''n9''), t.cho_viet(''{"latitude":21}''))') = '23514');
select t.login('BK'); select t.is('chưa duyệt thì người khác không thấy, không sửa được', not exists (select 1 from public.places where id = t.id('n1'))); select public.suggest_spot(t.id('n1'), t.cho_viet('{"name":"Chiếm chỗ"}')); select t.is('sửa của người khác không ăn thua', (t.cho_dong('n1')).name = 'Sạp rau Lan');
select t.is('thành viên không duyệt được', t.code('select public.review_spot(t.id(''n1''), ''approved'')') = '42501' and t.code('select public.admin_spots()') = '42501' and t.code('select public.show_tip(t.id(''m1''))') = '42501' and t.code('select body from public.place_tips') = '42501' and t.code('select ask from public.places') = '42501');
select t.login('BA'); select public.review_spot(t.id('n1'), 'ask', 'Sạp ở tầng mấy?'); select t.is('hỏi thêm', public.admin_spots()->'places'->0->>'ask' = 'Sạp ở tầng mấy?' and t.code('select public.review_spot(t.id(''n1''), ''ask'', '' '')') = '22023'); select t.is('văn phòng đếm đúng', public.admin_office() @> '{"spots":1,"tips":0,"land":1}');
select t.login('BT'); select public.suggest_spot(t.id('n1'), t.cho_viet(jsonb_build_object('about', 'Tầng trệt', 'photo', t.id('BT') || '/a.jpg'))); select t.is('trả lời xong thì hết câu hỏi', (t.cho_dong('n1')).ask = '' and (t.cho_dong('n1')).about = 'Tầng trệt' and (t.cho_dong('n1')).photo like '%/a.jpg');
select t.login('BA'); select public.review_spot(t.id('n1'), 'checked', '', '{"name":"Sạp rau cô Lan","status":"rejected","is_hidden":true}'); select t.is('duyệt kèm sửa tên, phần khác không đổi được', (t.cho_dong('n1')).name = 'Sạp rau cô Lan' and (t.cho_dong('n1')).status = 'approved' and not (t.cho_dong('n1')).is_hidden);
select t.login('guest'); select t.is('khách thấy nơi đã duyệt, kèm ảnh', (select photo <> '' and kind = 'rau-thit' from public.places where id = t.id('n1'))); select t.is('khách không biết ai gửi', t.code('select submitted_by from public.places') = '42501');
select t.login('BT'); select public.suggest_spot(t.id('n1'), t.cho_viet('{"name":"Đổi sau khi duyệt"}')); select t.is('duyệt rồi thì người gửi không tự sửa', (t.cho_dong('n1')).name = 'Sạp rau cô Lan');
select public.add_tip(t.id('m1'), t.id('n1')::text, 'Sạp rau', 'Đi sớm rau ngon'); select t.is('lời mách chờ duyệt', (select count(*) from public.tips_of(t.id('n1')::text)) = 0);
select t.login('BA'); select t.is('chủ chợ thấy lời mách', jsonb_array_length(public.admin_spots()->'tips') = 1); select public.show_tip(t.id('m1')); select t.login('guest'); select t.is('duyệt thì hiện', (select body from public.tips_of(t.id('n1')::text)) = 'Đi sớm rau ngon');
select t.login('BK'); select t.is('không xóa lời mách của người khác', t.code('select public.drop_tip(t.id(''m1''))') = 'P0002'); insert into public.reports (reporter_id, target_type, target_id, reason, details) values (t.id('BK'), 'place', t.id('n1'), 'false_info', 'Dọn đi rồi');
select t.login('BA'); select t.is('báo sai hiện ở nơi đó', public.admin_spots()->'places'->0 @> '{"reports":1,"report_text":"Dọn đi rồi"}'); select public.review_spot(t.id('n1'), 'hide'); select t.is('ẩn thì xong báo sai', public.admin_spots()->'places'->0 @> '{"reports":0,"is_hidden":true}'); select t.login('guest'); select t.is('ẩn rồi thì khách không thấy', not exists (select 1 from public.places where id = t.id('n1')));
select t.login('BA'); select public.review_spot(t.id('n1'), 'show'); reset role; update public.places set seen_at = now() - interval '91 days'; select t.login('BA'); select t.is('lâu chưa kiểm tra thì nhắc', (public.admin_office()->>'old')::int = 1); select public.review_spot(t.id('n1'), 'seen'); select t.is('kiểm tra lại thì thôi nhắc', (public.admin_office()->>'old')::int = 0);
reset role; update private.cats set is_on = false where desk = 'land'; select t.login('BT'); select public.suggest_spot(t.id('n2'), t.cho_viet()); select t.is('Thổ địa nghỉ thì không tự hỏi', (t.cho_dong('n2')).ask = ''); reset role; update private.cats set is_on = true;
select t.is('xóa tài khoản: nơi đã duyệt ở lại, chưa duyệt và lời mách đi theo', true); delete from auth.users where id = t.id('BT'); select t.is('dọn đúng', (t.cho_dong('n1')).id is not null and (t.cho_dong('n2')).id is null and (select count(*) from public.place_tips) = 0);
drop function t.cho_dong(text); -- trả về kiểu của bảng nên làm pg_dump đổi thứ tự
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
