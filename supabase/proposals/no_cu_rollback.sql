-- Hoàn tác no_cu.sql. Danh sách mã tin đã xóa mất; số bình luận trở lại cách đếm cũ ở lần bình luận kế tiếp.
begin;
drop trigger post_comments_recount on public.post_comments;
drop trigger listing_remember_deleted on public.listings;
drop trigger listing_stays_deleted on public.listings;
drop function public.keep_push_device(text), private.remember_deleted_listing(), private.refuse_deleted_listing(), private.recount_comments(), private.readable_comments(uuid);
drop table private.deleted_listings;
commit;
