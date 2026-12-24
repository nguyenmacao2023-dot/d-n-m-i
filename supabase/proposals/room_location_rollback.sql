-- Hoàn tác room_location.sql. Không đụng tới dữ liệu: địa điểm đã được làm tròn thì vẫn là điểm đã làm tròn.
begin;
drop trigger if exists guard_room_place on public.listings;
drop function if exists private.guard_room_place();
commit;
