-- Hoàn tác ban_do_dong.sql. Chỗ thuộc loại mới đổi thành "Dịch vụ"; chỗ làm tại nhà bị ẩn; mọi lượt "Đi theo mình" đang chạy bị xóa.
begin;
delete from private.near where is_live or is_pick;
drop trigger guard_spot on public.places; drop trigger spot_gone on public.places;
alter table public.places drop constraint places_home_check, drop constraint places_other_check, drop constraint places_kind_check;
update public.places set is_hidden = true where is_home;
update public.places set kind = 'dich-vu' where kind in ('nha-lam', 'banh-co', 've-bay', 've-xe', 'sim', 'giay-to', 'chuyen-tien', 'sua-do', 'cho-do', 'trong-tre', 'day-hoc', 'cong-vien', 'the-thao', 'tam-linh', 'y-te', 'khac');
create or replace function public.suggest_spot(p_id uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v public.places := jsonb_populate_record(null::public.places, p_data); v_ask text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v.photo := coalesce(v.photo, ''); v.address := btrim(coalesce(v.address, '')); v.about := btrim(coalesce(v.about, '')); v.name := btrim(v.name);
  if v.photo <> '' and split_part(v.photo, '/', 1) <> v_me::text then raise exception 'Ảnh không phải của bạn' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('place:' || v_me::text));
  if exists (select 1 from public.places where id = p_id) then -- trả lời câu hỏi thêm: chỉ khi còn chờ duyệt
    update public.places set name = v.name, kind = v.kind, about = v.about, area = v.area, address = v.address, latitude = v.latitude, longitude = v.longitude, photo = case when v.photo = '' then photo else v.photo end, ask = ''
      where id = p_id and submitted_by = v_me and status = 'pending';
    return;
  end if;
  if (select count(*) from public.places where submitted_by = v_me and status = 'pending') >= 5 then raise exception 'Còn nhiều đề xuất đang chờ' using errcode = 'CB005'; end if;
  perform private.count_action('place', 5, 86400);
  v_ask := case when not public.cat_on('land') then '' when v.photo = '' then 'photo' when v.address = '' then 'address' else '' end;
  insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, photo, ask) values (p_id, v_me, v.name, v.kind, v.about, v.area, v.address, v.latitude, v.longitude, v.photo, v_ask);
end $$;
create or replace function public.my_spots() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.photo, p.ask, p.status, p.reply, p.created_at from public.places p where p.submitted_by = auth.uid() order by p.created_at desc limit 50) x $$;
create or replace function public.admin_spots() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'places', coalesce((select jsonb_agg(to_jsonb(x) order by x.status desc, x.created_at) from (select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.photo, p.ask, p.status, p.is_hidden, p.checked_at, p.created_at, p.submitted_by as user_id, f.display_name,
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
    v := jsonb_populate_record(v, p_data - 'id' - 'submitted_by' - 'status' - 'checked_at' - 'decided_at' - 'is_hidden' - 'created_at' - 'photo' - 'reply' - 'ask' - 'seen_at');
    update public.places set name = btrim(v.name), kind = v.kind, about = btrim(v.about), area = v.area, address = btrim(v.address), latitude = v.latitude, longitude = v.longitude where id = p_id;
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
create or replace function private.near_sees(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (n.is_all or exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id)))) $$;
create or replace function public.near_put(p jsonb) returns uuid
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
create or replace function public.near_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select n.id, n.user_id, f.display_name, f.avatar_url, n.mood, n.body, n.lat, n.lng, n.spot, n.is_all, n.created_at, n.ends_at, n.user_id = auth.uid() as is_mine, case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id where private.near_sees(auth.uid(), n) order by n.created_at desc limit 200) x $$;
create or replace function public.near_move(p_id uuid, p_lat float8, p_lng float8) returns void
language sql security definer set search_path = '' as $$ update private.near set lat = round((round(p_lat / 0.0023) * 0.0023)::numeric, 5), lng = round((round(p_lng / 0.0025) * 0.0025)::numeric, 5), spot = '' where id = p_id and user_id = auth.uid() and ends_at > now() $$;
drop function private.guard_spot(), private.drop_spot_photo(), private.near_exact(uuid, private.near), public.spot_people(), public.drop_spot(uuid), public.near_track(uuid, float8, float8), public.near_pause(uuid), public.near_ask(uuid), public.near_answer(uuid, boolean);
drop table private.near_pals;
alter table private.near drop column is_live, drop column is_open, drop column is_pick, drop column is_paused, drop column x_lat, drop column x_lng, drop column moved_at;
alter table public.places drop column kind_text, drop column price, drop column hours, drop column owner_id, drop column is_home;
alter table public.places add constraint places_kind_check check (kind in ('quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong', 'rau-thit', 'do-san', 'lam-dep', 'sua-chua', 'gui-do'));
commit;
