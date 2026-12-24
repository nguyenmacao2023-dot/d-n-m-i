-- Hoàn tác block_scope.sql. Lượt theo dõi đã bỏ không tự quay lại.
begin;
drop trigger block_ends_follow on public.user_blocks;
drop trigger b_refuse_blocked on public.post_comments;
drop trigger b_refuse_blocked on public.post_likes;
drop trigger b_refuse_blocked on public.user_follows;
drop function private.block_ends_follow();
drop function private.refuse_blocked();
commit;
