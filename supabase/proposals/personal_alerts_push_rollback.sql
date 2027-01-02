-- Hoàn tác personal_alerts_push.sql.
begin;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname in ('v17-paper-reminders-sweep', 'v17-rate-alerts-check');
  end if;
end $$;
do $do$
declare v text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure);
  v_from int := position(E'  elsif p_kind in (''paper_due_soon''' in v);
  v_rest text;
  v_off int;
begin
  if v_from > 0 then
    v_rest := substr(v, v_from + 1);
    v_off := position(E'  elsif p_kind' in v_rest);
    if v_off > 0 then execute left(v, v_from - 1) || substr(v_rest, v_off); end if;
  end if;
end $do$;
drop function if exists
  public.my_paper_reminders(),
  public.save_paper_reminder(jsonb),
  public.delete_paper_reminder(text),
  public.my_rate_alerts(),
  public.save_rate_alert(jsonb),
  public.delete_rate_alert(text),
  public.rate_alerts_trigger(text, jsonb),
  private.rate_alerts_wake(),
  private.paper_reminders_sweep();
drop table if exists private.personal_push_events, private.rate_alert_subs, private.paper_reminders;
commit;
