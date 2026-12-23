-- Báo tin mới cho người theo dõi, và huy hiệu xác minh. CHU có cửa hàng, F1 F2 F3 theo dõi, SEP là quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent;
insert into auth.users (id) select t.id(k) from unnest(array['CHU', 'F1', 'F2', 'F3', 'SEP']) k; insert into public.user_roles values (t.id('CHU'), 'merchant'), (t.id('SEP'), 'admin'); update public.profiles set display_name = 'Cô Chủ' where id = t.id('CHU');
insert into public.stores (id, owner_id, name) values (t.id('tiem'), t.id('CHU'), 'Tiệm Cô Chủ'), (t.id('tiem2'), t.id('CHU'), 'Tiệm Hai');
insert into private.push_devices values ('https://fcm.googleapis.com/fcm/send/f1', t.id('F1'), repeat('B', 87), repeat('a', 22));
create function t.bao(k text) returns text language sql security definer as $$ select coalesce(string_agg(p.listing_id::text, ',' order by n.created_at), '') from public.notifications n join public.posts p on p.id = n.post_id where n.recipient_id = t.id(k) and n.type::text = 'listing_new' $$;
create function t.cho(k text, p_store text default null) returns void language sql as $$ select public.save_listing(t.id(k), t.data('5', '+853 0000 5678', 'Món ' || k) || jsonb_build_object('store_id', t.id(p_store)), '{}') $$;
grant execute on function t.bao(text), t.cho(text, text) to anon, authenticated;

select t.login('F1'); insert into public.store_follows (user_id, store_id) values (t.id('F1'), t.id('tiem')); select t.login('F2'); insert into public.user_follows (follower_id, following_id) values (t.id('F2'), t.id('CHU'));
select t.login('F3'); insert into public.store_follows (user_id, store_id) values (t.id('F3'), t.id('tiem')); insert into public.user_follows (follower_id, following_id) values (t.id('F3'), t.id('CHU'));
select t.login('CHU'); insert into public.store_follows (user_id, store_id) values (t.id('CHU'), t.id('tiem')); reset role; select set_config('request.jwt.claim.sub', '', false); truncate net.sent;

select t.login('CHU'); select t.cho('mon1', 'tiem');
select t.is('người theo dõi cửa hàng được báo', t.bao('F1') = t.id('mon1')::text and t.bao('F3') = t.id('mon1')::text); select t.is('người chỉ theo dõi chủ thì không', t.bao('F2') = ''); select t.is('không tự báo cho mình', t.bao('CHU') = '');
select t.is('đẩy cho máy đã bật', t.da_bao() = 1); reset role;
select t.is('gói đẩy mang tên cửa hàng', (select t.viec('notification', id) @> jsonb_build_object('type', 'listing_new', 'name', 'Tiệm Cô Chủ', 'text', 'Món mon1', 'listing', t.id('mon1')) from public.notifications where recipient_id = t.id('F1') and type::text = 'listing_new'));
select t.login('CHU'); select t.cho('mon1', 'tiem'); select public.renew_listing(t.id('mon1')); select t.is('sửa tin, gia hạn không báo thêm', t.da_bao() = 1 and t.bao('F1') = t.id('mon1')::text);
select t.cho('mon2', 'tiem'); select t.is('tin thứ hai trong ngày: gộp, không reo thêm', t.bao('F1') = t.id('mon2')::text and t.da_bao() = 1);
select t.cho('rieng'); select t.is('tin cá nhân báo người theo dõi chủ', t.bao('F2') = t.id('rieng')::text and t.bao('F1') = t.id('mon2')::text); select t.is('theo dõi cả hai: hai lời báo riêng', t.bao('F3') in (t.id('mon2')::text || ',' || t.id('rieng')::text, t.id('rieng')::text || ',' || t.id('mon2')::text));
select t.cho('khac', 'tiem2'); select t.is('cửa hàng khác không theo dõi thì không báo', t.bao('F1') = t.id('mon2')::text);
select t.login('F1'); select t.is('chỉ đọc được của mình, thấy tên tin', (select count(*) = 1 and bool_and(l.title = 'Món mon2') from public.notifications n join public.posts p on p.id = n.post_id join public.listings l on l.id = p.listing_id));
update public.notifications set read_at = now() where recipient_id = t.id('F1'); select t.login('CHU'); select t.cho('mon3', 'tiem'); select t.is('đọc rồi thì tin sau báo mới', (select count(*) = 2 from regexp_split_to_table(t.bao('F1'), ',')) and t.da_bao() = 2);
reset role; select set_config('request.jwt.claim.sub', '', false); update public.notifications set created_at = now() - interval '2 days' where recipient_id = t.id('F1'); select t.login('CHU'); select t.cho('mon4', 'tiem'); select t.is('hôm sau báo lại dù chưa đọc', (select count(*) = 3 from regexp_split_to_table(t.bao('F1'), ',')) and t.da_bao() = 3);
update public.listings set status = 'sold' where id = t.id('mon4'); select t.is('bán rồi thì gỡ lời báo', position(t.id('mon4')::text in t.bao('F1')) = 0 and position(t.id('mon3')::text in t.bao('F1')) > 0);
update public.listings set status = 'published' where id = t.id('mon4'); select t.is('đăng lại không báo thêm', position(t.id('mon4')::text in t.bao('F1')) = 0 and t.da_bao() = 3);
select t.login('SEP'); select public.moderate_content('listing', t.id('mon3'), true); select t.is('tin bị ẩn thì gỡ lời báo', position(t.id('mon3')::text in t.bao('F1')) = 0);
select t.login('F2'); insert into public.user_blocks (blocker_id, blocked_id) values (t.id('F2'), t.id('CHU')); select t.login('CHU'); update public.listings set status = 'sold' where id = t.id('rieng'); select t.cho('rieng2'); select t.is('đã chặn thì không báo', t.bao('F2') = ''); select t.is('F3 vẫn được báo', position(t.id('rieng2')::text in t.bao('F3')) > 0);
select t.login('F3'); delete from public.store_follows where user_id = t.id('F3'); select t.login('CHU'); select t.cho('mon5', 'tiem'); select t.is('bỏ theo dõi thì thôi', position(t.id('mon5')::text in t.bao('F3')) = 0);

-- Huy hiệu
reset role; create function t.dau(k text) returns boolean language sql security definer as $$ select is_verified from public.stores where id = t.id(k) $$; create function t.khen() returns bigint language sql security definer as $$ select count(*) from public.notifications where recipient_id = t.id('CHU') and type::text = 'store_verified' $$; grant execute on function t.dau(text), t.khen() to anon, authenticated;
select t.login('CHU'); select t.is('chủ không tự cấp được', t.code('select public.set_store_verified(t.id(''tiem''), true)') = '42501' and not t.dau('tiem')); select t.login('guest'); select t.is('khách không gọi được', t.code('select public.set_store_verified(t.id(''tiem''), true)') = '42501');
select t.login('SEP'); select public.set_store_verified(t.id('tiem'), true), public.set_store_verified(t.id('tiem'), true); select t.is('quản trị viên cấp, báo một lần', t.dau('tiem') and t.khen() = 1); select t.is('chỉ đúng cửa hàng đó', not t.dau('tiem2'));
select t.is('cửa hàng không có thật', t.code('select public.set_store_verified(t.id(''khong''), true)') = 'P0002'); select public.moderate_content('store', t.id('tiem2'), true); select t.is('cửa hàng đang bị ẩn thì không cấp', t.code('select public.set_store_verified(t.id(''tiem2''), true)') = 'P0002');
select public.set_store_verified(t.id('tiem'), false); select t.is('gỡ được, không báo khen', not t.dau('tiem') and t.khen() = 1);
reset role; select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
