-- Kiểm thử quick_posts_push.sql. BTA, BTB quản trị viên; BTT thành viên cũng bật thông báo; BTG người gửi.
select to_regprocedure('private.push_quick()') is null as chua \gset
\if :chua
  select 'LỖI: có tin chờ mà điện thoại quản trị viên không reo';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent; delete from public.quick_posts;
insert into auth.users (id) select t.id(k) from unnest(array['BTA','BTB','BTT','BTG']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('BTA'), 'admin'), (t.id('BTB'), 'admin');
insert into private.push_devices select 'https://fcm.googleapis.com/fcm/send/' || k, t.id(k), repeat('B', 87), repeat('a', 22) from unnest(array['BTA','BTT']) k;
create function t.goi(k text) returns jsonb language sql security definer as $$ select t.viec('quick', t.id(k)) $$;
create function t.nhanh(b text) returns text language sql as $$ select t.code(format('select public.submit_quick_post(%L, ''62223333'')', b)) $$;
grant execute on function t.goi(text), t.nhanh(text) to anon, authenticated;

select t.is('không có tin chờ thì không gửi gì', jsonb_array_length(t.goi('BTA') -> 'devices') = 0);
select t.login('BTG'); select t.is('gửi tin nhanh vẫn được', t.nhanh('Bán bàn học 100') = 'ok');
select t.is('reo đúng một máy: quản trị viên đã bật; người chưa bật và thành viên thường thì không', t.da_bao() = 1);
reset role;
select t.is('gói gửi đi chỉ có loại và mã quản trị viên', (select body = jsonb_build_object('kind', 'quick', 'id', t.id('BTA')) from net.sent));
select t.is('có số tin, có reo, không có nội dung hay số điện thoại', t.goi('BTA') @> '{"type":"quick_waiting","name":"1","quiet":false}' and jsonb_array_length(t.goi('BTA') -> 'devices') = 1 and t.goi('BTA')::text !~ '6222|bàn học');
select t.is('mã của người không phải quản trị viên thì không gửi', jsonb_array_length(t.goi('BTT') -> 'devices') = 0 and not t.goi('BTT') ? 'type');
select t.is('sai khóa thì không nhận được gì', public.push_job('sai', 'quick', t.id('BTA')) is null);
select t.login('BTG'); select t.nhanh('Bán ghế 50'); reset role;
select t.is('thêm tin ngay sau đó: đổi số, không reo lại', t.goi('BTA') @> '{"name":"2","quiet":true}');
update public.quick_posts set created_at = created_at - interval '1 hour'; select t.login('BTG'); select t.nhanh('Bán tủ 200'); reset role;
select t.is('tin mới sau một lúc: reo lại', t.goi('BTA') @> '{"name":"3","quiet":false}');
update public.quick_posts set shots = array['data:image/png;base64,AAAA', 'data:image/png;base64,AAAB'];
truncate net.sent; select t.login('BTA');
select t.is('tách tin không báo thêm', public.split_quick_post((select id from public.admin_quick_posts() limit 1), '[{"shots":[0],"draft":{"title":"a"}},{"shots":[1],"draft":{"title":"b"}}]') = 2 and t.da_bao() = 0);
select t.is('quản trị viên tự gửi thì không báo chính mình', t.nhanh('Tin của mình') = 'ok' and t.da_bao() = 0);
select t.is('không ai gọi thẳng được hàm báo', t.code('select private.push_quick()') = '42501');
reset role; select t.is('thông báo cũ vẫn chạy', t.viec('test', t.id('BTA')) @> '{"type":"test"}');
alter table net.sent rename to hong; select t.login('BTG'); select t.is('báo hỏng thì tin vẫn gửi được: ' || x, x = 'ok') from t.nhanh('Bán quạt còn mới 80') x; reset role; alter table net.hong rename to sent;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
