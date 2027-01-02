-- Kiểm thử personal_alerts_push.sql: chặn khách, CRUD + chặn xóa chéo, quét giấy tờ/tỷ giá đúng 1 lần, khóa sai trả null, khóa quyền private.
select to_regprocedure('private.paper_reminders_sweep()') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có nhắc hạn giấy tờ và mốc tỷ giá nền';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['PA1','PA2']) k on conflict do nothing;
select value as khoa from private.app_secret where name = 'push_key' \gset

-- 1. Khách chưa đăng nhập bị chặn (42501).
select t.login('guest');
select t.is('khách không đọc, lưu, xóa được nhắc giấy tờ và cảnh báo tỷ giá',
  t.code('select public.my_paper_reminders()') = '42501'
  and t.code($$select public.save_paper_reminder('{"local_id":"p1","name":"Thẻ xanh","due_on":"2027-06-01"}')$$) = '42501'
  and t.code($$select public.delete_paper_reminder('p1')$$) = '42501'
  and t.code('select public.my_rate_alerts()') = '42501'
  and t.code($$select public.save_rate_alert('{"local_id":"fx1","code":"MOP","to":"VND","direction":"above","target":3200}')$$) = '42501'
  and t.code($$select public.delete_rate_alert('fx1')$$) = '42501');

-- 2. CRUD giấy tờ + chặn xóa chéo tài khoản.
select t.login('PA1');
select t.is('PA1 lưu nhắc giấy tờ',
  (public.save_paper_reminder(jsonb_build_object('local_id', 'p1', 'name', 'Thẻ xanh', 'kind', 'blue-card', 'due_on', ((now() at time zone 'Asia/Macau')::date + 7)::text)) ->> 'name') = 'Thẻ xanh');
select t.is('PA1 đọc lại nhắc giấy tờ',
  jsonb_array_length(public.my_paper_reminders()) = 1);

select t.login('PA2');
select t.is('PA2 không thấy và không xóa được nhắc giấy tờ của PA1',
  jsonb_array_length(public.my_paper_reminders()) = 0
  and public.delete_paper_reminder('p1') = false);

-- 3. CRUD cảnh báo tỷ giá + chặn xóa chéo tài khoản.
select t.login('PA1');
select t.is('PA1 lưu cảnh báo tỷ giá',
  (public.save_rate_alert('{"local_id":"fx1","code":"MOP","to":"VND","direction":"above","target":3100}') ->> 'code') = 'MOP');
select t.is('PA1 đọc lại cảnh báo tỷ giá',
  jsonb_array_length(public.my_rate_alerts()) = 1);

select t.login('PA2');
select t.is('PA2 không xóa được cảnh báo tỷ giá của PA1',
  public.delete_rate_alert('fx1') = false);

-- 4. Quét giấy tờ gửi đúng 1 lần (idempotent), push_job trả đúng gói.
reset role;
select t.is('quét giấy tờ gửi đúng 1 lần',
  private.paper_reminders_sweep() = 1 and private.paper_reminders_sweep() = 0);
select t.is('push_job trả đúng gói paper_due_soon và từ chối khóa sai',
  exists (
    select 1 from private.personal_push_events e
    where e.kind = 'paper_due_soon' and e.recipient_id = t.id('PA1')
      and (public.push_job(:'khoa', 'paper_due_soon', e.id) ->> 'type') = 'paper_due_soon'
      and public.push_job('sai-khoa', 'paper_due_soon', e.id) is null
  ));

-- 5. Kích hoạt cảnh báo tỷ giá: khóa sai trả null, khóa đúng gửi đúng 1 lần.
select t.is('rate_alerts_trigger khóa sai trả null',
  public.rate_alerts_trigger('sai-khoa', '{"VND": 3250}'::jsonb) is null);
select t.is('rate_alerts_trigger gửi đúng 1 lần trong ngày',
  public.rate_alerts_trigger(:'khoa', '{"VND": 3250}'::jsonb) = 1
  and public.rate_alerts_trigger(:'khoa', '{"VND": 3250}'::jsonb) = 0);
select t.is('push_job trả đúng gói rate_target_hit',
  exists (
    select 1 from private.personal_push_events e
    where e.kind = 'rate_target_hit' and e.recipient_id = t.id('PA1')
      and (public.push_job(:'khoa', 'rate_target_hit', e.id) ->> 'type') = 'rate_target_hit'
  ));
delete from net.sent where body ->> 'kind' = 'rates';
select private.rate_alerts_wake();
select t.is('rate_alerts_wake gọi net.http_post với kind=rates khi có mốc tỷ giá đang bật và office_url',
  not exists (select 1 from private.app_secret where name = 'office_url')
  or exists (select 1 from net.sent where body ->> 'kind' = 'rates'));

-- 6. Xóa chính chủ thành công.
select t.login('PA1');
select t.is('PA1 tự xóa được nhắc giấy tờ và cảnh báo tỷ giá của mình',
  public.delete_paper_reminder('p1') = true and public.delete_rate_alert('fx1') = true);

-- 7. Quyền truy cập kín.
reset role;
select t.is('bảng và hàm nội bộ personal_alerts_push khóa kín với anon/authenticated',
  (select relrowsecurity from pg_class where oid = 'private.paper_reminders'::regclass)
  and (select relrowsecurity from pg_class where oid = 'private.rate_alert_subs'::regclass)
  and (select relrowsecurity from pg_class where oid = 'private.personal_push_events'::regclass)
  and not has_table_privilege('anon', 'private.paper_reminders', 'select')
  and not has_table_privilege('authenticated', 'private.paper_reminders', 'select')
  and not has_table_privilege('authenticated', 'private.rate_alert_subs', 'select')
  and not has_table_privilege('authenticated', 'private.personal_push_events', 'select')
  and not has_function_privilege('authenticated', 'private.paper_reminders_sweep()', 'execute')
  and not has_function_privilege('authenticated', 'private.rate_alerts_wake()', 'execute')
  and not has_function_privilege('authenticated', 'public.rate_alerts_trigger(text, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.save_paper_reminder(jsonb)', 'execute'));

-- Dọn dữ liệu thử.
delete from net.sent where body ->> 'kind' = 'rates';
delete from private.personal_push_events where recipient_id in (t.id('PA1'), t.id('PA2'));
delete from private.paper_reminders where user_id in (t.id('PA1'), t.id('PA2'));
delete from private.rate_alert_subs where user_id in (t.id('PA1'), t.id('PA2'));
delete from auth.users where id in (t.id('PA1'), t.id('PA2'));
delete from private.throttle;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
