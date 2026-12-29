-- Kiểm thử anh_noi.sql. BA quản trị viên, BT và BK thành viên.
select to_regprocedure('public.add_shot(uuid,text,text,text)') is null as chua \gset
\if :chua
  select 'LỖI: chưa có ảnh bà con gửi cho địa điểm';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['BA','BT','BK']) k on conflict do nothing;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('BA'), 'admin');
create function t.anh(k text, ai text, noi text default 'koi-kei-bakery') returns text language sql stable as $$ select format('select public.add_shot(t.id(%L), %L, %L, %L)', k, noi, 'Koi Kei', t.id(ai) || '/' || k || '.jpg') $$;
grant execute on function t.anh(text, text, text) to anon, authenticated;
select t.login('guest'); select t.is('khách không gửi được, xem được danh sách rỗng', t.code(t.anh('s1', 'BT')) = '42501' and (select count(*) from public.shots()) = 0);
select t.login('BT'); select public.add_shot(t.id('s1'), 'koi-kei-bakery', 'Koi Kei', t.id('BT') || '/a.jpg'); select public.add_shot(t.id('s1'), 'koi-kei-bakery', 'Koi Kei', t.id('BT') || '/a.jpg');
select t.is('gửi lại không sinh hai tấm, chờ duyệt thì chưa ai thấy', (select count(*) from public.shots()) = 0);
select t.is('ảnh của người khác không dùng được', t.code(t.anh('s2', 'BK')) = '42501');
select t.is('đường dẫn lạ, mã nơi lạ thì từ chối', t.code(format('select public.add_shot(t.id(''s3''), ''koi-kei-bakery'', '''', %L)', t.id('BT') || '/../x.jpg')) = '23514' and t.code(t.anh('s3', 'BT', 'a b;')) = '23514');
select t.is('thành viên không đọc bảng, không duyệt', t.code('select user_id from public.place_shots') = '42501' and t.code('select * from public.admin_shots()') = '42501' and t.code('select public.show_shot(t.id(''s1''))') = '42501');
select t.login('BK'); select t.is('không xóa ảnh của người khác', t.code('select public.drop_shot(t.id(''s1''))') = 'P0002');
select t.login('BA'); select t.is('chủ chợ thấy ảnh chờ kèm tên người gửi', (select count(*) = 1 and bool_and(place_id = 'koi-kei-bakery' and path like '%/a.jpg' and display_name is not null) from public.admin_shots()));
select public.show_shot(t.id('s1')); select t.login('guest'); select t.is('duyệt thì khách thấy', (select path like '%/a.jpg' from public.shots() where place_id = 'koi-kei-bakery'));
select t.login('BK'); select public.add_shot(t.id('s4'), 'koi-kei-bakery', 'Koi Kei', t.id('BK') || '/b.jpg');
select t.login('BA'); select public.show_shot(t.id('s4')); select t.is('mỗi nơi một ảnh: duyệt tấm mới thì tấm cũ bỏ', (select count(*) = 1 and bool_and(path like '%/b.jpg') from public.shots()) and t.code('select public.show_shot(t.id(''s1''))') = 'P0002');
select t.login('BK'); select public.drop_shot(t.id('s4')); select t.is('người gửi rút được ảnh của mình', (select count(*) from public.shots()) = 0);
select t.login('BT'); select public.add_shot(t.id('s5'), 'koi-kei-bakery', '', t.id('BT') || '/c.jpg'); select t.login('BA'); select public.drop_shot(t.id('s5')); select t.is('chủ chợ bỏ được', (select count(*) from public.admin_shots()) = 0);
reset role; delete from private.throttle; select t.login('BT');
select public.add_shot(gen_random_uuid(), 'koi-kei-bakery', '', t.id('BT') || '/n' || i || '.jpg') from generate_series(1, 10) i;
select t.is('một ngày tối đa 10 tấm', t.code(t.anh('s9', 'BT')) = 'PT429');
reset role; delete from auth.users where id = t.id('BT'); select t.is('xóa tài khoản thì ảnh của người đó đi theo', not exists (select 1 from public.place_shots where user_id = t.id('BT')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
