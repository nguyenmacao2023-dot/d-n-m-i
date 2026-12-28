-- Hoàn tác link_limit.sql. Bình luận đã gắn vẫn còn, chỉ bỏ giới hạn ba lần.
begin;
drop trigger c_limit_links on public.post_comments;
drop function private.limit_comment_links();
commit;
