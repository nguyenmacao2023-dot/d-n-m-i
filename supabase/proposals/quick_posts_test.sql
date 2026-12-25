-- Kiểm thử Đăng nhanh sau khi chạy đủ bảy tệp quick_posts*.sql. QK: người thường, QQ: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['QK','QQ']) k; insert into public.user_roles values (t.id('QQ'), 'admin');
create function t.gui(body text, phone text, images text[] default '{}', shots text[] default '{}', source text default '') returns text language sql as $$
  select t.code(format('select public.submit_quick_post(%L, %L, %L::text[], %L::text[], %L, %L)', body, phone, images, shots, 'Chị Hoa', source)) $$;
grant execute on function t.gui(text, text, text[], text[], text) to anon, authenticated;
create function t.anh(n int) returns text language sql immutable as $$ select 'data:image/jpeg;base64,' || repeat('QUJD', n) $$;
grant execute on function t.anh(int) to anon, authenticated;
select set_config('request.jwt.claim.sub', '', false); set role anon;
select t.is('khách gửi được chữ kèm số', t.gui('Cho thuê phòng 2800 một tháng', '+853 6212 3456') = 'ok');
select t.is('khách gửi được chỉ ảnh chụp, không số', t.gui('', '', '{}', array[t.anh(10), t.anh(11)]) = 'ok');
select t.is('không chữ, không ảnh chụp thì từ chối', t.gui('', '62123457') <> 'ok');
select t.is('có chữ mà thiếu số thì từ chối', t.gui('Cho thuê phòng 2800 một tháng', '') <> 'ok');
select t.is('ảnh không phải ảnh thì từ chối', t.gui('Cho thuê phòng 2800', '62123457', array['https://x.y/a.jpg']) = '22P02' and t.gui('Cho thuê phòng 2800', '62123457', array['data:text/html;base64,QUJD']) = '22P02');
select t.is('quá 3 ảnh, quá 6 ảnh chụp thì từ chối', t.gui('Cho thuê phòng 2800', '62123457', array_fill(t.anh(2), array[4])) <> 'ok' and t.gui('Cho thuê phòng 2800', '62123457', '{}', array_fill(t.anh(2), array[7])) <> 'ok');
select t.is('ảnh quá nặng thì từ chối', t.gui('Cho thuê phòng 2800', '62123457', array[t.anh(400000)]) <> 'ok');
select t.is('liên kết không phải Facebook thì từ chối', t.gui('Cho thuê phòng 2800', '62123457', '{}', '{}', 'https://lua-dao.example/a') <> 'ok');
select t.is('khách không đọc, không ghi thẳng vào bảng', t.code('select * from public.quick_posts') = '42501' and t.code($$insert into public.quick_posts (body, phone) values ('Cho thuê phòng 2800', '62123457')$$) = '42501' and t.code('delete from public.quick_posts') = '42501');
select t.is('khách không gọi được hàm của quản trị viên', t.code('select public.admin_quick_posts()') = '42501' and t.code('select public.delete_quick_post(gen_random_uuid())') = '42501' and t.code($$select public.save_quick_draft(gen_random_uuid(), '{}')$$) = '42501' and t.code($$select public.split_quick_post(gen_random_uuid(), '[]')$$) = '42501');
select t.is('một số chỉ gửi năm tin một ngày', (select bool_and(t.gui('Cho thuê phòng số ' || n, '62123456') = 'ok') from generate_series(1, 5) n) and t.gui('Cho thuê phòng số 6', '6212 3456') = 'PT429' and t.gui('Cho thuê phòng số khác', '62999999') = 'ok');
select t.login('QK');
select t.is('thành viên thường không đọc, không xóa, không sửa', t.code('select * from public.quick_posts') = '42501' and t.code('select public.admin_quick_posts()') = '42501' and t.code('select public.delete_quick_post(gen_random_uuid())') = '42501' and t.code($$select public.save_quick_draft(gen_random_uuid(), '{}')$$) = '42501' and t.code($$select public.split_quick_post(gen_random_uuid(), '[{},{}]')$$) = '42501');
select t.is('thành viên thường cũng gửi được', t.gui('Bán xe đạp cũ ở Taipa', '62888888') = 'ok');
select t.login('QQ');
select t.is('quản trị viên thấy đủ tin chờ, cũ trước', (select count(*) = 9 from public.admin_quick_posts()) and (select phone = '+85362123456' from public.admin_quick_posts() limit 1));
select t.is('tách ảnh chụp thành hai tin', (select public.split_quick_post(q.id, '[{"shots":[0],"draft":{"title":"A"}},{"shots":[1],"draft":{"title":"B"}}]') = 2 from public.admin_quick_posts() q where cardinality(q.shots) = 2) and (select count(*) = 10 and count(*) filter (where cardinality(shots) = 1) = 2 from public.admin_quick_posts()));
select t.is('xóa đúng một tin', t.code($$select public.delete_quick_post((select id from public.admin_quick_posts() where phone = '62888888'))$$) = 'ok' and (select count(*) = 9 from public.admin_quick_posts()));
-- Đầy: cỡ ảnh đã lưu vượt 150 MB thì ngưng nhận, duyệt bớt thì nhận lại. Ảnh giả phải khó nén mới đúng cỡ thật.
reset role; alter table public.quick_posts alter column shots set storage external;
insert into public.quick_posts (body, phone, shots) select '', '', array[t.anh(1000000)] from generate_series(1, 38);
select t.is('chưa tới 100 tin', (select count(*) < 100 from public.quick_posts));
select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('đầy dung lượng thì từ chối', t.gui('Cho thuê phòng 2800', '62777777') = 'PT429');
reset role; delete from public.quick_posts where body = '' and phone = '' and cardinality(shots) = 1;
set role anon; select t.is('dọn bớt thì nhận lại', t.gui('Cho thuê phòng 2800', '62777777') = 'ok');
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
