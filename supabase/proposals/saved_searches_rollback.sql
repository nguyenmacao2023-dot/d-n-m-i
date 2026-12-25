-- Hoàn tác saved_searches.sql. Mất: các tìm kiếm đã bật chuông (trên máy người dùng thì vẫn còn) và các lời báo loại này.
-- Loại thông báo 'listing_match' vẫn nằm trong danh sách loại, vì Postgres không gỡ được một giá trị; không ai dùng tới thì vô hại.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname = 'v17-saved-searches'; end if; end $$;
create or replace function private.clear_listing_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.type::text = 'listing_new';
  return null;
end $$;
drop table public.saved_searches;
drop function private.tell_saved_searches(), private.fits_search(public.listings, jsonb), private.has_word(text, text), private.guard_search();
delete from public.notifications where type::text = 'listing_match';
commit;
