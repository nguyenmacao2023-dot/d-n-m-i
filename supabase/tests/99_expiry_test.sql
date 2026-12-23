-- Tin đăng tự hết hạn. TIN là chủ tin, LAO là người khác.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
insert into auth.users (id) values (t.id('TIN')), (t.id('LAO')), (t.id('BUON')); insert into public.user_roles values (t.id('BUON'), 'merchant');
create function t.con(k text) returns int language sql security definer as $$ select round(extract(epoch from expires_at - now()) / 86400)::int from public.listings where id = t.id(k) $$;
create function t.tt(k text) returns text language sql security definer as $$ select status::text from public.listings where id = t.id(k) $$;
create function t.nhac(k text) returns text language sql security definer as $$ select coalesce(string_agg(n.type::text, ',' order by n.type), '') from public.notifications n join public.posts p on p.id = n.post_id where p.listing_id = t.id(k) and n.type::text like 'listing%' $$;
create function t.lui(k text, d interval) returns void language sql security definer as $$ update public.listings set expires_at = now() + d, published_at = now() - interval '60 days' where id = t.id(k) $$;
grant execute on function t.con(text), t.tt(text), t.nhac(text) to anon, authenticated;

select t.login('TIN'); select public.save_listing(t.id('h1'), t.data('5'), '{}'), public.save_listing(t.id('h2'), t.data('6'), '{}'), public.save_listing(t.id('h3'), t.data('7'), '{}');
select t.is('tin mới có hạn 60 ngày', t.con('h1') = 60);
select public.save_listing(t.id('tt'), t.data(null) || '{"category_id":"tin-tuc-luat","category_data":{"topic":"Đời sống","source":"x"}}', '{}'); select t.is('tin tức không hết hạn', t.tt('tt') = 'published' and t.con('tt') is null);
select t.is('không tự sửa được ngày hết hạn', t.code('update public.listings set expires_at = now() + interval ''9 years'' where owner_id = auth.uid()') = '42501');
select t.is('không gọi được việc của máy chủ', t.code('select private.expire_listings()') = '42501');
reset role; select t.lui('h1', '-1 minute'), t.lui('h2', '4 days'), t.lui('h3', '6 days'); insert into private.push_devices values ('https://fcm.googleapis.com/fcm/send/tin', t.id('TIN'), repeat('B', 87), repeat('a', 22)); truncate net.sent;
select t.login('TIN'); select public.save_listing(t.id('h2'), t.data('66'), '{}'); select t.is('sửa tin giữ nguyên hạn', t.con('h2') = 4); reset role; select set_config('request.jwt.claim.sub', '', false);
select t.is('một tin hết hạn', private.expire_listings() = 1);
select t.is('đúng trạng thái', t.tt('h1') = 'archived' and t.tt('h2') = 'published' and t.tt('h3') = 'published' and t.tt('tt') = 'published');
select t.is('báo hết hạn, nhắc trước, tin còn lâu thì im', t.nhac('h1') = 'listing_expired' and t.nhac('h2') = 'listing_expiring' and t.nhac('h3') = '');
select t.is('có đẩy ra máy', (select count(*) from net.sent) = 2);
select t.is('gói đẩy có tên tin và mã tin', (select t.viec('notification', n.id) @> jsonb_build_object('type', 'listing_expired', 'text', 'Bàn gỗ Đà Nẵng', 'listing', t.id('h1')) from public.notifications n where n.type::text = 'listing_expired' and n.recipient_id = t.id('TIN')));
select t.is('hôm sau chạy lại không nhắc trùng', private.expire_listings() = 0 and t.nhac('h1') = 'listing_expired' and t.nhac('h2') = 'listing_expiring' and (select count(*) from net.sent) = 2);
select t.login('LAO'); select t.is('người khác không thấy tin hết hạn', not exists (select 1 from public.listings where id = t.id('h1')) and not exists (select 1 from public.posts where listing_id = t.id('h1')));
select t.is('không mở chat từ tin hết hạn', t.code('select public.start_conversation(t.id(''h1''))') = 'P0002'); select t.is('không xem được số của tin hết hạn', not exists (select 1 from public.listing_contact(t.id('h1'))));
select t.is('không gia hạn được tin của người khác', t.code('select public.renew_listing(t.id(''h1''))') = 'P0002' and t.code('select public.renew_listing(t.id(''h2''))') = 'P0002'); select t.is('không thấy thông báo của người khác', not exists (select 1 from public.notifications));
select t.login('guest'); select t.is('khách không gia hạn được', t.code('select public.renew_listing(t.id(''h1''))') = '42501');
select t.login('TIN'); select t.is('chủ tin vẫn thấy tin và thông báo', exists (select 1 from public.listings where id = t.id('h1')) and (select count(*) from public.notifications n join public.posts p on p.id = n.post_id) = 2);
select public.renew_listing(t.id('h2')); select t.is('gia hạn: đủ 60 ngày, hết lời nhắc, không nhảy lên đầu', t.con('h2') = 60 and t.nhac('h2') = '' and (select published_at < now() - interval '59 days' from public.listings where id = t.id('h2')));
select public.renew_listing(t.id('h1')); select t.is('đăng lại tin hết hạn: như tin mới', t.tt('h1') = 'published' and t.con('h1') = 60 and t.nhac('h1') = '' and (select published_at > now() - interval '1 minute' from public.listings where id = t.id('h1')));
update public.listings set status = 'archived' where id = t.id('h3'); update public.listings set status = 'published' where id = t.id('h3'); select t.is('không đẩy tin lên đầu bằng cách tự cất rồi đăng lại', (select published_at < now() - interval '59 days' from public.listings where id = t.id('h3')));
update public.listings set status = 'sold' where id = t.id('h3'); select t.is('tin đã bán không gia hạn được', t.code('select public.renew_listing(t.id(''h3''))') = 'P0002');
reset role; select set_config('request.jwt.claim.sub', '', false); select t.lui('h3', '-1 day'); select t.is('tin đã bán không báo hết hạn', private.expire_listings() = 0 and t.tt('h3') = 'sold' and t.nhac('h3') = '');
select t.lui('h2', '-1 day'); update public.listings set is_hidden = true where id = t.id('h2'); select t.is('tin bị quản trị viên ẩn: hết hạn nhưng không mời đăng lại', private.expire_listings() = 1 and t.nhac('h2') = '');
-- Cửa hàng
insert into public.stores (id, owner_id, name) values (t.id('qan'), t.id('BUON'), 'Quán Buôn'); select t.login('BUON'); select public.save_listing(t.id('m1'), t.data('5') || jsonb_build_object('store_id', t.id('qan')), '{}');
select t.is('tin của cửa hàng không hết hạn', t.tt('m1') = 'published' and t.con('m1') is null); select public.renew_listing(t.id('m1')); select t.is('gia hạn không gắn hạn cho tin cửa hàng', t.con('m1') is null);
delete from public.stores where id = t.id('qan'); select t.is('xóa cửa hàng: tin về cá nhân và có hạn', t.con('m1') = 60);
reset role; select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
