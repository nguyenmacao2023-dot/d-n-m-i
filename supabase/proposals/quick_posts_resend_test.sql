-- Kiểm thử quick_posts_resend.sql. GL1, GL2 người gửi, GLQ quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate public.quick_posts;
insert into auth.users (id) select t.id(k) from unnest(array['GL1','GL2','GLQ']) k on conflict do nothing;
insert into public.user_roles values (t.id('GLQ'), 'admin') on conflict do nothing;
create function t.gl(b text) returns text language sql as $$ select t.code(format('select public.submit_quick_post(%L, %L, p_shots => array[%L])', b, '62000111', 'data:image/png;base64,AAAA')) $$;
create function t.gl_cho(b text) returns text language sql as $$ select t.code(format('select public.submit_quick_post_at(%L, %L, p_place => %L)', b, '62000112', '{"lat": 22.2, "lng": 113.55, "near": true}')) $$;
grant execute on function t.gl(text), t.gl_cho(text) to authenticated;

select t.login('GL1');
select t.is('gửi lại vẫn báo đã nhận', t.gl('Bán tủ lạnh còn tốt') = 'ok' and t.gl('Bán tủ lạnh còn tốt') = 'ok');
select t.is('gửi lại kèm vị trí cũng vậy', t.gl_cho('Cho thuê giường ở Ba Đèn') = 'ok' and t.gl_cho('Cho thuê giường ở Ba Đèn') = 'ok');
reset role;
select t.is('gửi lại không thêm tin chờ', (select count(*) = 1 from public.quick_posts where body = 'Bán tủ lạnh còn tốt'));
select t.is('gửi lại kèm vị trí không thêm tin chờ, vị trí còn nguyên', (select count(*) = 1 and bool_and(place is not null) from public.quick_posts where body = 'Cho thuê giường ở Ba Đèn'));
truncate public.quick_posts;

select t.login('GL1'); select t.gl('Bán bàn học cũ'); select t.gl('Bán bàn học cũ, giá 100');
select t.login('GL2'); select t.gl('Bán bàn học cũ'); reset role;
select t.is('sửa nội dung hay người khác gửi thì vẫn là tin mới', (select count(*) = 3 from public.quick_posts));
update public.quick_posts set created_at = now() - interval '11 minutes';
select t.login('GL2'); select t.gl('Bán bàn học cũ'); reset role;
select t.is('quá 10 phút thì gửi lại là tin mới', (select count(*) = 2 from public.quick_posts where user_id = t.id('GL2')));

truncate public.quick_posts;
insert into public.quick_posts (id, body, phone, user_id) values (t.id('gl-tach'), 'hai món giống nhau gửi một lần', '62000111', t.id('GL1'));
select t.login('GLQ');
select t.is('tách tin ra hai phần giống hệt vẫn giữ cả hai', public.split_quick_post(t.id('gl-tach'), '[{"shots":[],"body":"Bán một cái ghế gỗ","draft":{}},{"shots":[],"body":"Bán một cái ghế gỗ","draft":{}}]') = 2);
reset role;
select t.is('đủ hai phần', (select count(*) = 2 from public.quick_posts));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
