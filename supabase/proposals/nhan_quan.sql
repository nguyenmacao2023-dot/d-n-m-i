-- "Nhận quán": một nơi đã có trên bản đồ người Việt (bảng places, do bà con mách) nhưng chưa có chủ trên web.
-- Chủ quán bấm "Đây là quán của tôi" → đăng nhập → gửi yêu cầu kèm số điện thoại của quán → quản trị viên gọi số đó, đối chiếu rồi mới duyệt.
--   1. KHÔNG tự động gắn: yêu cầu nằm ở hàng chờ, chỉ quản trị viên duyệt hoặc từ chối.
--   2. Duyệt xong: nơi đó được gắn với cửa hàng của người nhận (cửa hàng họ chọn lúc gửi, hoặc cửa hàng đầu tiên của họ; chưa mở thì gắn ngay khi họ mở).
--      Người nhận đang là thành viên thường thì được lên thương gia, như duyệt đơn xin làm thương gia, để mở được cửa hàng.
--   3. Số điện thoại và lời nhắn chỉ quản trị viên thấy. Công khai chỉ biết: nơi này đã có chủ nhận hay chưa, và cửa hàng nào.
--   4. Bảng nằm ở schema private, bật RLS, không cấp quyền cho ai; mọi việc đi qua hàm SECURITY DEFINER có kiểm quyền.
--   5. Mỗi tài khoản gửi tối đa 3 yêu cầu một ngày (account_throttle), mỗi nơi một yêu cầu đang chờ cho mỗi người.
-- Nơi người làm nghề tự đưa lên (places.owner_id đã có) thì đã có chủ, không nhận được nữa.
-- Chạy sau ban_do_dong.sql và merchant_pages.sql. Chưa áp dụng ở đâu. Hoàn tác: nhan_quan_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Bật giao diện: nhanQuan trong js/core/config.js.
begin;

create table private.place_claims (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  store_id uuid references public.stores (id) on delete set null, -- cửa hàng người gửi chọn; trống thì lấy cửa hàng đầu tiên của họ
  phone text not null check (phone ~ '^\+?[0-9]{8,15}$'), -- số của quán, để quản trị viên gọi đối chiếu
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reply text not null default '' check (char_length(reply) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null);
create unique index place_claims_one_owner on private.place_claims (place_id) where status = 'approved'; -- mỗi nơi một chủ
create unique index place_claims_one_wait on private.place_claims (place_id, user_id) where status = 'pending';
create index place_claims_user on private.place_claims (user_id);
create index place_claims_store on private.place_claims (store_id) where store_id is not null;
create index place_claims_decider on private.place_claims (decided_by) where decided_by is not null;
create index place_claims_wait on private.place_claims (created_at) where status = 'pending';
alter table private.place_claims enable row level security;
revoke all on private.place_claims from public, anon, authenticated;

-- Cửa hàng đang gắn với một yêu cầu đã duyệt: cửa hàng đã chọn, không thì cửa hàng đầu tiên chưa bị ẩn của người đó.
create function private.claim_store(p_user uuid, p_store uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.id from public.stores s where s.id = p_store and s.owner_id = p_user and not s.is_hidden),
    (select s.id from public.stores s where s.owner_id = p_user and not s.is_hidden order by s.created_at, s.id limit 1))
$$;

-- Ai cũng hỏi được: nơi này đã có chủ nhận chưa, cửa hàng nào; người đang đăng nhập biết thêm yêu cầu gần nhất của chính mình.
create function public.claim_state(p_place uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'claimed', exists (select 1 from private.place_claims c where c.place_id = p_place and c.status = 'approved') or exists (select 1 from public.places p where p.id = p_place and p.owner_id is not null),
    'store_id', (select private.claim_store(c.user_id, c.store_id) from private.place_claims c where c.place_id = p_place and c.status = 'approved'),
    'mine', (select jsonb_build_object('status', c.status, 'reply', c.reply, 'created_at', c.created_at) from private.place_claims c
      where c.place_id = p_place and c.user_id = auth.uid() order by c.created_at desc limit 1))
$$;

-- Gửi yêu cầu. p_store: cửa hàng của chính người gửi muốn gắn (không bắt buộc).
create function public.claim_place(p_place uuid, p_phone text, p_note text default '', p_store uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s.()\-]', '', 'g'); v_note text := btrim(coalesce(p_note, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if v_phone !~ '^\+?[0-9]{8,15}$' or char_length(v_note) > 300 then raise exception 'Số điện thoại hoặc lời nhắn không hợp lệ' using errcode = '22023'; end if;
  if not exists (select 1 from public.places p where p.id = p_place and p.status = 'approved' and not p.is_hidden) then raise exception 'Không còn nơi này' using errcode = 'P0002'; end if;
  if exists (select 1 from public.places p where p.id = p_place and p.owner_id is not null) or exists (select 1 from private.place_claims c where c.place_id = p_place and c.status = 'approved')
  then raise exception 'Nơi này đã có chủ nhận' using errcode = 'CB031'; end if;
  if p_store is not null and not exists (select 1 from public.stores s where s.id = p_store and s.owner_id = v_me) then raise exception 'Chỉ gắn được cửa hàng của bạn' using errcode = '42501'; end if;
  if exists (select 1 from private.place_claims c where c.place_id = p_place and c.user_id = v_me and c.status = 'pending') then raise exception 'Bạn đã gửi yêu cầu cho nơi này' using errcode = '23505'; end if;
  if not public.account_throttle('claim:' || v_me::text, 3, 86400) then raise exception 'Gửi quá nhiều yêu cầu' using errcode = 'PT429'; end if;
  insert into private.place_claims (place_id, user_id, store_id, phone, note) values (p_place, v_me, p_store, v_phone, v_note);
end $$;

-- Người gửi rút yêu cầu còn đang chờ.
create function public.drop_claim(p_place uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.place_claims where place_id = p_place and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Không còn yêu cầu đang chờ' using errcode = 'P0002'; end if;
end $$;

-- Quản trị viên: các yêu cầu đang chờ, kèm số điện thoại để gọi đối chiếu.
create function public.admin_claims() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from (
    select c.id, c.place_id, p.name as place_name, p.kind, p.area, p.address, c.user_id, f.display_name, c.phone, c.note, c.created_at,
      private.claim_store(c.user_id, c.store_id) as store_id, (select s.name from public.stores s where s.id = private.claim_store(c.user_id, c.store_id)) as store_name,
      (select count(*) from private.place_claims o where o.place_id = c.place_id and o.status = 'pending') as same
    from private.place_claims c join public.places p on p.id = c.place_id left join public.profiles f on f.id = c.user_id
    where c.status = 'pending' order by c.created_at limit 200) x);
end $$;

-- Duyệt hoặc từ chối. Duyệt một yêu cầu thì các yêu cầu khác đang chờ của cùng nơi bị từ chối.
create function public.review_claim(p_id uuid, p_approve boolean, p_reply text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v private.place_claims;
begin
  perform pg_advisory_xact_lock(hashtext('set_user_role')); -- cùng khóa với set_user_role, như duyệt đơn xin làm thương gia
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'Thiếu quyết định' using errcode = '22023'; end if;
  select * into v from private.place_claims where id = p_id and status = 'pending' for update;
  if not found then raise exception 'Yêu cầu không còn chờ duyệt' using errcode = 'P0002'; end if;
  if not p_approve then
    update private.place_claims set status = 'rejected', reply = left(btrim(coalesce(p_reply, '')), 300), decided_at = now(), decided_by = auth.uid() where id = p_id;
    return;
  end if;
  if exists (select 1 from public.places p where p.id = v.place_id and p.owner_id is not null) or exists (select 1 from private.place_claims c where c.place_id = v.place_id and c.status = 'approved')
  then raise exception 'Nơi này đã có chủ nhận' using errcode = 'CB031'; end if;
  if v.user_id <> auth.uid() and private.role_of(v.user_id) = 'user' then perform public.set_user_role(v.user_id, 'merchant'); end if;
  update private.place_claims set status = 'approved', reply = '', store_id = private.claim_store(v.user_id, v.store_id), decided_at = now(), decided_by = auth.uid() where id = p_id;
  update private.place_claims set status = 'rejected', reply = '', decided_at = now(), decided_by = auth.uid() where place_id = v.place_id and status = 'pending';
end $$;

revoke execute on function private.claim_store(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.claim_state(uuid), public.claim_place(uuid, text, text, uuid), public.drop_claim(uuid), public.admin_claims(), public.review_claim(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.claim_state(uuid) to anon, authenticated;
grant execute on function public.claim_place(uuid, text, text, uuid), public.drop_claim(uuid), public.admin_claims(), public.review_claim(uuid, boolean, text) to authenticated;
commit;
