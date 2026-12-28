-- Kiểm thử near_say_safe.sql. NSL người chia sẻ, NSX người lạ muốn phá, NSK người xem.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; delete from private.near;
insert into auth.users (id) select t.id(k) from unnest(array['NSL','NSX','NSK']) k on conflict do nothing;
create or replace function t.ns_luot() returns uuid language sql stable security definer as $$ select id from private.near where user_id = t.id('NSL') $$;
create or replace function t.ns_thay() returns boolean language sql stable as $$ select exists (select 1 from jsonb_array_elements(public.near_list()->'items') x where (x->>'user_id')::uuid = t.id('NSL')) $$;
grant execute on function t.ns_luot(), t.ns_thay() to anon, authenticated;

select t.login('NSL'); select public.near_put('{"mood":"nhau","body":"Trên bar vui lắm","lat":22.19123,"lng":113.55234,"hours":2,"adult":true,"all":true}');
select t.login('NSK'); select t.is('lúc đầu ai cũng thấy', t.ns_thay());
select t.login('NSX'); select t.code(format('select public.near_say(%L, ''like'', ''http://x.example'', '''', ''t.me/x'')', t.ns_luot()));
select t.login('NSK'); select t.is('thích kèm đường dẫn không làm ẩn được lượt của người khác', t.ns_thay());
select t.is('lời, ảnh, tên khu gửi kèm lượt thích không được lưu', not exists (select 1 from jsonb_array_elements(public.near_story(t.ns_luot())) x where x->>'body' <> '' or x->>'image' <> '' or x->>'zone' <> ''));
reset role; update private.near set held = '' where user_id = t.id('NSL'); -- bản chưa vá đã ẩn mất: mở lại để thử tiếp
select t.login('NSX'); select public.near_say(t.ns_luot(), 'reply', 'Đợi mình với', '', 'gọi 66123456 phòng 302');
select t.login('NSK'); select t.is('người khác không nhét được số điện thoại vào tên khu', public.near_story(t.ns_luot())::text !~ '66123456');
select t.login('NSX'); select t.is('lời nhắn xấu vẫn bị từ chối', t.code(format('select public.near_say(%L, ''reply'', ''xem http://x.example'')', t.ns_luot())) = 'CB022');
select t.login('NSL'); select t.is('tên khu của chủ cũng qua bộ lọc số nhà', t.code(format('select public.near_say(%L, ''note'', ''đang ở đây'', '''', ''phòng 302'')', t.ns_luot())) = 'CB021');
select t.is('chủ vẫn ghi được chuyện kèm tên khu', t.code(format('select public.near_say(%L, ''note'', ''đổi chỗ'', '''', ''Ba Đèn'')', t.ns_luot())) = 'ok');
reset role;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
