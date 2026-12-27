-- Hoàn tác quanh_day.sql. Mọi lượt chia sẻ mất; ảnh còn trong near_trash thì xóa tay ở kho listing-images trước khi chạy.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname = 'v17-near-sweep'; end if; end $$;
drop function public.near_put(jsonb), public.near_list(), public.near_story(uuid), public.near_say(uuid, text, text, text, text), public.near_move(uuid, float8, float8), public.near_more(), public.near_off(), public.near_report(uuid, text), public.near_admin(), public.near_review(uuid, boolean), public.near_brain_next(text), public.near_brain_save(text, uuid[]), public.near_trash(text, text[]), private.near_sweep(), private.near_sees(uuid, private.near), private.near_check(text), private.near_bad(text), private.near_tells_home(text);
create or replace function private.office_more() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', (select jsonb_object_agg(desk, jsonb_build_object('on', is_on, 'every', every)) from private.cats),
    'press', (select count(*) from private.press_log where post_id is not null and at >= date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'), 'press_at', (select max(at) from private.press_log where post_id is not null))
  || jsonb_build_object('spots', x.a, 'tips', x.b, 'old', x.c, 'land', x.a + x.b) from (select (select count(*) from public.places where status = 'pending') a, (select count(*) from public.place_tips where not is_shown) b,
    (select count(*) from public.places where status = 'approved' and not is_hidden and coalesce(seen_at, checked_at, decided_at) < now() - interval '90 days') c) x $$;
drop table private.near_talk, private.near, private.near_trash, private.near_reports;
drop function private.near_drop_image();
delete from private.cats where desk = 'near';
commit;
