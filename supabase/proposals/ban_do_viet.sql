-- Bản đồ người Việt: thêm loại nơi, ảnh mặt tiền, hỏi thêm người gửi, lời mách của bà con, nhắc kiểm tra lại. Chạy sau doi_meo.sql.
-- Vẫn như cũ: thành viên chỉ đề xuất, quản trị viên duyệt thì mới hiện. Các hàm cũ (suggest_place, admin_places, review_place) giữ nguyên cho web bản cũ.
begin;
alter table public.places drop constraint places_kind_check, drop constraint places_address_check;
alter table public.places add constraint places_kind_check check (kind in ('quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong', 'rau-thit', 'do-san', 'lam-dep', 'sua-chua', 'gui-do')),
  add constraint places_address_check check (char_length(address) <= 200),
  add column photo text not null default '' check (photo = '' or photo ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'),
  add column ask text not null default '' check (char_length(ask) <= 300), -- câu hỏi thêm đang chờ người gửi: chữ của quản trị viên, hoặc mã photo/address do Thổ địa tự hỏi
  add column seen_at timestamptz; -- lần cuối quản trị viên xác nhận nơi này vẫn còn
grant select (photo, decided_at, seen_at) on public.places to anon, authenticated;

-- Lời mách. place_id là chữ vì nơi có sẵn trong ứng dụng (js/data) không nằm ở bảng places.
create table public.place_tips (id uuid primary key default gen_random_uuid(), place_id text not null check (place_id ~ '^[A-Za-z0-9-]{2,80}$'), place_name text not null default '' check (char_length(place_name) <= 120),
  user_id uuid not null references public.profiles (id) on delete cascade, body text not null check (char_length(btrim(body)) between 3 and 200), is_shown boolean not null default false, created_at timestamptz not null default now());
create index place_tips_place_idx on public.place_tips (place_id) where is_shown;
create index place_tips_user_idx on public.place_tips (user_id);
alter table public.place_tips enable row level security;
revoke all on public.place_tips from anon, authenticated;

create function public.suggest_spot(p_id uuid, p_data jsonb) returns void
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
create function public.my_spots() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.photo, p.ask, p.status, p.reply, p.created_at from public.places p where p.submitted_by = auth.uid() order by p.created_at desc limit 50) x $$;
create function public.admin_spots() returns jsonb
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
-- p_result: approved, checked, rejected (chờ duyệt hoặc đang hiện), ask (hỏi thêm, vẫn chờ), seen (vừa kiểm tra lại, vẫn còn), hide, show. p_data: phần quản trị viên sửa.
create function public.review_spot(p_id uuid, p_result text, p_reply text default '', p_data jsonb default null) returns void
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

create function public.add_tip(p_id uuid, p_place text, p_name text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if exists (select 1 from public.place_tips where id = p_id) then return; end if;
  perform private.count_action('tip', 10, 86400);
  insert into public.place_tips (id, place_id, place_name, user_id, body) values (p_id, p_place, left(btrim(coalesce(p_name, '')), 120), auth.uid(), btrim(p_body));
end $$;
create function public.tips_of(p_place text) returns table (id uuid, body text, display_name text, created_at timestamptz, is_mine boolean)
language sql stable security definer set search_path = '' as $$
  select i.id, i.body, f.display_name, i.created_at, i.user_id = auth.uid() from public.place_tips i join public.profiles f on f.id = i.user_id
    where i.place_id = p_place and i.is_shown and (auth.uid() is null or not private.is_blocked(auth.uid(), i.user_id)) order by i.created_at desc limit 20 $$;
create function public.drop_tip(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin delete from public.place_tips where id = p_id and (user_id = auth.uid() or private.is_admin()); if not found then raise exception 'Không còn lời mách này' using errcode = 'P0002'; end if; end $$;
create function public.show_tip(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  update public.place_tips set is_shown = true where id = p_id; if not found then raise exception 'Không còn lời mách này' using errcode = 'P0002'; end if;
end $$;

create or replace function private.office_more() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', (select jsonb_object_agg(desk, jsonb_build_object('on', is_on, 'every', every)) from private.cats),
    'press', (select count(*) from private.press_log where post_id is not null and at >= date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'), 'press_at', (select max(at) from private.press_log where post_id is not null))
  || jsonb_build_object('spots', x.a, 'tips', x.b, 'old', x.c, 'land', x.a + x.b) from (select (select count(*) from public.places where status = 'pending') a, (select count(*) from public.place_tips where not is_shown) b,
    (select count(*) from public.places where status = 'approved' and not is_hidden and coalesce(seen_at, checked_at, decided_at) < now() - interval '90 days') c) x $$;

revoke execute on function public.suggest_spot(uuid, jsonb), public.my_spots(), public.admin_spots(), public.review_spot(uuid, text, text, jsonb), public.add_tip(uuid, text, text, text), public.tips_of(text), public.drop_tip(uuid), public.show_tip(uuid) from public, anon, authenticated;
grant execute on function public.tips_of(text) to anon, authenticated;
grant execute on function public.suggest_spot(uuid, jsonb), public.my_spots(), public.admin_spots(), public.review_spot(uuid, text, text, jsonb), public.add_tip(uuid, text, text, text), public.drop_tip(uuid), public.show_tip(uuid) to authenticated;
commit;
