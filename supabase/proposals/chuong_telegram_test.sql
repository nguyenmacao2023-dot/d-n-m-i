-- Kiểm thử chuong_telegram.sql. CQ: quản trị viên (người được reo). CA, CB: thành viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
select to_regprocedure('public.bell_job(text,uuid,int)') is not null as da_chuong \gset
\if :da_chuong
\else
  select 'LỖI: chưa có chuông Telegram';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['CA','CB','CQ']) k on conflict do nothing;
update public.profiles set display_name = x.n from (values ('CA', 'Sari'), ('CB', 'Bình'), ('CQ', 'Chủ chợ')) x(k, n) where id = t.id(x.k);
insert into public.user_roles values (t.id('CQ'), 'admin') on conflict do nothing;
create function t.reo() returns bigint language sql security definer as $$ select count(*) from net.sent where url like '%/functions/v1/bao-chu' $$;
create function t.chuong(p_id uuid, p_max int default 300) returns jsonb language sql security definer as $$ select public.bell_job((select value from private.app_secret where name = 'bell_key'), p_id, p_max) $$;
grant execute on function t.reo(), t.chuong(uuid, int) to anon, authenticated;

select t.login('CQ'); select public.save_listing(t.id('hangc'), t.data('5'), '{}');
select t.login('CB'); select public.save_listing(t.id('hangb'), t.data('6'), '{}');
select t.login('CA'); create temp table hoic as select public.start_conversation(t.id('hangc')) as id; grant select on hoic to authenticated;
create temp table tinc as select * from public.send_message((select id from hoic), 'Kak, cara daftar gimana ya?', t.id('c1')); grant select, insert on tinc to authenticated;
select t.is('khách nhắn quản trị viên thì reo đúng một lần', t.reo() = 1);
select public.send_message((select id from hoic), 'Kak, cara daftar gimana ya?', t.id('c1')); select t.is('gửi lại cùng tin không reo thêm', t.reo() = 1);
reset role;
select t.is('gói gửi đi chỉ có mã tin và khóa, không có nội dung', (select body = jsonb_build_object('id', (select id from tinc)) and headers ->> 'x-bell-key' ~ '^[0-9a-f]{64}$' from net.sent where url like '%/bao-chu'));
select t.is('đủ tên, chữ, loại và mã cuộc trò chuyện', (select j = jsonb_build_object('state', 'ring', 'ref', (select id from hoic), 'text', 'Kak, cara daftar gimana ya?', 'name', 'Sari', 'kind', 'text') from t.chuong((select id from tinc)) j));
select t.is('sai khóa thì không nhận được gì', public.bell_job('sai', (select id from tinc)) is null and public.bell_job(null, (select id from tinc)) is null);
select t.is('mã tin không có thì coi như đã đọc', t.chuong(gen_random_uuid()) = '{"state":"read"}');
select t.login('CA'); insert into tinc select * from public.send_message((select id from hoic), 'Halo?', t.id('c2')); reset role;
select t.is('tin thứ hai liền sau thì không reo', (select t.chuong(id) = '{"state":"quiet"}' from tinc order by created_at desc limit 1));
select t.login('CA');
select t.is('thành viên không gọi được phần của máy chủ', t.code('select public.bell_job(''x'', gen_random_uuid())') = '42501' and t.code('select private.bell_message()') = '42501' and t.code('select value from private.app_secret') = '42501');
reset role; select set_config('request.jwt.claim.sub', '', false); set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.is('khách không gọi được', t.code('select public.bell_job(''x'', gen_random_uuid())') = '42501');
reset role;

-- Quản trị viên trả lời, và hai thành viên nhắn nhau: không reo.
truncate net.sent; select t.login('CQ'); create temp table tinq as select * from public.send_message((select id from hoic), 'Miễn phí em nhé', t.id('q1')); grant select on tinq to authenticated;
select t.is('quản trị viên trả lời khách thì không reo', t.reo() = 0);
reset role; select t.is('hỏi chuông về tin gửi cho thành viên: không reo', (select t.chuong(id) = '{"state":"other"}' from tinq));
select t.login('CA'); create temp table hoib as select public.start_conversation(t.id('hangb')) as id; grant select on hoib to authenticated;
select public.send_message((select id from hoib), 'Còn hàng không', t.id('c3')); select t.is('hai thành viên nhắn nhau thì không reo', t.reo() = 0);

-- Đã đọc thì thôi; hết lượt trong ngày thì thôi.
select t.login('CQ'); select public.mark_conversation_read((select id from hoic)); reset role;
select t.is('quản trị viên đã đọc thì không reo nữa', (select t.chuong(id) = '{"state":"read"}' from tinc order by created_at limit 1));
update public.messages set created_at = created_at - interval '10 minutes' where conversation_id = (select id from hoic);
select t.login('CA'); create temp table tind as select * from public.send_message((select id from hoic), 'Terima kasih', t.id('c4')); grant select on tind to authenticated; reset role;
delete from private.throttle;
select t.is('trần mỗi ngày: quá số lần thì thôi', (select t.chuong(id, 2) ->> 'state' = 'ring' and t.chuong(id, 2) ->> 'state' = 'ring' and t.chuong(id, 2) = '{"state":"limit"}' from tind));

-- Chuông hỏng thì tin vẫn lưu.
alter table net.sent rename to hong; select t.login('CA'); select t.is('chuông hỏng thì tin vẫn lưu', t.code('select public.send_message((select id from hoic), ''vẫn lưu nhé'', t.id(''c5''))') = 'ok');
reset role; select t.is('tin đó có thật', exists (select 1 from public.messages where body = 'vẫn lưu nhé')); alter table net.hong rename to sent;
drop function t.reo(), t.chuong(uuid, int);
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
