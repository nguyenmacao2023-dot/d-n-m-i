-- Kiểm thử nhan_quan.sql: khách không gửi được, không tự động gắn, chỉ quản trị viên duyệt, số điện thoại không lộ, mỗi nơi một chủ.
-- NQC: chủ quán (thành viên thường). NQM: thương gia đã có cửa hàng. NQG: người nhận vơ. NQX: người lạ. NQA: quản trị viên.
select to_regprocedure('public.claim_place(uuid, text, text, uuid)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có chỗ nhận quán trên bản đồ';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['NQC','NQM','NQG','NQX','NQA','NQH']) k on conflict do nothing;
delete from public.user_roles where role = 'admin'; insert into public.user_roles values (t.id('NQA'), 'admin'), (t.id('NQM'), 'merchant') on conflict do nothing;
insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, status) values
  (t.id('nq1'), t.id('NQX'), 'Phở Bà Sáu', 'quan-an', 'Phở bò', 'peninsula', 'Rua 1', 22.1972, 113.5432, 'approved'),
  (t.id('nq2'), t.id('NQX'), 'Tạp hóa Cô Ba', 'cho-viet', '', 'taipa', 'Rua 2', 22.1572, 113.5532, 'approved'),
  (t.id('nq3'), t.id('NQX'), 'Quán chờ duyệt', 'quan-an', '', 'taipa', 'Rua 3', 22.1573, 113.5533, 'pending'),
  (t.id('nq5'), t.id('NQX'), 'Bún Cô Năm', 'quan-an', '', 'taipa', 'Rua 5', 22.1575, 113.5535, 'approved'),
  (t.id('nq6'), t.id('NQX'), 'Chè Cô Tư', 'quan-an', '', 'taipa', 'Rua 6', 22.1576, 113.5536, 'approved');
insert into public.places (id, submitted_by, owner_id, name, kind, about, area, address, latitude, longitude, status) values
  (t.id('nq4'), t.id('NQX'), t.id('NQX'), 'Cô Tư sửa đồ', 'sua-do', '', 'taipa', 'Rua 4', 22.1574, 113.5534, 'approved');
select t.login('NQM'); select public.save_store(t.id('nqs'), '{"name":"Tạp hóa Cô Ba","store_type":"Tạp hóa","area":"taipa","address":"Rua 2","phone":"+853 0000 0002"}');
reset role; create function t.nq(k text) returns jsonb language sql stable as $$ select public.claim_state(t.id(k)) $$; grant execute on function t.nq(text) to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách hỏi được: nơi chưa có chủ', t.nq('nq1') = '{"claimed":false,"store_id":null,"mine":null}');
select t.is('nơi người làm nghề tự đưa lên thì đã có chủ', (t.nq('nq4') ->> 'claimed')::boolean);
select t.is('khách không gửi, không rút, không xem hàng chờ, không duyệt được', t.code($$select public.claim_place(t.id('nq1'), '+85366000001')$$) = '42501' and t.code($$select public.drop_claim(t.id('nq1'))$$) = '42501'
  and t.code('select public.admin_claims()') = '42501' and t.code('select public.review_claim(gen_random_uuid(), true)') = '42501');
select t.is('khách không đọc được bảng', t.code('select * from private.place_claims') = '42501');

-- Gửi yêu cầu
select t.login('NQC');
select t.is('số điện thoại sai dạng, lời nhắn quá dài bị từ chối', t.code($$select public.claim_place(t.id('nq1'), 'abc')$$) = '22023' and t.code($$select public.claim_place(t.id('nq1'), '123')$$) = '22023' and t.code($$select public.claim_place(t.id('nq1'), null)$$) = '22023'
  and t.code(format('select public.claim_place(t.id(''nq1''), %L, %L)', '+85366000001', repeat('a', 301))) = '22023');
select t.is('nơi chưa duyệt, nơi không có thì không nhận được', t.code($$select public.claim_place(t.id('nq3'), '+85366000001')$$) = 'P0002' and t.code($$select public.claim_place(gen_random_uuid(), '+85366000001')$$) = 'P0002');
select t.is('nơi đã có người làm nghề đứng tên thì không nhận được', t.code($$select public.claim_place(t.id('nq4'), '+85366000001')$$) = 'CB031');
select t.is('không gắn được cửa hàng của người khác', t.code($$select public.claim_place(t.id('nq1'), '+85366000001', '', t.id('nqs'))$$) = '42501');
select t.is('thành viên gửi được yêu cầu', t.code($$select public.claim_place(t.id('nq1'), ' +853 6600-0001 ', '  Tôi là chủ quán, gọi sau 14 giờ  ')$$) = 'ok');
select t.is('gửi lần hai cho cùng nơi thì từ chối', t.code($$select public.claim_place(t.id('nq1'), '+85366000001')$$) = '23505');
select t.is('người gửi thấy yêu cầu của mình đang chờ, nơi đó CHƯA có chủ', (t.nq('nq1') ->> 'claimed') = 'false' and (t.nq('nq1') -> 'mine' ->> 'status') = 'pending' and t.nq('nq1') ->> 'store_id' is null);
select t.is('thành viên không đọc được bảng, không xem hàng chờ, không tự duyệt được', t.code('select * from private.place_claims') = '42501' and t.code('select public.admin_claims()') = '42501'
  and t.code('select public.review_claim(gen_random_uuid(), true)') = '42501' and t.code($$select private.claim_store(auth.uid(), null)$$) = '42501');
reset role;
select t.is('số được chuẩn hóa, lời nhắn bỏ khoảng trắng thừa, mới vào thì đang chờ', (select phone = '+85366000001' and note = 'Tôi là chủ quán, gọi sau 14 giờ' and status = 'pending' and store_id is null from private.place_claims where user_id = t.id('NQC')));
select t.is('chưa duyệt thì vai trò không đổi', private.role_of(t.id('NQC')) = 'user');
select t.login('NQX');
select t.is('người khác không thấy yêu cầu của ai, không thấy số điện thoại', t.nq('nq1') = '{"claimed":false,"store_id":null,"mine":null}');
select t.is('người khác không rút được yêu cầu của người gửi', t.code($$select public.drop_claim(t.id('nq1'))$$) = 'P0002');
select t.login('NQG');
select t.is('người thứ hai cũng gửi được cho cùng nơi: quản trị viên sẽ chọn', t.code($$select public.claim_place(t.id('nq1'), '+85366009999', 'Quán của tôi')$$) = 'ok');
select t.is('mỗi tài khoản ba yêu cầu một ngày', t.code($$select public.claim_place(t.id('nq2'), '+85366009999')$$) = 'ok' and t.code($$select public.claim_place(t.id('nq5'), '+85366009999')$$) = 'ok' and t.code($$select public.claim_place(t.id('nq6'), '+85366009999')$$) = 'PT429');
select t.is('rút được yêu cầu còn chờ của chính mình', t.code($$select public.drop_claim(t.id('nq5'))$$) = 'ok');
select t.is('rút rồi thì không còn yêu cầu nào của mình ở nơi đó', t.nq('nq5') = '{"claimed":false,"store_id":null,"mine":null}');
select t.login('NQM');
select t.is('thương gia gửi kèm cửa hàng của mình', t.code($$select public.claim_place(t.id('nq2'), '+85300000002', '', t.id('nqs'))$$) = 'ok');

-- Duyệt
select t.login('NQA');
select t.is('quản trị viên thấy bốn yêu cầu đang chờ, có số điện thoại, tên nơi, tên người gửi và cửa hàng sẽ gắn', (select jsonb_array_length(l) = 4 and l -> 0 ->> 'phone' = '+85366000001' and l -> 0 ->> 'place_name' = 'Phở Bà Sáu' and l -> 0 ? 'display_name'
  and (l -> 0 ->> 'same')::int = 2 and l -> 3 ->> 'store_id' = t.id('nqs')::text and l -> 3 ->> 'store_name' = 'Tạp hóa Cô Ba' from public.admin_claims() l));
select t.is('thiếu quyết định, yêu cầu không có thì báo rõ', t.code($$select public.review_claim((select (l -> 0 ->> 'id')::uuid from public.admin_claims() l), null)$$) = '22023' and t.code('select public.review_claim(gen_random_uuid(), true)') = 'P0002');
select public.review_claim((c ->> 'id')::uuid, true) from jsonb_array_elements(public.admin_claims()) c where (c ->> 'user_id')::uuid = t.id('NQC');
reset role;
select t.is('duyệt: yêu cầu của chủ thành đã duyệt, yêu cầu của người kia cho cùng nơi bị từ chối', (select status = 'approved' and decided_by = t.id('NQA') from private.place_claims where user_id = t.id('NQC'))
  and (select status = 'rejected' from private.place_claims where user_id = t.id('NQG') and place_id = t.id('nq1')));
select t.is('người được duyệt lên thương gia để mở được cửa hàng; người bị từ chối thì không', private.role_of(t.id('NQC')) = 'merchant' and private.role_of(t.id('NQG')) = 'user');
select t.login('NQA');
reset role; create function t.nq_cu() returns uuid language sql stable security definer as $$ select id from private.place_claims where user_id = t.id('NQC') $$; grant execute on function t.nq_cu() to authenticated;
select t.login('NQA');
select t.is('duyệt rồi thì rời hàng chờ và không duyệt lại, không từ chối lại được', (select count(*) = 2 from jsonb_array_elements(public.admin_claims())) and t.code('select public.review_claim(t.nq_cu(), true)') = 'P0002' and t.code('select public.review_claim(t.nq_cu(), false)') = 'P0002');
select t.login('guest');
select t.is('ai cũng thấy nơi đó đã có chủ; chủ chưa mở cửa hàng thì chưa có cửa hàng để dẫn tới', t.nq('nq1') = '{"claimed":true,"store_id":null,"mine":null}');
select t.login('NQX');
select t.is('nơi đã có chủ thì người khác không nhận được nữa', t.code($$select public.claim_place(t.id('nq1'), '+85366000777')$$) = 'CB031');
select t.login('NQC'); select public.save_store(t.id('nqc'), '{"name":"Phở Bà Sáu","store_type":"Nhà hàng Việt Nam","area":"peninsula","address":"Rua 1","phone":"+853 6600 0001"}');
select t.login('guest');
select t.is('chủ mở cửa hàng xong thì nơi đó dẫn tới cửa hàng ấy', t.nq('nq1') ->> 'store_id' = t.id('nqc')::text);
select t.is('công khai không bao giờ có số điện thoại hay lời nhắn', t.nq('nq1')::text !~ '6600|gọi sau');
reset role; update public.stores set is_hidden = true where id = t.id('nqc');
select t.is('cửa hàng bị ẩn thì không dẫn tới nữa', t.nq('nq1') ->> 'store_id' is null);
update public.stores set is_hidden = false where id = t.id('nqc');

-- Từ chối
select t.login('NQA');
select public.review_claim((c ->> 'id')::uuid, false, '  Gọi số này không ai nghe máy  ') from jsonb_array_elements(public.admin_claims()) c where (c ->> 'user_id')::uuid = t.id('NQG');
select public.review_claim((c ->> 'id')::uuid, true) from jsonb_array_elements(public.admin_claims()) c where (c ->> 'user_id')::uuid = t.id('NQM');
select t.login('NQG');
select t.is('người bị từ chối đọc được lý do của mình, nơi đó đã thuộc về người được duyệt', (t.nq('nq2') -> 'mine' ->> 'status') = 'rejected' and (t.nq('nq2') -> 'mine' ->> 'reply') = 'Gọi số này không ai nghe máy' and t.nq('nq2') ->> 'store_id' = t.id('nqs')::text);
reset role;
select t.is('thương gia được duyệt thì giữ vai trò, gắn đúng cửa hàng đã chọn', private.role_of(t.id('NQM')) = 'merchant' and (select store_id = t.id('nqs') from private.place_claims where user_id = t.id('NQM')));
select t.is('mỗi nơi chỉ một yêu cầu được duyệt', t.code(format('insert into private.place_claims (place_id, user_id, phone, status) values (%L, %L, %L, %L)', t.id('nq1'), t.id('NQX'), '+85366000777', 'approved')) = '23505');

-- Dọn theo
delete from public.places where id = t.id('nq2');
select t.is('nơi bị xóa thì yêu cầu đi theo', not exists (select 1 from private.place_claims where place_id = t.id('nq2')));
delete from auth.users where id = t.id('NQC');
select t.is('xóa tài khoản thì yêu cầu của tài khoản đó đi theo, nơi đó lại nhận được', not exists (select 1 from private.place_claims where user_id = t.id('NQC')) and (t.nq('nq1') ->> 'claimed') = 'false');
drop function t.nq(text), t.nq_cu();
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
