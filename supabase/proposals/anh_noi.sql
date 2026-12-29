-- Ảnh bà con gửi cho một nơi trong danh mục (js/data/dia-diem.js). Quản trị viên duyệt rồi mới hiện, mỗi nơi một tấm.
-- Chạy sau ban_do_viet.sql. Thêm một bảng và năm hàm, không sửa gì có sẵn. Tệp ảnh nằm ở kho listing-images, thư mục của người gửi.
begin;
-- place_id là chữ vì nơi trong danh mục nằm ở js/data, không ở bảng places.
create table public.place_shots (id uuid primary key, place_id text not null check (place_id ~ '^[A-Za-z0-9-]{2,80}$'), place_name text not null default '' check (char_length(place_name) <= 120),
  user_id uuid not null references public.profiles (id) on delete cascade, path text not null check (path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'),
  is_shown boolean not null default false, created_at timestamptz not null default now());
create unique index place_shots_shown_idx on public.place_shots (place_id) where is_shown;
create index place_shots_user_idx on public.place_shots (user_id);
alter table public.place_shots enable row level security;
revoke all on public.place_shots from anon, authenticated;

create function public.add_shot(p_id uuid, p_place text, p_name text, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> v_me::text then raise exception 'Ảnh không phải của bạn' using errcode = '42501'; end if;
  if exists (select 1 from public.place_shots where id = p_id) then return; end if; -- gửi lại sau khi mất mạng
  perform private.count_action('shot', 10, 86400);
  insert into public.place_shots (id, place_id, place_name, user_id, path) values (p_id, p_place, left(btrim(coalesce(p_name, '')), 120), v_me, p_path);
end $$;
-- Ảnh đang hiện, ai cũng xem được; không kèm tên người gửi.
create function public.shots() returns table (place_id text, path text)
language sql stable security definer set search_path = '' as $$
  select s.place_id, s.path from public.place_shots s where s.is_shown limit 1000 $$;
create function public.admin_shots() returns table (id uuid, place_id text, place_name text, path text, display_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query select s.id, s.place_id, s.place_name, s.path, f.display_name, s.created_at from public.place_shots s join public.profiles f on f.id = s.user_id where not s.is_shown order by s.created_at limit 100;
end $$;
create function public.show_shot(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_place text;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select s.place_id into v_place from public.place_shots s where s.id = p_id for update;
  if v_place is null then raise exception 'Không còn ảnh này' using errcode = 'P0002'; end if;
  delete from public.place_shots where place_id = v_place and is_shown and id <> p_id; -- tấm mới thay tấm cũ
  update public.place_shots set is_shown = true where id = p_id;
end $$;
create function public.drop_shot(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin delete from public.place_shots where id = p_id and (user_id = auth.uid() or private.is_admin()); if not found then raise exception 'Không còn ảnh này' using errcode = 'P0002'; end if; end $$;

revoke execute on function public.add_shot(uuid, text, text, text), public.shots(), public.admin_shots(), public.show_shot(uuid), public.drop_shot(uuid) from public, anon, authenticated;
grant execute on function public.shots() to anon, authenticated;
grant execute on function public.add_shot(uuid, text, text, text), public.admin_shots(), public.show_shot(uuid), public.drop_shot(uuid) to authenticated;
commit;
