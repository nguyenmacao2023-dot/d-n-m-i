-- Chợ Tốt Macao V17: phần còn thiếu để tin đăng, cửa hàng và ảnh khớp với ứng dụng.
-- Chạy SAU schema.sql và 20261222120000_social_discovery.sql. Không xóa bảng hay dữ liệu.
begin;
-- Đã áp dụng vào dự án CHỢ MACAO ngày 22/12/2026. Không chạy lại.

-- ---------------------------------------------------------------- 1. Mã danh mục giống hệt ứng dụng (js/data/categories.js)
update public.categories c set id = m.slug, name_vi = m.name
from (values
  ('market', 'cho-viet', 'Chợ Việt Macao'), ('news', 'tin-tuc-luat', 'Tin tức & Luật'), ('food', 'am-thuc', 'Ẩm thực Việt'), ('housing', 'tim-tro', 'Tìm trọ'),
  ('jobs', 'viec-lam', 'Việc làm'), ('moving', 'sua-chuyen-nha', 'Sửa & Chuyển nhà'), ('shipping', 'gui-do', 'Gửi đồ VN-MO'), ('clearance', 'thanh-ly', 'Thanh lý đồ'),
  ('travel', 've-may-bay', 'Vé máy bay'), ('beauty', 'lam-dep', 'Làm đẹp'), ('tech', 'cong-nghe', 'Công nghệ'), ('health', 'thuoc-my-pham', 'Thuốc & Mỹ phẩm'),
  ('money', 'gui-tien', 'Gửi tiền'), ('community', 'rao-vat', 'Rao vặt'), ('wellness', 'suc-khoe', 'Sức khỏe'), ('documents', 'giay-to-dich-vu', 'Giấy tờ/Dịch vụ')
) as m (old_id, slug, name) where c.id = m.old_id;

-- ---------------------------------------------------------------- 2. Tin đăng
alter table public.listings
  add column area text check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  add column is_available boolean not null default true,          -- còn hàng / hết hàng
  add column price_unit text check (char_length(price_unit) <= 30),
  add column is_featured boolean not null default false,          -- chỉ đặt được trong Supabase Dashboard
  add constraint listing_title_length check (char_length(btrim(title)) <= 120 and (status = 'draft' or char_length(btrim(title)) >= 5)),
  add constraint listing_description_length check (char_length(description) <= 3000),
  add constraint listing_data_shape check (jsonb_typeof(category_data) = 'object' and octet_length(category_data::text) <= 8000);
grant insert (area, is_available, price_unit), update (area, is_available, price_unit) on public.listings to authenticated;

-- Giờ đăng do máy chủ ghi, để không ai tự đặt giờ tương lai cho tin nằm đầu danh sách.
revoke insert (published_at), update (published_at) on public.listings from authenticated;
create function private.stamp_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then new.published_at := coalesce(new.published_at, now()); end if;
  if tg_op = 'UPDATE' and (new.title, new.description, new.price, new.status, new.category_data) is distinct from (old.title, old.description, old.price, old.status, old.category_data) then
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger listings_stamp before insert or update on public.listings for each row execute function private.stamp_listing();

-- Số điện thoại người đăng nằm riêng: chỉ người đã đăng nhập đọc được, để máy quét không gom số hàng loạt.
create table public.listing_contacts (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  phone text not null check (phone ~ '^\+?[0-9][0-9 -]*$' and char_length(regexp_replace(phone, '\D', '', 'g')) between 8 and 15),
  whatsapp text check (whatsapp ~ '^\+?[0-9][0-9 -]*$' and char_length(regexp_replace(whatsapp, '\D', '', 'g')) between 8 and 15)
);
alter table public.listing_contacts enable row level security;
revoke all on public.listing_contacts from anon, authenticated;
grant select, insert, delete, update (phone, whatsapp) on public.listing_contacts to authenticated;
-- Truy vấn listings ở đây vẫn qua RLS của người xem, nên tin nháp hoặc bị ẩn không lộ số.
create policy "contacts of visible listings" on public.listing_contacts for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "owner adds contact" on public.listing_contacts for insert to authenticated
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "owner edits contact" on public.listing_contacts for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "owner removes contact" on public.listing_contacts for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- ---------------------------------------------------------------- 3. Cửa hàng
alter table public.stores
  add column store_type text check (char_length(store_type) <= 60),
  add column area text check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add column zalo_url text check (zalo_url ~ '^https://' and char_length(zalo_url) <= 300),
  add column messenger_url text check (messenger_url ~ '^https://' and char_length(messenger_url) <= 300),
  add column facebook_url text check (facebook_url ~ '^https://' and char_length(facebook_url) <= 300),
  add column tiktok_url text check (tiktok_url ~ '^https://' and char_length(tiktok_url) <= 300),
  add column website_url text check (website_url ~ '^https://' and char_length(website_url) <= 300),
  add column follower_count int not null default 0,
  add constraint store_pin_complete check ((latitude is null) = (longitude is null)),
  add constraint store_name_length check (char_length(btrim(name)) between 2 and 80),
  add constraint store_description_length check (char_length(description) <= 1000);
grant insert (store_type, area, latitude, longitude, zalo_url, messenger_url, facebook_url, tiktok_url, website_url),
  update (store_type, area, latitude, longitude, zalo_url, messenger_url, facebook_url, tiktok_url, website_url) on public.stores to authenticated;

create function private.count_store_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.stores set follower_count = follower_count + 1 where id = new.store_id;
  else update public.stores set follower_count = follower_count - 1 where id = old.store_id; end if;
  return null;
end $$;
create trigger store_follows_count after insert or delete on public.store_follows for each row execute function private.count_store_follow();
revoke execute on function private.count_store_follow(), private.stamp_listing() from public, anon, authenticated;

-- ---------------------------------------------------------------- 4. Ảnh tin đăng: tối đa 6 ảnh, nằm trong thư mục của người đăng
alter table public.listing_images
  add constraint listing_image_order check (sort_order between 0 and 5),
  add constraint listing_image_slot unique (listing_id, sort_order),
  add constraint listing_image_once unique (storage_path),
  add constraint listing_image_text check (char_length(storage_path) <= 300 and char_length(alt_text) <= 200);
create policy "listing images from own folder (insert)" on public.listing_images as restrictive for insert to authenticated
  with check (split_part(storage_path, '/', 1) = auth.uid()::text);
create policy "listing images from own folder (update)" on public.listing_images as restrictive for update to authenticated
  using (true) with check (split_part(storage_path, '/', 1) = auth.uid()::text);

-- Tin đăng vốn công khai nên ảnh mở thẳng bằng đường dẫn, tải nhanh hơn ảnh riêng tư. Ảnh bài viết vẫn ở bucket post-images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;
create policy "listing images: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "listing images: list own files" on storage.objects for select to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "listing images: delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- 5. Đóng những bảng ứng dụng chưa dùng
-- Tin nhắn chưa có giao diện: để mở thì người lạ vẫn gửi được qua API mà không ai thấy hay chặn. Tỷ giá lấy từ nguồn ngoài.
revoke all on public.conversations, public.messages, public.exchange_rates from anon, authenticated;

commit;
