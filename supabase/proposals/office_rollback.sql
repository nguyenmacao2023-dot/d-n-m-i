-- Hoàn tác office.sql.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname in ('v17-office-watch', 'v17-office-day'); end if; end $$;
do $do$
declare v text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure); v_from int := position(E'  elsif p_kind in (''office_day''' in v); v_to int := position(E'  elsif p_kind = ''test'' then\n' in v);
begin if v_from > 0 then execute left(v, v_from - 1) || substr(v, v_to); end if; end $do$;
drop function public.admin_office(), public.office_listing_ok(uuid, text), private.office_watch(), private.office_tell(text), private.office_counts(), private.office_suspects();
drop table private.office_marks, private.office_checks;
delete from private.app_secret where name = 'web_url';
commit;
