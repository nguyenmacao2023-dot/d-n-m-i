-- Kiểm thử noi_tieng.sql: chủ cửa hàng tự tick, người mách chỉ tick lúc còn chờ duyệt, quản trị viên duyệt mới hiện, chữ lạ bị bỏ, không ai đọc ghi thẳng bảng.
-- NTC: chủ cửa hàng. NTM: người mách. NTX: người lạ. NTA: quản trị viên.
select to_regprocedure('public.set_store_tongues(uuid, text[])') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa ghi được tiếng nói được ở cửa hàng và nơi trên bản đồ';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['NTC','NTM','NTX','NTA']) k on conflict do nothing;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('NTA'), 'admin'), (t.id('NTC'), 'merchant') on conflict do nothing;
insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, status) values
  (t.id('nt1'), t.id('NTM'), 'Warung thử', 'quan-an', '', 'taipa', 'Rua 1', 22.1572, 113.5532, 'pending'),
  (t.id('nt2'), t.id('NTM'), 'Tạp hóa đã duyệt', 'cho-viet', '', 'peninsula', 'Rua 2', 22.1972, 113.5432, 'approved');
select t.login('NTC'); select public.save_store(t.id('nts'), '{"name":"Phở Bà Sáu","store_type":"Nhà hàng Việt Nam","area":"peninsula","address":"Rua 3","phone":"+853 0000 0003"}');
reset role;
create function t.nt() returns jsonb language sql stable as $$ select public.spoken_list() $$; grant execute on function t.nt() to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách đọc được danh sách, lúc đầu trống', t.nt() = '{"stores":[],"places":[]}');
select t.is('khách không tick được', t.code($$select public.set_store_tongues(t.id('nts'), array['vi'])$$) = '42501' and t.code($$select public.set_place_tongues(t.id('nt1'), array['vi'])$$) = '42501');
select t.is('khách không đọc được bảng', t.code('select * from private.store_tongues') = '42501' and t.code('select * from private.place_tongues') = '42501');

-- Chủ cửa hàng
select t.login('NTC');
select t.is('chủ tick: chữ lạ bị bỏ, không lặp, đúng thứ tự', public.set_store_tongues(t.id('nts'), array['en', 'xx', 'vi', 'en', '<script>', null]) = array['vi', 'en']);
select t.is('tick xong thì mọi người thấy', t.nt() -> 'stores' = jsonb_build_array(jsonb_build_object('id', t.id('nts'), 'tongues', array['vi', 'en'])));
select t.is('chủ đọc lại được để điền sẵn biểu mẫu', public.spoken_at('store', t.id('nts')) = array['vi', 'en']);
select t.is('chủ sửa được', public.set_store_tongues(t.id('nts'), array['id', 'zh', 'tl']) = array['id', 'tl', 'zh'] and (select count(*) = 1 from (select jsonb_array_elements(t.nt() -> 'stores')) x));
select t.is('chủ không tick được cho nơi bà con mách', t.code($$select public.set_place_tongues(t.id('nt1'), array['vi'])$$) = '42501');
select t.is('chủ không đọc ghi thẳng bảng', t.code('select * from private.store_tongues') = '42501' and t.code($$insert into private.store_tongues values (gen_random_uuid(), array['vi'])$$) = '42501');

-- Người lạ
select t.login('NTX');
select t.is('người lạ không tick được cho cửa hàng của người khác', t.code($$select public.set_store_tongues(t.id('nts'), array['en'])$$) = '42501');
select t.is('người lạ không tick được cho nơi người khác mách', t.code($$select public.set_place_tongues(t.id('nt1'), array['en'])$$) = '42501');
select t.is('cửa hàng, nơi không có thật thì từ chối', t.code($$select public.set_store_tongues(gen_random_uuid(), array['en'])$$) = '42501' and t.code($$select public.set_place_tongues(gen_random_uuid(), array['en'])$$) = '42501');

-- Người mách
select t.login('NTM');
select t.is('người mách tick lúc nơi còn chờ duyệt', public.set_place_tongues(t.id('nt1'), array['id', 'en']) = array['id', 'en']);
select t.is('nơi chưa duyệt thì chưa ai thấy', t.nt() -> 'places' = '[]');
select t.is('người mách đọc lại được của mình', public.spoken_at('place', t.id('nt1')) = array['id', 'en']);
select t.is('nơi đã duyệt rồi thì người mách không tự gắn thêm được', t.code($$select public.set_place_tongues(t.id('nt2'), array['id'])$$) = '42501');
select t.login('NTX');
select t.is('người lạ không đọc được tiếng của nơi chưa duyệt', public.spoken_at('place', t.id('nt1')) = '{}');
select t.is('loại lạ thì trả về rỗng', public.spoken_at('khac', t.id('nt1')) = '{}' and public.spoken_at(null, null) = '{}');

-- Quản trị viên
select t.login('NTA');
select t.is('quản trị viên thấy nơi chờ duyệt kèm tiếng đã tick', t.nt() -> 'places' = jsonb_build_array(jsonb_build_object('id', t.id('nt1'), 'tongues', array['id', 'en'], 'pending', true)));
select t.is('quản trị viên sửa được trước khi duyệt', public.set_place_tongues(t.id('nt1'), array['id']) = array['id']);
select t.is('quản trị viên gắn được cho nơi đã duyệt', public.set_place_tongues(t.id('nt2'), array['vi', 'zh']) = array['vi', 'zh']);
reset role; update public.places set status = 'approved', decided_at = now() where id = t.id('nt1');
select t.login('guest');
select t.is('duyệt nơi đó xong thì mọi người thấy', (select count(*) = 2 and bool_and(not (x ->> 'pending')::boolean) from jsonb_array_elements(t.nt() -> 'places') x) and public.spoken_at('place', t.id('nt1')) = array['id']);
select t.login('NTM');
select t.is('sau khi duyệt người mách không đổi được nữa', t.code($$select public.set_place_tongues(t.id('nt1'), array['en'])$$) = '42501');

-- Bỏ tick, ẩn, xóa
select t.login('NTC');
select t.is('bỏ hết tick thì trả về rỗng', public.set_store_tongues(t.id('nts'), '{}') = '{}');
select t.is('bỏ hết tick thì không còn dòng nào', t.nt() -> 'stores' = '[]' and public.spoken_at('store', t.id('nts')) = '{}');
select public.set_store_tongues(t.id('nts'), array['vi', 'en']);
reset role; update public.stores set is_hidden = true where id = t.id('nts'); update public.places set is_hidden = true where id = t.id('nt2');
select t.login('guest');
select t.is('cửa hàng, nơi đang ẩn thì không hiện tiếng', t.nt() -> 'stores' = '[]' and (select count(*) = 1 from jsonb_array_elements(t.nt() -> 'places')) and public.spoken_at('store', t.id('nts')) = '{}' and public.spoken_at('place', t.id('nt2')) = '{}');
select t.login('NTC'); select t.is('chủ vẫn đọc được của cửa hàng đang ẩn', public.spoken_at('store', t.id('nts')) = array['vi', 'en']);
reset role;
select t.is('bảng chỉ nhận năm tiếng, không nhận danh sách rỗng', t.code($$insert into private.place_tongues values (t.id('nt2'), array['fr'])$$) = '23514' and t.code($$update private.store_tongues set tongues = '{}'$$) = '23514');
delete from public.places where id = t.id('nt1'); delete from public.stores where id = t.id('nts');
select t.is('xóa cửa hàng, xóa nơi thì tiếng đã tick mất theo', not exists (select 1 from private.store_tongues) and (select count(*) = 1 from private.place_tongues));
select t.is('bảng bật RLS, hàm ghi không mở cho khách', (select bool_and(relrowsecurity) from pg_class where oid in ('private.store_tongues'::regclass, 'private.place_tongues'::regclass))
  and not has_function_privilege('anon', 'public.set_store_tongues(uuid, text[])', 'execute') and not has_function_privilege('anon', 'public.set_place_tongues(uuid, text[])', 'execute') and not has_function_privilege('authenticated', 'private.clean_tongues(text[])', 'execute'));

-- Giới hạn lượt
delete from private.throttle;
insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, status) values (t.id('nt3'), t.id('NTM'), 'Nơi thử giới hạn', 'quan-an', '', 'taipa', 'Rua 9', 22.1579, 113.5539, 'pending');
select t.login('NTM');
select public.set_place_tongues(t.id('nt3'), array['vi']) from generate_series(1, 30);
select t.is('mỗi tài khoản 30 lần một giờ', t.code($$select public.set_place_tongues(t.id('nt3'), array['en'])$$) = 'PT429');
reset role; delete from public.places where id in (t.id('nt2'), t.id('nt3')); delete from private.throttle;
drop function t.nt();
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
