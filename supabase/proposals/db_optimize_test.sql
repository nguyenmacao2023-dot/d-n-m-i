-- Kiểm thử db_optimize.sql: chỉ mục, gộp/tách policy RLS không trùng SELECT, bật RLS cho 15 bảng private, hàm dọn rác và bảo toàn quyền.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;

-- 1. Chỉ mục khóa ngoại và truy vấn nóng.
select t.is('đủ 7 chỉ mục tối ưu', (
  select count(*) from pg_indexes
  where (schemaname, indexname) in (
    ('public', 'quick_posts_user_idx'),
    ('public', 'saved_searches_notice_idx'),
    ('private', 'press_log_post_idx'),
    ('private', 'voice_use_user_idx'),
    ('public', 'listings_job_pay_month_idx'),
    ('private', 'near_ends_idx'),
    ('private', 'office_checks_sent_idx')
  )
) = 7);

-- 2. Không còn chồng chéo policy SELECT trên listing_images, store_categories, reports.
select t.is('listing_images chỉ có đúng 1 policy SELECT', (
  select count(*) from pg_policies
  where schemaname = 'public' and tablename = 'listing_images' and cmd in ('SELECT', 'ALL')
) = 1);
select t.is('store_categories chỉ có đúng 1 policy SELECT', (
  select count(*) from pg_policies
  where schemaname = 'public' and tablename = 'store_categories' and cmd in ('SELECT', 'ALL')
) = 1);
select t.is('reports chỉ có đúng 1 policy SELECT', (
  select count(*) from pg_policies
  where schemaname = 'public' and tablename = 'reports' and cmd in ('SELECT', 'ALL')
) = 1);

-- 3. Tất cả bảng private trong danh sách đang tồn tại đều đã bật RLS.
select t.is('15 bảng private đều bật RLS', not exists (
  select 1 from unnest(array[
    'private.handed_images', 'private.office_marks', 'private.office_checks',
    'private.office_reads', 'private.office_notes', 'private.cats',
    'private.press_log', 'private.near_talk', 'private.near_trash',
    'private.near_reports', 'private.near', 'private.near_pals',
    'private.store_hits', 'private.sen_wrong', 'private.voice_use'
  ]) tbl
  where to_regclass(tbl) is not null
    and not (select relrowsecurity from pg_class where oid = to_regclass(tbl))
));

-- 4. Hàm dọn rác tồn tại, bị thu hồi quyền và xóa đúng dòng throttle quá hạn.
select t.is('có hàm private.db_housekeeping và đã khóa quyền',
  to_regprocedure('private.db_housekeeping()') is not null
  and not has_function_privilege('anon', 'private.db_housekeeping()', 'execute')
  and not has_function_privilege('authenticated', 'private.db_housekeeping()', 'execute'));

do $$
begin
  if to_regprocedure('private.db_housekeeping()') is not null then
    insert into private.throttle (key, hits, resets_at) values
      ('opt:cu', 3, now() - interval '2 days'),
      ('opt:moi', 1, now() + interval '1 hour');
    perform private.db_housekeeping();
  end if;
end $$;
select t.is('db_housekeeping xóa throttle cũ và giữ dòng còn hạn',
  to_regprocedure('private.db_housekeeping()') is not null
  and not exists (select 1 from private.throttle where key = 'opt:cu')
  and exists (select 1 from private.throttle where key = 'opt:moi'));

-- 5. Kiểm quyền RLS thực tế sau khi gộp/tách policy trên reports, store_categories, listing_images.
insert into auth.users (id) select t.id(k) from unnest(array['OA','OB','OQ']) k on conflict do nothing;
insert into public.user_roles (user_id, role) values (t.id('OA'), 'merchant'), (t.id('OQ'), 'admin') on conflict do nothing;

select t.login('OA');
select public.save_listing(t.id('oa-tin'), t.data('5', '+853 9999 1111'), '{}');
insert into public.listing_images (listing_id, storage_path, sort_order) values (t.id('oa-tin'), t.id('OA') || '/anh1.jpg', 0);
select public.save_store(t.id('oa-shop'), t.shop());
insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('OA'), 'profile', t.id('OB'), 'spam');

reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;
select t.is('khách không đọc được reports', (select count(*) from public.reports where target_id = t.id('OB')) = 0);

select t.login('OB');
select t.is('người khác không đọc được reports của OA', (select count(*) from public.reports where reporter_id = t.id('OA')) = 0);
select t.denied('người khác không thêm danh mục vào cửa hàng của OA', $$insert into public.store_categories values (t.id('oa-shop'), 'am-thuc')$$);
select t.denied('người khác không thêm ảnh vào tin của OA', $$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.id('oa-tin'), t.id('OB') || '/la.jpg', 1)$$);
delete from public.listing_images where listing_id = t.id('oa-tin');
select t.is('người khác không xóa được ảnh tin của OA', (select count(*) from public.listing_images where listing_id = t.id('oa-tin')) = 1);

select t.login('OA');
select t.is('người báo đọc được reports của mình', (select count(*) from public.reports where reporter_id = t.id('OA')) = 1);
select t.is('chủ tin vẫn đọc được ảnh tin của mình', (select count(*) from public.listing_images where listing_id = t.id('oa-tin')) = 1);
delete from public.listing_images where listing_id = t.id('oa-tin');
select t.is('chủ tin vẫn xóa được ảnh tin của mình', (select count(*) from public.listing_images where listing_id = t.id('oa-tin')) = 0);

select t.login('OQ');
select t.is('admin đọc được tất cả reports', (select count(*) from public.reports where reporter_id = t.id('OA')) = 1);

-- Dọn dữ liệu thử
reset role; select set_config('request.jwt.claim.sub', '', false);
delete from public.reports where reporter_id = t.id('OA');
delete from public.stores where id = t.id('oa-shop');
delete from public.listings where id = t.id('oa-tin');
delete from auth.users where id in (t.id('OA'), t.id('OB'), t.id('OQ'));
delete from private.throttle;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
