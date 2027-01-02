-- Tối ưu toàn diện database đang có (chỉ mục khóa ngoại, truy vấn nóng, gộp/tách RLS tránh chạy trùng,
-- bật RLS phòng thủ chiều sâu cho bảng private, khóa public.rls_auto_enable và thêm lịch dọn rác định kỳ).
-- Hoàn tác: db_optimize_rollback.sql.
begin;

-- 1. Chỉ mục khóa ngoại còn thiếu (báo bởi Supabase Performance Advisor) và chỉ mục cho truy vấn nóng.
create index if not exists quick_posts_user_idx on public.quick_posts (user_id) where user_id is not null;
create index if not exists saved_searches_notice_idx on public.saved_searches (notice_id) where notice_id is not null;
create index if not exists press_log_post_idx on private.press_log (post_id) where post_id is not null;
create index if not exists near_ends_idx on private.near (ends_at);
create index if not exists office_checks_sent_idx on private.office_checks (sent_at desc, id desc);

do $$
begin
  if to_regclass('private.voice_use') is not null then
    create index if not exists voice_use_user_idx on private.voice_use (user_id);
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'listings' and column_name = 'pay_month'
  ) then
    create index if not exists listings_job_pay_month_idx
      on public.listings (pay_month desc, published_at desc, id)
      where status = 'published' and not is_hidden and category_id = 'viec-lam' and pay_month is not null;
  end if;
end $$;

-- 2. Xóa chồng chéo multiple_permissive_policies (giữ nguyên 100% logic quyền).
-- public.listing_images: tách "for all" thành insert/update/delete để không trùng với policy SELECT.
drop policy if exists "listing owner manages images" on public.listing_images;
create policy "listing owner inserts images" on public.listing_images for insert to authenticated
  with check (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())));
create policy "listing owner updates images" on public.listing_images for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())));
create policy "listing owner deletes images" on public.listing_images for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())));

-- public.store_categories: tách "for all" thành insert/update/delete để không trùng với policy SELECT.
drop policy if exists "store owner manages categories" on public.store_categories;
create policy "store owner inserts categories" on public.store_categories for insert to authenticated
  with check (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())));
create policy "store owner updates categories" on public.store_categories for update to authenticated
  using (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())));
create policy "store owner deletes categories" on public.store_categories for delete to authenticated
  using (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())));

-- public.reports: gộp 2 policy SELECT thành 1 policy (bọc initPlan cho cả auth.uid() và private.is_admin()).
drop policy if exists "admins read reports" on public.reports;
drop policy if exists "reporters read own reports" on public.reports;
create policy "reports readable by reporter or admin" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));

-- 3. Bật RLS phòng thủ chiều sâu cho 15 bảng private.* chưa bật RLS.
do $$
declare
  v_tbl text;
begin
  foreach v_tbl in array array[
    'private.handed_images', 'private.office_marks', 'private.office_checks',
    'private.office_reads', 'private.office_notes', 'private.cats',
    'private.press_log', 'private.near_talk', 'private.near_trash',
    'private.near_reports', 'private.near', 'private.near_pals',
    'private.store_hits', 'private.sen_wrong', 'private.voice_use'
  ] loop
    if to_regclass(v_tbl) is not null then
      execute format('alter table %s enable row level security', v_tbl);
    end if;
  end loop;
end $$;

-- 4. Thu hồi quyền gọi public.rls_auto_enable() từ public/anon/authenticated nếu hàm tồn tại.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- 5. Dọn rác định kỳ: throttle quá hạn (> 1 ngày) và log pg_cron cũ (> 7 ngày).
create or replace function private.db_housekeeping() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.throttle where resets_at < now() - interval '1 day';
  if to_regclass('cron.job_run_details') is not null then
    delete from cron.job_run_details where end_time < now() - interval '7 days';
  end if;
end $$;
revoke execute on function private.db_housekeeping() from public, anon, authenticated;

do $$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('v17-db-housekeeping', '17 19 * * *', 'select private.db_housekeeping()');
  end if;
end $$;

commit;
