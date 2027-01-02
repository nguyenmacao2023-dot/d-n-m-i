-- Hoàn tác db_optimize.sql: khôi phục chính xác cấu trúc, policy và quyền trước đó.
begin;

do $$
begin
  if to_regclass('cron.job') is not null and exists (select 1 from cron.job where jobname = 'v17-db-housekeeping') then
    perform cron.unschedule('v17-db-housekeeping');
  end if;
end $$;
drop function if exists private.db_housekeeping();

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
      execute format('alter table %s disable row level security', v_tbl);
    end if;
  end loop;
end $$;

drop policy if exists "reports readable by reporter or admin" on public.reports;
create policy "admins read reports" on public.reports for select to authenticated using (private.is_admin());
create policy "reporters read own reports" on public.reports for select using (reporter_id = (select auth.uid()));

drop policy if exists "store owner inserts categories" on public.store_categories;
drop policy if exists "store owner updates categories" on public.store_categories;
drop policy if exists "store owner deletes categories" on public.store_categories;
create policy "store owner manages categories" on public.store_categories for all
  using (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid())));

drop policy if exists "listing owner inserts images" on public.listing_images;
drop policy if exists "listing owner updates images" on public.listing_images;
drop policy if exists "listing owner deletes images" on public.listing_images;
create policy "listing owner manages images" on public.listing_images for all
  using (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.listings l where l.id = listing_images.listing_id and l.owner_id = (select auth.uid())));

drop index if exists public.listings_job_pay_month_idx;
drop index if exists private.voice_use_user_idx;
drop index if exists private.office_checks_sent_idx;
drop index if exists private.near_ends_idx;
drop index if exists private.press_log_post_idx;
drop index if exists public.saved_searches_notice_idx;
drop index if exists public.quick_posts_user_idx;

commit;
