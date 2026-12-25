-- Đăng nhanh không cần tài khoản: tin nằm chờ, chỉ quản trị viên đọc được và đăng lên.
-- Đủ bộ gồm bảy tệp, chạy theo thứ tự: quick_posts, shots, source, draft, phone, split, limit. Hoàn tác cả bộ: quick_posts_rollback.sql
create table public.quick_posts (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 10 and 3000),
  phone text not null check (phone ~ '^\+?[0-9 ]{8,20}$'),
  images text[] not null default '{}'
    check (cardinality(images) <= 3 and octet_length(array_to_string(images, '')) <= 1200000),
  created_at timestamptz not null default now()
);
-- Không cấp quyền nào trên bảng: mọi việc đi qua ba hàm dưới đây.
alter table public.quick_posts enable row level security;
revoke all on public.quick_posts from anon, authenticated;

create function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(btrim(p_phone), '[ .-]', '', 'g');
begin
  -- Chặn spam: khóa để các lượt gửi cùng lúc không vượt được giới hạn.
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  if (select count(*) from public.quick_posts) >= 100
     or (select count(*) from public.quick_posts q where q.phone = v_phone and q.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;
  if exists (select 1 from unnest(p_images) i where i is null or i !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ảnh không hợp lệ' using errcode = '22P02';
  end if;
  insert into public.quick_posts (body, phone, images) values (btrim(p_body), v_phone, coalesce(p_images, '{}'));
end $$;

create function public.admin_quick_posts() returns setof public.quick_posts
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query select * from public.quick_posts order by created_at limit 100;
end $$;

create function public.delete_quick_post(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  delete from public.quick_posts where id = p_id;
end $$;

revoke execute on function public.submit_quick_post(text, text, text[]), public.admin_quick_posts(), public.delete_quick_post(uuid) from public, anon;
grant execute on function public.submit_quick_post(text, text, text[]) to anon, authenticated;
grant execute on function public.admin_quick_posts(), public.delete_quick_post(uuid) to authenticated;
