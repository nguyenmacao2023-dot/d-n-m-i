-- CHƯA áp dụng vào database nào. ĐỔI CÁCH CHẶN HOẠT ĐỘNG nên cần chủ dự án quyết định, không chỉ duyệt kỹ thuật. Thử ở máy: bash supabase/tests/run_local.sh
-- Hiện nay (docs/CHAT.md) chặn chỉ áp dụng cho chat và gọi: người bị chặn vẫn bình luận, theo dõi lại, làm điện thoại người chặn reo kèm nội dung bình luận, và đọc bài "người theo dõi".
-- Bản này: hai người đã chặn nhau thì không theo dõi, thích hay bình luận bài của nhau; chặn là bỏ theo dõi hai chiều. Bài công khai vẫn đọc được. Bỏ chặn không tự theo dõi lại.
-- Chạy SAU audit_fixes.sql. Các cặp đã chặn từ trước cũng bị bỏ theo dõi (mục cuối). Hoàn tác: block_scope_rollback.sql, không trả lại lượt theo dõi đã bỏ.
begin;

create function private.refuse_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_me uuid; v_others uuid[];
begin
  case tg_table_name
    when 'user_follows' then v_me := new.follower_id; v_others := array[new.following_id];
    when 'post_likes' then v_me := new.user_id; v_others := array(select author_id from public.posts where id = new.post_id);
    else v_me := new.author_id; v_others := array(select author_id from public.posts where id = new.post_id union all select author_id from public.post_comments where id = new.parent_id);
  end case;
  if exists (select 1 from unnest(v_others) o where private.is_blocked(v_me, o)) then raise exception 'Không thực hiện được với người này' using errcode = 'CB001'; end if;
  return new;
end $$;
create trigger b_refuse_blocked before insert on public.user_follows for each row execute function private.refuse_blocked();
create trigger b_refuse_blocked before insert on public.post_likes for each row execute function private.refuse_blocked();
create trigger b_refuse_blocked before insert on public.post_comments for each row execute function private.refuse_blocked();

create function private.block_ends_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.user_follows where (follower_id, following_id) in ((new.blocker_id, new.blocked_id), (new.blocked_id, new.blocker_id));
  return null;
end $$;
create trigger block_ends_follow after insert on public.user_blocks for each row execute function private.block_ends_follow();
revoke execute on function private.refuse_blocked(), private.block_ends_follow() from public, anon, authenticated;

delete from public.user_follows f using public.user_blocks b where (f.follower_id, f.following_id) in ((b.blocker_id, b.blocked_id), (b.blocked_id, b.blocker_id));
commit;
