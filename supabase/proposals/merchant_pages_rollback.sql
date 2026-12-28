-- Hoàn tác merchant_pages.sql. Mất: nội dung trang theo nghề, lượt cho nổi và số liệu đã đếm. Tắt công tắc quanHang trên web trước khi chạy.
begin;
drop function public.log_store_hit(uuid, text);
drop function public.boost_store(uuid);
drop table private.store_hits;
drop table public.store_stats;
drop trigger c_guard_store_page on public.stores;
drop function private.guard_store_page();
create or replace function public.save_store(p_id uuid, p_data jsonb) returns void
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
alter table public.stores
  drop constraint store_today_length, drop constraint store_price_list_shape, drop constraint store_gallery_own,
  drop column area_only, drop column today_note, drop column today_at, drop column price_list, drop column gallery, drop column verify_asked_at, drop column boost_until, drop column boost_day;
drop function private.valid_price_list(jsonb);
drop function private.own_files(text[], uuid);
commit;
