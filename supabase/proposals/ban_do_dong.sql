-- Bản đồ người Việt đủ loại, người làm nghề, và Quanh đây kiểu "Đi theo mình". Chạy sau quanh_day.sql.
-- 1. places: thêm 16 loại (có loại tự gõ), giá, giờ, và "tôi là người làm nghề" (owner_id: người đó đồng ý hiện tên, hình và nút nhắn tin). Làm tại nhà (is_home): máy chủ làm tròn về ô 250 m và bỏ địa chỉ, dù ai ghi vào.
-- 2. near: is_live là vị trí tự cập nhật trong lúc người chia sẻ mở ứng dụng. Điểm đúng nằm riêng ở x_lat, x_lng, CHỈ có điểm mới nhất, không có đường đã đi.
--    Ai thấy điểm đúng: người được chọn, người xin mà chủ đồng ý, hoặc mọi người nếu chủ tự bật is_open. Người khác chỉ thấy ô 250 m. Quá 15 phút không cập nhật thì ai cũng chỉ còn thấy ô.
begin;
alter table public.places drop constraint places_kind_check;
alter table public.places add constraint places_kind_check check (kind in ('quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong', 'rau-thit', 'do-san', 'lam-dep', 'sua-chua', 'gui-do', 'nha-lam', 'banh-co', 've-bay', 've-xe', 'sim', 'giay-to', 'chuyen-tien', 'sua-do', 'cho-do', 'trong-tre', 'day-hoc', 'cong-vien', 'the-thao', 'tam-linh', 'y-te', 'khac')),
  add column kind_text text not null default '' check (char_length(kind_text) <= 40), add column price text not null default '' check (char_length(price) <= 300), add column hours text not null default '' check (char_length(hours) <= 80),
  add column owner_id uuid references public.profiles (id) on delete cascade, add column is_home boolean not null default false,
  add constraint places_other_check check (kind <> 'khac' or char_length(btrim(kind_text)) >= 2), add constraint places_home_check check (not is_home or (owner_id is not null and address = ''));
create index places_owner_idx on public.places (owner_id);
grant select (kind_text, price, hours, owner_id, is_home) on public.places to anon, authenticated;

create function private.guard_spot() returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.is_home then return new; end if;
  if private.fold(new.name || ' ' || new.about || ' ' || new.price) ~ '\m(so nha|nha so|phong so|phong [0-9]+|can ho [0-9]+[a-z]?|lau [0-9]+|tang [0-9]+)\M' or new.name || new.about || new.price ~ '[0-9]+ ?[樓楼座室]' then raise exception 'Có số nhà hoặc số phòng' using errcode = 'CB021'; end if;
  new.address := ''; new.latitude := round((round(new.latitude / 0.0023) * 0.0023)::numeric, 5); new.longitude := round((round(new.longitude / 0.0025) * 0.0025)::numeric, 5);
  return new;
end $$;
create trigger guard_spot before insert or update on public.places for each row execute function private.guard_spot();
create function private.drop_spot_photo() returns trigger language plpgsql security definer set search_path = '' as $$
begin if old.photo <> '' then insert into private.near_trash values (old.photo) on conflict do nothing; end if; return null; end $$;
create trigger spot_gone after delete on public.places for each row execute function private.drop_spot_photo(); -- cùng thùng rác ảnh với Quanh đây

create or replace function public.suggest_spot(p_id uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v public.places := jsonb_populate_record(null::public.places, p_data); v_ask text; v_mine boolean := coalesce((p_data->>'is_mine')::boolean, false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v.photo := coalesce(v.photo, ''); v.address := btrim(coalesce(v.address, '')); v.about := btrim(coalesce(v.about, '')); v.name := btrim(v.name);
  v.kind_text := case when v.kind = 'khac' then btrim(coalesce(v.kind_text, '')) else '' end; v.price := btrim(coalesce(v.price, '')); v.hours := btrim(coalesce(v.hours, ''));
  v.owner_id := case when v_mine then v_me end; v.is_home := v_mine and coalesce(v.is_home, false); -- chỗ làm tại nhà: chỉ chính người làm mới được đưa lên
  if v.photo <> '' and split_part(v.photo, '/', 1) <> v_me::text then raise exception 'Ảnh không phải của bạn' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('place:' || v_me::text));
  if exists (select 1 from public.places where id = p_id) then -- trả lời câu hỏi thêm: chỉ khi còn chờ duyệt
    update public.places set name = v.name, kind = v.kind, about = v.about, area = v.area, address = v.address, latitude = v.latitude, longitude = v.longitude, kind_text = v.kind_text, price = v.price, hours = v.hours, owner_id = v.owner_id, is_home = v.is_home, photo = case when v.photo = '' then photo else v.photo end, ask = ''
      where id = p_id and submitted_by = v_me and status = 'pending';
    return;
  end if;
  if (select count(*) from public.places where submitted_by = v_me and status = 'pending') >= 5 then raise exception 'Còn nhiều đề xuất đang chờ' using errcode = 'CB005'; end if;
  perform private.count_action('place', 5, 86400);
  v_ask := case when not public.cat_on('land') then '' when v.photo = '' and not v_mine then 'photo' when v.address = '' and not v.is_home then 'address' else '' end;
  insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, photo, ask, kind_text, price, hours, owner_id, is_home) values (p_id, v_me, v.name, v.kind, v.about, v.area, v.address, v.latitude, v.longitude, v.photo, v_ask, v.kind_text, v.price, v.hours, v.owner_id, v.is_home);
end $$;
create or replace function public.my_spots() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.photo, p.ask, p.kind_text, p.price, p.hours, p.is_home, p.owner_id is not null as is_mine, p.status, p.reply, p.created_at from public.places p where p.submitted_by = auth.uid() order by p.created_at desc limit 50) x $$;
create or replace function public.admin_spots() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'places', coalesce((select jsonb_agg(to_jsonb(x) order by x.status desc, x.created_at) from (select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.photo, p.ask, p.kind_text, p.price, p.hours, p.is_home, p.owner_id is not null as is_mine, p.status, p.is_hidden, p.checked_at, p.created_at, p.submitted_by as user_id, f.display_name,
      p.status = 'approved' and not p.is_hidden and coalesce(p.seen_at, p.checked_at, p.decided_at) < now() - interval '90 days' as is_old,
      (select count(*) from public.reports r where r.target_type = 'place' and r.target_id = p.id and r.status in ('open', 'reviewing')) as reports,
      (select left(r.details, 300) from public.reports r where r.target_type = 'place' and r.target_id = p.id and r.status in ('open', 'reviewing') order by r.created_at desc limit 1) as report_text
      from public.places p left join public.profiles f on f.id = p.submitted_by where p.status in ('pending', 'approved') order by p.created_at desc limit 500) x), '[]'),
    'tips', coalesce((select jsonb_agg(to_jsonb(y)) from (select i.id, i.place_id, i.place_name, i.body, i.created_at, f.display_name from public.place_tips i join public.profiles f on f.id = i.user_id where not i.is_shown order by i.created_at limit 100) y), '[]')));
end $$;
create or replace function public.review_spot(p_id uuid, p_result text, p_reply text default '', p_data jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.places;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select * into v from public.places where id = p_id for update;
  if v.id is null or v.status = 'rejected' or (p_result in ('ask', 'rejected') and v.status <> 'pending') or (p_result in ('seen', 'hide', 'show') and v.status <> 'approved') then raise exception 'Đề xuất không còn ở đây' using errcode = 'P0002'; end if;
  if p_data is not null then
    v := jsonb_populate_record(v, p_data - 'id' - 'submitted_by' - 'status' - 'checked_at' - 'decided_at' - 'is_hidden' - 'created_at' - 'photo' - 'reply' - 'ask' - 'seen_at' - 'owner_id' - 'is_home');
    update public.places set name = btrim(v.name), kind = v.kind, about = btrim(v.about), area = v.area, address = btrim(v.address), latitude = v.latitude, longitude = v.longitude, kind_text = case when v.kind = 'khac' then btrim(v.kind_text) else '' end, price = btrim(v.price), hours = btrim(v.hours) where id = p_id;
  end if;
  case p_result
    when 'approved', 'checked' then update public.places set status = 'approved', checked_at = case when p_result = 'checked' then now() else checked_at end, seen_at = now(), ask = '', reply = '', decided_at = coalesce(decided_at, now()) where id = p_id;
    when 'rejected' then update public.places set status = 'rejected', ask = '', reply = btrim(coalesce(p_reply, '')), decided_at = now() where id = p_id;
    when 'ask' then update public.places set ask = btrim(p_reply) where id = p_id and btrim(coalesce(p_reply, '')) <> ''; if not found then raise exception 'Thiếu câu hỏi' using errcode = '22023'; end if;
    when 'seen' then update public.places set seen_at = now() where id = p_id;
    when 'hide', 'show' then update public.places set is_hidden = p_result = 'hide' where id = p_id;
    else raise exception 'Thiếu quyết định' using errcode = '22023';
  end case;
  if p_result in ('checked', 'seen', 'hide') then update public.reports set status = 'resolved', reviewed_by = auth.uid(), reviewed_at = now() where target_type = 'place' and target_id = p_id and status in ('open', 'reviewing'); end if;
end $$;
-- Tên và hình của người làm nghề đã tự đưa mình lên bản đồ.
create function public.spot_people() returns table (place_id uuid, user_id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, f.id, f.display_name, f.avatar_url from public.places p join public.profiles f on f.id = p.owner_id where p.status = 'approved' and not p.is_hidden and (auth.uid() is null or not private.is_blocked(auth.uid(), f.id)) limit 500 $$;
-- Người làm nghề tự gỡ chỗ của mình bất cứ lúc nào; người mách chỗ thì chỉ rút lại được khi còn chờ duyệt.
create function public.drop_spot(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin delete from public.places where id = p_id and (owner_id = auth.uid() or (submitted_by = auth.uid() and status = 'pending')); if not found then raise exception 'Không còn chỗ này' using errcode = 'P0002'; end if; end $$;

-- ---------------------------------------------------------------- Đi theo mình
alter table private.near add column is_live boolean not null default false, add column is_open boolean not null default false, add column is_pick boolean not null default false, add column is_paused boolean not null default false,
  add column x_lat double precision check (x_lat between 22.10 and 22.22), add column x_lng double precision check (x_lng between 113.52 and 113.61), add column moved_at timestamptz;
create table private.near_pals (near_id uuid not null references private.near (id) on delete cascade, user_id uuid not null references public.profiles (id) on delete cascade, state text not null check (state in ('ask', 'yes', 'no')), at timestamptz not null default now(), primary key (near_id, user_id));
create index near_pals_user_idx on private.near_pals (user_id);
revoke all on private.near_pals from public, anon, authenticated;
create function private.near_exact(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select n.is_live and not n.is_paused and n.x_lat is not null and (n.user_id = p_me or (n.moved_at > now() - interval '15 minutes' and (n.is_open or exists (select 1 from private.near_pals l where l.near_id = n.id and l.user_id = p_me and l.state = 'yes')))) $$;
create or replace function private.near_sees(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (n.is_all or exists (select 1 from private.near_pals l where l.near_id = n.id and l.user_id = p_me and l.state = 'yes')
    or (not n.is_pick and exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id))))) $$;
create or replace function public.near_put(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_body text := btrim(coalesce(p->>'body', '')); v_spot text := btrim(coalesce(p->>'spot', '')); v_lat float8 := (p->>'lat')::float8; v_lng float8 := (p->>'lng')::float8; v_hours numeric := coalesce((p->>'hours')::numeric, 2); v_id uuid; v_held text; v_live boolean := coalesce((p->>'live')::boolean, false); v_pick boolean := coalesce((p->>'pick')::boolean, false); v_x float8; v_y float8; v_pals uuid[];
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.cat_on('near') then raise exception 'Quanh đây đang tạm tắt' using errcode = 'CB020'; end if;
  if (p->>'adult')::boolean is not true then raise exception 'Chỉ dành cho người từ 18 tuổi' using errcode = 'CB023'; end if;
  if v_hours not in (0.5, 1, 2, 4) then raise exception 'Thời gian không hợp lệ' using errcode = '22023'; end if;
  perform private.near_check(v_body); perform private.near_check(v_spot);
  if v_pick then
    select array_agg(distinct u::uuid) into v_pals from (select jsonb_array_elements_text(p->'pals') u limit 30) x where u::uuid <> v_me and not private.is_blocked(v_me, u::uuid) and exists (select 1 from public.profiles f where f.id = u::uuid);
    if v_pals is null then raise exception 'Chưa chọn ai' using errcode = 'CB024'; end if;
  end if;
  perform private.count_action('near', 15, 3600);
  if v_live then v_spot := ''; v_x := round(v_lat::numeric, 5); v_y := round(v_lng::numeric, 5); end if;
  if v_spot = '' then v_lat := round(v_lat / 0.0023)::float8 * 0.0023; v_lng := round(v_lng / 0.0025)::float8 * 0.0025; end if; -- ô khoảng 250 m
  v_lat := round(v_lat::numeric, 5); v_lng := round(v_lng::numeric, 5);
  v_held := case when public.cat_on('land') and private.near_bad(v_body || ' ' || v_spot) then 'words' else '' end;
  delete from private.near where user_id = v_me;
  insert into private.near (user_id, mood, body, lat, lng, spot, is_all, ends_at, held, is_live, is_open, is_pick, x_lat, x_lng, moved_at) values (v_me, p->>'mood', v_body, v_lat, v_lng, v_spot, coalesce((p->>'all')::boolean, false) and not v_pick, now() + make_interval(secs => v_hours * 3600), v_held, v_live, v_live and coalesce((p->>'open')::boolean, false), v_pick, v_x, v_y, case when v_live then now() end) returning id into v_id;
  if v_pick then insert into private.near_pals (near_id, user_id, state) select v_id, u, 'yes' from unnest(v_pals) u; end if;
  if v_held <> '' then perform private.office_tell('office_land'); else perform private.office_wake('near'); end if;
  return v_id;
end $$;
create or replace function public.near_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select n.id, n.user_id, f.display_name, f.avatar_url, n.mood, n.body, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lat else n.lat end as lat, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lng else n.lng end as lng,
      n.is_live, n.is_open, n.is_pick, n.is_paused, n.moved_at, private.near_exact(auth.uid(), n) as is_exact, coalesce((select l.state from private.near_pals l where l.near_id = n.id and l.user_id = auth.uid()), '') as asked, exists (select 1 from public.user_follows w where w.follower_id = auth.uid() and w.following_id = n.user_id) as follows,
      case when n.user_id = auth.uid() then (select coalesce(jsonb_agg(jsonb_build_object('user_id', l.user_id, 'state', l.state, 'display_name', g.display_name, 'avatar_url', g.avatar_url) order by l.at), '[]') from private.near_pals l join public.profiles g on g.id = l.user_id where l.near_id = n.id and l.state <> 'no') end as pals,
       n.spot, n.is_all, n.created_at, n.ends_at, n.user_id = auth.uid() as is_mine, case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id where private.near_sees(auth.uid(), n) order by n.created_at desc limit 200) x $$;
create or replace function public.near_move(p_id uuid, p_lat float8, p_lng float8) returns void
language sql security definer set search_path = '' as $$ update private.near set lat = round((round(p_lat / 0.0023) * 0.0023)::numeric, 5), lng = round((round(p_lng / 0.0025) * 0.0025)::numeric, 5), spot = '', is_live = false, is_open = false, is_paused = false, x_lat = null, x_lng = null, moved_at = null where id = p_id and user_id = auth.uid() and ends_at > now() $$;
-- Máy người chia sẻ gửi điểm mới. Ghi đè điểm cũ. Trả về số người đang xin tới; null: lượt đã tắt, máy phải ngừng gửi.
create function public.near_track(p_id uuid, p_lat float8, p_lng float8) returns jsonb
language sql security definer set search_path = '' as $$
  update private.near n set x_lat = round(p_lat::numeric, 5), x_lng = round(p_lng::numeric, 5), lat = round((round(p_lat / 0.0023) * 0.0023)::numeric, 5), lng = round((round(p_lng / 0.0025) * 0.0025)::numeric, 5), moved_at = now(), is_paused = false
    where id = p_id and user_id = auth.uid() and is_live and ends_at > now() returning jsonb_build_object('asks', (select count(*) from private.near_pals l where l.near_id = n.id and l.state = 'ask'), 'ends_at', n.ends_at) $$;
-- Về gần nhà: máy tự báo tạm ẩn. Nhà ở đâu thì máy chủ không biết.
create function public.near_pause(p_id uuid) returns void
language sql security definer set search_path = '' as $$ update private.near set is_paused = true, x_lat = null, x_lng = null, moved_at = now() where id = p_id and user_id = auth.uid() and is_live $$;
create function public.near_ask(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); n private.near;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into n from private.near where id = p_id;
  if n.id is null or n.user_id = v_me or not n.is_live or not private.near_sees(v_me, n) then raise exception 'Lượt chia sẻ đã tắt' using errcode = 'P0002'; end if;
  perform private.count_action('near-ask', 20, 3600);
  insert into private.near_pals (near_id, user_id, state) values (p_id, v_me, 'ask') on conflict do nothing; -- đã bị từ chối thì không xin lại được
end $$;
create function public.near_answer(p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.near_pals l set state = case when p_ok then 'yes' else 'no' end, at = now() from private.near n where n.id = l.near_id and n.user_id = auth.uid() and l.user_id = p_user;
  if not found then raise exception 'Không còn lời xin này' using errcode = 'P0002'; end if;
end $$;

revoke execute on function private.guard_spot(), private.drop_spot_photo(), private.near_exact(uuid, private.near), public.spot_people(), public.drop_spot(uuid), public.near_track(uuid, float8, float8), public.near_pause(uuid), public.near_ask(uuid), public.near_answer(uuid, boolean) from public, anon, authenticated;
grant execute on function public.spot_people() to anon, authenticated;
grant execute on function public.drop_spot(uuid), public.near_track(uuid, float8, float8), public.near_pause(uuid), public.near_ask(uuid), public.near_answer(uuid, boolean) to authenticated;
commit;
