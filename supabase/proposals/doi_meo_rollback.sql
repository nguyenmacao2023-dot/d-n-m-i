-- Hoàn tác doi_meo.sql. Xóa cả tài khoản và bài của Phóng viên. Hoàn tác ban_do_viet.sql và quanh_day.sql trước.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname = 'v17-press'; end if; end $$;
do $do$ begin execute replace(pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure), '''office_guard'', ''office_land'')', '''office_guard'')'); end $do$;
drop function public.admin_office(), private.office_more();
alter function private.office_base() rename to admin_office;
alter function private.admin_office() set schema public;
grant execute on function public.admin_office() to authenticated;
create or replace function private.office_tell(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin perform private.push_out(r.user_id, p_kind, r.user_id) from public.user_roles r where r.role = 'admin'; end $$;
create or replace function private.office_wake(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := (select value from private.app_secret where name = 'office_url'), body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')), timeout_milliseconds := 60000);
exception when others then null;
end $$;
create or replace function private.office_watch() returns void
language plpgsql security definer set search_path = '' as $$
declare v_new int;
begin
  update private.office_checks c set is_ok = exists (select 1 from net._http_response r where r.id = c.id and r.status_code = 200 and r.content like '%Chợ Việt%') where c.is_ok is null;
  if (select count(*) = 2 and not bool_or(x.is_ok) from (select is_ok from private.office_checks order by sent_at desc, id desc limit 2) x) and public.account_throttle('office:down', 1, 21600) then
    perform private.office_tell('office_down');
  end if;
  delete from private.office_checks where sent_at < now() - interval '2 days';
  insert into private.office_checks (id) select net.http_get(url := (select value from private.app_secret where name = 'web_url'), timeout_milliseconds := 15000);
  insert into private.office_marks as m (listing_id, mark) select s.id, s.mark from private.office_suspects() s
    on conflict (listing_id) do update set mark = excluded.mark, is_ok = false, created_at = now() where m.mark <> excluded.mark;
  get diagnostics v_new = row_count;
  if v_new > 0 then perform private.office_tell('office_guard'); end if;
  if exists (select 1 from private.office_unread()) then perform private.office_wake('guard'); end if; -- AI thấy lạ thì lượt sau báo
end $$;
drop function private.press_wake(), private.press_due(), public.press_now(), public.press_next(text), public.press_save(text, text, text, text, text), public.press_posts(), public.press_drop(uuid), public.admin_cat_set(text, boolean, int), public.cat_on(text);
drop table private.press_log, private.cats;
delete from auth.users where id = '00000000-0000-4000-8000-0000000000c1';
commit;
