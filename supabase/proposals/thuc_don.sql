-- Thực đơn nhiều thứ tiếng (#/cua-hang/:id/thuc-don): chủ quán chụp tờ thực đơn, AI đọc và dịch (Edge Function thuc-don), chủ quán sửa rồi lưu ở đây.
-- Vì sao bảng mới mà không dùng stores.price_list (merchant_pages.sql): cột đó chỉ có tên và giá dạng chữ, tối đa 40 dòng, không có chỗ cho năm bản dịch, nhóm món và dấu "chủ quán đã kiểm".
--   1. Mỗi cửa hàng một thực đơn. Ai xem được cửa hàng (đang hiện) thì đọc được thực đơn; chủ và quản trị viên đọc được cả khi cửa hàng bị ẩn.
--   2. Chỉ chủ cửa hàng ghi được, và chỉ qua save_thuc_don / delete_thuc_don: không cấp quyền insert, update, delete trên bảng.
--   3. AI có thể đọc sai giá, nên save_thuc_don đòi p_checked = true (nút "Tôi đã kiểm"); checked_at ghi lúc chủ quán xác nhận.
--   4. Giới hạn: 60 dòng, mỗi tên và mỗi bản dịch 80 ký tự, không có dấu < >, giá là số dương tối đa 99.999.999. Khuôn khớp js/core/thuc-don.js.
--   5. Mỗi người lưu tối đa 30 lần một giờ.
-- Chưa áp dụng ở đâu. Hoàn tác: thuc_don_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Bật giao diện: thucDon trong js/core/config.js (cần thêm hàm thuc-don).
begin;

-- Một bộ năm bản dịch: đúng năm khóa, đều là chữ, tối đa 80 ký tự, không có dấu < >. Bản dịch được để trống (giao diện hiện tên gốc thay vào).
create function private.valid_thuc_don_names(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) is distinct from 'object' then false
    else p - 'vi' - 'zh-CN' - 'en' - 'id' - 'tl' = '{}'::jsonb and not exists (
      select 1 from unnest(array['vi', 'zh-CN', 'en', 'id', 'tl']) k
      where jsonb_typeof(p -> k) is distinct from 'string' or char_length(p ->> k) > 80 or p ->> k ~ '[<>]') end
$$;
-- Cả thực đơn: mảng 1 tới 60 dòng, có ít nhất một món. Dòng: k là 'm' (món) hay 'g' (tên nhóm); n là tên gốc; p là giá hoặc null (nhóm thì luôn null); t là năm bản dịch; heo (chỉ món) nếu có thì là true.
create function private.valid_thuc_don(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false when jsonb_array_length(p) not between 1 and 60 then false
    else exists (select 1 from jsonb_array_elements(p) r where r ->> 'k' = 'm') and not exists (
      select 1 from jsonb_array_elements(p) r where case when jsonb_typeof(r) <> 'object' then true
        else r - 'k' - 'n' - 'p' - 't' - 'heo' <> '{}'::jsonb
          or jsonb_typeof(r -> 'k') is distinct from 'string' or r ->> 'k' not in ('m', 'g')
          or jsonb_typeof(r -> 'n') is distinct from 'string' or char_length(btrim(r ->> 'n')) not between 1 and 80 or r ->> 'n' ~ '[<>]'
          or not (r ? 'p') or jsonb_typeof(r -> 'p') not in ('null', 'number')
          or (r ->> 'k' = 'g' and (jsonb_typeof(r -> 'p') <> 'null' or r ? 'heo'))
          or (jsonb_typeof(r -> 'p') = 'number' and ((r ->> 'p')::numeric <= 0 or (r ->> 'p')::numeric > 99999999 or (r ->> 'p')::numeric <> round((r ->> 'p')::numeric, 2)))
          or (r ? 'heo' and r -> 'heo' <> 'true'::jsonb)
          or not private.valid_thuc_don_names(r -> 't') end) end
$$;

create table public.thuc_don (
  store_id uuid primary key references public.stores (id) on delete cascade,
  currency text not null default 'MOP' check (currency in ('MOP', 'HKD', 'CNY', 'VND', 'USD')),
  items jsonb not null check (private.valid_thuc_don(items)),
  checked_at timestamptz not null default now(), -- lúc chủ quán bấm "Tôi đã kiểm"
  updated_at timestamptz not null default now());

alter table public.thuc_don enable row level security;
revoke all on public.thuc_don from public, anon, authenticated;
grant select on public.thuc_don to anon, authenticated;
-- Đọc: cửa hàng đang hiện thì ai cũng đọc được; cửa hàng bị ẩn thì chỉ chủ và quản trị viên.
create policy thuc_don_read on public.thuc_don for select to anon, authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and (not s.is_hidden or s.owner_id = (select auth.uid()) or (select private.is_admin()))));

-- Lưu (tạo mới hoặc thay cả thực đơn). Chỉ chủ cửa hàng; phải xác nhận đã kiểm; sai khuôn thì từ chối.
create function public.save_thuc_don(p_store uuid, p_currency text, p_items jsonb, p_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.id = p_store and s.owner_id = v_me) then raise exception 'Bạn chỉ quản lý được cửa hàng của mình' using errcode = '42501'; end if;
  if p_checked is distinct from true then raise exception 'Chủ quán chưa xác nhận đã kiểm thực đơn' using errcode = '22023'; end if;
  if p_currency is null or p_currency not in ('MOP', 'HKD', 'CNY', 'VND', 'USD') or p_items is null or not private.valid_thuc_don(p_items) then raise exception 'Thực đơn không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('thuc-don-luu', 30, 3600);
  insert into public.thuc_don as m (store_id, currency, items) values (p_store, p_currency, p_items)
    on conflict (store_id) do update set currency = excluded.currency, items = excluded.items, checked_at = now(), updated_at = now();
end $$;

create function public.delete_thuc_don(p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.id = p_store and s.owner_id = v_me) then raise exception 'Bạn chỉ quản lý được cửa hàng của mình' using errcode = '42501'; end if;
  delete from public.thuc_don where store_id = p_store;
end $$;

revoke execute on function private.valid_thuc_don_names(jsonb), private.valid_thuc_don(jsonb), public.save_thuc_don(uuid, text, jsonb, boolean), public.delete_thuc_don(uuid) from public, anon, authenticated;
grant execute on function public.save_thuc_don(uuid, text, jsonb, boolean), public.delete_thuc_don(uuid) to authenticated;

commit;
