-- Kiểm thử office.sql. VPA quản trị viên có điện thoại; VPT thành viên thường.
select to_regprocedure('public.admin_office()') is null as chua \gset
\if :chua
  select 'LỖI: chưa có văn phòng';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent; delete from public.quick_posts; delete from public.listings; delete from public.reports; delete from public.merchant_requests;
create table if not exists net._http_response (id bigint, status_code int, content text);
create or replace function net.http_get(url text, params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000) returns bigint language sql as $$ insert into net.sent (url) values ($1) returning id $$;
insert into auth.users (id) select t.id(k) from unnest(array['VPA','VPT']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('VPA'), 'admin');
insert into private.push_devices select 'https://fcm.googleapis.com/fcm/send/' || k, t.id(k), repeat('B', 87), repeat('a', 22) from unnest(array['VPA','VPT']) k;
create function t.tin(k text, tieu_de text, mo_ta text, cach interval default '0') returns void language sql as $$
  insert into public.listings (id, owner_id, category_id, title, description, status, created_at) values (t.id(k), t.id('VPT'), 'cong-nghe', tieu_de, mo_ta, 'published', now() - cach) $$;
create function t.dem_bao(loai text) returns bigint language sql security definer as $$ select count(*) from net.sent where body->>'kind' = loai $$;
create function t.ly_do(k text) returns text language sql security definer as $$ select why from private.office_suspects() where id = t.id(k) $$;

select t.tin('vp1', 'Bán bàn học còn mới', 'Bàn gỗ, tới lấy ở Taipa. Đặt cọc một tháng như thường lệ.', '3 hours');
select t.tin('vp2', 'Việc nhẹ lương cao', 'Làm tại nhà, ai cũng làm được.', '2 hours');
select t.tin('vp3', 'Phòng đẹp giá rẻ', 'Muốn xem phòng thì chuyển khoản trước 500.', '2 hours');
select t.tin('vp4', 'Bán bàn học còn mới', 'Bàn gỗ, tới lấy ở Taipa. Đặt cọc một tháng như thường lệ.', '1 hour');
select t.is('tin thường không bị nghi', t.ly_do('vp1') is null);
select t.is('việc nhẹ lương cao', t.ly_do('vp2') = 'job'); select t.is('đòi chuyển tiền trước', t.ly_do('vp3') = 'prepay'); select t.is('đăng trùng: chỉ bản sau', t.ly_do('vp4') = 'twin');

select t.login('VPT'); select t.is('thành viên không xem được', t.code('select public.admin_office()') = '42501' and t.code('select public.office_listing_ok(t.id(''vp2''), ''x'')') = '42501');
select t.is('không gọi thẳng hàm trong', t.code('select private.office_watch()') = '42501' and t.code('select private.office_tell(''office_day'')') = '42501' and t.code('select * from private.office_marks') = '42501');
select t.login('guest'); select t.is('khách không xem được', t.code('select public.admin_office()') = '42501');
select t.login('VPA'); select t.is('đủ con số', public.admin_office() @> '{"shop":4,"suspects":3,"wait":3,"gate":0,"missed":0,"web":null}' and jsonb_array_length(public.admin_office()->'odd') = 3);
select t.is('bản cũ thì không tính', not public.office_listing_ok(t.id('vp3'), 'khac'));
select t.is('đánh dấu ổn', (select bool_and(public.office_listing_ok((o->>'id')::uuid, o->>'mark')) from jsonb_array_elements(public.admin_office()->'odd') o where (o->>'id')::uuid = t.id('vp3')));
select t.is('đánh dấu xong thì hết trong danh sách', public.admin_office() @> '{"suspects":2,"wait":2}');
reset role; update public.listings set description = 'Chuyển tiền trước cho chắc nhé.' where id = t.id('vp3'); select t.is('sửa lại thì soi lại', t.ly_do('vp3') = 'prepay');

truncate net.sent; select private.office_watch();
select t.is('tin lạ mới: báo một lần, đúng một máy của quản trị viên', t.dem_bao('office_guard') = 1);
select private.office_watch(); select t.is('không báo lại tin cũ; một lần hỏng chưa báo web chết', t.dem_bao('office_guard') = 1 and t.dem_bao('office_down') = 0);
select private.office_watch(); select t.is('hai lần liền hỏng thì báo', t.dem_bao('office_down') = 1);
select private.office_watch(); select t.is('còn hỏng thì sáu tiếng sau mới báo lại', t.dem_bao('office_down') = 1);
insert into net._http_response select id, 200, '<title>Chợ Việt Macao</title>' from private.office_checks where is_ok is null; select private.office_watch();
select t.login('VPA'); select t.is('web sống lại', public.admin_office()->'web'->>'ok' = 'true' and (public.admin_office()->>'missed')::int = 3); reset role;
select t.is('không tự ẩn tin nào', (select count(*) from public.listings where status = 'published' and not is_hidden) = 4);
select private.office_tell('office_day'); select t.is('Thư ký nhắn quản trị viên', t.dem_bao('office_day') = 1);
select t.is('gói gửi chỉ có con số', t.viec('office_day', t.id('VPA')) @> '{"type":"office_day","n":{"shop":4}}' and t.viec('office_day', t.id('VPA'))::text !~ 'Phòng đẹp');
select t.is('không gửi cho người thường', not t.viec('office_day', t.id('VPT')) ? 'type'); select t.is('thông báo cũ vẫn chạy', t.viec('test', t.id('VPA')) @> '{"type":"test"}');

-- Phần của AI. khoa: gọi như hàm van-phong.
create function t.khoa() returns text language sql security definer as $$ select value from private.app_secret where name = 'push_key' $$;
select t.is('có tin chưa đọc thì gọi AI, đúng địa chỉ', exists (select 1 from net.sent where url like '%/functions/v1/van-phong' and body = '{"kind":"guard"}'));
select t.login('VPA'); select t.is('quản trị viên cũng không gọi thẳng được phần AI', t.code('select public.office_brain_next(''x'')') = '42501' and t.code('select public.office_brain_save(''x'', ''[]'')') = '42501' and t.code('select public.office_brain_day(''x'', ''y'')') = '42501'); reset role;
select t.is('sai khóa thì không có gì', public.office_brain_next('sai') is null and public.office_brain_facts('sai') is null and public.office_brain_next(null) is null);
select public.office_brain_next(t.khoa()) as tin \gset
select t.is('đưa đủ bốn tin, không kèm người đăng', jsonb_array_length(:'tin') = 4 and :'tin' !~ t.id('VPT')::text);
select public.office_brain_save(t.khoa(), (select jsonb_agg(jsonb_build_object('id', x->>'id', 'mark', x->>'mark', 'odd', (x->>'id')::uuid = t.id('vp1'), 'note', 'Giục giữ chỗ')) from jsonb_array_elements(:'tin') x));
select t.is('AI thấy lạ thì vào danh sách, kèm lý do', t.ly_do('vp1') = 'ai' and (select note from private.office_suspects() where id = t.id('vp1')) = 'Giục giữ chỗ');
select t.is('đọc rồi thì không đọc lại', public.office_brain_next(t.khoa()) = '[]');
truncate net.sent; select private.office_watch(); select t.is('báo tin AI vừa thấy, không gọi AI nữa', t.dem_bao('office_guard') = 1 and t.dem_bao('guard') = 0);
update public.listings set description = 'Đã sửa lại cho rõ.' where id = t.id('vp1'); select t.is('sửa tin thì kết quả cũ hết hiệu lực và được đọc lại', t.ly_do('vp1') is null and jsonb_array_length(public.office_brain_next(t.khoa())) = 1);
select public.office_brain_next(t.khoa()), public.office_brain_next(t.khoa()); select t.is('AI hỏng ba lần thì thôi', public.office_brain_next(t.khoa()) = '[]');
update private.throttle set hits = 60 where key = 'van-phong:guard'; update public.listings set description = 'Sửa nữa.' where id = t.id('vp1'); select t.is('hết lượt trong ngày thì dừng', public.office_brain_next(t.khoa()) = '[]');
select public.office_brain_day(t.khoa(), 'Mai đi xin thêm tin phòng trọ nhé.'); select t.is('lời khuyên đi kèm tin nhắn tối', t.viec('office_day', t.id('VPA'))->>'note' like 'Mai đi%' and t.viec('office_guard', t.id('VPA'))->>'note' is null);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
