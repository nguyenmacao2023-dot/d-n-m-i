-- Hoàn tác listing_offers.sql. Mất: mọi gợi ý đã gửi và lời báo loại này. Tắt goiY trong js/core/config.js trước.
-- Loại thông báo 'listing_offer' vẫn nằm trong danh sách loại, vì Postgres không gỡ được một giá trị; không ai dùng tới thì vô hại.
begin;
create or replace function private.clear_listing_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.type::text in ('listing_new', 'listing_match');
  return null;
end $$;
drop function public.offer_listing(uuid, uuid, uuid, text), public.offer_state(uuid), public.my_offers(uuid), public.decline_offer(uuid), public.withdraw_offer(uuid), private.live_offers(uuid), private.is_seeking(public.listings);
drop table public.listing_offers;
delete from public.notifications where type::text = 'listing_offer';
commit;
