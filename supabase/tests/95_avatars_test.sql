-- Ảnh đại diện. CO: có ảnh; NGO: người ngoài; QTA: quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) values (t.id('CO')), (t.id('NGO')), (t.id('QTA')); insert into public.user_roles values (t.id('QTA'), 'admin');
create function t.dat(p text) returns text language sql as $$ select t.code(format('update public.profiles set avatar_url = %L where id = t.id(''CO'')', p)) $$;
create function t.anh() returns text language sql as $$ select avatar_url from public.public_authors where id = t.id('CO') $$; -- ảnh người gọi nhìn thấy
grant execute on function t.dat(text), t.anh() to anon, authenticated;

select t.login('CO');
select t.is('đặt ảnh của mình', t.dat(t.id('CO') || '/a-1.jpg') = 'ok' and t.anh() = t.id('CO') || '/a-1.jpg');
select t.is('không nhận ' || x, t.dat(x) = '23514') from unnest(array['https://example.com/a.jpg', t.id('NGO') || '/a.jpg', t.id('CO') || '/../x/a.jpg', t.id('CO') || '/a.svg', t.id('CO') || '/a.jpg?x=1', t.id('CO') || E'/a.jpg\nx', 'javascript:1', '']) x;
select t.is('ảnh cũ còn nguyên', t.anh() = t.id('CO') || '/a-1.jpg');
select t.login('NGO');
update public.profiles set avatar_url = null where id = t.id('CO'); select t.is('người khác không gỡ được', t.anh() is not null);
select t.is('không tự gỡ bằng hàm quản trị', t.code($$select public.moderate_content('avatar', t.id('CO'), true)$$) = '42501');
reset role; select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('khách thấy ảnh của hồ sơ công khai', t.anh() is not null);
select t.login('CO'); update public.profiles set is_public = false where id = t.id('CO'); select t.is('riêng tư: mình vẫn thấy', t.anh() is not null);
select t.login('NGO'); select t.is('riêng tư: người khác chỉ thấy tên', t.anh() is null and exists (select 1 from public.public_authors where id = t.id('CO') and display_name <> ''));
reset role; select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('riêng tư: khách không thấy', t.anh() is null);
select t.login('QTA'); select t.is('quản trị viên thấy để xử lý', t.anh() is not null);
select t.is('gỡ ảnh không có chiều ngược', t.code($$select public.moderate_content('avatar', t.id('CO'), false)$$) = 'P0002' and t.anh() is not null);
select t.is('quản trị viên gỡ được', t.code($$select public.moderate_content('avatar', t.id('CO'), true)$$) = 'ok' and t.anh() is null);
select t.is('người không tồn tại', t.code($$select public.moderate_content('avatar', gen_random_uuid(), true)$$) = 'P0002');
reset role; select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
