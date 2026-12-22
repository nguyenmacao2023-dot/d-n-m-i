-- Chợ Tốt Macao V17: phần ứng dụng cần để tìm kiếm không dấu, xếp theo giá và lưu tin trong một lần.
-- Chạy SAU 20261222190000_v17_listings.sql. Chỉ thêm, không xóa bảng, cột hay dữ liệu.
-- Đã áp dụng vào dự án CHỢ MACAO ngày 22/12/2026. Không chạy lại ở đó; thay đổi sau này viết thành file mới.
begin;

-- ---------------------------------------------------------------- 1. Tìm không dấu: gõ "pho" ra "Phở"
create function private.fold(p_text text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(regexp_replace(replace(replace(normalize(coalesce(p_text, ''), nfd), 'đ', 'd'), 'Đ', 'D'), '[\u0300-\u036f]', '', 'g'))
$$;
grant execute on function private.fold(text) to anon, authenticated;

alter table public.listings
  add column search_text text not null default '',
  -- Xếp theo giá trong từng loại tiền (không tự quy đổi), tin không ghi giá nằm cuối.
  add column price_group smallint generated always as (case when price is null then 9 when currency = 'MOP' then 1 when currency = 'VND' then 2 when currency = 'HKD' then 3 when currency = 'CNY' then 4 else 5 end) stored;
alter table public.posts
  add column search_text text generated always as (private.fold(content)) stored;

create or replace function private.stamp_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then new.published_at := coalesce(new.published_at, now()); end if;
  if tg_op = 'UPDATE' and (new.title, new.description, new.price, new.status, new.category_data) is distinct from (old.title, old.description, old.price, old.status, old.category_data) then
    new.updated_at := now();
  end if;
  new.search_text := private.fold(concat_ws(' ', new.title, new.description, (select c.name_vi from public.categories c where c.id = new.category_id)));
  return new;
end $$;
update public.listings set search_text = private.fold(concat_ws(' ', title, description)) where search_text = '';

create index listings_new_idx on public.listings (published_at desc, id desc) where status = 'published' and not is_hidden;
create index favorites_listing_idx on public.favorites (listing_id);
create index store_follows_store_idx on public.store_follows (store_id);
create index listings_store_idx on public.listings (store_id);
create index stores_owner_idx on public.stores (owner_id);

-- Nối tin đăng với hồ sơ người đăng để lấy tên trong cùng một truy vấn.
alter table public.listings add constraint listings_owner_profile_fkey foreign key (owner_id) references public.profiles(id) on delete cascade;

-- ---------------------------------------------------------------- 2. Tên hiển thị nhập lúc đăng ký
alter table public.profiles add constraint profile_name_length check (char_length(btrim(display_name)) between 1 and 60);
create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60);
begin
  insert into public.profiles (id, display_name) values (new.id, case when v_name <> '' then v_name else 'Thành viên Macao' end) on conflict (id) do nothing;
  return new;
end $$;

-- ---------------------------------------------------------------- 3. Lưu tin và bài viết trong một lần
-- Chạy bằng quyền của người gọi nên mọi RLS và quyền theo cột vẫn áp dụng. Mã do ứng dụng tạo: mạng chập chờn mà gửi lại cùng mã thì không sinh tin trùng.
grant insert (id) on public.listings, public.posts to authenticated;

create function public.save_listing(p_id uuid, p_data jsonb, p_images text[]) returns void
language plpgsql set search_path = '' as $$
declare v public.listings := jsonb_populate_record(null::public.listings, p_data);
begin
  update public.listings set category_id = v.category_id, title = btrim(v.title), description = btrim(v.description), price = v.price, currency = v.currency, area = v.area, category_data = coalesce(v.category_data, '{}')
    where id = p_id and owner_id = auth.uid();
  if not found then
    insert into public.listings (id, owner_id, category_id, title, description, price, currency, area, category_data, status)
      values (p_id, auth.uid(), v.category_id, btrim(v.title), btrim(v.description), v.price, v.currency, v.area, coalesce(v.category_data, '{}'), 'published');
  end if;
  insert into public.listing_contacts (listing_id, phone) values (p_id, btrim(p_data ->> 'phone')) on conflict (listing_id) do update set phone = excluded.phone;
  delete from public.listing_images where listing_id = p_id;
  insert into public.listing_images (listing_id, storage_path, sort_order) select p_id, x.path, x.n - 1 from unnest(coalesce(p_images, '{}')) with ordinality as x(path, n);
end $$;

create function public.save_post(p_id uuid, p_topic public.post_topic, p_content text, p_visibility public.post_visibility, p_images text[]) returns void
language plpgsql set search_path = '' as $$
begin
  if btrim(coalesce(p_content, '')) = '' and coalesce(cardinality(p_images), 0) = 0 then raise exception 'Bài viết đang trống' using errcode = '23514'; end if;
  update public.posts set topic = p_topic, content = btrim(p_content), visibility = p_visibility where id = p_id and author_id = auth.uid() and post_type = 'community';
  if not found then
    insert into public.posts (id, author_id, topic, content, visibility) values (p_id, auth.uid(), p_topic, btrim(p_content), p_visibility);
  end if;
  delete from public.post_media where post_id = p_id;
  insert into public.post_media (post_id, storage_path, sort_order) select p_id, x.path, x.n - 1 from unnest(coalesce(p_images, '{}')) with ordinality as x(path, n);
end $$;
revoke execute on function public.save_listing(uuid, jsonb, text[]), public.save_post(uuid, public.post_topic, text, public.post_visibility, text[]) from public, anon;
grant execute on function public.save_listing(uuid, jsonb, text[]), public.save_post(uuid, public.post_topic, text, public.post_visibility, text[]) to authenticated;

commit;
