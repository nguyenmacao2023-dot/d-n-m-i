-- Chợ Tốt Macao V17: thành viên xin làm thương gia, quản trị viên duyệt.
-- Chạy SAU 20261222235000_v17_stores.sql. Không xóa bảng, cột hay dữ liệu. Vai trò vẫn chỉ đổi được qua set_user_role.
begin;

alter type public.notification_type add value if not exists 'merchant_request';
alter type public.notification_type add value if not exists 'merchant_approved';
alter type public.notification_type add value if not exists 'merchant_rejected';

-- Mỗi người một đơn. id đổi ở mỗi lần gửi, để quản trị viên không duyệt nhầm nội dung mình chưa đọc.
create table public.merchant_requests (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  shop_name text not null check (char_length(btrim(shop_name)) between 2 and 80),
  about text not null check (char_length(btrim(about)) between 10 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reply text not null default '' check (char_length(reply) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index merchant_requests_pending_idx on public.merchant_requests (created_at) where status = 'pending';
alter table public.merchant_requests enable row level security;
revoke all on public.merchant_requests from anon, authenticated;
grant select, delete on public.merchant_requests to authenticated;
create policy "read own merchant request" on public.merchant_requests for select to authenticated using (user_id = (select auth.uid()));
create policy "withdraw own merchant request" on public.merchant_requests for delete to authenticated using (user_id = (select auth.uid()) and status = 'pending');

-- Báo cho mọi quản trị viên khi có đơn, gỡ thông báo đó khi đơn đã xong, rồi báo kết quả cho người xin.
create function private.on_merchant_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.id = old.id and new.status = old.status then return null; end if;
  delete from public.notifications where actor_id = coalesce(new.user_id, old.user_id) and type = 'merchant_request';
  if tg_op = 'DELETE' then return null; end if;
  delete from public.notifications where recipient_id = new.user_id and type in ('merchant_approved', 'merchant_rejected');
  if new.status = 'pending' then
    insert into public.notifications (recipient_id, actor_id, type) select r.user_id, new.user_id, 'merchant_request' from public.user_roles r where r.role = 'admin' and r.user_id <> new.user_id;
  elsif auth.uid() is not null then
    insert into public.notifications (recipient_id, actor_id, type) values (new.user_id, auth.uid(), ('merchant_' || new.status)::public.notification_type);
  end if;
  return null;
end $$;
create trigger on_merchant_request after insert or update or delete on public.merchant_requests for each row execute function private.on_merchant_request();

-- Trả về false khi không cần gửi: đã là thương gia, hoặc đang có đơn khác chờ duyệt. Gửi lại y hệt sau khi mất mạng thì vẫn là một đơn.
create function public.request_merchant(p_shop text, p_about text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if private.role_of(v_me) <> 'user' then return false; end if;
  if exists (select 1 from public.merchant_requests where user_id = v_me and status = 'pending') then
    return exists (select 1 from public.merchant_requests where user_id = v_me and status = 'pending' and shop_name = btrim(p_shop) and about = btrim(p_about));
  end if;
  perform private.count_action('merchant', 5, 86400);
  insert into public.merchant_requests as m (user_id, shop_name, about) values (v_me, btrim(p_shop), btrim(p_about))
    on conflict (user_id) do update set id = gen_random_uuid(), shop_name = excluded.shop_name, about = excluded.about, status = 'pending', reply = '', created_at = now(), decided_at = null
      where m.status <> 'pending';
  return found;
end $$;

create function public.admin_merchant_requests() returns table (id uuid, user_id uuid, display_name text, username text, joined_at timestamptz, shop_name text, about text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query select m.id, m.user_id, p.display_name, a.username, p.created_at, m.shop_name, m.about, m.created_at
    from public.merchant_requests m join public.profiles p on p.id = m.user_id left join private.accounts a on a.user_id = m.user_id
    where m.status = 'pending' and private.role_of(m.user_id) = 'user' order by m.created_at limit 100;
end $$;

create function public.review_merchant_request(p_id uuid, p_approve boolean, p_reply text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  perform pg_advisory_xact_lock(hashtext('set_user_role')); -- cùng khóa với set_user_role, để hai quản trị viên không duyệt chéo nhau
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'Thiếu quyết định' using errcode = '22023'; end if;
  select m.user_id into v_user from public.merchant_requests m where m.id = p_id and m.status = 'pending' for update;
  if not found then raise exception 'Đơn không còn chờ duyệt' using errcode = 'P0002'; end if;
  if p_approve and private.role_of(v_user) = 'user' then perform public.set_user_role(v_user, 'merchant'); end if;
  update public.merchant_requests set status = case when p_approve then 'approved' else 'rejected' end, reply = case when p_approve then '' else btrim(coalesce(p_reply, '')) end, decided_at = now()
    where id = p_id and status = 'pending';
end $$;

-- Như cũ, thêm một dòng: cấp vai trò ngoài trang đơn thì đơn đang chờ coi như đã duyệt.
create or replace function public.set_user_role(p_user uuid, p_role public.app_role) returns void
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
  if p_role <> 'user' then update public.merchant_requests set status = 'approved', decided_at = now() where user_id = p_user and status = 'pending'; end if;
end $$;

revoke execute on function private.on_merchant_request(), public.request_merchant(text, text), public.admin_merchant_requests(), public.review_merchant_request(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.request_merchant(text, text), public.admin_merchant_requests(), public.review_merchant_request(uuid, boolean, text) to authenticated;

commit;
