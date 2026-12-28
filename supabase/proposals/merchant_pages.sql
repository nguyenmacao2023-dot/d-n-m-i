-- Trang cửa hàng theo nghề, cho nổi trên bản đồ, chờ xác minh và số liệu cho chủ quán.
-- Chỉ THÊM cột, bảng và hàm; không xóa gì. Hoàn tác: merchant_pages_rollback.sql. Kiểm thử: merchant_pages_test.sql.
-- Ứng dụng bật phần này bằng công tắc quanHang (js/core/config.js): chạy tệp này trên database nào rồi mới bật cho web dùng database đó.
begin;

-- ---------------------------------------------------------------- 1. Nội dung riêng của trang cửa hàng
create function private.valid_price_list(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false when jsonb_array_length(p) > 40 then false
    else not exists (select 1 from jsonb_array_elements(p) r where case when jsonb_typeof(r) <> 'object' then true
      else jsonb_typeof(r -> 'n') is distinct from 'string' or jsonb_typeof(r -> 'p') is distinct from 'string' or char_length(btrim(r ->> 'n')) not between 1 and 60 or char_length(r ->> 'p') > 20
        or r - 'n' - 'p' <> '{}'::jsonb end) end
$$;
-- Ảnh là tệp trong thư mục của chính chủ cửa hàng, như ảnh bìa.
create function private.own_files(p text[], p_owner uuid) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(p) <= 6 and not exists (select 1 from unnest(p) f where f is null or f !~ ('^' || p_owner::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'))
$$;

alter table public.stores
  add column area_only boolean not null default false, -- làm tại nhà: bản đồ chỉ đặt theo khu, không chỉ đúng nhà
  add column today_note text,
  add column today_at timestamptz,
  add column price_list jsonb not null default '[]',
  add column gallery text[] not null default '{}',
  add column verify_asked_at timestamptz,
  add column boost_until timestamptz,
  add column boost_day date, -- ngày Macao đã dùng lượt
  add constraint store_today_length check (char_length(today_note) <= 120),
  add constraint store_price_list_shape check (private.valid_price_list(price_list)),
  add constraint store_gallery_own check (private.own_files(gallery, owner_id));

grant select (area_only, today_note, today_at, price_list, gallery, verify_asked_at, boost_until, boost_day) on public.stores to anon, authenticated;
grant insert (area_only) on public.stores to authenticated;
-- boost_until, boost_day, today_at: không cấp quyền ghi, chỉ database đặt.
grant update (area_only, today_note, price_list, gallery, verify_asked_at) on public.stores to authenticated;

-- Chạy sau b_guard_store (đổi tên thì mất dấu xác minh).
create function private.guard_store_page() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.today_note is not null then new.today_at := now(); end if;
  elsif new.today_note is distinct from old.today_note then
    new.today_at := case when nullif(btrim(new.today_note), '') is null then null else now() end;
  end if;
  new.today_note := nullif(btrim(new.today_note), '');
  if new.area_only then new.latitude := null; new.longitude := null; new.address := ''; end if; -- làm tại nhà: không giữ cả địa chỉ
  if new.is_verified then new.verify_asked_at := null; -- đã xác minh thì không còn chờ
  else
    new.boost_until := null; -- mất dấu xác minh thì thôi nổi
    if new.verify_asked_at is not null and (tg_op = 'INSERT' or new.verify_asked_at is distinct from old.verify_asked_at) then new.verify_asked_at := now(); end if;
  end if;
  return new;
end $$;
create trigger c_guard_store_page before insert or update on public.stores for each row execute function private.guard_store_page();

-- Như bản cũ, thêm area_only. Bản ứng dụng cũ không gửi area_only thì giữ nguyên.
create or replace function public.save_store(p_id uuid, p_data jsonb) returns void
language plpgsql set search_path = '' as $$
declare v public.stores := jsonb_populate_record(null::public.stores, p_data);
begin
  update public.stores set name = btrim(v.name), store_type = v.store_type, description = btrim(v.description), logo_url = v.logo_url, cover_url = v.cover_url, area = v.area, address = btrim(v.address),
      latitude = v.latitude, longitude = v.longitude, opening_hours = coalesce(v.opening_hours, '{}'), phone = v.phone, whatsapp = v.whatsapp, zalo_url = v.zalo_url, messenger_url = v.messenger_url,
      facebook_url = v.facebook_url, tiktok_url = v.tiktok_url, website_url = v.website_url, area_only = coalesce(v.area_only, area_only)
    where id = p_id and owner_id = auth.uid();
  if not found then
    insert into public.stores (id, owner_id, name, store_type, description, logo_url, cover_url, area, address, latitude, longitude, opening_hours, phone, whatsapp, zalo_url, messenger_url, facebook_url, tiktok_url, website_url, area_only)
      values (p_id, auth.uid(), btrim(v.name), v.store_type, btrim(v.description), v.logo_url, v.cover_url, v.area, btrim(v.address), v.latitude, v.longitude, coalesce(v.opening_hours, '{}'), v.phone, v.whatsapp,
        v.zalo_url, v.messenger_url, v.facebook_url, v.tiktok_url, v.website_url, coalesce(v.area_only, false));
  end if;
end $$;

-- ---------------------------------------------------------------- 2. Cho nổi trên bản đồ: cửa hàng đã xác minh, mỗi ngày (giờ Macao) một lượt, sáng 24 giờ
create function public.boost_store(p_store uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare s public.stores; v_day date := (now() at time zone 'Asia/Macau')::date;
begin
  select * into s from public.stores where id = p_store and owner_id = auth.uid() for update;
  if not found then raise exception 'Chỉ chủ cửa hàng được thực hiện' using errcode = '42501'; end if;
  if s.is_hidden or not s.is_verified then raise exception 'Cửa hàng chưa được xác minh' using errcode = 'CB012'; end if;
  -- Không có chỗ trên bản đồ thì không lấy mất lượt: cần ghim, hoặc đã tích "chỉ hiện theo khu".
  if not s.area_only and (s.latitude is null or s.store_type = 'Dịch vụ tại nhà') then raise exception 'Cửa hàng chưa có trên bản đồ' using errcode = 'CB014'; end if;
  if s.boost_day = v_day then raise exception 'Hôm nay đã dùng lượt cho nổi' using errcode = 'CB013'; end if;
  update public.stores set boost_until = now() + interval '24 hours', boost_day = v_day where id = p_store;
  return now() + interval '24 hours';
end $$;

-- ---------------------------------------------------------------- 3. Số liệu: lượt xem, bấm liên hệ, bấm chỉ đường
create table public.store_stats (
  store_id uuid not null references public.stores(id) on delete cascade,
  day date not null,
  views int not null default 0, contacts int not null default 0, directions int not null default 0,
  primary key (store_id, day)
);
alter table public.store_stats enable row level security;
revoke all on public.store_stats from anon, authenticated;
grant select on public.store_stats to authenticated;
create policy "owner reads stats" on public.store_stats for select to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())) or (select private.is_admin()));
-- Để một người (hay một mạng) chỉ được đếm một lần mỗi ngày. Chỉ giữ dấu băm, và xóa sau hai ngày.
create table private.store_hits (
  store_id uuid not null references public.stores(id) on delete cascade,
  kind text not null, day date not null, who text not null,
  primary key (store_id, kind, day, who)
);
create function public.log_store_hit(p_store uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text;
begin
  if p_kind not in ('view', 'contact', 'direction') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_who := md5(coalesce(auth.uid()::text, trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), '') || v_day::text || p_store::text);
  delete from private.store_hits where store_id = p_store and day < v_day - 1;
  insert into private.store_hits values (p_store, p_kind, v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, views, contacts, directions)
    values (p_store, v_day, (p_kind = 'view')::int, (p_kind = 'contact')::int, (p_kind = 'direction')::int)
    on conflict (store_id, day) do update set views = t.views + excluded.views, contacts = t.contacts + excluded.contacts, directions = t.directions + excluded.directions;
end $$;

-- ---------------------------------------------------------------- 4. Ai gọi được hàm nào
revoke execute on function private.valid_price_list(jsonb), private.own_files(text[], uuid), private.guard_store_page(), public.boost_store(uuid), public.log_store_hit(uuid, text) from public, anon, authenticated;
grant execute on function private.valid_price_list(jsonb), private.own_files(text[], uuid), public.boost_store(uuid) to authenticated;
grant execute on function public.log_store_hit(uuid, text) to anon, authenticated;

commit;
