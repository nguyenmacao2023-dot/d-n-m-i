-- Chợ Tốt Macao V17: thương gia tự mở, sửa, xóa cửa hàng và đăng tin dưới tên cửa hàng.
-- Chạy SAU 20261222230000_v17_hardening.sql. Dùng lại bảng stores có sẵn. Không xóa bảng, cột hay dữ liệu.
begin;

-- ---------------------------------------------------------------- 1. Dữ liệu cửa hàng phải đúng dạng, kể cả khi ghi thẳng qua API
-- Giờ mở cửa: {} là chưa ghi; nếu ghi thì đủ 7 ngày (đầu tiên là Chủ nhật), mỗi ngày tối đa 3 ca ["mở", "đóng"].
create function private.valid_hours(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when p = '{}'::jsonb then true when jsonb_typeof(p) <> 'array' then false when jsonb_array_length(p) <> 7 then false
    else not exists (select 1 from jsonb_array_elements(p) d where case when jsonb_typeof(d) <> 'array' then true when jsonb_array_length(d) > 3 then true
      else exists (select 1 from jsonb_array_elements(d) r where r::text !~ '^\["([01]\d|2[0-3]):[0-5]\d", "(([01]\d|2[0-3]):[0-5]\d|24:00)"\]$') end) end
$$;
alter table public.stores
  add column is_hidden boolean not null default false, -- chỉ quản trị viên đặt được
  add constraint store_hours_shape check (private.valid_hours(opening_hours)),
  add constraint store_phone_shape check (phone ~ '^\+?[0-9][0-9 -]*$' and char_length(regexp_replace(phone, '\D', '', 'g')) between 8 and 15),
  add constraint store_whatsapp_shape check (whatsapp ~ '^\+?[0-9][0-9 -]*$' and char_length(regexp_replace(whatsapp, '\D', '', 'g')) between 8 and 15),
  add constraint store_address_length check (char_length(address) <= 200 and char_length(location_label) <= 200),
  -- Ảnh là tệp trong thư mục của chính chủ cửa hàng, không phải đường dẫn tới trang khác.
  add constraint store_logo_own check (logo_url ~ ('^' || owner_id::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$')),
  add constraint store_cover_own check (cover_url ~ ('^' || owner_id::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$')),
  -- Nút ghi "Facebook" thì phải dẫn tới Facebook.
  add constraint store_zalo_host check (zalo_url ~* '^https://([a-z0-9-]+\.)*zalo\.me(/|$)'),
  add constraint store_messenger_host check (messenger_url ~* '^https://([a-z0-9-]+\.)*(m\.me|messenger\.com)(/|$)'),
  add constraint store_facebook_host check (facebook_url ~* '^https://([a-z0-9-]+\.)*(facebook\.com|fb\.com|fb\.me)(/|$)'),
  add constraint store_tiktok_host check (tiktok_url ~* '^https://([a-z0-9-]+\.)*tiktok\.com(/|$)');

-- ---------------------------------------------------------------- 2. Mỗi tài khoản tối đa 3 cửa hàng; đổi tên thì dấu xác minh cũ không còn giá trị
create function private.guard_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and private.is_admin()) then return new; end if; -- việc do máy chủ, Dashboard hoặc quản trị viên làm
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('store:' || new.owner_id::text)); -- hai yêu cầu cùng lúc không vượt được mức
    if (select count(*) from public.stores where owner_id = new.owner_id) >= 3 then raise exception 'Đã đủ số cửa hàng' using errcode = 'CB002'; end if;
  elsif new.name is distinct from old.name then new.is_verified := false; end if;
  return new;
end $$;
create trigger b_guard_store before insert or update on public.stores for each row execute function private.guard_store();
create trigger a_limit_rate before insert on public.stores for each row execute function private.limit_rate('store', '10');

-- ---------------------------------------------------------------- 3. Ai đọc và xóa được
alter policy "store owner read and update" on public.stores using (not is_hidden or owner_id = (select auth.uid()) or (select private.is_admin()));
-- Cửa hàng đang bị ẩn thì không xóa để mở lại được. Tin của cửa hàng không mất: store_id tự về trống và tin mang tên cá nhân.
create policy "store owner delete" on public.stores for delete to authenticated using (owner_id = (select auth.uid()) and not is_hidden);

-- ---------------------------------------------------------------- 4. Lưu cửa hàng trong một lần. Chạy bằng quyền người gọi nên RLS và quyền theo cột vẫn áp dụng.
grant insert (id) on public.stores to authenticated;
create function public.save_store(p_id uuid, p_data jsonb) returns void
language plpgsql set search_path = '' as $$
declare v public.stores := jsonb_populate_record(null::public.stores, p_data);
begin
  update public.stores set name = btrim(v.name), store_type = v.store_type, description = btrim(v.description), logo_url = v.logo_url, cover_url = v.cover_url, area = v.area, address = btrim(v.address),
      latitude = v.latitude, longitude = v.longitude, opening_hours = coalesce(v.opening_hours, '{}'), phone = v.phone, whatsapp = v.whatsapp, zalo_url = v.zalo_url, messenger_url = v.messenger_url,
      facebook_url = v.facebook_url, tiktok_url = v.tiktok_url, website_url = v.website_url
    where id = p_id and owner_id = auth.uid();
  if not found then
    insert into public.stores (id, owner_id, name, store_type, description, logo_url, cover_url, area, address, latitude, longitude, opening_hours, phone, whatsapp, zalo_url, messenger_url, facebook_url, tiktok_url, website_url)
      values (p_id, auth.uid(), btrim(v.name), v.store_type, btrim(v.description), v.logo_url, v.cover_url, v.area, btrim(v.address), v.latitude, v.longitude, coalesce(v.opening_hours, '{}'), v.phone, v.whatsapp,
        v.zalo_url, v.messenger_url, v.facebook_url, v.tiktok_url, v.website_url);
  end if;
end $$;

-- Tin có thể mang tên cửa hàng. Bản ứng dụng cũ không gửi store_id thì giữ nguyên cửa hàng đang gắn. RLS chỉ cho gắn cửa hàng của mình.
create or replace function public.save_listing(p_id uuid, p_data jsonb, p_images text[]) returns void
language plpgsql set search_path = '' as $$
declare v public.listings := jsonb_populate_record(null::public.listings, p_data);
begin
  update public.listings set category_id = v.category_id, title = btrim(v.title), description = btrim(v.description), price = v.price, currency = v.currency, area = v.area, category_data = coalesce(v.category_data, '{}'),
      store_id = case when p_data ? 'store_id' then v.store_id else store_id end
    where id = p_id and owner_id = auth.uid();
  if not found then
    insert into public.listings (id, owner_id, store_id, category_id, title, description, price, currency, area, category_data, status)
      values (p_id, auth.uid(), v.store_id, v.category_id, btrim(v.title), btrim(v.description), v.price, v.currency, v.area, coalesce(v.category_data, '{}'), 'published');
  end if;
  insert into public.listing_contacts (listing_id, phone) values (p_id, btrim(p_data ->> 'phone')) on conflict (listing_id) do update set phone = excluded.phone;
  delete from public.listing_images where listing_id = p_id;
  insert into public.listing_images (listing_id, storage_path, sort_order) select p_id, x.path, x.n - 1 from unnest(coalesce(p_images, '{}')) with ordinality as x(path, n);
end $$;

-- ---------------------------------------------------------------- 5. Quản trị viên thấy báo cáo về cửa hàng và ẩn được cửa hàng
create or replace function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden where id = p_id;
    when 'store' then
      update public.listings set is_hidden = p_hidden where store_id = p_id; -- tin của cửa hàng ẩn và hiện theo cửa hàng
      update public.stores set is_hidden = p_hidden where id = p_id;
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;

create or replace function public.admin_reports(p_open boolean default true) returns table (id uuid, target_type text, target_id uuid, reason text, details text, status text, created_at timestamptz,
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
      union all select s.owner_id, concat_ws(': ', s.name, nullif(s.description, '')), s.is_hidden, null, null from public.stores s where r.target_type = 'store' and s.id = r.target_id
      union all select m.sender_id, m.body, null, null, null from public.messages m where r.target_type = 'message' and m.id = r.target_id
      union all select case when v.buyer_id = r.reporter_id then v.seller_id else v.buyer_id end, v.listing_title, null, null, null from public.conversations v where r.target_type = 'conversation' and v.id = r.target_id
    ) x on true
    left join public.profiles o on o.id = x.owner_id
    where (r.status in ('open', 'reviewing')) = p_open order by r.created_at desc limit 100;
end $$;

-- ---------------------------------------------------------------- 6. Ai gọi được hàm nào
revoke execute on function private.valid_hours(jsonb), private.guard_store(), public.save_store(uuid, jsonb) from public, anon, authenticated;
grant execute on function private.valid_hours(jsonb), public.save_store(uuid, jsonb) to authenticated;

commit;
