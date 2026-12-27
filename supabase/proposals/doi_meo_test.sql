-- Kiểm thử doi_meo.sql. MA quản trị viên có điện thoại; MT thành viên thường.
select to_regprocedure('public.cat_on(text)') is null as chua \gset
\if :chua
  select 'LỖI: chưa có công tắc từng bé mèo';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent; delete from public.quick_posts; delete from public.listings; delete from public.reports; delete from public.merchant_requests;
create table if not exists net._http_response (id bigint, status_code int, content text);
create or replace function net.http_get(url text, params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000) returns bigint language sql as $$ insert into net.sent (url) values ($1) returning id $$;
insert into auth.users (id) select t.id(k) from unnest(array['MA','MT']) k;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('MA'), 'admin');
insert into private.push_devices select 'https://fcm.googleapis.com/fcm/send/' || k, t.id(k), repeat('B', 87), repeat('a', 22) from unnest(array['MA']) k;
create or replace function t.dem_bao(loai text) returns bigint language sql security definer as $$ select count(*) from net.sent where body->>'kind' = loai $$;
create or replace function t.khoa() returns text language sql security definer as $$ select value from private.app_secret where name = 'push_key' $$;
create function t.tat(k text, bat boolean) returns void language sql security definer as $$ update private.cats set is_on = bat where desk = k $$;

select t.login('MT'); select t.is('thành viên không bật tắt, không viết, không xem được', t.code('select public.admin_cat_set(''press'', false)') = '42501' and t.code('select public.press_now()') = '42501' and t.code('select public.press_posts()') = '42501' and t.code('select public.press_drop(t.id(''x''))') = '42501' and t.code('select public.admin_office()') = '42501');
select t.is('không gọi thẳng phần máy chủ', t.code('select public.press_next(''x'')') = '42501' and t.code('select public.press_save(''x'',''a'',''b'',''share'',''c'')') = '42501' and t.code('select private.press_wake()') = '42501' and t.code('select * from private.cats') = '42501' and t.code('select private.office_base()') = '42501');
select t.login('MA'); select t.is('mọi bé đang bật, Phóng viên 30 phút', public.admin_office()->'cats'->'press' = '{"on":true,"every":30}' and (select count(*) = 13 and bool_and((value->>'on')::boolean) from jsonb_each(public.admin_office()->'cats')));
select t.is('nhịp lạ, bé lạ thì từ chối', t.code('select public.admin_cat_set(''press'', true, 5)') = '23514' and t.code('select public.admin_cat_set(''cho'', true)') = '22023');
select public.admin_cat_set('press', true, 60); select t.is('đổi nhịp', public.admin_office()->'cats'->'press'->>'every' = '60'); select public.admin_cat_set('press', null, 30);
reset role;

insert into public.listings (id, owner_id, category_id, title, description, status, published_at) values (t.id('mt1'), t.id('MT'), 'cong-nghe', 'Bán quạt', 'Quạt chạy tốt.', 'published', now()), (t.id('mt2'), t.id('MT'), 'cong-nghe', 'Việc nhẹ lương cao', 'Ai cũng làm được.', 'published', now());
select t.is('sai khóa thì không có gì', public.press_next('sai') is null and public.press_save('sai', 'a', 'b', 'share', repeat('x', 50)) is null);
select public.press_next(t.khoa()) as chuyen \gset
select t.is('chỉ đưa tin không đáng nghi, không kèm người đăng', jsonb_array_length(:'chuyen'::jsonb->'listings') = 1 and :'chuyen' !~ t.id('MT')::text);
select public.press_save(t.khoa(), 'tin:' || t.id('mt1'), 'tin', 'share', 'Có một chiếc quạt đang tìm chủ mới, mèo ngồi canh cả sáng.') as bai \gset
select t.is('bài lên chợ, đúng tên mèo', exists (select 1 from public.posts where id = :'bai' and author_id = '00000000-0000-4000-8000-0000000000c1' and status = 'published' and topic = 'share'));
select t.is('không kể lại chuyện cũ', jsonb_array_length(public.press_next(t.khoa())->'listings') = 0 and public.press_save(t.khoa(), 'tin:' || t.id('mt1'), 'tin', 'share', repeat('y', 50)) is null);
select t.is('hai lượt sát nhau chỉ lên một bài', public.press_save(t.khoa(), 'khac', 'meo', 'share', repeat('y', 50)) is null);
update private.press_log set at = now() - interval '10 minutes'; select t.is('chưa đủ 30 phút thì chưa tới lượt', not private.press_due());
update private.press_log set at = now() - interval '29 minutes'; select t.is('đủ nhịp thì tới lượt, chỉ trong giờ thức', private.press_due() = (extract(hour from now() at time zone 'Asia/Macau') between 7 and 22));
select t.login('MT'); select t.is('khách đọc được bài', exists (select 1 from public.posts where id = :'bai')); select t.is('không ai đăng bài dưới tên mèo', t.code('insert into public.posts (author_id, post_type, topic, content) values (''00000000-0000-4000-8000-0000000000c1'', ''community'', ''share'', ''giả'')') <> 'ok');
select t.login('MA'); select t.is('chủ chợ xem lại bài', jsonb_array_length(public.press_posts()) = 1 and (public.admin_office()->>'press')::int in (0, 1)); reset role;

truncate net.sent; delete from private.throttle; select t.login('MA'); select public.press_now(); reset role; select t.is('viết ngay một bài: gọi đúng hàm', t.dem_bao('press') = 1);
select t.tat('press', false); select t.login('MA'); select t.is('đang nghỉ thì không viết ngay được', t.code('select public.press_now()') = 'CB030'); reset role;
select t.is('đang nghỉ: không tới lượt, không có chuyện, không lưu', not private.press_due() and public.press_next(t.khoa()) = '{}' and public.press_save(t.khoa(), 'nghi', 'meo', 'share', repeat('z', 50)) is null);

truncate net.sent; select t.tat(k, false) from unnest(array['guard', 'watch', 'notes', 'land']) k; delete from private.office_marks; select private.office_watch(), private.office_watch(), private.office_watch(), private.office_tell('office_day'), private.office_wake('day'), private.office_wake('guard'), private.office_tell('office_land');
select t.is('bé nghỉ thì im hẳn: không soi, không thử web, không gọi AI, không nhắn', (select count(*) from net.sent) = 0 and (select count(*) from private.office_marks) = 0);
select t.tat(k, true) from unnest(array['guard', 'watch', 'notes', 'land']) k; select private.office_watch();
select t.is('bật lại thì làm tiếp', t.dem_bao('office_guard') = 1 and t.dem_bao('guard') = 1 and exists (select 1 from net.sent where url like 'https://d-n-m-i%'));
select t.is('gói báo của Thổ địa tới được', public.push_job(t.khoa(), 'office_land', t.id('MA'))->>'type' = 'office_land');
select t.login('MA'); select public.press_drop(:'bai'); select t.is('xóa bài', jsonb_array_length(public.press_posts()) = 0); select t.is('chỉ xóa được bài của mèo', t.code('select public.press_drop(t.id(''mt1''))') = 'ok'); reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
