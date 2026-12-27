-- Văn phòng mèo (#/van-phong): Bảo vệ soi tin, Trực máy canh web, Thư ký nhắn mỗi tối 21:00 giờ Macao, Kế toán đếm lượt AI.
-- Chạy sau quick_posts_push_ask.sql. Cài hàm push bản có loại office_* và hàm van-phong (verify_jwt tắt) trước, chạy tệp này sau.
-- AI đọc hiểu tin mới: 5 tin một lượt, tối đa 60 lượt một ngày; AI hỏng thì phần soi bằng quy tắc và lời nhắn buổi tối vẫn chạy. Chỉ đánh dấu và báo, không tự ẩn hay xóa tin nào.
begin;
create table private.office_marks (listing_id uuid primary key references public.listings (id) on delete cascade, mark text not null, is_ok boolean not null default false, created_at timestamptz not null default now());
create table private.office_checks (id bigint primary key, sent_at timestamptz not null default now(), is_ok boolean);
-- AI đã đọc bản nào của tin (mark), thấy gì. is_odd trống: chưa đọc xong.
create table private.office_reads (listing_id uuid primary key references public.listings (id) on delete cascade, mark text not null, is_odd boolean, note text not null default '', tries int not null default 1);
create table private.office_notes (day date primary key, note text not null);
revoke all on private.office_marks, private.office_checks, private.office_reads, private.office_notes from public, anon, authenticated;
insert into private.app_secret values ('web_url', 'https://d-n-m-i-tau.vercel.app/');
insert into private.app_secret select 'office_url', regexp_replace(value, '/push$', '/van-phong') from private.app_secret where name = 'push_url';

-- Tin đang hiện có dấu hiệu lạ. mark đổi khi tin bị sửa, nên tin đã xem là ổn mà sửa lại thì được soi lại.
create function private.office_suspects() returns table (id uuid, title text, why text, mark text, note text)
language sql stable security definer set search_path = '' as $$
  with live as (
    select l.id, l.title, l.created_at, md5(l.title || '|' || coalesce(l.description, '')) as mark, private.fold(l.title || ' ' || coalesce(l.description, '')) as words
    from public.listings l where l.status = 'published' and not l.is_hidden
  ), seen as (
    select v.*, case
      when v.words ~ '\m(ma otp|otp|mat khau ngan hang|(thue|mua|ban) (tai khoan|the) ngan hang|rua tien)\M' then 'bank'
      when v.words ~ '\m(coc truoc|chuyen khoan truoc|chuyen tien truoc|dong phi truoc|nop phi truoc|phi giu cho)\M' then 'prepay'
      when v.words ~ '\m(viec nhe luong cao|hoa hong cao|lam nhiem vu online|thu nhap khung)\M' then 'job'
      when v.words ~ '\m(vay nong|vay nhanh|cho vay|boc bat ho|danh bac online|ca cuoc)\M' then 'loan'
      when v.words ~ '(bit\.ly|tinyurl\.|t\.me/|\mtelegram\M)' then 'link'
      when exists (select 1 from live o where o.words = v.words and (o.created_at, o.id) < (v.created_at, v.id)) then 'twin'
      when r.is_odd then 'ai'
    end as why, case when r.is_odd then r.note else '' end as note from live v left join private.office_reads r on r.listing_id = v.id and r.mark = v.mark)
  select s.id, s.title, s.why, s.mark, s.note from seen s
    where s.why is not null and not exists (select 1 from private.office_marks m where m.listing_id = s.id and m.mark = s.mark and m.is_ok)
    order by s.created_at desc limit 50 $$;

create function private.office_counts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_day timestamptz := date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'; v jsonb;
begin
  select jsonb_build_object(
    'gate', (select count(*) from public.quick_posts), 'reports', (select count(*) from public.reports where status::text in ('open', 'reviewing')),
    'host', (select count(*) from public.merchant_requests where status::text = 'pending'), 'suspects', (select count(*) from private.office_suspects()),
    'shop', count(*), 'posts', count(*) filter (where l.published_at >= v_day), 'tidy', count(*) filter (where l.expires_at < now() + interval '5 days'),
    'people', (select count(*) from public.profiles where created_at >= v_day)) into v
    from public.listings l where l.status = 'published' and not l.is_hidden;
  return v || jsonb_build_object('wait', (v->>'gate')::int + (v->>'reports')::int + (v->>'host')::int + (v->>'suspects')::int);
end $$;

-- Mọi con số của văn phòng trong một lần hỏi.
create function public.admin_office() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_failed int := 0;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if to_regclass('cron.job_run_details') is not null then
    execute $q$ select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '1 day' $q$ into v_failed;
  end if;
  return private.office_counts() || jsonb_build_object(
    'odd', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'why', s.why, 'mark', s.mark, 'note', s.note)) from private.office_suspects() s), '[]'),
    'web', (select jsonb_build_object('ok', c.is_ok, 'at', c.sent_at) from private.office_checks c where c.is_ok is not null order by c.sent_at desc limit 1),
    'missed', (select count(*) from private.office_checks where is_ok = false and sent_at > now() - interval '1 day'), 'jobs', v_failed,
    'sen', coalesce((select hits from private.throttle where key = 'sen:all' and resets_at > now()), 0), 'help', coalesce((select hits from private.throttle where key = 'viet-giup:all' and resets_at > now()), 0),
    'brain', coalesce((select sum(hits) from private.throttle where key in ('van-phong:all', 'van-phong:guard') and resets_at > now()), 0),
    'note', (select note from private.office_notes where day = (now() at time zone 'Asia/Macau')::date),
    'db', pg_database_size(current_database()), 'files', coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0));
end $$;

-- Chủ chợ xem rồi, tin này ổn. p_mark là bản đã xem: tin vừa bị sửa thì không tính.
create function public.office_listing_ok(p_listing uuid, p_mark text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  insert into private.office_marks (listing_id, mark, is_ok) select s.id, s.mark, true from private.office_suspects() s where s.id = p_listing and s.mark = p_mark
    on conflict (listing_id) do update set mark = excluded.mark, is_ok = true, created_at = now();
  return found;
end $$;

create function private.office_tell(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin perform private.push_out(r.user_id, p_kind, r.user_id) from public.user_roles r where r.role = 'admin'; end $$;

-- Phần của AI. Hàm van-phong gọi bằng khóa máy chủ, kèm push_key như push_job.
create function private.office_unread() returns table (id uuid, mark text)
language sql stable security definer set search_path = '' as $$
  select x.id, x.mark from (select l.id, l.created_at, md5(l.title || '|' || coalesce(l.description, '')) as mark from public.listings l where l.status = 'published' and not l.is_hidden) x
    where not exists (select 1 from private.office_reads r where r.listing_id = x.id and r.mark = x.mark and (r.is_odd is not null or r.tries >= 3)) order by x.created_at desc limit 5 $$;
create function private.office_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(p_key = (select value from private.app_secret where name = 'push_key'), false) $$;
create function public.office_brain_next(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.office_key(p_key) then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'mark', u.mark, 'title', l.title, 'description', left(l.description, 2000), 'category', l.category_id, 'price', concat_ws(' ', l.price, l.currency, l.price_unit))), '[]')
    into v from private.office_unread() u join public.listings l on l.id = u.id;
  if v = '[]' or not public.account_throttle('van-phong:guard', 60, 86400) then return '[]'; end if;
  insert into private.office_reads as r (listing_id, mark) select (x->>'id')::uuid, x->>'mark' from jsonb_array_elements(v) x
    on conflict (listing_id) do update set tries = case when r.mark = excluded.mark then r.tries + 1 else 1 end, mark = excluded.mark, is_odd = null, note = '';
  return v;
end $$;
create function public.office_brain_save(p_key text, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return; end if;
  update private.office_reads r set is_odd = (x->>'odd')::boolean, note = left(coalesce(x->>'note', ''), 200) from jsonb_array_elements(p_items) x where r.listing_id = (x->>'id')::uuid and r.mark = x->>'mark';
end $$;
create function public.office_brain_facts(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$ select case when private.office_key(p_key) then private.office_counts() end $$;
create function public.office_brain_day(p_key text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return; end if;
  delete from private.office_notes where day < current_date - 7;
  insert into private.office_notes values ((now() at time zone 'Asia/Macau')::date, left(p_note, 200)) on conflict (day) do update set note = excluded.note;
end $$;
-- Đánh thức hàm van-phong. Hỏng thì thôi, việc khác vẫn chạy.
create function private.office_wake(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := (select value from private.app_secret where name = 'office_url'), body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')), timeout_milliseconds := 60000);
exception when others then null;
end $$;

-- Mười lăm phút một lần: web hỏng hai lần liền thì báo (sáu tiếng báo một lần), có tin lạ mới thì báo một lần cho mỗi bản.
create function private.office_watch() returns void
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

-- Thêm một nhánh vào push_job, giữ nguyên phần đang chạy.
do $do$
declare v_old text := pg_get_functiondef('public.push_job(text,text,uuid)'::regprocedure); v_at text := E'  elsif p_kind = ''test'' then\n';
begin
  if position(v_at in v_old) = 0 then raise exception 'push_job khác bản đã biết'; end if;
  execute replace(v_old, v_at, E'  elsif p_kind in (''office_day'', ''office_down'', ''office_guard'') then\n    if exists (select 1 from public.user_roles r where r.user_id = p_id and r.role = ''admin'') then v_user := p_id; v_out := jsonb_build_object(''type'', p_kind, ''n'', private.office_counts(), ''note'', case when p_kind = ''office_day'' then (select o.note from private.office_notes o where o.day = (now() at time zone ''Asia/Macau'')::date) end); end if;\n' || v_at);
end $do$;

revoke execute on function private.office_suspects(), private.office_counts(), private.office_tell(text), private.office_watch(), private.office_unread(), private.office_key(text), private.office_wake(text), public.admin_office(), public.office_listing_ok(uuid, text),
  public.office_brain_next(text), public.office_brain_save(text, jsonb), public.office_brain_facts(text), public.office_brain_day(text, text) from public, anon, authenticated;
grant execute on function public.office_brain_next(text), public.office_brain_save(text, jsonb), public.office_brain_facts(text), public.office_brain_day(text, text) to service_role;
grant execute on function public.admin_office(), public.office_listing_ok(uuid, text) to authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('v17-office-watch', '*/15 * * * *', 'select private.office_watch()');
    perform cron.schedule('v17-office-think', '55 12 * * *', 'select private.office_wake(''day'')'); -- Thư ký nghĩ trước năm phút
    perform cron.schedule('v17-office-day', '0 13 * * *', 'select private.office_tell(''office_day'')'); -- 21:00 giờ Macao
  end if;
end $$;
commit;
