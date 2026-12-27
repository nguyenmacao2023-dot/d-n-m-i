-- Quanh đây: thành viên tự chia sẻ đang ở đâu, trong 1 tới 4 giờ. Chạy sau ban_do_viet.sql.
-- Chỉ có vị trí lúc người dùng bấm gửi. Mặc định làm tròn về ô khoảng 250 m NGAY TẠI ĐÂY, điểm thật không được lưu. Tắt hoặc hết giờ: xóa cả dòng, không giữ lịch sử.
-- Mọi việc đọc, ghi đi qua các hàm dưới; không ai đọc thẳng được bảng. AI chỉ nhận chữ, không nhận vị trí hay tên người.
begin;
create table private.near (user_id uuid primary key references public.profiles (id) on delete cascade, id uuid not null unique default gen_random_uuid(), mood text not null check (mood in ('nhau', 'cafe', 'an', 'hat', 'thethao', 'dao', 'chan', 'khac')),
  body text not null check (char_length(btrim(body)) between 1 and 140), lat double precision not null check (lat between 22.10 and 22.22), lng double precision not null check (lng between 113.52 and 113.61), spot text not null default '' check (char_length(spot) <= 80),
  is_all boolean not null default false, created_at timestamptz not null default now(), ends_at timestamptz not null, held text not null default '', is_fine boolean not null default false, is_read boolean not null default false);
create index near_ends_idx on private.near (ends_at);
-- Chuyện theo chân (note, chỉ chủ viết), lời đáp (reply), Mình lên đây (join), thích (like). Mất theo lượt chia sẻ.
create table private.near_talk (id uuid primary key default gen_random_uuid(), near_id uuid not null references private.near (id) on delete cascade, user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('note', 'reply', 'join', 'like')), body text not null default '' check (char_length(body) <= 280), image text not null default '', zone text not null default '' check (char_length(zone) <= 60), created_at timestamptz not null default now());
create unique index near_talk_once on private.near_talk (near_id, user_id, kind) where kind in ('join', 'like');
create index near_talk_near_idx on private.near_talk (near_id, created_at);
create index near_talk_user_idx on private.near_talk (user_id);
create table private.near_trash (path text primary key); -- ảnh của lượt đã tắt, chờ xóa khỏi kho
create table private.near_reports (id bigint generated always as identity primary key, near_id uuid not null, user_id uuid not null references public.profiles (id) on delete cascade, reporter_id uuid references public.profiles (id) on delete set null, body text not null, reason text not null, created_at timestamptz not null default now());
create index near_reports_user_idx on private.near_reports (user_id); create index near_reports_reporter_idx on private.near_reports (reporter_id);
revoke all on private.near, private.near_talk, private.near_trash, private.near_reports from public, anon, authenticated;

create function private.near_drop_image() returns trigger language plpgsql security definer set search_path = '' as $$
begin if old.image <> '' then insert into private.near_trash values (old.image) on conflict do nothing; end if; return null; end $$;
create trigger near_talk_gone after delete on private.near_talk for each row execute function private.near_drop_image();

-- Số nhà, số phòng: không bao giờ được lên, kể cả khi Thổ địa nghỉ.
create function private.near_tells_home(p text) returns boolean language sql immutable set search_path = '' as $$
  select private.fold(p) ~ '\m(so nha|nha so|phong so|phong [0-9]+|can ho [0-9a-z]+|lau [0-9]+|tang [0-9]+|block [0-9a-z]+|flat [0-9a-z]+|(o|qua|den|toi|ve) nha (minh|em|anh|toi|tui)|tai nha)\M' or p ~ '[0-9]+ ?[樓楼座室]' or p ~ '[0-9]([ .-]?[0-9]){6,}' $$;
create function private.near_bad(p text) returns boolean language sql immutable set search_path = '' as $$
  select private.fold(p) ~ '\m(vay nong|vay nhanh|cho vay|boc bat ho|danh bac|ca cuoc|casino (thue|online)|doi tien|rua tien|tay vin|massage kin|di khach|sugar|gai goi|trai goi|ma tuy|can sa|thuoc lac|do me may|do cho may|dm may|du ma)\M' or p ~* '(bit\.ly|t\.me/|telegram|https?://)' $$;
create function private.near_check(p text) returns void language plpgsql security definer set search_path = '' as $$
begin if private.near_tells_home(p) then raise exception 'Lời nhắn có số nhà, số phòng hoặc số điện thoại' using errcode = 'CB021'; end if; end $$;

-- Người này có được thấy lượt chia sẻ kia không. Luật duy nhất cho mọi hàm.
create function private.near_sees(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (n.is_all or exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id)))) $$;

create function public.near_put(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_body text := btrim(coalesce(p->>'body', '')); v_spot text := btrim(coalesce(p->>'spot', '')); v_lat float8 := (p->>'lat')::float8; v_lng float8 := (p->>'lng')::float8; v_hours int := coalesce((p->>'hours')::int, 2); v_id uuid; v_held text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.cat_on('near') then raise exception 'Quanh đây đang tạm tắt' using errcode = 'CB020'; end if;
  if (p->>'adult')::boolean is not true then raise exception 'Chỉ dành cho người từ 18 tuổi' using errcode = 'CB023'; end if;
  if v_hours not in (1, 2, 4) then raise exception 'Thời gian không hợp lệ' using errcode = '22023'; end if;
  perform private.near_check(v_body); perform private.near_check(v_spot);
  perform private.count_action('near', 15, 3600);
  if v_spot = '' then v_lat := round(v_lat / 0.0023)::float8 * 0.0023; v_lng := round(v_lng / 0.0025)::float8 * 0.0025; end if; -- ô khoảng 250 m
  v_lat := round(v_lat::numeric, 5); v_lng := round(v_lng::numeric, 5);
  v_held := case when public.cat_on('land') and private.near_bad(v_body || ' ' || v_spot) then 'words' else '' end;
  delete from private.near where user_id = v_me;
  insert into private.near (user_id, mood, body, lat, lng, spot, is_all, ends_at, held) values (v_me, p->>'mood', v_body, v_lat, v_lng, v_spot, coalesce((p->>'all')::boolean, false), now() + make_interval(hours => v_hours), v_held) returning id into v_id;
  if v_held <> '' then perform private.office_tell('office_land'); else perform private.office_wake('near'); end if;
  return v_id;
end $$;
create function public.near_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select n.id, n.user_id, f.display_name, f.avatar_url, n.mood, n.body, n.lat, n.lng, n.spot, n.is_all, n.created_at, n.ends_at, n.user_id = auth.uid() as is_mine, case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id where private.near_sees(auth.uid(), n) order by n.created_at desc limit 200) x $$;
create function public.near_story(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from (select t.id, t.kind, t.body, t.image, t.zone, t.created_at, t.user_id, f.display_name, f.avatar_url, t.user_id = auth.uid() as is_mine from private.near_talk t join private.near n on n.id = t.near_id join public.profiles f on f.id = t.user_id
    where n.id = p_id and private.near_sees(auth.uid(), n) and not private.is_blocked(auth.uid(), t.user_id) order by t.created_at desc limit 100) x $$;
create function public.near_say(p_id uuid, p_kind text, p_body text default '', p_image text default '', p_zone text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); n private.near; v_body text := btrim(coalesce(p_body, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into n from private.near where id = p_id;
  if n.id is null or not private.near_sees(v_me, n) then raise exception 'Lượt chia sẻ đã tắt' using errcode = 'P0002'; end if;
  if (p_kind = 'note') <> (n.user_id = v_me) and p_kind in ('note', 'join', 'like') then raise exception 'Không hợp lệ' using errcode = '42501'; end if;
  if p_kind in ('join', 'like') then
    delete from private.near_talk where near_id = p_id and user_id = v_me and kind = p_kind; if found then return; end if;
  elsif v_body = '' and coalesce(p_image, '') = '' then raise exception 'Chưa có nội dung' using errcode = '22023'; end if;
  perform private.near_check(v_body); perform private.count_action('near-say', 60, 3600);
  if p_kind <> 'note' and p_image <> '' then raise exception 'Chỉ chủ lượt chia sẻ gửi ảnh' using errcode = '42501'; end if;
  if coalesce(p_image, '') <> '' and p_image !~ ('^' || v_me || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') then raise exception 'Ảnh không hợp lệ' using errcode = '42501'; end if;
  if public.cat_on('land') and private.near_bad(v_body) then
    if p_kind = 'reply' then raise exception 'Lời nhắn không phù hợp' using errcode = 'CB022'; end if;
    update private.near set held = 'words' where id = p_id; perform private.office_tell('office_land');
  end if;
  insert into private.near_talk (near_id, user_id, kind, body, image, zone) values (p_id, v_me, p_kind, v_body, coalesce(p_image, ''), left(coalesce(p_zone, ''), 60));
  if p_kind = 'note' and not n.is_fine then update private.near set is_read = false where id = p_id; perform private.office_wake('near'); end if;
end $$;
-- Đi sang chỗ khác: chỉ đổi tới giữa một khu người dùng tự chọn, luôn làm tròn.
create function public.near_move(p_id uuid, p_lat float8, p_lng float8) returns void
language sql security definer set search_path = '' as $$ update private.near set lat = round((round(p_lat / 0.0023) * 0.0023)::numeric, 5), lng = round((round(p_lng / 0.0025) * 0.0025)::numeric, 5), spot = '' where id = p_id and user_id = auth.uid() and ends_at > now() $$;
create function public.near_more() returns timestamptz
language sql security definer set search_path = '' as $$ update private.near set ends_at = least(ends_at + interval '1 hour', created_at + interval '6 hours') where user_id = auth.uid() and ends_at > now() returning ends_at $$;
create function public.near_off() returns void
language sql security definer set search_path = '' as $$ delete from private.near where user_id = auth.uid() $$;
-- Bị báo cáo thì ẩn ngay, chờ chủ chợ xem. Chủ chợ đã xem là ổn thì báo thêm không tự ẩn nữa.
create function public.near_report(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare n private.near;
begin
  select * into n from private.near where id = p_id;
  if n.id is null or n.user_id = auth.uid() or not private.near_sees(auth.uid(), n) then raise exception 'Lượt chia sẻ đã tắt' using errcode = 'P0002'; end if;
  perform private.count_action('near-report', 10, 86400);
  insert into private.near_reports (near_id, user_id, reporter_id, body, reason) values (p_id, n.user_id, auth.uid(), left(n.body || coalesce((select string_agg(' / ' || body, '') from private.near_talk where near_id = p_id and kind = 'note'), ''), 1000), left(coalesce(p_reason, ''), 200));
  update private.near set held = 'report' where id = p_id and not is_fine;
  perform private.office_tell('office_land');
end $$;

-- Chủ chợ xem lời nhắn bị giữ: không có vị trí trong kết quả.
create function public.near_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return jsonb_build_object('held', coalesce((select jsonb_agg(to_jsonb(x)) from (select n.id, n.user_id, f.display_name, n.body, n.held, n.created_at, coalesce((select jsonb_agg(t.body) from private.near_talk t where t.near_id = n.id and t.kind = 'note' and t.body <> ''), '[]') as notes,
      (select string_agg(r.reason, '; ') from private.near_reports r where r.near_id = n.id) as reasons from private.near n join public.profiles f on f.id = n.user_id where n.held <> '' and n.ends_at > now() order by n.created_at) x), '[]'),
    'past', coalesce((select jsonb_agg(to_jsonb(y)) from (select r.user_id, f.display_name, r.body, r.reason, r.created_at from private.near_reports r join public.profiles f on f.id = r.user_id order by r.id desc limit 20) y), '[]'));
end $$;
create function public.near_review(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if p_ok then update private.near set held = '', is_fine = true where id = p_id; else delete from private.near where id = p_id; end if;
end $$;

-- Phần của AI: chỉ chữ, tối đa 300 lượt một ngày.
create function public.near_brain_next(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.office_key(p_key) then return null; end if;
  if not public.cat_on('land') then return '[]'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'text', x.words)), '[]') into v from (select n.id, left(n.body || coalesce((select string_agg(E'\n' || t.body, '' order by t.created_at) from private.near_talk t where t.near_id = n.id and t.kind = 'note'), ''), 1500) as words
    from private.near n where not n.is_read and n.held = '' and not n.is_fine and n.ends_at > now() order by n.created_at limit 5) x;
  if v = '[]' or not public.account_throttle('van-phong:near', 300, 86400) then return '[]'; end if;
  update private.near set is_read = true where id in (select (x->>'id')::uuid from jsonb_array_elements(v) x);
  return v;
end $$;
create function public.near_brain_save(p_key text, p_bad uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return; end if;
  update private.near set held = 'ai' where id = any(p_bad) and held = '' and not is_fine;
  if found then perform private.office_tell('office_land'); end if;
end $$;
-- Ảnh của lượt đã tắt: hàm van-phong lấy tên tệp, xóa khỏi kho, rồi báo xong.
create function public.near_trash(p_key text, p_done text[] default null) returns text[]
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return null; end if;
  delete from private.near_trash where path = any(p_done);
  return coalesce((select array_agg(path) from (select path from private.near_trash limit 50) x), '{}');
end $$;
-- Mỗi phút một lần. Hết giờ thì các hàm trên đã thôi trả về ngay; chỗ này xóa hẳn khỏi database.
create function private.near_sweep() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.near where ends_at <= now();
  delete from private.near_reports where created_at < now() - interval '30 days';
  if exists (select 1 from private.near_trash) and public.account_throttle('near:sweep', 1, 240) then perform private.office_wake('sweep'); end if;
end $$;

insert into private.cats (desk) values ('near'); -- công tắc tắt hẳn Quanh đây
create or replace function private.office_more() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', (select jsonb_object_agg(desk, jsonb_build_object('on', is_on, 'every', every)) from private.cats),
    'press', (select count(*) from private.press_log where post_id is not null and at >= date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'), 'press_at', (select max(at) from private.press_log where post_id is not null))
  || jsonb_build_object('spots', x.a, 'tips', x.b, 'old', x.c, 'near', x.d, 'held', x.e, 'land', x.a + x.b + x.e) from (select (select count(*) from public.places where status = 'pending') a, (select count(*) from public.place_tips where not is_shown) b,
    (select count(*) from public.places where status = 'approved' and not is_hidden and coalesce(seen_at, checked_at, decided_at) < now() - interval '90 days') c,
    (select count(*) from private.near where ends_at > now()) d, (select count(*) from private.near where ends_at > now() and held <> '') e) x $$;

revoke execute on function private.near_drop_image(), private.near_tells_home(text), private.near_bad(text), private.near_check(text), private.near_sees(uuid, private.near), private.near_sweep(), public.near_put(jsonb), public.near_list(), public.near_story(uuid), public.near_say(uuid, text, text, text, text), public.near_move(uuid, float8, float8), public.near_more(), public.near_off(), public.near_report(uuid, text), public.near_admin(), public.near_review(uuid, boolean),
  public.near_brain_next(text), public.near_brain_save(text, uuid[]), public.near_trash(text, text[]) from public, anon, authenticated;
grant execute on function public.near_put(jsonb), public.near_list(), public.near_story(uuid), public.near_say(uuid, text, text, text, text), public.near_move(uuid, float8, float8), public.near_more(), public.near_off(), public.near_report(uuid, text), public.near_admin(), public.near_review(uuid, boolean) to authenticated;
grant execute on function public.near_brain_next(text), public.near_brain_save(text, uuid[]), public.near_trash(text, text[]) to service_role;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('v17-near-sweep', '* * * * *', 'select private.near_sweep()'); end if; end $$;
commit;
