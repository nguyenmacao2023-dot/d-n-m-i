-- Hoàn tác groups_push.sql.
begin;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname = 'v17-group-meetup-remind';
  end if;
end $$;
do $do$
declare v text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure);
  v_from int := position(E'  elsif p_kind in (''group_join_request''' in v);
  v_rest text;
  v_off int;
begin
  if v_from > 0 then
    v_rest := substr(v, v_from + 1);
    v_off := position(E'  elsif p_kind' in v_rest);
    if v_off > 0 then execute left(v, v_from - 1) || substr(v_rest, v_off); end if;
  end if;
end $do$;
drop trigger if exists group_members_push on private.group_members;
drop function if exists private.group_member_push(), private.group_meetup_remind();
drop table if exists private.group_push_events;
commit;
