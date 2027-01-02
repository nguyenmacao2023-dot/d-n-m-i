-- Kiểm thử personal_pins.sql: chỉ chính chủ đọc/ghi ghim và ảnh riêng tư (quản trị viên cũng không), kiểm dữ liệu, giới hạn 200 ghim, gộp ghim chống trùng và throttle.
-- PA: người dùng A. PB: người dùng B. PAD: quản trị viên.
select to_regprocedure('public.my_personal_pins()') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có bảng và hàm cho bản đồ cá nhân';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['PA','PB','PAD']) k on conflict do nothing;
delete from public.user_roles where role = 'admin';
insert into public.user_roles values (t.id('PAD'), 'admin') on conflict do nothing;
create temp table pp (k text primary key, v text); grant all on pp to anon, authenticated;
create function t.pp_tai(p text) returns text language sql as $$ select t.code(format('insert into storage.objects (bucket_id, name) values (''personal-pins'', %L)', p)) $$;
create function t.pp_thay(p text) returns boolean language sql as $$ select exists (select 1 from storage.objects where bucket_id = 'personal-pins' and name = p) $$;
grant execute on function t.pp_tai(text), t.pp_thay(text) to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách không đọc, lưu, gộp, xóa được ghim cá nhân',
  t.code('select public.my_personal_pins()') = '42501'
  and t.code($$select public.save_personal_pin(null, '{"title":"A","lat":22.19,"lng":113.54}')$$) = '42501'
  and t.code($$select public.merge_personal_pins('[]')$$) = '42501'
  and t.code($$select public.delete_personal_pin(gen_random_uuid())$$) = '42501');
select t.is('khách không đọc ghi thẳng bảng', t.code('select * from private.personal_pins') = '42501');

-- Người A: kiểm dữ liệu, ảnh riêng tư, thêm & sửa
select t.login('PA');
select t.is('tên trống, ngoài Macao, loại lạ, ngày sai, source_ref lạ bị từ chối',
  t.code($$select public.save_personal_pin(null, '{"title":"  ","lat":22.19,"lng":113.54}')$$) = '22023'
  and t.code($$select public.save_personal_pin(null, '{"title":"Xa","lat":10.77,"lng":106.7}')$$) = '22023'
  and t.code($$select public.save_personal_pin(null, '{"title":"Loại lạ","lat":22.19,"lng":113.54,"kind":"khong"}')$$) = '22023'
  and t.code($$select public.save_personal_pin(null, '{"title":"Ngày sai","lat":22.19,"lng":113.54,"remind_on":"2027-02-30"}')$$) = '22023'
  and t.code($$select public.save_personal_pin(null, '{"title":"XSS","lat":22.19,"lng":113.54,"source_ref":"javascript:alert(1)"}')$$) = '22023');
select t.is('ảnh chưa tải lên hoặc sai thư mục bị từ chối',
  t.code(format('select public.save_personal_pin(null, %L)', jsonb_build_object('title', 'Thiếu ảnh', 'lat', 22.19, 'lng', 113.54, 'photo_path', t.id('PA')::text || '/khong-co.jpg'))) = 'P0002'
  and t.code(format('select public.save_personal_pin(null, %L)', jsonb_build_object('title', 'Sai chỗ', 'lat', 22.19, 'lng', 113.54, 'photo_path', t.id('PB')::text || '/a.jpg'))) = '22023');
select t.is('chính chủ tải ảnh vào thư mục riêng được, sai dạng bị chặn',
  t.pp_tai(t.id('PA')::text || '/anh1.jpg') = 'ok'
  and t.pp_tai(t.id('PA')::text || '/anh1.png') <> 'ok'
  and t.pp_tai(t.id('PB')::text || '/trom.jpg') <> 'ok');
insert into pp select 'p1', (public.save_personal_pin(null, jsonb_build_object('title', '  Quán phở  ruột ', 'kind', 'quan-quen', 'note', 'Mở khuya', 'lat', 22.1984, 'lng', 113.5462, 'remind_on', '2027-02-15', 'source_ref', '#/ban-do/abc', 'photo_path', t.id('PA')::text || '/anh1.jpg')) ->> 'id');
select t.is('thêm được ghim hợp lệ kèm ảnh và tự nhận khu vực',
  (select jsonb_array_length(a) = 1 and a -> 0 ->> 'title' = 'Quán phở ruột' and a -> 0 ->> 'area' = 'peninsula' and a -> 0 ->> 'remind_on' = '2027-02-15' from public.my_personal_pins() a));
select t.is('không đọc ghi thẳng bảng dù đã đăng nhập', t.code('select * from private.personal_pins') = '42501');

-- Người B và quản trị viên: KHÔNG đọc/sửa/xóa được
select t.login('PB');
select t.is('người B không thấy ghim hay ảnh của người A',
  public.my_personal_pins() = '[]'::jsonb
  and not t.pp_thay(t.id('PA')::text || '/anh1.jpg')
  and t.code(format('select public.save_personal_pin(%L, %L)', (select v from pp where k = 'p1'), '{"title":"Cướp","lat":22.19,"lng":113.54}')) = 'P0002'
  and public.delete_personal_pin((select v::uuid from pp where k = 'p1')) = false);
select t.login('PAD');
select t.is('quản trị viên cũng không đọc được ghim hay ảnh của người A',
  public.my_personal_pins() = '[]'::jsonb
  and not t.pp_thay(t.id('PA')::text || '/anh1.jpg')
  and t.code(format('select public.save_personal_pin(%L, %L)', (select v from pp where k = 'p1'), '{"title":"Admin","lat":22.19,"lng":113.54}')) = 'P0002');

-- Sửa ghim và gộp ghim chống trùng
select t.login('PA');
select t.is('chính chủ sửa được ghim',
  (public.save_personal_pin((select v::uuid from pp where k = 'p1'), jsonb_build_object('title', 'Quán phở ngon', 'kind', 'quan-quen', 'note', 'Đã đổi tên', 'lat', 22.1984, 'lng', 113.5462, 'source_ref', '#/ban-do/abc', 'photo_path', t.id('PA')::text || '/anh1.jpg')) ->> 'title') = 'Quán phở ngon');
select t.is('gộp ghim: bỏ qua mục trùng source_ref, mục trùng tên+tọa độ, mục ngoài Macao; thêm mục mới hợp lệ',
  (select (r ->> 'added')::int = 1 and (r ->> 'total')::int = 2 from public.merge_personal_pins(jsonb_build_array(
    jsonb_build_object('title', 'Trùng nguồn', 'lat', 22.1984, 'lng', 113.5462, 'source_ref', '#/ban-do/abc'),
    jsonb_build_object('title', 'quán phở ngon', 'lat', 22.1984, 'lng', 113.5462),
    jsonb_build_object('title', 'Ngoài Macao', 'lat', 10.77, 'lng', 106.7),
    jsonb_build_object('title', 'Điểm mới từ máy', 'kind', 'luu-y', 'note', 'Cẩn thận kẹt xe', 'lat', 22.1592, 'lng', 113.5535)
  )) r));

-- Giới hạn 200 ghim
reset role; delete from private.throttle;
insert into private.personal_pins (user_id, title, kind, lat, lng, area)
  select t.id('PA'), 'Ghim ' || n, 'khac', 22.19, 113.54, 'peninsula' from generate_series(1, 198) n;
select t.login('PA');
select t.is('đủ 200 ghim thì từ chối thêm mới nhưng vẫn cho sửa',
  t.code($$select public.save_personal_pin(null, '{"title":"Thứ 201","lat":22.19,"lng":113.54}')$$) = 'CB043'
  and (public.save_personal_pin((select v::uuid from pp where k = 'p1'), jsonb_build_object('title', 'Sửa khi đầy', 'kind', 'quan-quen', 'lat', 22.1984, 'lng', 113.5462)) ->> 'title') = 'Sửa khi đầy');

-- Xóa ghim
select t.is('xóa được ghim của mình', public.delete_personal_pin((select v::uuid from pp where k = 'p1')) = true and public.delete_personal_pin((select v::uuid from pp where k = 'p1')) = false);

-- Throttle
reset role; delete from private.throttle;
select t.login('PB');
select public.save_personal_pin(null, '{"title":"Thử hạn mức","lat":22.19,"lng":113.54}') from generate_series(1, 120);
select t.is('giới hạn 120 lần lưu mỗi giờ', t.code($$select public.save_personal_pin(null, '{"title":"Lần 121","lat":22.19,"lng":113.54}')$$) = 'PT429');

-- Kiểm quyền bảng/hàm và cascade khi xóa tài khoản
reset role;
delete from auth.users where id = t.id('PA');
select t.is('xóa tài khoản tự dọn ghim', not exists (select 1 from private.personal_pins where user_id = t.id('PA')));
select t.is('bảng bật RLS, hàm chỉ mở cho authenticated',
  (select relrowsecurity from pg_class where oid = 'private.personal_pins'::regclass)
  and not has_function_privilege('anon', 'public.my_personal_pins()', 'execute')
  and not has_function_privilege('anon', 'public.save_personal_pin(uuid, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.delete_personal_pin(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.merge_personal_pins(jsonb)', 'execute'));

delete from storage.objects where bucket_id = 'personal-pins';
delete from auth.users where id in (t.id('PB'), t.id('PAD'));
delete from private.throttle;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
