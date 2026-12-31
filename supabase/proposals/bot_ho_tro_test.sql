-- Kiểm thử bot_ho_tro.sql. BQ: quản trị viên (bot nói thay). BA, BB: thành viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
select to_regprocedure('public.bot_job(text,uuid,int,int)') is not null as da_bot \gset
\if :da_bot
\else
  select 'LỖI: chưa có bot hỗ trợ';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['BA','BB','BQ']) k on conflict do nothing;
update public.profiles set display_name = x.n from (values ('BA', 'Sari'), ('BB', 'Bình'), ('BQ', 'Hỗ trợ')) x(k, n) where id = t.id(x.k);
insert into public.user_roles values (t.id('BQ'), 'admin') on conflict do nothing;
create function t.khoa() returns text language sql security definer as $$ select value from private.app_secret where name = 'bell_key' $$;
create function t.hoi(p_id uuid, p_max int default 6, p_day int default 500) returns jsonb language sql security definer as $$ select public.bot_job(t.khoa(), p_id, p_max, p_day) $$;
create function t.noi(p_id uuid, p_body text, p_told boolean default false) returns jsonb language sql security definer as $$ select public.bot_say(t.khoa(), p_id, p_body, p_told) $$;
create function t.botnoi(p uuid) returns bigint language sql security definer as $$ select count(*) from private.bot_said s join public.messages m on m.id = s.message_id where m.conversation_id = p $$;
create function t.capdoi(a uuid, b uuid) returns text language sql security definer as $$ select status from private.chat_pairs where low = least(a, b) and high = greatest(a, b) $$;
grant execute on function t.khoa(), t.hoi(uuid, int, int), t.noi(uuid, text, boolean), t.botnoi(uuid), t.capdoi(uuid, uuid) to anon, authenticated;

select t.login('BA'); create temp table hoib as select public.start_direct_conversation(t.id('BQ')) as id; grant select on hoib to authenticated;
create temp table tinb as select * from public.send_message((select id from hoib), 'Halo, saya cari kerja', t.id('b1')); grant select, insert on tinb to authenticated;
reset role;
select t.is('khách nhắn thẳng quản trị viên: bot được nói, có đủ lời khách', (select j ->> 'state' = 'talk' and j ->> 'ref' = (select id::text from hoib) and (j -> 'turns')::int = 0 and j ->> 'name' = 'Sari'
  and j -> 'lines' = '[{"who":"k","text":"Halo, saya cari kerja"}]' from t.hoi((select id from tinb)) j));
select t.is('sai khóa thì không hỏi, không nói được', public.bot_job('sai', (select id from tinb)) is null and public.bot_say('sai', (select id from tinb), 'x') is null);
select t.is('bot nói được, chưa có số liên lạc thì first là false', t.noi((select id from tinb), 'Halo! Kamu cari kerja apa?') = '{"state":"said","first":false}');
select t.is('tin của bot nằm trong cuộc dưới tên quản trị viên', (select sender_id = t.id('BQ') and body = 'Halo! Kamu cari kerja apa?' from public.messages where conversation_id = (select id from hoib) order by created_at desc limit 1));
select t.is('bot trả lời cũng là chấp nhận yêu cầu trò chuyện', t.capdoi(t.id('BA'), t.id('BQ')) = 'accepted');
select t.is('câu của bot không làm chuông reo', (select count(*) from net.sent where url like '%/bao-chu') = 1);
select t.is('nói lại cho tin cũ thì thôi (đã có tin mới hơn)', t.noi((select id from tinb), 'lần hai') = '{"state":"old"}' and t.hoi((select id from tinb)) = '{"state":"old"}');
select t.login('BA'); delete from tinb; insert into tinb select * from public.send_message((select id from hoib), 'Kerja restoran. Sari, 66123456', t.id('b2')); reset role;
select t.is('lượt hai: bot thấy cả câu mình đã nói', (select (j -> 'turns')::int = 1 and jsonb_array_length(j -> 'lines') = 3 and j -> 'lines' -> 1 ->> 'who' = 'b' from t.hoi((select id from tinb)) j));
select t.is('lần đầu có số liên lạc thì báo first', t.noi((select id from tinb), 'Terima kasih Sari!', true) = '{"state":"said","first":true}');
select t.login('BA'); delete from tinb; insert into tinb select * from public.send_message((select id from hoib), 'ok', t.id('b3')); reset role;
select t.is('có số rồi thì không báo first lần nữa', t.noi((select id from tinb), 'Sama-sama', true) = '{"state":"said","first":false}' and t.botnoi((select id from hoib)) = 3);
select t.login('BA'); delete from tinb; insert into tinb select * from public.send_message((select id from hoib), 'halo lagi', t.id('b4')); reset role;
select t.is('đủ số câu thì bot im', t.hoi((select id from tinb), 3) = '{"state":"full"}');
delete from private.throttle;
select t.is('hết lượt trong ngày thì bot im', (select t.hoi((select id from tinb), 6, 1) ->> 'state' = 'talk') and t.hoi((select id from tinb), 6, 1) = '{"state":"limit"}');
select t.login('BQ'); select public.send_message((select id from hoib), 'Chào em, chị đây', t.id('q1'));
select t.login('BA'); delete from tinb; insert into tinb select * from public.send_message((select id from hoib), 'terima kasih', t.id('b5')); reset role;
select t.is('quản trị viên tự trả lời rồi thì bot im', t.hoi((select id from tinb)) = '{"state":"human"}');

select t.login('BQ'); select public.save_listing(t.id('hangq'), t.data('5'), '{}');
select t.login('BB'); create temp table hoil as select public.start_conversation(t.id('hangq')) as id; grant select on hoil to authenticated;
create temp table tinl as select * from public.send_message((select id from hoil), 'Còn hàng không?', t.id('l1')); grant select on tinl to authenticated;
reset role;
select t.is('hỏi về một tin đăng thì bot không chen vào', t.hoi((select id from tinl)) = '{"state":"off"}' and t.noi((select id from tinl), 'x') = '{"state":"off"}');
select t.login('BB'); create temp table hoim as select public.start_direct_conversation(t.id('BA')) as id; grant select on hoim to authenticated;
create temp table tinm as select * from public.send_message((select id from hoim), 'chào Sari', t.id('m1')); grant select on tinm to authenticated;
reset role;
select t.is('hai thành viên nhắn nhau thì không có bot', t.hoi((select id from tinm)) = '{"state":"off"}' and t.noi((select id from tinm), 'x') = '{"state":"off"}');
select t.is('câu rỗng hoặc quá dài thì không gửi', t.noi((select id from tinb), '  ') = '{"state":"off"}' and t.noi((select id from tinb), repeat('a', 1201)) = '{"state":"off"}');
select t.login('BA');
select t.is('thành viên không gọi được, không đọc được bảng của bot', t.code('select public.bot_job(''x'', gen_random_uuid())') = '42501' and t.code('select public.bot_say(''x'', gen_random_uuid(), ''x'')') = '42501'
  and t.code('select * from private.bot_talk') = '42501' and t.code('select * from private.bot_said') = '42501');
select t.is('sau khi bot nói, người gọi vẫn là chính mình', auth.uid() = t.id('BA'));
reset role;
drop function t.khoa(), t.hoi(uuid, int, int), t.noi(uuid, text, boolean), t.botnoi(uuid), t.capdoi(uuid, uuid);
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
