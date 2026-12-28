-- Kiểm thử no_cu.sql. NCA người đăng, NCB người bình luận, NCM quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['NCA','NCB','NCM']) k on conflict do nothing;
insert into public.user_roles values (t.id('NCM'), 'admin') on conflict do nothing;
insert into private.push_devices (endpoint, user_id, p256dh, auth, lang)
  select 'https://fcm.googleapis.com/fcm/send/' || e, t.id(u), repeat('B', 87), repeat('a', 22), 'vi' from (values ('nc-cu', 'NCA'), ('nc-moi', 'NCA'), ('nc-b', 'NCB')) x(e, u);
create or replace function t.nc_bai() returns uuid language sql stable security definer as $$ select id from public.posts where client_id = t.id('nc-bai') and author_id = t.id('NCA') $$;
create or replace function t.nc_goc() returns uuid language sql stable security definer as $$ select id from public.post_comments where client_id = t.id('nc-goc') $$;
create or replace function t.nc_dem() returns int language sql stable security definer as $$ select comment_count from public.posts where id = t.nc_bai() $$;
grant execute on function t.nc_bai(), t.nc_goc(), t.nc_dem() to anon, authenticated;

select t.login('NCA'); select t.code($$select public.keep_push_device('https://fcm.googleapis.com/fcm/send/nc-moi')$$); reset role;
select t.is('đổi mật khẩu: chỉ còn máy đang dùng, máy của người khác giữ nguyên', (select array_agg(split_part(endpoint, '/send/', 2) order by endpoint) from private.push_devices where user_id in (t.id('NCA'), t.id('NCB'))) = array['nc-b', 'nc-moi']);
select t.login('guest'); select t.is('khách không gọi được', t.code($$select public.keep_push_device(null)$$) = '42501');

select t.login('NCA'); select t.is('đăng tin', t.code($$select public.save_listing(t.id('NC-L'), t.data('100'), '{}')$$) = 'ok');
select t.is('xóa tin', t.code($$delete from public.listings where id = t.id('NC-L')$$) = 'ok');
select t.is('form sửa mở dở ở máy khác bấm lưu: tin không sống lại', t.code($$select public.save_listing(t.id('NC-L'), t.data('200'), '{}')$$) = 'CB031' and not exists (select 1 from public.listings where id = t.id('NC-L')));
select t.is('tin mới vẫn đăng được', t.code($$select public.save_listing(t.id('NC-L2'), t.data('100'), '{}')$$) = 'ok');

select t.is('bài để bình luận', t.code($$insert into public.posts (author_id, topic, content, client_id) values (t.id('NCA'), 'share', 'bài đếm', t.id('nc-bai'))$$) = 'ok');
select t.login('NCB');
insert into public.post_comments (post_id, author_id, content, client_id) values (t.nc_bai(), t.id('NCB'), 'câu gốc', t.id('nc-goc'));
insert into public.post_comments (post_id, author_id, parent_id, content) values (t.nc_bai(), t.id('NCB'), t.nc_goc(), 'trả lời 1'), (t.nc_bai(), t.id('NCB'), t.nc_goc(), 'trả lời 2');
insert into public.post_comments (post_id, author_id, content) values (t.nc_bai(), t.id('NCB'), 'câu khác');
select t.is('đếm đủ bốn câu', t.nc_dem() = 4);
select t.login('NCM'); select public.moderate_content('comment', t.nc_goc(), true);
select t.is('ẩn câu gốc: hai câu trả lời cũng không đếm', t.nc_dem() = 1);
select public.moderate_content('comment', t.nc_goc(), false);
select t.is('bỏ ẩn thì đếm lại đủ', t.nc_dem() = 4);
reset role;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
select 'LỖI: ' || name from t.log where not ok;
