-- Ba lỗi cũ còn ghi trong docs/KNOWN_ISSUES.md, sửa khi soát toàn web 28/12/2026. Chỉ thêm (hàm, bảng, trigger), không đổi hàm đang có. Hoàn tác: no_cu_rollback.sql.
begin;

-- 8-2. Đổi mật khẩu xong thì máy khác thôi nhận thông báo đẩy. Ứng dụng gọi kèm địa chỉ của chính máy đang dùng để giữ lại.
create function public.keep_push_device(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from private.push_devices where user_id = auth.uid() and endpoint is distinct from p_endpoint $$;
revoke execute on function public.keep_push_device(text) from public, anon;
grant execute on function public.keep_push_device(text) to authenticated;

-- 3-8. Tin đã xóa thì không sống lại khi một máy khác lưu form sửa đang mở dở. Chỉ nhớ mã tin, không nhớ nội dung hay người đăng.
create table private.deleted_listings (id uuid primary key, deleted_at timestamptz not null default now());
alter table private.deleted_listings enable row level security;
revoke all on private.deleted_listings from public, anon, authenticated;
create function private.remember_deleted_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into private.deleted_listings (id) values (old.id) on conflict do nothing; return null; end $$;
create function private.refuse_deleted_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.deleted_listings where id = new.id) then raise exception 'Tin này đã bị xóa' using errcode = 'CB031'; end if;
  return new;
end $$;
revoke execute on function private.remember_deleted_listing(), private.refuse_deleted_listing() from public, anon, authenticated;
create trigger listing_remember_deleted after delete on public.listings for each row execute function private.remember_deleted_listing();
create trigger listing_stays_deleted before insert on public.listings for each row execute function private.refuse_deleted_listing();

-- 9-5. Số bình luận trên thẻ bài: câu trả lời nằm dưới một bình luận bị ẩn thì không ai đọc được, nên không đếm. Chạy sau post_comments_effects (theo tên).
create function private.readable_comments(p_post uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.post_comments c left join public.post_comments p on p.id = c.parent_id where c.post_id = p_post and c.status = 'published' and p.status is distinct from 'hidden' $$;
create function private.recount_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_post uuid := coalesce(new.post_id, old.post_id);
begin update public.posts set comment_count = private.readable_comments(v_post) where id = v_post; return null; end $$;
revoke execute on function private.readable_comments(uuid), private.recount_comments() from public, anon, authenticated;
create trigger post_comments_recount after insert or delete or update of status on public.post_comments for each row execute function private.recount_comments();
update public.posts set comment_count = private.readable_comments(id) where comment_count <> private.readable_comments(id);
commit;
