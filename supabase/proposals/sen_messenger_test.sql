-- Kiểm thử sen_messenger.sql: chỉ máy chủ gọi được, mặc định tắt, không trả lời trùng, giữ 6 câu trong 24 giờ, giới hạn lượt, xin gặp người. MQ: quản trị viên. MT: thành viên.
reset role; truncate t.log;
select to_regprocedure('public.messenger_take(text,text,text,text,int,int)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có chỗ nhận tin Messenger cho Sen';
  \quit
\endif
grant usage on schema t to service_role; grant all on t.log to service_role; grant execute on all functions in schema t to service_role;
insert into auth.users (id) select t.id(k) from unnest(array['MQ','MT']) k on conflict do nothing;
insert into public.user_roles values (t.id('MQ'), 'admin') on conflict do nothing;
create function t.ms_ma(k text) returns text language sql immutable as $$ select md5(k) || md5(k || 'x') $$; -- giả làm mã băm 64 chữ số hex
create function t.ms_nhan(k text, mid text, want text default null, per int default 30, tong int default 1500, lang text default null) returns jsonb language sql as $$ select public.messenger_take(t.ms_ma(k), mid, lang, want, per, tong) $$;
create function t.ms_dong(k text) returns jsonb language sql security definer as $$ select to_jsonb(c) from private.messenger_chat c where sender = t.ms_ma(k) $$; -- trả jsonb để hàm thử không bám vào kiểu của bảng
create function t.ms_lui(k text, cot text, gio int) returns void language plpgsql security definer as $$ begin
  if cot = 'turns' then update private.messenger_chat set turns = (select jsonb_agg(x || jsonb_build_object('at', now() - make_interval(hours => gio))) from jsonb_array_elements(turns) x) where sender = t.ms_ma(k);
  else execute format('update private.messenger_chat set %I = now() - make_interval(hours => $1) where sender = $2', cot) using gio, t.ms_ma(k); end if; end $$;
grant execute on function t.ms_ma(text), t.ms_nhan(text, text, text, int, int, text), t.ms_dong(text), t.ms_lui(text, text, int) to anon, authenticated, service_role;

select t.login('MT');
select t.is('thành viên không gọi được, không đọc được bảng', t.code($$select t.ms_nhan('a', 'm1')$$) = '42501' and t.code($$select public.messenger_keep(t.ms_ma('a'), 'a', 'b')$$) = '42501' and t.code('select private.messenger_sweep()') = '42501'
  and t.code('select * from private.messenger_chat') = '42501' and t.code('select * from private.messenger_seen') = '42501' and t.code('select * from private.messenger_day') = '42501');
reset role; set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.is('khách không gọi được', t.code($$select t.ms_nhan('a', 'm1')$$) = '42501' and t.code($$select public.messenger_keep(t.ms_ma('a'), 'a', 'b')$$) = '42501');
reset role; select t.is('ba bảng đều bật RLS', (select count(*) = 3 and bool_and(relrowsecurity) from pg_class where relnamespace = 'private'::regnamespace and relname like 'messenger\_%' and relkind = 'r'));

select set_config('role', 'service_role', false);
select t.is('mặc định TẮT: không trả lời, không lưu gì', t.ms_nhan('a', 'm1') = '{"state":"off"}' and t.ms_dong('a') is null);
reset role; select t.is('tắt thì mã tin cũng không lưu', not exists (select 1 from private.messenger_seen));
select t.login('MT'); select t.is('thành viên không bật được', t.code($$select public.admin_cat_set('messenger', true)$$) = '42501');
select t.login('MQ'); select t.is('văn phòng thấy công tắc, đang tắt', public.admin_office() -> 'cats' -> 'messenger' ->> 'on' = 'false');
select t.is('quản trị viên bật được', t.code($$select public.admin_cat_set('messenger', true)$$) = 'ok'); select t.is('văn phòng thấy đã bật', public.admin_office() -> 'cats' -> 'messenger' ->> 'on' = 'true');

reset role; select set_config('role', 'service_role', false);
select t.is('tin đầu: trả lời được, phải tự giới thiệu, chưa có câu cũ', t.ms_nhan('a', 'm1', lang => 'zh') = '{"state":"ok","first":true,"tell":false,"lang":"zh","turns":[]}');
select t.is('Facebook gửi lại đúng tin đó: bỏ qua', t.ms_nhan('a', 'm1') = '{"state":"dup"}' and (t.ms_dong('a') ->> 'hits')::int = 1);
select public.messenger_keep(t.ms_ma('a'), 'cau 1', 'tra loi 1');
select t.is('tin sau: có câu cũ, không giới thiệu lại, nhớ tiếng đang viết', t.ms_nhan('a', 'm2') = '{"state":"ok","first":false,"tell":false,"lang":"zh","turns":[{"role":"user","content":"cau 1"},{"role":"assistant","content":"tra loi 1"}]}');
select public.messenger_keep(t.ms_ma('a'), 'cau ' || n, repeat('d', 2000)) from generate_series(2, 5) n;
select t.is('chỉ giữ 6 câu gần nhất, câu dài bị cắt', jsonb_array_length((t.ms_dong('a') -> 'turns')) = 6 and (t.ms_dong('a') -> 'turns') -> 0 ->> 'content' = 'cau 3' and char_length((t.ms_dong('a') -> 'turns') -> 5 ->> 'content') = 1500);
select t.is('câu trống thì không giữ', t.code($$select public.messenger_keep(t.ms_ma('a'), ' ', 'x')$$) = 'ok' and jsonb_array_length((t.ms_dong('a') -> 'turns')) = 6);
select t.is('mã người gửi phải là mã băm, không nhận PSID trần hay tham số lạ', t.code($$select public.messenger_take('1234567890123456', 'm')$$) = '22023' and t.code($$select t.ms_nhan('a', '')$$) = '22023'
  and t.code($$select t.ms_nhan('a', 'm', 'khac')$$) = '22023' and t.code($$select t.ms_nhan('a', 'm', lang => 'fr')$$) = '22023');
reset role; select t.is('mã tin chỉ lưu dạng băm', (select bool_and(mid ~ '^[0-9a-f]{32}$') and count(*) = 2 from private.messenger_seen));

select t.ms_lui('a', 'turns', 25); select set_config('role', 'service_role', false);
select t.is('câu quá 24 giờ tự mất', t.ms_nhan('a', 'm3') -> 'turns' = '[]' and (t.ms_dong('a') -> 'turns') = '[]');
select public.messenger_keep(t.ms_ma('a'), 'moi', 'moi'); select t.ms_lui('a', 'seen_at', 25);
select t.is('im 24 giờ thì xóa cả dòng; nhắn lại thì giới thiệu lại', t.ms_nhan('b', 'mb1') ->> 'state' = 'ok' and t.ms_dong('a') is null and (t.ms_nhan('a', 'm4') ->> 'first')::boolean);

select t.is('mỗi người có số lượt mỗi ngày: quá thì báo một lần rồi thôi', (select bool_and(t.ms_nhan('c', 'mc' || n, per => 3) ->> 'state' = 'ok') from generate_series(1, 3) n)
  and t.ms_nhan('c', 'mc4', per => 3) @> '{"state":"limit","tell":true,"turns":[]}' and t.ms_nhan('c', 'mc5', per => 3) @> '{"state":"limit","tell":false}');
reset role; select t.is('người hết lượt không ăn vào trần chung', (select hits from private.messenger_day) = 8);
select t.ms_lui('c', 'told_at', 7); update private.messenger_chat set day = day - 1 where sender = t.ms_ma('c'); select set_config('role', 'service_role', false);
select t.is('sang ngày mới thì có lượt lại', t.ms_nhan('c', 'mc6', per => 3) ->> 'state' = 'ok');
select t.is('cả trang có trần mỗi ngày', t.ms_nhan('d', 'md1', tong => 8) @> '{"state":"busy","tell":true,"first":true}' and t.ms_nhan('d', 'md2', tong => 8) @> '{"state":"busy","tell":false}' and t.ms_nhan('d', 'md3', tong => 100) ->> 'state' = 'ok');

select public.messenger_keep(t.ms_ma('b'), 'hoi', 'dap');
select t.is('xin gặp người: báo một lần, xóa câu cũ', t.ms_nhan('b', 'mb2', 'human') @> '{"state":"human_start","turns":[]}' and (t.ms_dong('b') -> 'turns') = '[]' and (t.ms_dong('b') ->> 'human_until')::timestamptz > now() + interval '23 hours');
select t.is('đang chờ người: Sen im, kể cả khi xin lại, và không giữ câu nào', t.ms_nhan('b', 'mb3') ->> 'state' = 'human' and t.ms_nhan('b', 'mb4', 'human') ->> 'state' = 'human'
  and t.code($$select public.messenger_keep(t.ms_ma('b'), 'x', 'y')$$) = 'ok' and (t.ms_dong('b') -> 'turns') = '[]');
select t.is('gọi Sen lại: trả lời tiếp và giới thiệu lại', t.ms_nhan('b', 'mb5', 'bot') @> '{"state":"ok","first":true}' and (t.ms_dong('b') ->> 'human_until')::timestamptz is null);
select t.ms_nhan('b', 'mb6', 'human'); select t.ms_lui('b', 'human_until', 1);
select t.is('hết 24 giờ chờ người: Sen trả lời lại và giới thiệu lại', t.ms_nhan('b', 'mb7') @> '{"state":"ok","first":true}');
reset role; update private.messenger_seen set at = now() - interval '49 hours' where mid = md5('mb1'); insert into private.messenger_day values ((now() at time zone 'Asia/Macau')::date - 9, 5);
select private.messenger_sweep();
select t.is('dọn mã tin quá 48 giờ và số đếm quá 7 ngày', not exists (select 1 from private.messenger_seen where mid = md5('mb1')) and (select count(*) from private.messenger_day) = 1);
select t.is('không cột nào chứa PSID hay tên người', not exists (select 1 from information_schema.columns where table_schema = 'private' and table_name like 'messenger\_%' and column_name ~ 'psid|name|phone'));
select t.login('MQ'); select public.admin_cat_set('messenger', false); reset role; select set_config('role', 'service_role', false);
select t.is('tắt lại thì ngừng ngay', t.ms_nhan('a', 'm9') = '{"state":"off"}');
reset role;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
