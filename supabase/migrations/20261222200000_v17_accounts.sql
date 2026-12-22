-- Chợ Tốt Macao V17: đăng nhập bằng tên tài khoản, mã khôi phục, vai trò và quản trị.
-- Chạy SAU 20261222193000_v17_app.sql. Chỉ thêm, không xóa bảng, cột hay dữ liệu.
begin;

-- ---------------------------------------------------------------- 1. Tên đăng nhập
-- Nằm trong schema private nên API không đọc được. Mật khẩu do Supabase Auth giữ và kiểm tra, không lưu ở đây.
create table private.accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z][a-z0-9_]{2,19}$'),
  recovery_hash text,           -- SHA-256 của mã khôi phục ngẫu nhiên 100 bit; mã gốc chỉ hiện một lần cho chủ tài khoản
  created_at timestamptz not null default now()
);
create table private.throttle (key text primary key, hits int not null, resets_at timestamptz not null);
create table private.role_log (
  id bigint generated always as identity primary key,
  actor_id uuid, target_id uuid, old_role public.app_role not null, new_role public.app_role not null, created_at timestamptz not null default now()
);
create table private.app_secret (name text primary key, value text not null);
insert into private.app_secret values ('handle', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'));
alter table private.accounts enable row level security;
alter table private.throttle enable row level security;
alter table private.role_log enable row level security;
alter table private.app_secret enable row level security;
revoke all on private.accounts, private.throttle, private.role_log, private.app_secret from public, anon, authenticated;

-- Tên lấy từ app_metadata, phần chỉ máy chủ ghi được. Trùng tên thì cả lần tạo tài khoản bị hủy.
create function private.register_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_app_meta_data ->> 'username' is not null and not exists (select 1 from private.accounts where user_id = new.id) then
    insert into private.accounts (user_id, username) values (new.id, new.raw_app_meta_data ->> 'username');
  end if;
  return new;
end $$;
create trigger on_auth_user_username after insert or update of raw_app_meta_data on auth.users for each row execute function private.register_account();

-- Đổi tên đăng nhập thành địa chỉ nội bộ để hỏi Supabase Auth. Tên chưa có vẫn nhận một địa chỉ cùng dạng nên không dò được ai đã đăng ký.
-- Không bao giờ trả về email thật.
create function public.login_handle(p_username text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.email from private.accounts a join auth.users u on u.id = a.user_id where a.username = lower(btrim(p_username)) and u.email like '%@account.invalid'),
    'u' || left(encode(sha256(convert_to((select value from private.app_secret where name = 'handle') || lower(btrim(coalesce(p_username, ''))), 'UTF8')), 'hex'), 32) || '@account.invalid')
$$;

-- Các hàm chỉ Edge Function gọi được (khóa bí mật của máy chủ).
create function public.account_name_taken(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.accounts where username = p_username) $$;

create function public.account_set_recovery(p_user uuid, p_hash text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.accounts set recovery_hash = p_hash where user_id = p_user;
  if not found then raise exception 'Tài khoản không dùng tên đăng nhập' using errcode = 'P0002'; end if;
end $$;

-- Đúng tên và đúng mã thì trả về tài khoản và hủy mã ngay, nên mỗi mã chỉ dùng được một lần.
create function public.account_use_recovery(p_username text, p_hash text) returns uuid
language sql security definer set search_path = '' as $$
  update private.accounts set recovery_hash = null where username = p_username and recovery_hash = p_hash and p_hash is not null returning user_id
$$;

-- Đếm số lần thử trong một khoảng thời gian. Trả về false khi đã vượt mức.
create function public.account_throttle(p_key text, p_max int, p_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  delete from private.throttle where resets_at < now();
  insert into private.throttle as x (key, hits, resets_at) values (p_key, 1, now() + make_interval(secs => p_seconds))
    on conflict (key) do update set hits = x.hits + 1 returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Tên hiển thị ban đầu: tên nhập lúc đăng ký, hoặc tên Google/Facebook trả về. Chỉ chạy khi tạo tài khoản, nên tên đã sửa không bị ghi đè ở lần đăng nhập sau.
create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := left(btrim(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), new.raw_user_meta_data ->> 'name', '')), 60);
begin
  insert into public.profiles (id, display_name) values (new.id, case when v_name <> '' then v_name else 'Thành viên Macao' end) on conflict (id) do nothing;
  return new;
end $$;

-- ---------------------------------------------------------------- 2. Vai trò
create function private.role_of(p_user uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$ select coalesce(max(role), 'user') from public.user_roles where user_id = p_user $$;

create function private.is_merchant() returns boolean
language sql stable security definer set search_path = '' as $$ select private.role_of(auth.uid()) in ('merchant', 'admin') $$;

-- Tên, ảnh và vai trò thật, hiện cạnh bài và trong hồ sơ.
create or replace view public.public_authors as
  select p.id, p.display_name, p.avatar_url, p.is_public, coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role from public.profiles p;

create function public.my_account() returns table (username text, role public.app_role, has_recovery boolean)
language sql stable security definer set search_path = '' as $$
  select a.username, private.role_of(auth.uid()), a.recovery_hash is not null from (select auth.uid() as id) me left join private.accounts a on a.user_id = me.id where me.id is not null
$$;

-- Mở cửa hàng là quyền của thương gia.
create policy "only merchants open stores" on public.stores as restrictive for insert to authenticated with check (private.is_merchant());

-- ---------------------------------------------------------------- 3. Quản trị. Hàm nào cũng tự kiểm tra quyền trong database.
create function public.set_user_role(p_user uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old public.app_role;
begin
  perform pg_advisory_xact_lock(hashtext('set_user_role')); -- hai quản trị viên hạ quyền nhau cùng lúc thì chỉ một người thành công
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Không tự đổi vai trò của mình' using errcode = '42501'; end if;
  if p_role is null or not exists (select 1 from public.profiles where id = p_user) then raise exception 'Không tìm thấy thành viên' using errcode = 'P0002'; end if;
  v_old := private.role_of(p_user);
  if v_old = p_role then return; end if;
  delete from public.user_roles where user_id = p_user;
  if p_role <> 'user' then insert into public.user_roles (user_id, role) values (p_user, p_role); end if;
  insert into private.role_log (actor_id, target_id, old_role, new_role) values (auth.uid(), p_user, v_old, p_role);
end $$;

create function public.admin_members(p_query text default '') returns table (id uuid, display_name text, username text, role public.app_role, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query select p.id, p.display_name, a.username, private.role_of(p.id), p.created_at from public.profiles p left join private.accounts a on a.user_id = p.id
    where strpos(private.fold(p.display_name), private.fold(btrim(p_query))) > 0 or strpos(a.username, lower(btrim(p_query))) > 0
    order by private.role_of(p.id) desc, p.created_at desc limit 50;
end $$;

create function public.admin_reports(p_open boolean default true) returns table (id uuid, target_type text, target_id uuid, reason text, details text, status text, created_at timestamptz,
  reporter_name text, owner_id uuid, owner_name text, content text, is_hidden boolean, post_id uuid, listing_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query
    select r.id, r.target_type::text, r.target_id, r.reason::text, r.details, r.status::text, r.created_at, w.display_name, x.owner_id, o.display_name, left(x.content, 200), x.is_hidden, x.post_id, x.listing_id
    from public.reports r
    left join public.profiles w on w.id = r.reporter_id
    left join lateral (
      select l.owner_id, l.title as content, l.is_hidden, null::uuid as post_id, l.id as listing_id from public.listings l where r.target_type = 'listing' and l.id = r.target_id
      union all select p.author_id, p.content, p.status = 'hidden', p.id, p.listing_id from public.posts p where r.target_type = 'post' and p.id = r.target_id
      union all select c.author_id, c.content, c.status = 'hidden', c.post_id, cp.listing_id from public.post_comments c join public.posts cp on cp.id = c.post_id where r.target_type = 'comment' and c.id = r.target_id
      union all select f.id, f.display_name, null, null, null from public.profiles f where r.target_type = 'profile' and f.id = r.target_id
    ) x on true
    left join public.profiles o on o.id = x.owner_id
    where (r.status in ('open', 'reviewing')) = p_open order by r.created_at desc limit 100;
end $$;

-- ---------------------------------------------------------------- 4. Ai gọi được hàm nào
revoke execute on function private.register_account(), private.role_of(uuid), private.is_merchant() from public, anon, authenticated;
grant execute on function private.is_merchant() to authenticated;
revoke execute on function public.login_handle(text), public.account_name_taken(text), public.account_set_recovery(uuid, text), public.account_use_recovery(text, text), public.account_throttle(text, int, int),
  public.my_account(), public.set_user_role(uuid, public.app_role), public.admin_members(text), public.admin_reports(boolean) from public, anon, authenticated;
grant execute on function public.login_handle(text) to anon, authenticated;
grant execute on function public.account_name_taken(text), public.account_set_recovery(uuid, text), public.account_use_recovery(text, text), public.account_throttle(text, int, int) to service_role;
grant execute on function public.my_account(), public.set_user_role(uuid, public.app_role), public.admin_members(text), public.admin_reports(boolean) to authenticated;

commit;
