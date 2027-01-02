-- Hoàn tác personal_alerts_push.sql.
begin;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname = 'v17-paper-reminders-sweep';
  end if;
end $$;
do $do$
declare v text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure);
  v_from int := position(E'  elsif p_kind in (''paper_due_soon''' in v);
  v_to int := position(E'  elsif p_kind = ''test'' then\n' in v);
begin
  if v_from > 0 and v_to > v_from then execute left(v, v_from - 1) || substr(v, v_to); end if;
end $do$;
drop function if exists
  public.my_paper_reminders(),
  public.save_paper_reminder(jsonb),
  public.delete_paper_reminder(text),
  public.my_rate_alerts(),
  public.save_rate_alert(jsonb),
  public.delete_rate_alert(text),
  public.rate_alerts_trigger(text, jsonb),
  private.paper_reminders_sweep();
drop table if exists private.personal_push_events, private.rate_alert_subs, private.paper_reminders;
commit;
