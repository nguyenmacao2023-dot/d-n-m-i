-- Thông báo đẩy cho Nhóm tương trợ: báo chủ/phó nhóm khi có người xin vào, báo thành viên khi được duyệt, nhắc kèo hẹn sắp diễn ra trong 2 giờ.
-- Chạy sau groups.sql và quick_posts_push_ask.sql (sau office.sql / doi_meo.sql đều được). Chưa áp dụng ở đâu. Hoàn tác: groups_push_rollback.sql.
begin;

create table private.group_push_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('group_join_request', 'group_approved', 'group_meetup_soon')),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references private.groups (id) on delete cascade,
  actor_name text not null default '',
  text text not null default '',
  meetup_id uuid references private.group_meetups (id) on delete cascade,
  created_at timestamptz not null default now());

create index group_push_events_created on private.group_push_events (created_at);
create unique index group_push_events_meetup_once on private.group_push_events (meetup_id, recipient_id)
  where kind = 'group_meetup_soon' and meetup_id is not null;
create index group_push_events_recipient_idx on private.group_push_events (recipient_id);
create index group_push_events_group_idx on private.group_push_events (group_id) where group_id is not null;

alter table private.group_push_events enable row level security;
revoke all on private.group_push_events from public, anon, authenticated;

-- Trigger khi có yêu cầu xin vào nhóm (pending) hoặc được duyệt vào nhóm (pending -> active).
create function private.group_member_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_group_name text;
  v_actor text;
  v_staff uuid;
  v_ev uuid;
begin
  select g.name into v_group_name from private.groups g where g.id = new.group_id and not g.is_hidden;
  if v_group_name is null then return null; end if;

  if tg_op = 'INSERT' and new.status = 'pending' then
    select coalesce(p.display_name, 'Thành viên') into v_actor from public.profiles p where p.id = new.user_id;
    for v_staff in
      select m.user_id from private.group_members m
      where m.group_id = new.group_id and m.status = 'active' and m.role in ('owner', 'mod') and m.user_id <> new.user_id
    loop
      insert into private.group_push_events (kind, recipient_id, group_id, actor_name, text)
        values ('group_join_request', v_staff, new.group_id, coalesce(v_actor, 'Thành viên'), v_group_name)
        returning id into v_ev;
      perform private.push_out(v_staff, 'group_join_request', v_ev);
    end loop;
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    insert into private.group_push_events (kind, recipient_id, group_id, actor_name, text)
      values ('group_approved', new.user_id, new.group_id, '', v_group_name)
      returning id into v_ev;
    perform private.push_out(new.user_id, 'group_approved', v_ev);
  end if;
  return null;
end $$;

create trigger group_members_push
  after insert or update of status on private.group_members
  for each row execute function private.group_member_push();

-- Quét kèo sắp diễn ra trong 2 giờ tới và báo mỗi người tham gia đúng một lần.
create function private.group_meetup_remind() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_rec record;
  v_ev uuid;
  v_sent integer := 0;
begin
  delete from private.group_push_events where created_at < now() - interval '14 days';
  for v_rec in
    select mt.id as meetup_id, mt.group_id, mt.title, g.name as group_name, r.user_id
    from private.group_meetups mt
    join private.groups g on g.id = mt.group_id and not g.is_hidden
    join private.group_meetup_rsvps r on r.meetup_id = mt.id and r.status = 'going'
    join private.group_members m on m.group_id = mt.group_id and m.user_id = r.user_id and m.status = 'active'
    where not mt.is_cancelled and mt.starts_at > now() and mt.starts_at <= now() + interval '2 hours'
  loop
    v_ev := null;
    insert into private.group_push_events (kind, recipient_id, group_id, actor_name, text, meetup_id)
      values ('group_meetup_soon', v_rec.user_id, v_rec.group_id, v_rec.group_name, v_rec.title, v_rec.meetup_id)
      on conflict (meetup_id, recipient_id) where kind = 'group_meetup_soon' and meetup_id is not null do nothing
      returning id into v_ev;
    if v_ev is not null then
      perform private.push_out(v_rec.user_id, 'group_meetup_soon', v_ev);
      v_sent := v_sent + 1;
    end if;
  end loop;
  return v_sent;
end $$;

-- Chèn nhánh mới vào public.push_job theo đúng cách office.sql đang làm để giữ nguyên mọi nhánh cũ.
do $do$
declare v_old text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure); v_at text := E'  elsif p_kind = ''test'' then\n';
begin
  if position(v_at in v_old) = 0 then raise exception 'push_job khác bản đã biết'; end if;
  execute replace(v_old, v_at, E'  elsif p_kind in (''group_join_request'', ''group_approved'', ''group_meetup_soon'') then\n    select e.recipient_id, jsonb_build_object(''type'', e.kind, ''name'', e.actor_name, ''text'', left(e.text, 160), ''ref'', e.group_id)\n      into v_user, v_out from private.group_push_events e where e.id = p_id and e.kind = p_kind and e.created_at > now() - interval ''1 day'';\n' || v_at);
end $do$;

revoke execute on function private.group_member_push(), private.group_meetup_remind() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('v17-group-meetup-remind', '*/15 * * * *', 'select private.group_meetup_remind()');
  end if;
end $$;

commit;
