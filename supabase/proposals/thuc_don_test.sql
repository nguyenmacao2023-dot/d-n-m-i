-- Kiểm thử thuc_don.sql: chỉ chủ cửa hàng ghi được thực đơn của mình và phải xác nhận đã kiểm; ai cũng đọc được thực đơn của cửa hàng đang hiện; giới hạn số dòng, độ dài chữ, giá.
-- TC1, TC2: thương gia. TK: thành viên. TS: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
select to_regprocedure('public.save_thuc_don(uuid, text, jsonb, boolean)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có chỗ lưu thực đơn nhiều thứ tiếng';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['TC1','TC2','TK','TS']) k on conflict do nothing;
insert into public.user_roles values (t.id('TC1'), 'merchant'), (t.id('TC2'), 'merchant'), (t.id('TS'), 'admin') on conflict do nothing;
create function t.ten(p text default '') returns jsonb language sql immutable as $$ select jsonb_build_object('vi', p, 'zh-CN', p, 'en', p, 'id', p, 'tl', p) $$;
create function t.mon(p jsonb default '{}') returns jsonb language sql immutable as $$ select jsonb_build_object('k', 'm', 'n', 'Phở bò tái', 'p', 45, 't', t.ten('Pho')) || p $$;
create function t.luu(p_store text, p_items jsonb, p_checked boolean default true, p_currency text default 'MOP') returns text language sql as $$ select t.code(format('select public.save_thuc_don(t.id(%L), %L, %L::jsonb, %L)', p_store, p_currency, p_items, p_checked)) $$;
grant execute on function t.ten(text), t.mon(jsonb), t.luu(text, jsonb, boolean, text) to anon, authenticated;

select t.login('TC1'); select public.save_store(t.id('tq1'), '{"name":"Quán Một","store_type":"Quán ăn","area":"taipa","address":"Rua 1","phone":"+853 0000 0001"}');
select t.login('TC2'); select public.save_store(t.id('tq2'), '{"name":"Quán Hai","store_type":"Quán ăn","area":"taipa","address":"Rua 2","phone":"+853 0000 0002"}');

-- Lưu
select t.login('TC1');
select t.is('chưa xác nhận đã kiểm thì không lưu được', t.luu('tq1', jsonb_build_array(t.mon()), false) = '22023' and t.luu('tq1', jsonb_build_array(t.mon()), null) = '22023');
select t.is('chủ quán lưu được thực đơn của mình', t.luu('tq1', jsonb_build_array(jsonb_build_object('k', 'g', 'n', 'Món chính', 'p', null, 't', t.ten()), t.mon(), t.mon('{"n":"Bún chả","p":55.5,"heo":true}'), t.mon('{"n":"Trà đá","p":null}'))) = 'ok');
select t.is('không lưu được vào cửa hàng của người khác, cửa hàng không có thật', t.luu('tq2', jsonb_build_array(t.mon())) = '42501' and t.luu('khong-co', jsonb_build_array(t.mon())) = '42501');
select t.is('không ghi thẳng vào bảng được', t.code($$update public.thuc_don set currency = 'USD'$$) = '42501' and t.code($$delete from public.thuc_don$$) = '42501'
  and t.code(format($$insert into public.thuc_don (store_id, items) values (t.id('tq1'), %L)$$, jsonb_build_array(t.mon()))) = '42501');
select t.is('thực đơn sai khuôn: ' || v, t.luu('tq1', v::jsonb) = '22023') from unnest(array[
  '{}', '[]', '[1]', '[{"k":"m"}]',
  jsonb_build_array(jsonb_build_object('k', 'g', 'n', 'Chỉ có nhóm', 'p', null, 't', t.ten()))::text,
  jsonb_build_array(t.mon('{"n":""}'))::text, jsonb_build_array(t.mon('{"n":"   "}'))::text,
  jsonb_build_array(t.mon(jsonb_build_object('n', repeat('a', 81))))::text,
  jsonb_build_array(t.mon('{"n":"<b>Phở</b>"}'))::text,
  jsonb_build_array(t.mon('{"k":"x"}'))::text,
  jsonb_build_array(t.mon('{"p":"45"}'))::text, jsonb_build_array(t.mon('{"p":0}'))::text, jsonb_build_array(t.mon('{"p":-5}'))::text, jsonb_build_array(t.mon('{"p":100000000}'))::text, jsonb_build_array(t.mon('{"p":1.234}'))::text,
  jsonb_build_array(t.mon() - 'p')::text,
  jsonb_build_array(t.mon('{"heo":"co"}'))::text, jsonb_build_array(t.mon('{"heo":false}'))::text,
  jsonb_build_array(t.mon('{"la":1}'))::text,
  jsonb_build_array(t.mon('{"t":{"vi":"a"}}'))::text, jsonb_build_array(t.mon('{"t":"a"}'))::text,
  jsonb_build_array(t.mon(jsonb_build_object('t', t.ten() || '{"fr":"a"}')))::text,
  jsonb_build_array(t.mon(jsonb_build_object('t', t.ten() || jsonb_build_object('en', repeat('b', 81)))))::text,
  jsonb_build_array(t.mon(jsonb_build_object('t', t.ten() || '{"id":"<script>"}')))::text,
  jsonb_build_array(t.mon(jsonb_build_object('t', t.ten() || '{"tl":5}')))::text,
  jsonb_build_array(t.mon(), jsonb_build_object('k', 'g', 'n', 'Nhóm có giá', 'p', 5, 't', t.ten()))::text,
  (select jsonb_agg(t.mon(jsonb_build_object('n', 'Món ' || i)))::text from generate_series(1, 61) i)]) v;
select t.is('đủ 60 dòng, tên đủ 80 ký tự thì nhận', t.luu('tq1', (select jsonb_agg(t.mon(jsonb_build_object('n', rpad('Món ' || i, 80, 'ă')))) from generate_series(1, 60) i)) = 'ok');
select t.is('đơn vị tiền lạ bị từ chối', t.luu('tq1', jsonb_build_array(t.mon()), true, 'BTC') = '22023' and t.luu('tq1', jsonb_build_array(t.mon()), true, null) = '22023');
select t.is('lưu lại được', t.luu('tq1', jsonb_build_array(t.mon(), t.mon('{"n":"Cơm gà","p":50}')), true, 'HKD') = 'ok');
select t.is('lưu lại thì thay cả thực đơn, mỗi cửa hàng một dòng', (select count(*) = 1 and bool_and(currency = 'HKD' and jsonb_array_length(items) = 2 and checked_at > now() - interval '1 minute') from public.thuc_don where store_id = t.id('tq1')));

-- Đọc
select t.login('guest');
select t.is('khách đọc được thực đơn của cửa hàng đang hiện', (select count(*) = 1 from public.thuc_don where store_id = t.id('tq1')));
select t.is('khách không lưu, không xóa được', t.luu('tq1', jsonb_build_array(t.mon())) = '42501' and t.code($$select public.delete_thuc_don(t.id('tq1'))$$) = '42501');
select t.login('TK');
select t.is('thành viên thường đọc được, không lưu, không xóa được', (select count(*) = 1 from public.thuc_don) and t.luu('tq1', jsonb_build_array(t.mon())) = '42501' and t.code($$select public.delete_thuc_don(t.id('tq1'))$$) = '42501');
select t.login('TC2');
select t.is('chủ quán khác không sửa, không xóa được thực đơn này', t.luu('tq1', jsonb_build_array(t.mon())) = '42501' and t.code($$select public.delete_thuc_don(t.id('tq1'))$$) = '42501');
select t.is('thành viên không gọi được hàm kiểm khuôn', t.code($$select private.valid_thuc_don('[]')$$) = '42501');
reset role; update public.stores set is_hidden = true where id = t.id('tq1');
select t.login('guest'); select t.is('cửa hàng bị ẩn: khách không còn thấy thực đơn', (select count(*) = 0 from public.thuc_don));
select t.login('TK'); select t.is('cửa hàng bị ẩn: thành viên khác không còn thấy', (select count(*) = 0 from public.thuc_don));
select t.login('TC1'); select t.is('cửa hàng bị ẩn: chủ vẫn thấy thực đơn của mình', (select count(*) = 1 from public.thuc_don));
select t.login('TS'); select t.is('cửa hàng bị ẩn: quản trị viên vẫn thấy', (select count(*) = 1 from public.thuc_don));
reset role; update public.stores set is_hidden = false where id = t.id('tq1');

-- Giới hạn lượt, xóa
select t.login('TC1');
reset role; delete from private.throttle; select t.login('TC1');
do $$ begin for i in 1..30 loop perform public.save_thuc_don(t.id('tq1'), 'MOP', jsonb_build_array(t.mon()), true); end loop; end $$;
select t.is('lưu quá 30 lần một giờ thì bị chặn', t.luu('tq1', jsonb_build_array(t.mon())) = 'PT429');
select t.is('chủ quán xóa được thực đơn của mình', t.code($$select public.delete_thuc_don(t.id('tq1'))$$) = 'ok');
select t.is('xóa xong thì không còn dòng nào', (select count(*) = 0 from public.thuc_don));
reset role; delete from private.throttle; select t.login('TC1'); select public.save_thuc_don(t.id('tq1'), 'MOP', jsonb_build_array(t.mon()), true);
reset role; delete from public.stores where id = t.id('tq1');
select t.is('xóa cửa hàng thì thực đơn mất theo', (select count(*) = 0 from public.thuc_don where store_id = t.id('tq1')));

drop function t.luu(text, jsonb, boolean, text), t.mon(jsonb), t.ten(text);
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
