-- Thông báo đẩy. HAI bật thông báo trên hai máy, NAM chưa bật.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; delete from public.reports; truncate net.sent;
insert into auth.users (id) values (t.id('HAI')), (t.id('NAM')); update public.profiles set display_name = initcap(x.k) from (values ('HAI'), ('NAM')) x(k) where id = t.id(x.k);
create function t.may(p_url text, p_lang text default 'vi', p_key text default repeat('B', 87)) returns text language sql as $$ select t.code(format('select public.save_push_device(%L, %L, %L, %L)', p_url, p_key, repeat('a', 22), p_lang)) $$;
create function t.cua(p_url text) returns uuid language sql security definer as $$ select user_id from private.push_devices where endpoint = p_url $$;
create function t.da_bao() returns bigint language sql security definer as $$ select count(*) from net.sent $$;
create function t.viec(p_kind text, p_id uuid) returns jsonb language sql security definer as $$ select public.push_job((select value from private.app_secret where name = 'push_key'), p_kind, p_id) $$;
grant execute on function t.may(text, text, text), t.cua(text), t.da_bao(), t.viec(text, uuid) to anon, authenticated;

select t.login('HAI');
select t.is('nhận Chrome', t.may('https://fcm.googleapis.com/fcm/send/h1') = 'ok'); select t.is('nhận iPhone', t.may('https://web.push.apple.com/h2', 'zh-CN') = 'ok'); select t.is('nhận Firefox, Edge', t.may('https://updates.push.services.mozilla.com/wpush/v2/x') = 'ok' and t.may('https://db5p.notify.windows.com/w/?token=x') = 'ok');
select public.remove_push_device('https://updates.push.services.mozilla.com/wpush/v2/x'), public.remove_push_device('https://db5p.notify.windows.com/w/?token=x');
select t.is('từ chối địa chỉ lạ: ' || u, t.may(u) = '23514') from unnest(array['http://fcm.googleapis.com/a', 'https://evil.example/fcm.googleapis.com/', 'https://fcm.googleapis.com.evil.example/a', 'https://169.254.169.254/latest', 'https://fcm.googleapis.com@evil.example/', 'https://evilpush.apple.com/a', 'https://script.google.com/x', 'https://fcm.googleapis.com/' || repeat('a', 1000)]) u;
select t.is('từ chối khóa hỏng, ngôn ngữ lạ', t.may('https://fcm.googleapis.com/k', 'vi', 'ngắn') = '23514' and t.may('https://fcm.googleapis.com/k', 'fr') = '23514');
select t.is('lưu lại cùng máy không nhân đôi', t.may('https://fcm.googleapis.com/fcm/send/h1', 'en') = 'ok'); select t.is('không đọc thẳng được danh sách máy', t.code('select * from private.push_devices') = '42501');
select t.is('người dùng không gọi được phần của máy chủ', t.code('select public.push_job(''x'', ''test'', t.id(''HAI''))') = '42501' and t.code('select public.push_vapid()') = '42501' and t.code('select public.push_drop(''{}'')') = '42501' and t.code('select private.push_out(t.id(''HAI''), ''test'', t.id(''HAI''))') = '42501');
select t.login('NAM'); select public.remove_push_device('https://fcm.googleapis.com/fcm/send/h1'); select t.is('không gỡ được máy của người khác', t.cua('https://fcm.googleapis.com/fcm/send/h1') = t.id('HAI'));
reset role; select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('khách không bật được', t.may('https://fcm.googleapis.com/kh') = '42501' and t.code('select public.test_push()') = '42501');

-- Tin nhắn
select t.login('HAI'); select public.save_listing(t.id('hang2'), t.data('5'), '{}');
select t.login('NAM'); create temp table hoi2 as select public.start_conversation(t.id('hang2')) as id; grant select on hoi2 to authenticated;
create temp table tin as select * from public.send_message((select id from hoi2), 'Còn hàng không', t.id('p1')); grant select, insert on tin to authenticated;
select t.is('báo đúng một lần', t.da_bao() = 1); select public.send_message((select id from hoi2), 'Còn hàng không', t.id('p1')); select t.is('gửi lại cùng tin không báo thêm', t.da_bao() = 1);
reset role; select t.is('gói gửi đi không có nội dung tin', (select body = jsonb_build_object('kind', 'message', 'id', (select id from tin)) and url like 'https://%/functions/v1/push' and headers ->> 'x-push-key' ~ '^[0-9a-f]{64}$' from net.sent));
select t.is('đủ hai máy, đúng tên, đúng chữ, có rung', (select j ->> 'name' = 'Nam' and j ->> 'text' = 'Còn hàng không' and j ->> 'ref' = (select id::text from hoi2) and j ->> 'quiet' = 'false' and jsonb_array_length(j -> 'devices') = 2 from t.viec('message', (select id from tin)) j));
select t.is('sai khóa thì không nhận được gì', public.push_job('sai', 'message', (select id from tin)) is null and public.push_job(null, 'message', (select id from tin)) is null);
select t.login('NAM'); insert into tin select * from public.send_message((select id from hoi2), 'Alo', t.id('p2')); reset role; select t.is('tin thứ hai liền sau thì không rung', (select t.viec('message', id) ->> 'quiet' = 'true' from tin order by created_at desc limit 1));
truncate net.sent; select t.login('HAI'); insert into tin select * from public.send_message((select id from hoi2), 'Còn', t.id('p3')); select t.is('người nhận chưa bật thì không báo', t.da_bao() = 0);
select public.mark_conversation_read((select id from hoi2)); reset role; select t.is('đã đọc thì thôi', (select jsonb_array_length(t.viec('message', id) -> 'devices') = 0 from tin order by created_at limit 1));

-- Thông báo khác
select t.login('HAI'); select public.save_post(t.id('bai9'), 'share', 'bài của Hai', 'public', '{}');
select t.login('NAM'); insert into public.post_likes (post_id, user_id) values (t.id('bai9'), t.id('NAM')); select t.is('lượt thích không đẩy', t.da_bao() = 0);
insert into public.post_comments (post_id, author_id, content) values (t.id('bai9'), t.id('NAM'), 'hay quá'); select t.is('bình luận có đẩy', t.da_bao() = 1); insert into public.user_follows (follower_id, following_id) values (t.id('NAM'), t.id('HAI')); select t.is('theo dõi có đẩy', t.da_bao() = 2);
reset role; select t.is('nội dung bình luận', (select t.viec('notification', id) @> jsonb_build_object('type', 'comment', 'name', 'Nam', 'text', 'hay quá', 'post', t.id('bai9')) from public.notifications where recipient_id = t.id('HAI') and type = 'comment'));
-- Phần đẩy hỏng
alter table net.sent rename to hong; select t.login('NAM'); select t.is('đẩy hỏng thì tin vẫn lưu', t.code('select public.send_message((select id from hoi2), ''vẫn lưu'', t.id(''p4''))') = 'ok'); reset role; select t.is('tin đó có thật', exists (select 1 from public.messages where body = 'vẫn lưu')); alter table net.hong rename to sent;
-- Gửi thử
truncate net.sent; select t.login('NAM'); select t.is('gửi thử khi chưa bật', not public.test_push()); select t.login('HAI'); select t.is('gửi thử', public.test_push() and t.da_bao() = 1); select t.is('gửi thử có giới hạn', (select count(*) from generate_series(1, 12) where t.code('select public.test_push()') = 'ok') = 9);
-- Đổi người dùng trên cùng máy, giới hạn số máy, dọn máy chết, khóa ký
select t.login('NAM'); select t.may('https://fcm.googleapis.com/fcm/send/h1'); select t.is('máy chuyển sang người vừa đăng nhập', t.cua('https://fcm.googleapis.com/fcm/send/h1') = t.id('NAM'));
do $$ begin for i in 1..12 loop perform public.save_push_device('https://fcm.googleapis.com/n' || i, repeat('B', 87), repeat('a', 22), 'vi'); end loop; end $$;
reset role; select t.is('mỗi người tối đa 10 máy', (select count(*) from private.push_devices where user_id = t.id('NAM')) = 10);
select public.push_drop(array['https://web.push.apple.com/h2']); select t.is('dọn máy chết', t.cua('https://web.push.apple.com/h2') is null);
select t.is('khóa ký giữ cặp đầu tiên', public.push_vapid() is null and public.push_vapid('cặp 1') = 'cặp 1' and public.push_vapid('cặp 2') = 'cặp 1' and public.push_vapid() = 'cặp 1');
delete from auth.users where id = t.id('NAM'); select t.is('xóa tài khoản thì mất máy', not exists (select 1 from private.push_devices where user_id = t.id('NAM')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
