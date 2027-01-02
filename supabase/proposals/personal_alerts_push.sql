-- Nhắc hạn giấy tờ và mốc tỷ giá nền (opt-in qua thông báo đẩy).
-- Chưa áp dụng trên staging hay Production. Hoàn tác: personal_alerts_push_rollback.sql.
-- Bật giao diện sau khi áp dụng: nhacNen: true trong js/core/config.js.
begin;

create table private.paper_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  local_id text not null check (char_length(local_id) between 1 and 80),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'khac' check (char_length(kind) between 1 and 40),
  due_on date not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, local_id));

create index paper_reminders_due_idx on private.paper_reminders (due_on) where enabled;

create table private.rate_alert_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  local_id text not null check (char_length(local_id) between 1 and 80),
  code text not null check (code in ('MOP', 'HKD', 'CNY', 'USD')),
  to_code text not null check (to_code in ('VND', 'IDR', 'PHP')),
  direction text not null check (direction in ('above', 'below')),
  target double precision not null check (target > 0 and target <= 10000000),
  enabled boolean not null default true,
  last_notified_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, local_id));

create index rate_alert_subs_user_idx on private.rate_alert_subs (user_id, updated_at desc);

create table private.personal_push_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('paper_due_soon', 'rate_target_hit')),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  ref_id uuid not null,
  dedup_key text not null unique,
  actor_name text not null default '',
  text text not null default '',
  created_at timestamptz not null default now());

create index personal_push_events_created on private.personal_push_events (created_at);
create index personal_push_events_recipient_idx on private.personal_push_events (recipient_id);

alter table private.paper_reminders enable row level security;
alter table private.rate_alert_subs enable row level security;
alter table private.personal_push_events enable row level security;
revoke all on private.paper_reminders from public, anon, authenticated;
revoke all on private.rate_alert_subs from public, anon, authenticated;
revoke all on private.personal_push_events from public, anon, authenticated;

-- 1. Nhắc hạn giấy tờ (tối đa 20 mục / người dùng).
create function public.my_paper_reminders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'local_id', r.local_id, 'name', r.name, 'kind', r.kind,
      'due_on', r.due_on, 'enabled', r.enabled, 'updated_at', r.updated_at
    ) order by r.due_on asc, r.id asc)
    from private.paper_reminders r where r.user_id = v_me
  ), '[]'::jsonb);
end $$;

create function public.save_paper_reminder(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_local text := btrim(coalesce(p ->> 'local_id', ''));
  v_name text := btrim(regexp_replace(coalesce(p ->> 'name', ''), '\s+', ' ', 'g'));
  v_kind text := coalesce(nullif(btrim(p ->> 'kind'), ''), 'khac');
  v_due date;
  v_enabled boolean;
  v_row private.paper_reminders;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('paper:save:' || v_me::text, 60, 3600) then
    raise exception 'Lưu nhắc giấy tờ quá nhiều lần' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Dữ liệu nhắc giấy tờ không hợp lệ' using errcode = '22023';
  end if;
  begin
    v_due := nullif(btrim(coalesce(p ->> 'due_on', '')), '')::date;
    v_enabled := coalesce((p ->> 'enabled')::boolean, true);
  exception when others then
    raise exception 'Ngày hết hạn hoặc trạng thái không hợp lệ' using errcode = '22023';
  end;
  if v_local = '' or char_length(v_local) > 80
    or v_name = '' or char_length(v_name) > 80
    or char_length(v_kind) > 40
    or v_due is null
  then
    raise exception 'Thông tin nhắc giấy tờ không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if not exists (select 1 from private.paper_reminders where user_id = v_me and local_id = v_local)
    and (select count(*) from private.paper_reminders where user_id = v_me) >= 20
  then
    raise exception 'Đã đạt giới hạn 20 nhắc giấy tờ' using errcode = 'CB047';
  end if;

  insert into private.paper_reminders (user_id, local_id, name, kind, due_on, enabled, updated_at)
    values (v_me, v_local, v_name, v_kind, v_due, v_enabled, now())
    on conflict (user_id, local_id) do update
      set name = excluded.name, kind = excluded.kind, due_on = excluded.due_on,
          enabled = excluded.enabled, updated_at = now()
    returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id, 'local_id', v_row.local_id, 'name', v_row.name, 'kind', v_row.kind,
    'due_on', v_row.due_on, 'enabled', v_row.enabled, 'updated_at', v_row.updated_at
  );
end $$;

create function public.delete_paper_reminder(p_local_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_n integer := 0;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('paper:del:' || v_me::text, 60, 3600) then
    raise exception 'Xóa nhắc giấy tờ quá nhiều lần' using errcode = 'PT429';
  end if;
  delete from private.paper_reminders where user_id = v_me and local_id = btrim(coalesce(p_local_id, ''));
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- 2. Cảnh báo mốc tỷ giá (tối đa 10 mục / người dùng).
create function public.my_rate_alerts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'local_id', r.local_id, 'code', r.code, 'to', r.to_code,
      'direction', r.direction, 'target', r.target, 'enabled', r.enabled,
      'last_notified_on', r.last_notified_on, 'updated_at', r.updated_at
    ) order by r.updated_at desc, r.id desc)
    from private.rate_alert_subs r where r.user_id = v_me
  ), '[]'::jsonb);
end $$;

create function public.save_rate_alert(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_local text := btrim(coalesce(p ->> 'local_id', ''));
  v_code text := upper(btrim(coalesce(p ->> 'code', 'MOP')));
  v_to text := upper(btrim(coalesce(p ->> 'to', 'VND')));
  v_dir text := lower(btrim(coalesce(p ->> 'direction', '')));
  v_target double precision;
  v_enabled boolean;
  v_row private.rate_alert_subs;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('fxalert:save:' || v_me::text, 60, 3600) then
    raise exception 'Lưu cảnh báo tỷ giá quá nhiều lần' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Dữ liệu cảnh báo tỷ giá không hợp lệ' using errcode = '22023';
  end if;
  begin
    v_target := (p ->> 'target')::double precision;
    v_enabled := coalesce((p ->> 'enabled')::boolean, true);
  exception when others then
    raise exception 'Mốc tỷ giá hoặc trạng thái không hợp lệ' using errcode = '22023';
  end;
  if v_local = '' or char_length(v_local) > 80
    or v_code not in ('MOP', 'HKD', 'CNY', 'USD')
    or v_to not in ('VND', 'IDR', 'PHP')
    or v_dir not in ('above', 'below')
    or v_target is null or v_target <= 0 or v_target > 10000000
  then
    raise exception 'Thông tin cảnh báo tỷ giá không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if not exists (select 1 from private.rate_alert_subs where user_id = v_me and local_id = v_local)
    and (select count(*) from private.rate_alert_subs where user_id = v_me) >= 10
  then
    raise exception 'Đã đạt giới hạn 10 cảnh báo tỷ giá' using errcode = 'CB047';
  end if;

  insert into private.rate_alert_subs (user_id, local_id, code, to_code, direction, target, enabled, updated_at)
    values (v_me, v_local, v_code, v_to, v_dir, v_target, v_enabled, now())
    on conflict (user_id, local_id) do update
      set code = excluded.code, to_code = excluded.to_code, direction = excluded.direction,
          target = excluded.target, enabled = excluded.enabled, updated_at = now()
    returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id, 'local_id', v_row.local_id, 'code', v_row.code, 'to', v_row.to_code,
    'direction', v_row.direction, 'target', v_row.target, 'enabled', v_row.enabled,
    'last_notified_on', v_row.last_notified_on, 'updated_at', v_row.updated_at
  );
end $$;

create function public.delete_rate_alert(p_local_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_n integer := 0;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('fxalert:del:' || v_me::text, 60, 3600) then
    raise exception 'Xóa cảnh báo tỷ giá quá nhiều lần' using errcode = 'PT429';
  end if;
  delete from private.rate_alert_subs where user_id = v_me and local_id = btrim(coalesce(p_local_id, ''));
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- 3. Quét nhắc hạn giấy tờ (30, 7, 1, 0 ngày trước ngày hết hạn theo giờ Macao).
create function private.paper_reminders_sweep() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Macau')::date;
  v_rec record;
  v_ev uuid;
  v_sent integer := 0;
begin
  delete from private.personal_push_events where created_at < now() - interval '14 days';
  for v_rec in
    select r.id, r.user_id, r.name, r.due_on, (r.due_on - v_today) as days_left
    from private.paper_reminders r
    where r.enabled and (r.due_on - v_today) in (30, 7, 1, 0)
  loop
    v_ev := null;
    insert into private.personal_push_events (kind, recipient_id, ref_id, dedup_key, actor_name, text)
      values (
        'paper_due_soon',
        v_rec.user_id,
        v_rec.id,
        'paper:' || v_rec.id::text || ':' || v_rec.due_on::text || ':' || v_rec.days_left::text,
        v_rec.name,
        ''
      )
      on conflict (dedup_key) do nothing
      returning id into v_ev;
    if v_ev is not null then
      perform private.push_out(v_rec.user_id, 'paper_due_soon', v_ev);
      v_sent := v_sent + 1;
    end if;
  end loop;
  return v_sent;
end $$;

-- 4. Kích hoạt cảnh báo mốc tỷ giá (chỉ máy chủ/service_role kèm đúng push_key mới gọi được).
create function public.rate_alerts_trigger(p_key text, p_rates jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Macau')::date;
  v_rec record;
  v_denom double precision;
  v_num double precision;
  v_cur double precision;
  v_hit boolean;
  v_ev uuid;
  v_sent integer := 0;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'push_key') then
    return null;
  end if;
  if p_rates is null or jsonb_typeof(p_rates) <> 'object' then
    return 0;
  end if;
  delete from private.personal_push_events where created_at < now() - interval '14 days';
  for v_rec in
    select s.id, s.user_id, s.code, s.to_code, s.direction, s.target
    from private.rate_alert_subs s
    where s.enabled and (s.last_notified_on is null or s.last_notified_on < v_today)
  loop
    begin
      v_denom := case when v_rec.code = 'MOP' then 1 else (p_rates ->> v_rec.code)::double precision end;
      v_num := (p_rates ->> v_rec.to_code)::double precision;
    exception when others then
      continue;
    end;
    if v_denom is null or v_num is null or v_denom <= 0 or v_num <= 0 then
      continue;
    end if;
    v_cur := v_num / v_denom;
    v_hit := (v_rec.direction = 'above' and v_cur >= v_rec.target)
          or (v_rec.direction = 'below' and v_cur <= v_rec.target);
    if v_hit then
      v_ev := null;
      insert into private.personal_push_events (kind, recipient_id, ref_id, dedup_key, actor_name, text)
        values (
          'rate_target_hit',
          v_rec.user_id,
          v_rec.id,
          'fx:' || v_rec.id::text || ':' || v_today::text,
          v_rec.code || '→' || v_rec.to_code,
          ''
        )
        on conflict (dedup_key) do nothing
        returning id into v_ev;
      if v_ev is not null then
        update private.rate_alert_subs set last_notified_on = v_today where id = v_rec.id;
        perform private.push_out(v_rec.user_id, 'rate_target_hit', v_ev);
        v_sent := v_sent + 1;
      end if;
    end if;
  end loop;
  return v_sent;
end $$;

-- Chèn nhánh mới vào public.push_job giữ nguyên toàn bộ nhánh sẵn có.
do $do$
declare v_old text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure); v_at text := E'  elsif p_kind = ''test'' then\n';
begin
  if position(v_at in v_old) = 0 then raise exception 'push_job khác bản đã biết'; end if;
  execute replace(v_old, v_at, E'  elsif p_kind in (''paper_due_soon'', ''rate_target_hit'') then\n    select e.recipient_id, jsonb_build_object(''type'', e.kind, ''name'', e.actor_name, ''text'', left(e.text, 160), ''ref'', e.ref_id)\n      into v_user, v_out from private.personal_push_events e where e.id = p_id and e.kind = p_kind and e.created_at > now() - interval ''1 day'';\n' || v_at);
end $do$;

revoke execute on function
  public.my_paper_reminders(),
  public.save_paper_reminder(jsonb),
  public.delete_paper_reminder(text),
  public.my_rate_alerts(),
  public.save_rate_alert(jsonb),
  public.delete_rate_alert(text)
  from public, anon;
grant execute on function
  public.my_paper_reminders(),
  public.save_paper_reminder(jsonb),
  public.delete_paper_reminder(text),
  public.my_rate_alerts(),
  public.save_rate_alert(jsonb),
  public.delete_rate_alert(text)
  to authenticated;

-- Gọi hàm van-phong kiểm tra tỷ giá mỗi ngày khi còn mốc tỷ giá đang bật.
create function private.rate_alerts_wake() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.rate_alert_subs where enabled) then return; end if;
  if not exists (select 1 from private.app_secret where name = 'office_url') then return; end if;
  perform net.http_post(
    url := (select value from private.app_secret where name = 'office_url'),
    body := '{"kind":"rates"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')),
    timeout_milliseconds := 30000
  );
exception when others then null;
end $$;

revoke execute on function private.paper_reminders_sweep(), private.rate_alerts_wake() from public, anon, authenticated;
revoke execute on function public.rate_alerts_trigger(text, jsonb) from public, anon, authenticated;
grant execute on function public.rate_alerts_trigger(text, jsonb) to service_role;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('v17-paper-reminders-sweep', '0 1 * * *', 'select private.paper_reminders_sweep()');
    perform cron.schedule('v17-rate-alerts-check', '15 1 * * *', 'select private.rate_alerts_wake()');
  end if;
end $$;

commit;
