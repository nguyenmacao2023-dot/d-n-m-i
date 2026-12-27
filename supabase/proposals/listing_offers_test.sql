-- Kiểm thử listing_offers.sql. OT người tìm, OA OB người có phòng, OC người bị OT chặn, OS chủ cửa hàng.
select to_regclass('public.listing_offers') is null as chua \gset
\if :chua
  select 'LỖI: chưa có chỗ gửi gợi ý cho người đang tìm';
  \q
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['OT','OA','OB','OC','OS']) k; insert into public.user_roles values (t.id('OS'), 'merchant');
insert into public.stores (id, owner_id, name) values (t.id('o-quan'), t.id('OS'), 'Nhà trọ Minh Anh');
create function t.tin(k text, p_data jsonb, p_loai text default 'tim-tro') returns void language sql as $$
  select public.save_listing(t.id(k), t.data('3000', '+853 0000 5678', 'Tin thử gợi ý') || jsonb_build_object('category_id', p_loai, 'category_data', p_data), '{}') $$;
create function t.goi_y(p_tin text, p_cua text default null, p_quan text default null, p_nhan text default '') returns text language sql as $$
  select t.code(format('select public.offer_listing(%L, %L, %L, %L)', t.id(p_tin), t.id(p_cua), t.id(p_quan), p_nhan)) $$;
create function t.bao_goi() returns bigint language sql security definer as $$ select count(*) from public.notifications where type::text = 'listing_offer' and recipient_id = t.id('OT') $$;
create function t.ma_goi(k text) returns uuid language sql security definer as $$ select id from public.listing_offers where user_id = t.id(k) limit 1 $$;
grant execute on function t.tin(text, jsonb, text), t.goi_y(text, text, text, text), t.bao_goi(), t.ma_goi(text) to anon, authenticated;
select t.login('OT'); select t.tin('can', '{"roomKind":"Cần thuê","roomType":"Phòng riêng"}'); select t.tin('ho', '{"roomKind":"Cần thuê","roomType":"Phòng riêng","proxy":true,"seller":"Ai đó"}');
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('OT'), t.id('OC'));
select t.login('OA'); select t.tin('oa1', '{"roomKind":"Cho thuê","roomType":"Phòng riêng"}'); select t.tin('oa2', '{"roomType":"Căn hộ"}'); select t.tin('oa3', '{"roomKind":"Cần thuê","roomType":"Căn hộ"}'); select t.tin('oa4', '{"condition":"Mới"}', 'thanh-ly');
select t.login('OB'); select t.tin('ob1', '{"roomType":"Phòng riêng"}'); select t.login('OC'); select t.tin('oc1', '{"roomType":"Phòng riêng"}');
select t.login('OB'); select t.tin('mua', '{"deviceType":"Điện thoại","needKind":"Cần mua"}', 'cong-nghe'); select t.tin('tho', '{"serviceType":"Điện nước","needKind":"Cần dịch vụ"}', 'sua-chuyen-nha');

-- ---- 1. Quyền
select t.login('guest');
select t.is('khách không gọi được', t.goi_y('can', 'oa1') = '42501' and t.code(format('select public.offer_state(%L)', t.id('can'))) = '42501' and t.code(format('select public.my_offers(%L)', t.id('can'))) = '42501');
select t.login('OA');
select t.is('không đọc hay ghi thẳng bảng', t.code('select 1 from public.listing_offers') = '42501' and t.code(format('insert into public.listing_offers (wanted_id, user_id, listing_id) values (%L, %L, %L)', t.id('can'), t.id('OA'), t.id('oa1'))) = '42501' and t.code('delete from public.listing_offers') = '42501');
select t.is('không gợi ý tin người khác', t.goi_y('can', 'ob1') = 'CB010');
select t.is('không gợi ý cửa hàng người khác', t.goi_y('can', null, 'o-quan') = 'CB010');
select t.is('tin cũng đang tìm, tin khác loại, không chọn gì, chọn cả hai: không nhận', t.goi_y('can', 'oa3') = 'CB010' and t.goi_y('can', 'oa4') = 'CB010' and t.goi_y('can') = 'CB010' and t.goi_y('can', 'oa1', 'o-quan') = 'CB010');
select t.is('tin cho thuê, tin đăng hộ, tin không có, tin của mình: không nhận gợi ý', t.goi_y('ob1', 'oa1') = 'CB010' and t.goi_y('ho', 'oa1') = 'CB010' and t.goi_y('khong-co', 'oa1') = 'CB010' and t.goi_y('oa3', 'oa1') = 'CB010');
select t.is('lời nhắn quá dài', t.goi_y('can', 'oa1', null, repeat('x', 201)) = '23514');
select t.login('OC'); select t.is('người bị chặn không gửi được', t.goi_y('can', 'oc1') = 'CB001');
select t.is('chưa ai gửi được thì chưa có lời báo', t.bao_goi() = 0);
select t.login('OT'); select t.tin('rao', '{"adType":"Cần tìm"}', 'rao-vat'); select t.login('OB'); select t.is('tin cần mua không đem đi gợi ý', t.goi_y('rao', 'mua') = 'CB010');
select t.login('OC'); select t.tin('oc2', '{"condition":"Mới"}', 'thanh-ly');
select t.is('cần dịch vụ: đồ thanh lý không gửi được', t.goi_y('tho', 'oc2') = 'CB010');
select t.is('cần mua: đồ ở mục hàng khác cũng gửi được, phòng trọ thì không', t.goi_y('mua', 'oc1') = 'CB010' and t.goi_y('mua', 'oc2') = 'ok');

-- ---- 2. Gửi và xem
select t.login('OA'); select t.is('gửi được', t.goi_y('can', 'oa1', null, '  Trống từ mùng 2  ') = 'ok'); select t.is('gửi lần hai thì không', t.goi_y('can', 'oa2') = 'CB009');
select t.is('người gửi thấy số lượng và gợi ý của mình', (select total = 1 and mine = 'new' from public.offer_state(t.id('can'))));
select t.is('người gửi không đọc được danh sách', not exists (select 1 from public.my_offers(t.id('can'))));
select t.login('OS'); select t.is('gửi cửa hàng được', t.goi_y('can', null, 'o-quan') = 'ok');
select t.login('OB'); select t.is('người ngoài chỉ biết số lượng', (select total = 2 and mine = '' from public.offer_state(t.id('can'))) and not exists (select 1 from public.my_offers(t.id('can'))));
select t.is('người ngoài không bỏ qua hộ, không rút hộ', t.code(format('select public.decline_offer(%L)', t.ma_goi('OA'))) = 'P0002' and t.code(format('select public.withdraw_offer(%L)', t.id('can'))) = 'P0002');
select t.login('OT');
select t.is('người tìm thấy đủ, đúng tin, lời nhắn gọn', (select count(*) = 2 and bool_or(listing_id = t.id('oa1') and message = 'Trống từ mùng 2') and bool_or(store_id = t.id('o-quan')) from public.my_offers(t.id('can'))));
select t.is('mỗi người gợi ý báo một lần', t.bao_goi() = 2);

-- ---- 3. Rút, bỏ qua, tin hết
select t.login('OA');
select t.is('rút rồi gửi tin khác được, không báo lại', t.code(format('select public.withdraw_offer(%L)', t.id('can'))) = 'ok' and t.goi_y('can', 'oa2') = 'ok' and t.bao_goi() = 2);
update public.listings set is_available = false where id = t.id('oa2');
select t.login('OT'); select t.is('phòng đã thuê thì gợi ý tự ẩn', (select count(*) = 1 from public.my_offers(t.id('can'))) and (select total = 1 from public.offer_state(t.id('can'))));
select t.login('OA'); update public.listings set is_available = true where id = t.id('oa2');
select t.login('OT'); select t.is('bỏ qua được', t.code(format('select public.decline_offer(%L)', t.ma_goi('OA'))) = 'ok');
select t.is('bỏ qua rồi thì không hiện nữa', (select count(*) = 1 from public.my_offers(t.id('can'))));
select t.login('OA'); select t.is('đã bị bỏ qua thì không gửi lại, không rút', (select mine = 'closed' from public.offer_state(t.id('can'))) and t.goi_y('can', 'oa1') = 'CB009' and t.code(format('select public.withdraw_offer(%L)', t.id('can'))) = 'P0002');
select t.login('OT'); insert into public.user_blocks (blocker_id, blocked_id) values (t.id('OT'), t.id('OS'));
select t.is('chặn người gửi thì gợi ý của họ mất', not exists (select 1 from public.my_offers(t.id('can'))));
update public.listings set is_available = false where id = t.id('can');
select t.login('OB'); select t.is('tìm được rồi thì không nhận thêm', t.goi_y('can', 'ob1') = 'CB010');
select t.login('OT'); update public.listings set status = 'paused' where id = t.id('can'); select t.is('ẩn tin tìm thì lời báo tự gỡ', t.bao_goi() = 0);
select t.login('OB'); select t.is('tin tìm đã ẩn: người khác không hỏi được số lượng', not exists (select 1 from public.offer_state(t.id('can'))));

-- ---- 4. Xóa tài khoản
reset role; delete from auth.users where id = t.id('OA'); select t.is('xóa tài khoản là hết', not exists (select 1 from public.listing_offers where user_id = t.id('OA')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
