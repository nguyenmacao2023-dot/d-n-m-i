-- "Biên bản nhận phòng bằng ảnh", MỨC 2: hai bên (chủ nhà và người thuê) cùng xác nhận ngay trên web, mỗi bên đọc bằng tiếng của mình.
-- Mức 1 (cờ bienBanPhong) chạy hoàn toàn trên máy người dùng và KHÔNG cần tệp này. Tệp này dành cho cờ bienBanChung; giao diện mức 2 chưa viết.
--   1. Ba bảng ở schema private: biên bản (room_records), hạng mục của từng đợt nhận/trả (room_record_items), xác nhận của hai bên (room_record_confirms).
--      Bật RLS, không cấp quyền cho ai; mọi việc đi qua hàm SECURITY DEFINER có kiểm quyền. CHỈ hai bên của một biên bản đọc được nó; quản trị viên cũng không.
--   2. Ảnh nằm trong bucket riêng tư 'room-records', thư mục là mã biên bản; chỉ hai bên tải lên, đọc được. Không có đường dẫn công khai.
--   3. Mời bên kia bằng MÃ MỜI: dùng một lần, hết hạn sau 72 giờ, database chỉ giữ bản băm của mã. Người lập tạo mã mới thì mã cũ mất hiệu lực. Mỗi tài khoản thử mã tối đa 10 lần một giờ.
--   4. Mỗi đợt (in: nhận phòng, out: trả phòng) hai bên bấm xác nhận riêng. Ai sửa nội dung của đợt khi chưa đủ hai xác nhận thì các xác nhận của đợt đó bị xóa, phải xác nhận lại.
--      Đủ hai xác nhận thì đợt đó KHÓA: hạng mục, ảnh, xác nhận của đợt và (với đợt nhận) phần đầu biên bản không sửa, không xóa được nữa, kể cả bằng hàm khác (có trigger chặn).
--   5. Giới hạn: mỗi người lập 5 biên bản một ngày, giữ tối đa 20 biên bản; mỗi đợt 24 hạng mục; mỗi biên bản 120 tệp ảnh; ghi hạng mục 300 lượt một giờ (account_throttle).
--   6. Người lập xóa được biên bản khi đợt nhận chưa khóa. Đã khóa thì chỉ mất khi người lập xóa tài khoản (bên kia nên giữ ảnh xuất ra). Bên được mời xóa tài khoản thì biên bản còn, chỗ của họ trống.
-- Đây là bằng chứng để hai bên nói chuyện, KHÔNG phải hợp đồng có công chứng; giao diện phải ghi rõ.
-- Chưa áp dụng ở đâu. Hoàn tác: bien_ban_phong_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Bật giao diện: bienBanChung trong js/core/config.js (sau khi viết giao diện mức 2).
begin;

create table private.room_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade, -- người lập
  peer_id uuid references public.profiles (id) on delete set null, -- bên kia, có sau khi dùng mã mời
  owner_role text not null check (owner_role in ('landlord', 'tenant')), -- người lập là chủ nhà hay người thuê; bên kia là vai còn lại
  room text not null check (char_length(room) between 1 and 60),
  check_in date not null,
  check_out date,
  landlord_name text not null default '' check (char_length(landlord_name) <= 40),
  tenant_name text not null default '' check (char_length(tenant_name) <= 40),
  deposit numeric(14, 2) check (deposit > 0),
  currency text not null default 'MOP' check (currency in ('MOP', 'HKD', 'CNY', 'VND', 'USD')),
  invite_hash text, -- sha256 của mã mời; trống khi chưa mời hoặc mã đã dùng
  invite_expires timestamptz,
  locked_in_at timestamptz, -- lúc đủ hai xác nhận của đợt nhận phòng
  locked_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (peer_id is null or peer_id <> owner_id));
create index room_records_owner on private.room_records (owner_id);
create index room_records_peer on private.room_records (peer_id) where peer_id is not null;
create unique index room_records_invite on private.room_records (invite_hash) where invite_hash is not null;

create table private.room_record_items (
  record_id uuid not null references private.room_records (id) on delete cascade,
  phase text not null check (phase in ('in', 'out')),
  slot text not null check (slot ~ '^[a-z0-9-]{1,40}$'), -- mã hạng mục: cua, giuong... hoặc rieng-<mã> cho hạng mục tự thêm
  name text not null default '' check (char_length(name) <= 40), -- tên hạng mục tự thêm; hạng mục gợi ý để trống, giao diện tự dịch
  state text not null default '' check (state in ('', 'ok', 'issue')),
  note text not null default '' check (char_length(note) <= 120),
  photo text, -- tên tệp trong bucket room-records: <mã biên bản>/<tên>.jpg
  taken_at timestamptz, -- giờ máy chủ lúc ảnh được gắn vào biên bản
  saved_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (record_id, phase, slot),
  check (photo is null or photo ~ ('^' || record_id::text || '/[A-Za-z0-9_-]{1,40}\.jpg$')));
create unique index room_record_items_photo on private.room_record_items (photo) where photo is not null; -- một tệp chỉ thuộc một hạng mục
create index room_record_items_saver on private.room_record_items (saved_by) where saved_by is not null;

create table private.room_record_confirms (
  record_id uuid not null references private.room_records (id) on delete cascade,
  phase text not null check (phase in ('in', 'out')),
  user_id uuid not null references public.profiles (id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (record_id, phase, user_id));
create index room_record_confirms_user on private.room_record_confirms (user_id);

alter table private.room_records enable row level security;
alter table private.room_record_items enable row level security;
alter table private.room_record_confirms enable row level security;
revoke all on private.room_records, private.room_record_items, private.room_record_confirms from public, anon, authenticated;

-- Người đang đăng nhập có phải một trong hai bên của biên bản không. Nhận chữ để dùng được cho tên thư mục trong kho ảnh.
create function private.room_party(p_record text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_record ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and auth.uid() is not null
    and exists (select 1 from private.room_records r where r.id::text = p_record and auth.uid() in (r.owner_id, r.peer_id))
$$;
create function private.room_locked(p_record uuid, p_phase text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.room_records r where r.id = p_record and case p_phase when 'in' then r.locked_in_at when 'out' then r.locked_out_at end is not null)
$$;

-- Chốt chặn cuối: đợt đã khóa thì không sửa, không xóa được, dù lệnh đi qua hàm nào. Xóa cả biên bản (người lập xóa tài khoản) thì các dòng con đi theo.
create function private.room_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'room_records' then
    if old.locked_in_at is not null and (new.locked_in_at is distinct from old.locked_in_at or (new.owner_id, new.owner_role, new.room, new.check_in, new.landlord_name, new.tenant_name, new.currency) is distinct from
      (old.owner_id, old.owner_role, old.room, old.check_in, old.landlord_name, old.tenant_name, old.currency) or new.deposit is distinct from old.deposit) then
      raise exception 'Đợt nhận phòng đã được hai bên xác nhận, không sửa được' using errcode = 'CB041';
    end if;
    if old.locked_out_at is not null and (new.locked_out_at is distinct from old.locked_out_at or new.check_out is distinct from old.check_out) then
      raise exception 'Đợt trả phòng đã được hai bên xác nhận, không sửa được' using errcode = 'CB041';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' and not exists (select 1 from private.room_records r where r.id = old.record_id) then return old; end if; -- biên bản đang bị xóa cả
  if tg_op <> 'INSERT' and private.room_locked(old.record_id, old.phase) then
    -- Bên được mời xóa tài khoản: khóa ngoại xóa xác nhận của họ và để trống cột saved_by. Chỉ hai việc đó được qua; nội dung đã khóa thì không.
    if tg_table_name = 'room_record_confirms' then
      if tg_op = 'DELETE' and not exists (select 1 from public.profiles f where f.id = old.user_id) then return old; end if;
    elsif tg_op = 'UPDATE' and new.saved_by is null and (to_jsonb(new) - 'saved_by') = (to_jsonb(old) - 'saved_by') then return new;
    end if;
    raise exception 'Đợt này đã được hai bên xác nhận, không sửa được' using errcode = 'CB041';
  end if;
  if tg_op <> 'DELETE' and private.room_locked(new.record_id, new.phase) then raise exception 'Đợt này đã được hai bên xác nhận, không sửa được' using errcode = 'CB041'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger room_records_guard before update on private.room_records for each row execute function private.room_guard();
create trigger room_record_items_guard before insert or update or delete on private.room_record_items for each row execute function private.room_guard();
create trigger room_record_confirms_guard before update or delete on private.room_record_confirms for each row execute function private.room_guard();

-- Tạo biên bản (p_id trống) hoặc sửa phần đầu (chỉ người lập). Sửa phần đầu khi chưa khóa thì xóa xác nhận của đợt nhận.
create function public.room_record_save(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid := p_id;
  v_room text := btrim(regexp_replace(coalesce(p ->> 'room', ''), '\s+', ' ', 'g'));
  v_landlord text := btrim(coalesce(p ->> 'landlord_name', '')); v_tenant text := btrim(coalesce(p ->> 'tenant_name', ''));
  v_in date; v_out date; v_deposit numeric;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  begin
    v_in := (p ->> 'check_in')::date; v_out := nullif(p ->> 'check_out', '')::date; v_deposit := nullif(p ->> 'deposit', '')::numeric;
  exception when others then raise exception 'Ngày hoặc tiền cọc không hợp lệ' using errcode = '22023'; end;
  if v_room = '' or char_length(v_room) > 60 or v_in is null or char_length(v_landlord) > 40 or char_length(v_tenant) > 40 or v_deposit <= 0 or v_deposit >= 1e12
    or coalesce(p ->> 'currency', 'MOP') not in ('MOP', 'HKD', 'CNY', 'VND', 'USD') or (v_out is not null and v_out < v_in)
  then raise exception 'Thông tin biên bản không hợp lệ' using errcode = '22023'; end if;
  if v_id is null then
    if coalesce(p ->> 'owner_role', '') not in ('landlord', 'tenant') then raise exception 'Thiếu vai của người lập' using errcode = '22023'; end if;
    if (select count(*) from private.room_records r where r.owner_id = v_me) >= 20 then raise exception 'Đã đủ số biên bản' using errcode = 'CB040'; end if;
    if not public.account_throttle('room:new:' || v_me::text, 5, 86400) then raise exception 'Lập quá nhiều biên bản' using errcode = 'PT429'; end if;
    insert into private.room_records (owner_id, owner_role, room, check_in, check_out, landlord_name, tenant_name, deposit, currency)
      values (v_me, p ->> 'owner_role', v_room, v_in, v_out, v_landlord, v_tenant, v_deposit, coalesce(p ->> 'currency', 'MOP')) returning id into v_id;
    return v_id;
  end if;
  perform 1 from private.room_records r where r.id = v_id and r.owner_id = v_me for update;
  if not found then raise exception 'Không có biên bản này' using errcode = 'P0002'; end if;
  update private.room_records set room = v_room, check_in = v_in, check_out = v_out, landlord_name = v_landlord, tenant_name = v_tenant, deposit = v_deposit, currency = coalesce(p ->> 'currency', 'MOP'), updated_at = now() where id = v_id;
  delete from private.room_record_confirms c where c.record_id = v_id and c.phase = 'in' and not private.room_locked(v_id, 'in');
  return v_id;
end $$;

-- Ghi một hạng mục của một đợt (hai bên đều ghi được). Ảnh phải đã nằm trong kho, đúng thư mục của biên bản. Ghi xong thì xác nhận cũ của đợt bị xóa.
create function public.room_record_item(p_record uuid, p_phase text, p_slot text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_photo text := nullif(p ->> 'photo', ''); v_note text := btrim(coalesce(p ->> 'note', '')); v_name text := btrim(coalesce(p ->> 'name', '')); v_state text := coalesce(p ->> 'state', '');
begin
  if v_me is null or not private.room_party(p_record::text) then raise exception 'Không có biên bản này' using errcode = '42501'; end if;
  if p_phase is null or p_phase not in ('in', 'out') or p_slot is null or p_slot !~ '^[a-z0-9-]{1,40}$' or v_state not in ('', 'ok', 'issue') or char_length(v_note) > 120 or char_length(v_name) > 40
    or (v_photo is not null and v_photo !~ ('^' || p_record::text || '/[A-Za-z0-9_-]{1,40}\.jpg$'))
  then raise exception 'Hạng mục không hợp lệ' using errcode = '22023'; end if;
  perform 1 from private.room_records r where r.id = p_record for update; -- ghi và xác nhận của cùng biên bản xếp hàng
  if private.room_locked(p_record, p_phase) then raise exception 'Đợt này đã được hai bên xác nhận, không sửa được' using errcode = 'CB041'; end if;
  if v_photo is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'room-records' and o.name = v_photo) then raise exception 'Chưa có tệp ảnh' using errcode = 'P0002'; end if;
  if not exists (select 1 from private.room_record_items i where i.record_id = p_record and i.phase = p_phase and i.slot = p_slot)
    and (select count(*) from private.room_record_items i where i.record_id = p_record and i.phase = p_phase) >= 24 then raise exception 'Đã đủ số hạng mục' using errcode = 'CB040'; end if;
  if not public.account_throttle('room:item:' || v_me::text, 300, 3600) then raise exception 'Ghi quá nhiều lượt' using errcode = 'PT429'; end if;
  insert into private.room_record_items as i (record_id, phase, slot, name, state, note, photo, taken_at, saved_by)
    values (p_record, p_phase, p_slot, v_name, case when v_photo is not null and v_state = '' then 'ok' else v_state end, v_note, v_photo, case when v_photo is not null then now() end, v_me)
  on conflict (record_id, phase, slot) do update set name = excluded.name, state = excluded.state, note = excluded.note, photo = excluded.photo,
    taken_at = case when excluded.photo is null then null when excluded.photo is distinct from i.photo then now() else i.taken_at end, saved_by = v_me, updated_at = now();
  delete from private.room_record_confirms c where c.record_id = p_record and c.phase = p_phase;
  update private.room_records set updated_at = now() where id = p_record;
end $$;

create function public.room_record_item_drop(p_record uuid, p_phase text, p_slot text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.room_party(p_record::text) then raise exception 'Không có biên bản này' using errcode = '42501'; end if;
  perform 1 from private.room_records r where r.id = p_record for update;
  if private.room_locked(p_record, p_phase) then raise exception 'Đợt này đã được hai bên xác nhận, không sửa được' using errcode = 'CB041'; end if;
  delete from private.room_record_items i where i.record_id = p_record and i.phase = p_phase and i.slot = p_slot;
  if not found then raise exception 'Không có hạng mục này' using errcode = 'P0002'; end if;
  delete from private.room_record_confirms c where c.record_id = p_record and c.phase = p_phase;
end $$;

-- Người lập tạo mã mời cho bên kia. Trả về mã (chỉ lần này); database chỉ giữ bản băm. Tạo mã mới thì mã cũ hết hiệu lực.
create function public.room_record_invite(p_record uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform 1 from private.room_records r where r.id = p_record and r.owner_id = v_me for update;
  if not found then raise exception 'Không có biên bản này' using errcode = 'P0002'; end if;
  if exists (select 1 from private.room_records r where r.id = p_record and r.peer_id is not null) then raise exception 'Biên bản đã có bên kia' using errcode = '23505'; end if;
  if not public.account_throttle('room:inv:' || v_me::text, 10, 86400) then raise exception 'Tạo quá nhiều mã mời' using errcode = 'PT429'; end if;
  update private.room_records set invite_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), invite_expires = now() + interval '72 hours' where id = p_record;
  return v_code;
end $$;

-- Bên kia nhập mã mời. Mã đúng, còn hạn, chưa dùng thì họ thành bên thứ hai và mã bị xóa; trả về mã biên bản.
-- Mã sai, hết hạn, đã dùng: trả về NULL chứ KHÔNG báo lỗi, vì báo lỗi thì lượt đếm của account_throttle bị hoàn lại và ai cũng dò mã được mãi.
create function public.room_record_join(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_code text := upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('room:join:' || v_me::text, 10, 3600) then raise exception 'Thử mã quá nhiều lần' using errcode = 'PT429'; end if;
  if v_code !~ '^[0-9A-F]{12}$' then return null; end if;
  select r.id into v_id from private.room_records r
    where r.invite_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex') and r.invite_expires > now() and r.peer_id is null and r.owner_id <> v_me for update;
  if v_id is null then return null; end if;
  update private.room_records set peer_id = v_me, invite_hash = null, invite_expires = null, updated_at = now() where id = v_id;
  return v_id;
end $$;

-- Một bên xác nhận một đợt. Phải có ít nhất một ảnh. Đủ hai bên thì đợt đó khóa.
create function public.room_record_confirm(p_record uuid, p_phase text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v private.room_records;
begin
  if v_me is null or not private.room_party(p_record::text) then raise exception 'Không có biên bản này' using errcode = '42501'; end if;
  if p_phase is null or p_phase not in ('in', 'out') then raise exception 'Đợt không hợp lệ' using errcode = '22023'; end if;
  select * into v from private.room_records r where r.id = p_record for update;
  if private.room_locked(p_record, p_phase) then return true; end if;
  if p_phase = 'out' and v.locked_in_at is null then raise exception 'Đợt nhận phòng chưa được hai bên xác nhận' using errcode = 'CB042'; end if;
  if not exists (select 1 from private.room_record_items i where i.record_id = p_record and i.phase = p_phase and i.photo is not null) then raise exception 'Chưa có ảnh nào' using errcode = 'CB042'; end if;
  insert into private.room_record_confirms (record_id, phase, user_id) values (p_record, p_phase, v_me) on conflict do nothing;
  if v.peer_id is not null and (select count(*) from private.room_record_confirms c where c.record_id = p_record and c.phase = p_phase and c.user_id in (v.owner_id, v.peer_id)) = 2 then
    if p_phase = 'in' then update private.room_records set locked_in_at = now(), updated_at = now() where id = p_record;
    else update private.room_records set locked_out_at = now(), check_out = coalesce(check_out, (now() at time zone 'Asia/Macau')::date), updated_at = now() where id = p_record; end if;
    return true;
  end if;
  return false;
end $$;

-- Một biên bản đầy đủ, chỉ cho hai bên. Tên của hai tài khoản lấy từ hồ sơ công khai; mã mời không bao giờ trả ra.
create function public.room_record_get(p_record uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.room_party(p_record::text) then raise exception 'Không có biên bản này' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', r.id, 'mine', r.owner_id = auth.uid(), 'owner_role', r.owner_role, 'has_peer', r.peer_id is not null, 'invited', r.invite_hash is not null and r.invite_expires > now(),
      'room', r.room, 'check_in', r.check_in, 'check_out', r.check_out, 'landlord_name', r.landlord_name, 'tenant_name', r.tenant_name, 'deposit', r.deposit, 'currency', r.currency,
      'locked_in_at', r.locked_in_at, 'locked_out_at', r.locked_out_at, 'updated_at', r.updated_at,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('phase', i.phase, 'slot', i.slot, 'name', i.name, 'state', i.state, 'note', i.note, 'photo', i.photo, 'taken_at', i.taken_at, 'by_me', i.saved_by = auth.uid()) order by i.phase, i.updated_at, i.slot), '[]')
        from private.room_record_items i where i.record_id = r.id),
      'confirms', (select coalesce(jsonb_agg(jsonb_build_object('phase', c.phase, 'me', c.user_id = auth.uid(), 'at', c.confirmed_at) order by c.phase, c.confirmed_at), '[]') from private.room_record_confirms c where c.record_id = r.id))
    from private.room_records r where r.id = p_record);
end $$;

-- Danh sách biên bản của tôi (tôi lập hoặc tôi được mời), mới sửa đứng trước.
create function public.my_room_records() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc), '[]') from (
    select r.id, r.owner_id = auth.uid() as mine, r.room, r.check_in, r.check_out, r.peer_id is not null as has_peer, r.locked_in_at, r.locked_out_at, r.updated_at
    from private.room_records r where auth.uid() is not null and auth.uid() in (r.owner_id, r.peer_id) order by r.updated_at desc limit 50) x
$$;

-- Người lập xóa biên bản khi đợt nhận chưa khóa. Tệp ảnh trong kho do giao diện xóa TRƯỚC khi gọi hàm này (SQL không xóa tệp trong kho).
create function public.room_record_delete(p_record uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform 1 from private.room_records r where r.id = p_record and r.owner_id = auth.uid() for update;
  if not found then raise exception 'Không có biên bản này' using errcode = 'P0002'; end if;
  if private.room_locked(p_record, 'in') then raise exception 'Hai bên đã xác nhận, không xóa được' using errcode = 'CB041'; end if;
  delete from private.room_records where id = p_record;
end $$;

-- Kho ảnh riêng tư. Tệp JPEG đã thu nhỏ trên máy (cạnh dài 1280px), tối đa 1 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('room-records', 'room-records', false, 1048576, array['image/jpeg']) on conflict (id) do nothing;
-- Còn tải thêm được không: hai bên của biên bản, và thư mục chưa quá 120 tệp.
create function private.room_can_upload(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.room_party(split_part(p_name, '/', 1)) and p_name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,40}\.jpg$'
    and (select count(*) from storage.objects o where o.bucket_id = 'room-records' and o.name collate "C" >= split_part(p_name, '/', 1) || '/' and o.name collate "C" < split_part(p_name, '/', 1) || '0') < 120
$$;
-- Tệp đang là ảnh của một hạng mục thuộc đợt đã khóa: không xóa được.
create function private.room_photo_locked(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.room_record_items i where i.photo = p_name and private.room_locked(i.record_id, i.phase))
$$;
create policy "room records: parties upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'room-records' and (select private.room_can_upload(name)));
create policy "room records: parties read" on storage.objects for select to authenticated
  using (bucket_id = 'room-records' and private.room_party((storage.foldername(name))[1]));
create policy "room records: parties discard unlocked" on storage.objects for delete to authenticated
  using (bucket_id = 'room-records' and private.room_party((storage.foldername(name))[1]) and not private.room_photo_locked(name));

-- Chỉ máy chủ (hàm account khi xóa tài khoản) lấy danh sách mã biên bản do người dùng lập để xóa thư mục ảnh room-records/<id>.
create function public.room_records_of_owner(p_owner uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce((select array_agg(r.id) from private.room_records r where r.owner_id = p_owner), '{}'::uuid[])
$$;

revoke execute on function private.room_party(text), private.room_locked(uuid, text), private.room_guard(), private.room_can_upload(text), private.room_photo_locked(text) from public, anon, authenticated;
grant execute on function private.room_party(text), private.room_can_upload(text), private.room_photo_locked(text) to authenticated; -- chính sách của kho ảnh gọi ba hàm này
revoke execute on function public.room_records_of_owner(uuid) from public, anon, authenticated;
grant execute on function public.room_records_of_owner(uuid) to service_role;
revoke execute on function public.room_record_save(uuid, jsonb), public.room_record_item(uuid, text, text, jsonb), public.room_record_item_drop(uuid, text, text), public.room_record_invite(uuid), public.room_record_join(text),
  public.room_record_confirm(uuid, text), public.room_record_get(uuid), public.my_room_records(), public.room_record_delete(uuid) from public, anon, authenticated;
grant execute on function public.room_record_save(uuid, jsonb), public.room_record_item(uuid, text, text, jsonb), public.room_record_item_drop(uuid, text, text), public.room_record_invite(uuid), public.room_record_join(text),
  public.room_record_confirm(uuid, text), public.room_record_get(uuid), public.my_room_records(), public.room_record_delete(uuid) to authenticated;
commit;
