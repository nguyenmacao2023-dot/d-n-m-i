-- Hoàn tác security_fixes.sql. Không mất dữ liệu; các lỗi đã vá sẽ quay lại. Số đếm đã tính đúng thì giữ nguyên.
begin;
create or replace function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push_out(new.recipient_id, 'notification', new.id);
  return null;
end $$;
alter table public.listing_contacts drop constraint listing_contact_raw_length;
alter table public.stores drop constraint store_raw_length;
alter table public.profiles drop constraint profile_name_raw_length;
alter table public.listings drop constraint listing_title_raw_length;
alter table public.profiles drop constraint profile_contact_length;
alter table public.listings drop constraint listing_location_length;
alter table public.post_media drop constraint post_media_path_shape;
alter table public.listing_images drop constraint listing_image_path_shape;
drop policy "files sit directly in own folder" on storage.objects;
grant update on public.favorites, public.store_follows to authenticated;
commit;
