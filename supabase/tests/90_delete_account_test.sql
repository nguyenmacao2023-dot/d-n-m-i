-- Xóa tài khoản: mọi bảng phải sạch dấu vết. XOA: người bị xóa; BAN: bạn của họ; ADM: quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id, raw_app_meta_data) values (t.id('XOA'), '{"username":"nguoi_xoa"}'), (t.id('BAN'), '{}'), (t.id('ADM'), '{}');
insert into public.user_roles values (t.id('XOA'), 'merchant'), (t.id('ADM'), 'admin');
-- Mỗi bảng có dấu vết của một người được đếm tự động, nên bảng thêm sau này cũng bị kiểm tra.
create function t.dau_vet(k text) returns table (o_dau text, so bigint) language plpgsql security definer as $$ declare r record; n bigint; begin
  for r in select c.table_schema s, c.table_name tb, c.column_name cot from information_schema.columns c join information_schema.tables b using (table_schema, table_name) where c.table_schema in ('public', 'private') and b.table_type = 'BASE TABLE' and c.data_type in ('uuid', 'text') loop
    execute format('select count(*) from %I.%I where %I::text like $1', r.s, r.tb, r.cot) into n using '%' || t.id(k)::text || '%';
    if n > 0 then o_dau := r.s || '.' || r.tb || '.' || r.cot; so := n; return next; end if;
  end loop; end $$;

select t.login('XOA');
select public.save_store(t.id('cx'), t.shop());
select public.save_listing(t.id('lx'), t.data('5') || jsonb_build_object('store_id', t.id('cx')), array[t.id('XOA')::text || '/a.jpg']);
select public.save_post(t.id('px'), 'share', 'bài của người sẽ xóa', 'public', array[t.id('XOA')::text || '/b.jpg']);
select t.login('BAN');
select public.save_listing(t.id('lb'), t.data('6'), '{}'); select public.save_post(t.id('pb'), 'share', 'bài của bạn', 'public', '{}');
insert into public.post_comments (post_id, author_id, content) values (t.id('px'), t.id('BAN'), 'bạn bình luận bài XOA'), (t.id('pb'), t.id('BAN'), 'bạn tự bình luận');
insert into public.user_follows (follower_id, following_id) values (t.id('BAN'), t.id('XOA')); insert into public.store_follows (user_id, store_id) values (t.id('BAN'), t.id('cx')); insert into public.favorites (user_id, listing_id) values (t.id('BAN'), t.id('lx'));
select t.login('XOA');
insert into public.post_comments (post_id, author_id, content) values (t.id('pb'), t.id('XOA'), 'XOA bình luận bài bạn');
insert into public.post_likes (post_id, user_id) values (t.id('pb'), t.id('XOA')); insert into public.user_follows (follower_id, following_id) values (t.id('XOA'), t.id('BAN')); insert into public.favorites (user_id, listing_id) values (t.id('XOA'), t.id('lb'));
insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('XOA'), 'listing', t.id('lb'), 'spam'); insert into public.user_blocks (blocked_id) values (t.id('ADM'));
select public.save_push_device('https://fcm.googleapis.com/xoa', repeat('B', 87), repeat('a', 22), 'vi');
create temp table hoi as select public.start_conversation(t.id('lb')) as id; grant select on hoi to authenticated;
select public.send_message((select id from hoi), 'chào bạn', t.id('m1'));
select t.login('BAN'); select public.send_message((select id from hoi), 'chào lại', t.id('m2'));
insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('BAN'), 'profile', t.id('XOA'), 'spam');
reset role; select set_config('request.jwt.claim.sub', '', false); insert into public.merchant_requests (user_id, shop_name, about) values (t.id('XOA'), 'Quán', 'đơn đang chờ duyệt');

select t.is('dữ liệu thử trải đủ rộng', (select count(distinct o_dau) from t.dau_vet('XOA')) >= 20);
delete from auth.users where id = t.id('XOA');
delete from private.throttle where resets_at < now() + interval '2 days'; -- bộ đếm số lần thao tác tự hết hạn
select t.is('còn dấu vết ở ' || o_dau, false) from t.dau_vet('XOA') where o_dau not in ('private.role_log.target_id', 'private.role_log.actor_id', 'private.chat_access_log.admin_id', 'public.reports.target_id');
select t.is('dữ liệu riêng của người khác còn nguyên', exists (select 1 from public.listings where id = t.id('lb')) and exists (select 1 from public.posts where id = t.id('pb')) and exists (select 1 from public.post_comments where content = 'bạn tự bình luận') and exists (select 1 from public.profiles where id = t.id('BAN')));
select t.is('số đếm của người khác đúng', (select like_count = 0 and comment_count = 1 from public.posts where id = t.id('pb')) and (select favorite_count = 0 from public.listings where id = t.id('lb')) and (select follower_count = 0 and following_count = 0 from public.profiles where id = t.id('BAN')));
select t.is('tên đăng nhập dùng lại được', not public.account_name_taken('nguoi_xoa'));
select t.login('ADM'); select t.is('báo cáo cũ vẫn mở được, ghi nội dung đã mất', exists (select 1 from public.admin_reports(true) where target_id = t.id('XOA') and content is null));
reset role; select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
