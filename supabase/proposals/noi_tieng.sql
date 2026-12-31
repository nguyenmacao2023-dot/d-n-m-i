-- "Nơi nói tiếng của bạn" (#/noi-tieng-ban), phần cần database: thêm "tiếng nói được ở đây" cho cửa hàng và cho nơi bà con mách trên bản đồ người Việt.
-- Phần chạy được ngay (tiếng Việt suy từ bản đồ người Việt, sổ lãnh sự) không cần tệp này; tệp này mở thêm các tiếng khác, bật bằng noiTieng trong js/core/config.js.
--   1. Năm tiếng: vi (Việt), id (Indonesia), tl (Filipino), en (Anh), zh (Phổ thông). Chữ khác bị bỏ, không báo lỗi.
--   2. Cửa hàng: CHỦ cửa hàng tự tick trong trang sửa cửa hàng (hoặc quản trị viên). Cửa hàng chỉ lên trang khi đã được xác minh, như bản đồ.
--   3. Nơi bà con mách: NGƯỜI MÁCH tick lúc gửi, tức là lúc nơi đó còn chờ duyệt; quản trị viên duyệt nơi đó như luồng sẵn có thì các tiếng mới hiện ra.
--      Nơi đã duyệt rồi thì chỉ quản trị viên sửa được, để không ai gắn nhãn tiếng lên nơi đã qua duyệt.
--   4. Hai bảng nằm ở schema private, bật RLS, không cấp quyền cho ai; mọi việc đi qua hàm SECURITY DEFINER có kiểm quyền.
--   5. Mỗi tài khoản sửa tối đa 30 lần một giờ (account_throttle).
--   6. KHÔNG sửa save_store, suggest_spot, review_spot hay bảng sẵn có nào: web bản cũ chạy như trước.
-- Chạy sau ban_do_dong.sql và merchant_pages.sql. Chưa áp dụng ở đâu. Hoàn tác: noi_tieng_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh.
begin;

create table private.store_tongues (
  store_id uuid primary key references public.stores (id) on delete cascade,
  tongues text[] not null check (cardinality(tongues) between 1 and 5 and tongues <@ array['vi', 'id', 'tl', 'en', 'zh']),
  updated_at timestamptz not null default now());
create table private.place_tongues (
  place_id uuid primary key references public.places (id) on delete cascade,
  tongues text[] not null check (cardinality(tongues) between 1 and 5 and tongues <@ array['vi', 'id', 'tl', 'en', 'zh']),
  updated_at timestamptz not null default now());
alter table private.store_tongues enable row level security;
alter table private.place_tongues enable row level security;
revoke all on private.store_tongues, private.place_tongues from public, anon, authenticated;

-- Chỉ giữ mã hợp lệ, không lặp, theo một thứ tự cố định.
create function private.clean_tongues(p text[]) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(x order by array_position(array['vi', 'id', 'tl', 'en', 'zh'], x)), '{}')
  from (select distinct x from unnest(coalesce(p, '{}')) x where x = any (array['vi', 'id', 'tl', 'en', 'zh'])) s
$$;

create function public.set_store_tongues(p_store uuid, p_tongues text[]) returns text[]
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v text[] := private.clean_tongues(p_tongues);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.id = p_store and (s.owner_id = v_me or private.is_admin())) then raise exception 'Không phải cửa hàng của bạn' using errcode = '42501'; end if;
  if not public.account_throttle('tongues:' || v_me::text, 30, 3600) then raise exception 'Sửa quá nhiều lần' using errcode = 'PT429'; end if;
  if cardinality(v) = 0 then delete from private.store_tongues where store_id = p_store;
  else insert into private.store_tongues as t (store_id, tongues) values (p_store, v) on conflict (store_id) do update set tongues = excluded.tongues, updated_at = now(); end if;
  return v;
end $$;

create function public.set_place_tongues(p_place uuid, p_tongues text[]) returns text[]
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v text[] := private.clean_tongues(p_tongues); v_admin boolean := private.is_admin();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.places p where p.id = p_place and (v_admin or (p.submitted_by = v_me and p.status = 'pending'))) then raise exception 'Chỉ người mách sửa được lúc còn chờ duyệt' using errcode = '42501'; end if;
  if not public.account_throttle('tongues:' || v_me::text, 30, 3600) then raise exception 'Sửa quá nhiều lần' using errcode = 'PT429'; end if;
  if cardinality(v) = 0 then delete from private.place_tongues where place_id = p_place;
  else insert into private.place_tongues as t (place_id, tongues) values (p_place, v) on conflict (place_id) do update set tongues = excluded.tongues, updated_at = now(); end if;
  return v;
end $$;

-- Mọi người đọc: cửa hàng không bị ẩn, nơi đã duyệt và không bị ẩn. Quản trị viên thấy thêm nơi đang chờ duyệt (pending: true) để duyệt cùng lúc với nơi đó.
create function public.spoken_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'stores', coalesce((select jsonb_agg(jsonb_build_object('id', t.store_id, 'tongues', to_jsonb(t.tongues)) order by t.store_id) from private.store_tongues t join public.stores s on s.id = t.store_id where not s.is_hidden), '[]'),
    'places', coalesce((select jsonb_agg(jsonb_build_object('id', t.place_id, 'tongues', to_jsonb(t.tongues), 'pending', p.status = 'pending') order by t.place_id) from private.place_tongues t join public.places p on p.id = t.place_id
      where (p.status = 'approved' and not p.is_hidden) or (p.status = 'pending' and private.is_admin())), '[]'))
$$;

-- Để biểu mẫu điền sẵn: chủ cửa hàng, người mách và quản trị viên đọc được của mình cả khi chưa hiện ra ngoài; người khác chỉ đọc được thứ đã công khai.
create function public.spoken_at(p_kind text, p_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_kind
    when 'store' then (select t.tongues from private.store_tongues t join public.stores s on s.id = t.store_id where t.store_id = p_id and (not s.is_hidden or s.owner_id = auth.uid() or private.is_admin()))
    when 'place' then (select t.tongues from private.place_tongues t join public.places p on p.id = t.place_id where t.place_id = p_id and ((p.status = 'approved' and not p.is_hidden) or p.submitted_by = auth.uid() or private.is_admin()))
  end, '{}')
$$;

revoke execute on function private.clean_tongues(text[]) from public, anon, authenticated;
revoke execute on function public.set_store_tongues(uuid, text[]), public.set_place_tongues(uuid, text[]), public.spoken_list(), public.spoken_at(text, uuid) from public, anon, authenticated;
grant execute on function public.spoken_list(), public.spoken_at(text, uuid) to anon, authenticated;
grant execute on function public.set_store_tongues(uuid, text[]), public.set_place_tongues(uuid, text[]) to authenticated;
commit;
