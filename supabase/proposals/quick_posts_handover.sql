-- Duyệt tin đăng nhanh: chuyển tin vừa đăng sang đứng tên người gửi. Chạy sau quick_posts_account.sql và anonymous_posts.sql.
-- Ảnh đã tải lên nằm trong thư mục của quản trị viên, nên ghi nhớ để chủ mới sửa tin vẫn giữ được ảnh đó.
create table private.handed_images (
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null,
  primary key (listing_id, storage_path)
);

create function private.was_handed(p_listing uuid, p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.handed_images where listing_id = p_listing and storage_path = p_path)
$$;
revoke execute on function private.was_handed(uuid, text) from public, anon;
grant execute on function private.was_handed(uuid, text) to authenticated;

alter policy "listing images from own folder (insert)" on public.listing_images
  with check (split_part(storage_path, '/', 1) = (select auth.uid())::text or private.was_handed(listing_id, storage_path));
alter policy "listing images from own folder (update)" on public.listing_images
  with check (split_part(storage_path, '/', 1) = (select auth.uid())::text or private.was_handed(listing_id, storage_path));

-- Người nhận lấy từ chính tin chờ, không nhận từ máy khách; chỉ chuyển tin quản trị viên đang đứng tên.
create function public.hand_over_listing(p_listing uuid, p_quick uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select user_id into v_user from public.quick_posts where id = p_quick;
  if v_user is null or v_user = auth.uid() then return false; end if;
  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;
  update public.listings set owner_id = v_user, category_data = category_data - 'proxy' - 'seller'
    where id = p_listing and owner_id = auth.uid() and store_id is null;
  if not found then return false; end if;
  insert into private.handed_images select listing_id, storage_path from public.listing_images where listing_id = p_listing on conflict do nothing;
  update public.posts set author_id = v_user where listing_id = p_listing;
  return true;
end $$;
revoke execute on function public.hand_over_listing(uuid, uuid) from public, anon;
grant execute on function public.hand_over_listing(uuid, uuid) to authenticated;
