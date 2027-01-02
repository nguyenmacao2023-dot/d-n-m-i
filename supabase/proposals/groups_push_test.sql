-- Kiểm thử groups_push.sql: xin vào nhóm chờ duyệt báo chủ nhóm, duyệt xong báo người xin, nhắc kèo sắp diễn ra đúng 1 lần, khóa quyền private.
select to_regprocedure('private.group_meetup_remind()') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có thông báo đẩy cho nhóm tương trợ';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['GPO','GPM']) k on conflict do nothing;
create temp table gpe (k text primary key, v text); grant all on gpe to anon, authenticated;
select value as khoa from private.app_secret where name = 'push_key' \gset

-- 1. Tạo nhóm cần duyệt và có người xin vào -> sinh sự kiện group_join_request cho chủ nhóm.
select t.login('GPO');
insert into gpe select 'g1', (public.group_create('{"name":"Hội cà phê cuối tuần","category":"di-choi","area":"taipa","join_mode":"approval"}') ->> 'id');

select t.login('GPM');
select public.group_join((select v::uuid from gpe where k = 'g1'));
reset role;
select t.is('xin vào nhóm chờ duyệt sinh sự kiện cho chủ nhóm và push_job trả đúng gói',
  exists (
    select 1 from private.group_push_events e
    where e.group_id = (select v::uuid from gpe where k = 'g1')
      and e.kind = 'group_join_request'
      and e.recipient_id = t.id('GPO')
      and (public.push_job(:'khoa', 'group_join_request', e.id) ->> 'type') = 'group_join_request'
      and (public.push_job(:'khoa', 'group_join_request', e.id) ->> 'ref') = (select v from gpe where k = 'g1')
  ));

-- 2. Duyệt thành viên -> sinh sự kiện group_approved cho GPM.
select t.login('GPO');
select public.group_decide_member((select v::uuid from gpe where k = 'g1'), t.id('GPM'), 'approve');
reset role;
select t.is('duyệt xong sinh sự kiện group_approved cho thành viên',
  exists (
    select 1 from private.group_push_events e
    where e.group_id = (select v::uuid from gpe where k = 'g1')
      and e.kind = 'group_approved'
      and e.recipient_id = t.id('GPM')
      and (public.push_job(:'khoa', 'group_approved', e.id) ->> 'type') = 'group_approved'
  ));

-- 3. Kèo sắp diễn ra trong 90 phút -> private.group_meetup_remind() gửi đúng 1 lần, lần 2 trả về 0.
select t.login('GPO');
insert into gpe select 'm1', (public.group_meetup_create((select v::uuid from gpe where k = 'g1'),
  jsonb_build_object('title', 'Cà phê sáng Taipa', 'starts_at', now() + interval '90 minutes', 'place_name', 'Quán 123', 'lat', 22.155, 'lng', 113.556)) ->> 'id');
reset role;
select t.is('nhắc kèo sắp diễn ra gửi đúng 1 lần',
  private.group_meetup_remind() >= 1 and private.group_meetup_remind() = 0);
select t.is('push_job trả đúng gói group_meetup_soon và từ chối khóa sai',
  exists (
    select 1 from private.group_push_events e
    where e.meetup_id = (select v::uuid from gpe where k = 'm1')
      and e.kind = 'group_meetup_soon'
      and (public.push_job(:'khoa', 'group_meetup_soon', e.id) ->> 'type') = 'group_meetup_soon'
      and public.push_job('sai-khoa', 'group_meetup_soon', e.id) is null
  ));

-- 4. Quyền truy cập kín.
select t.is('bảng và hàm group_push không mở cho anon/authenticated',
  (select relrowsecurity from pg_class where oid = 'private.group_push_events'::regclass)
  and not has_table_privilege('anon', 'private.group_push_events', 'select')
  and not has_table_privilege('authenticated', 'private.group_push_events', 'select')
  and not has_function_privilege('authenticated', 'private.group_meetup_remind()', 'execute')
  and not has_function_privilege('anon', 'private.group_member_push()', 'execute'));

-- Dọn dữ liệu thử
delete from private.group_push_events where group_id = (select v::uuid from gpe where k = 'g1');
delete from private.groups where id = (select v::uuid from gpe where k = 'g1');
delete from auth.users where id in (t.id('GPO'), t.id('GPM'));
delete from private.throttle;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
