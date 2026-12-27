-- Công tắc từng bé mèo (máy chủ giữ, không chỉ ẩn nút) và bé Phóng viên viết bài theo nhịp. Chạy sau office.sql.
-- Cài hàm push (loại office_land) và van-phong (loại press) trước, chạy tệp này sau. Hàm sen, viet-tin hỏi cat_on trước khi gọi AI.
begin;
create table private.cats (desk text primary key, is_on boolean not null default true, every int, changed_at timestamptz not null default now(), check (every in (30, 60, 120, 240)));
insert into private.cats (desk) select unnest(array['sen', 'gate', 'guard', 'land', 'press', 'host', 'tidy', 'notes', 'watch', 'money', 'hunt', 'invite', 'boss']);
update private.cats set every = 30 where desk = 'press';
-- Đã kể chuyện gì rồi (ref) để không kể lại. Bài bị xóa thì chuyện vẫn tính là đã kể.
create table private.press_log (id bigint generated always as identity primary key, ref text not null, kind text not null, post_id uuid references public.posts (id) on delete set null, at timestamptz not null default now());
create index press_log_ref_idx on private.press_log (ref, at);
revoke all on private.cats, private.press_log from public, anon, authenticated;

create function public.cat_on(p_desk text) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select is_on from private.cats where desk = p_desk), true) $$;
create function public.admin_cat_set(p_desk text, p_on boolean, p_every int default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  update private.cats set is_on = coalesce(p_on, is_on), every = case when desk = 'press' then coalesce(p_every, every) end, changed_at = now() where desk = p_desk;
  if not found then raise exception 'Không có bé này' using errcode = '22023'; end if;
end $$;

-- Tài khoản của Phóng viên: không mật khẩu, không đăng nhập được. Mã này ghi cứng trong js/core/config.js để gắn nhãn "Mèo của chợ".
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values ('00000000-0000-4000-8000-0000000000c1', 'phong-vien@account.invalid', '{"display_name":"Mèo Phóng viên"}', '{}');
do $$ declare c text; begin -- Supabase thật: trang quản trị đọc các cột này, để trống hẳn thì báo lỗi
  for c in select column_name from information_schema.columns where table_schema = 'auth' and table_name = 'users' and is_generated = 'NEVER' and column_name in ('confirmation_token', 'recovery_token', 'email_change', 'email_change_token_new', 'email_change_token_current', 'reauthentication_token') loop
    execute format('update auth.users set %I = '''' where id = ''00000000-0000-4000-8000-0000000000c1'' and %I is null', c, c);
  end loop;
end $$;
update public.profiles set bio = 'Mình là mèo máy của Chợ Việt Macao. Bài do AI viết từ thông tin có sẵn trong chợ, có thể có chỗ chưa đúng.' where id = '00000000-0000-4000-8000-0000000000c1';

-- Bé nào nghỉ thì không báo và không gọi AI, dù lịch có tới giờ.
create or replace function private.office_tell(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.cat_on(case p_kind when 'office_day' then 'notes' when 'office_down' then 'watch' when 'office_guard' then 'guard' when 'office_land' then 'land' end) then return; end if;
  perform private.push_out(r.user_id, p_kind, r.user_id) from public.user_roles r where r.role = 'admin';
end $$;
create or replace function private.office_wake(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.cat_on(case p_kind when 'guard' then 'guard' when 'day' then 'notes' when 'press' then 'press' when 'near' then 'land' end) then return; end if;
  perform net.http_post(url := (select value from private.app_secret where name = 'office_url'), body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')), timeout_milliseconds := 60000);
exception when others then null;
end $$;
create or replace function private.office_watch() returns void
language plpgsql security definer set search_path = '' as $$
declare v_new int;
begin
  if public.cat_on('watch') then
    update private.office_checks c set is_ok = exists (select 1 from net._http_response r where r.id = c.id and r.status_code = 200 and r.content like '%Chợ Việt%') where c.is_ok is null;
    if (select count(*) = 2 and not bool_or(x.is_ok) from (select is_ok from private.office_checks order by sent_at desc, id desc limit 2) x) and public.account_throttle('office:down', 1, 21600) then
      perform private.office_tell('office_down');
    end if;
    insert into private.office_checks (id) select net.http_get(url := (select value from private.app_secret where name = 'web_url'), timeout_milliseconds := 15000);
  else delete from private.office_checks where is_ok is null; -- lúc nghỉ không ai đọc câu trả lời, đừng tính là web hỏng
  end if;
  delete from private.office_checks where sent_at < now() - interval '2 days';
  if public.cat_on('guard') then
    insert into private.office_marks as m (listing_id, mark) select s.id, s.mark from private.office_suspects() s
      on conflict (listing_id) do update set mark = excluded.mark, is_ok = false, created_at = now() where m.mark <> excluded.mark;
    get diagnostics v_new = row_count;
    if v_new > 0 then perform private.office_tell('office_guard'); end if;
    if exists (select 1 from private.office_unread()) then perform private.office_wake('guard'); end if;
  end if;
end $$;

-- ---------------------------------------------------------------- Phóng viên
-- Chỉ viết từ 7 giờ tới trước 23 giờ Macao, cách bài trước đủ nhịp. Lịch chạy mỗi 10 phút, chính hàm này giữ nhịp.
create function private.press_due() returns boolean
language sql stable security definer set search_path = '' as $$
  select c.is_on and extract(hour from now() at time zone 'Asia/Macau') between 7 and 22
    and not exists (select 1 from private.press_log where post_id is not null and at > now() - make_interval(mins => c.every - 5)) from private.cats c where c.desk = 'press' $$;
create function private.press_wake() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.press_due() and public.account_throttle('press:wake', 1, 1500) then perform private.office_wake('press'); end if;
end $$;
-- Chủ chợ bấm "Viết ngay một bài". Đang tắt thì không viết.
create function public.press_now() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if not public.cat_on('press') then raise exception 'Phóng viên đang nghỉ' using errcode = 'CB030'; end if;
  if not public.account_throttle('press:now', 10, 3600) then raise exception 'Viết liên tục quá' using errcode = 'PT429'; end if;
  perform private.office_wake('press');
end $$;
-- Chuyện mới trong chợ và những gì đã kể. Không kèm tên hay số của ai. Trống: không được viết lúc này.
create function public.press_next(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return null; end if;
  if not public.cat_on('press') or not public.account_throttle('van-phong:press', 60, 86400) then return '{}'; end if;
  return jsonb_build_object('today', (now() at time zone 'Asia/Macau')::date, 'hour', extract(hour from now() at time zone 'Asia/Macau')::int,
    'used', coalesce((select jsonb_agg(jsonb_build_object('ref', ref, 'kind', kind)) from (select ref, kind from private.press_log where at > now() - interval '9 days' order by id desc limit 2000) x), '[]'),
    'recent', coalesce((select jsonb_agg(content) from (select content from public.posts where author_id = '00000000-0000-4000-8000-0000000000c1' order by created_at desc limit 5) x), '[]'),
    'listings', coalesce((select jsonb_agg(to_jsonb(x)) from (select l.id, l.title, left(l.description, 700) as description, l.category_id as category, l.price, l.currency, l.price_unit, l.area, l.category_data as details
      from public.listings l where l.status = 'published' and not l.is_hidden and l.published_at > now() - interval '7 days' and not exists (select 1 from private.press_log g where g.ref = 'tin:' || l.id)
        and not exists (select 1 from private.office_suspects() s where s.id = l.id) order by l.published_at desc limit 3) x), '[]'),
    'places', coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id, p.name, p.kind, p.about, p.area, p.address from public.places p where p.status = 'approved' and not p.is_hidden and p.decided_at > now() - interval '14 days'
        and not exists (select 1 from private.press_log g where g.ref = 'quan:' || p.id) order by p.decided_at desc limit 3) x), '[]'));
end $$;
create function public.press_save(p_key text, p_ref text, p_kind text, p_topic text, p_text text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid();
begin
  if not private.office_key(p_key) or not public.cat_on('press') then return null; end if;
  perform pg_advisory_xact_lock(hashtext('press'));
  if char_length(btrim(p_text)) not between 30 and 1200 or exists (select 1 from private.press_log where ref = p_ref and at > now() - interval '9 days')
    or exists (select 1 from private.press_log where post_id is not null and at > now() - interval '30 seconds') then return null; end if;
  insert into public.posts (id, author_id, post_type, topic, content, visibility) values (v_id, '00000000-0000-4000-8000-0000000000c1', 'community', (case when p_topic = 'experience' then 'experience' else 'share' end)::public.post_topic, btrim(p_text), 'public');
  insert into private.press_log (ref, kind, post_id) values (left(p_ref, 120), left(p_kind, 20), v_id);
  return v_id;
end $$;
-- Bài của mèo để chủ chợ xem lại; xóa thì mất hẳn.
create function public.press_posts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id, left(p.content, 220) as text, p.created_at, p.like_count, p.comment_count from public.posts p where p.author_id = '00000000-0000-4000-8000-0000000000c1' order by p.created_at desc limit 20) x), '[]');
end $$;
create function public.press_drop(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  delete from public.posts where id = p_id and author_id = '00000000-0000-4000-8000-0000000000c1';
end $$;

-- ---------------------------------------------------------------- Văn phòng đọc thêm công tắc và phần của các bé mới
alter function public.admin_office() rename to office_base;
alter function public.office_base() set schema private;
create function private.office_more() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', (select jsonb_object_agg(desk, jsonb_build_object('on', is_on, 'every', every)) from private.cats),
    'press', (select count(*) from private.press_log where post_id is not null and at >= date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'), 'press_at', (select max(at) from private.press_log where post_id is not null)) $$;
create function public.admin_office() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.office_base(); v_more jsonb := private.office_more();
begin
  return v || v_more || jsonb_build_object('wait', (v->>'wait')::int + coalesce((v_more->>'land')::int, 0),
    'brain', (v->>'brain')::int + coalesce((select sum(hits) from private.throttle where key in ('van-phong:press', 'van-phong:near') and resets_at > now()), 0));
end $$;
do $do$
declare v_old text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure);
begin
  if position('''office_guard'')' in v_old) = 0 then raise exception 'push_job khác bản đã biết'; end if;
  execute replace(v_old, '''office_guard'')', '''office_guard'', ''office_land'')');
end $do$;

revoke execute on function private.office_base(), private.office_more(), private.press_due(), private.press_wake(), public.admin_office(), public.cat_on(text), public.admin_cat_set(text, boolean, int), public.press_now(), public.press_next(text), public.press_save(text, text, text, text, text), public.press_posts(), public.press_drop(uuid) from public, anon, authenticated;
grant execute on function public.cat_on(text) to anon, authenticated, service_role;
grant execute on function public.press_next(text), public.press_save(text, text, text, text, text) to service_role;
grant execute on function public.admin_office(), public.admin_cat_set(text, boolean, int), public.press_now(), public.press_posts(), public.press_drop(uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('v17-press', '*/10 * * * *', 'select private.press_wake()'); end if;
end $$;
commit;
