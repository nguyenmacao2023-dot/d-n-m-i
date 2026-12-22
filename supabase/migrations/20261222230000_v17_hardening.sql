-- Chợ Tốt Macao V17: chống spam, chống gom số điện thoại, giới hạn kho ảnh, tăng tốc đọc.
-- Chạy SAU 20261222210000_v17_chat.sql. Không xóa bảng, cột hay dữ liệu. Không nới quyền nào.
begin;

-- ---------------------------------------------------------------- 1. Giới hạn số lần tạo nội dung mỗi giờ
-- Đếm theo người dùng trong private.throttle, nên xóa bài rồi đăng lại vẫn bị tính. Sửa bài hoặc gửi lại cùng một mã thì không tính.
create function private.count_action(p_kind text, p_max int, p_seconds int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_hits int;
begin
  if v_me is null then return; end if; -- việc do máy chủ hoặc Dashboard làm
  insert into private.throttle as x (key, hits, resets_at) values (p_kind || ':' || v_me::text, 1, now() + make_interval(secs => p_seconds))
    on conflict (key) do update set hits = case when x.resets_at <= now() then 1 else x.hits + 1 end, resets_at = case when x.resets_at <= now() then excluded.resets_at else x.resets_at end
    returning hits into v_hits;
  if v_hits > p_max then raise exception 'Thao tác quá nhanh' using errcode = 'PT429'; end if;
end $$;
create function private.limit_rate() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.count_action(tg_argv[0], tg_argv[1]::int, 3600);
  return new;
end $$;
create trigger a_limit_rate before insert on public.listings for each row execute function private.limit_rate('listing', '20');
create trigger a_limit_rate before insert on public.posts for each row when (new.post_type = 'community') execute function private.limit_rate('post', '20');
create trigger a_limit_rate before insert on public.post_comments for each row execute function private.limit_rate('comment', '100');
create trigger a_limit_rate before insert on public.reports for each row execute function private.limit_rate('report', '20');
create trigger a_limit_rate before insert on public.user_follows for each row execute function private.limit_rate('follow', '120');
create trigger a_limit_rate before insert on public.post_likes for each row execute function private.limit_rate('like', '600');

-- ---------------------------------------------------------------- 2. Số điện thoại người đăng: xem từng tin, không tải được cả bảng
drop policy "contacts of visible listings" on public.listing_contacts;
create policy "owner reads contact" on public.listing_contacts for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create function public.listing_contact(p_listing uuid) returns table (phone text, whatsapp text)
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_owner uuid;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select l.owner_id into v_owner from public.listings l where l.id = p_listing and ((l.status = 'published' and not l.is_hidden) or l.owner_id = v_me);
  if v_owner is null then return; end if;
  if v_owner <> v_me then perform private.count_action('contact', 60, 3600); end if;
  return query select c.phone, c.whatsapp from public.listing_contacts c where c.listing_id = p_listing;
end $$;

-- ---------------------------------------------------------------- 3. Kho ảnh: ứng dụng luôn thu nhỏ ảnh nên mỗi tệp chỉ vài trăm KB
update storage.buckets set file_size_limit = 2097152 where id in ('listing-images', 'post-images') and file_size_limit > 2097152;
create function private.can_upload() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 600 and count(*) filter (where o.created_at > now() - interval '1 hour') < 200
  from storage.objects o where o.bucket_id in ('listing-images', 'post-images') and o.name collate "C" >= auth.uid()::text || '/' and o.name collate "C" < auth.uid()::text || '0' -- '0' đứng ngay sau '/'
$$;
create policy "upload quota" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('listing-images', 'post-images') or (select private.can_upload()));

-- ---------------------------------------------------------------- 4. Tốc độ
-- Cùng điều kiện với private.can_view, nhưng bài công khai được xét ngay trong truy vấn thay vì gọi hàm cho từng dòng.
alter policy "read visible posts" on public.posts using (
  (status = 'published' and visibility = 'public' and case post_type
    when 'community' then exists (select 1 from public.profiles p where p.id = author_id and p.is_public)
    else exists (select 1 from public.listings l where l.id = listing_id and l.status = 'published' and not l.is_hidden) end)
  or (author_id = (select auth.uid()) and status <> 'deleted')
  or (select private.is_admin())
  or (visibility = 'followers' and private.can_view(author_id, post_type, visibility, status, listing_id)));

-- Hỏi "ai đang đăng nhập" một lần cho cả truy vấn thay vì một lần cho mỗi dòng. Điều kiện giữ nguyên.
do $$
declare p record; v_using text; v_check text;
begin
  for p in select * from pg_policies where schemaname = 'public' loop
    v_using := regexp_replace(p.qual, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    v_check := regexp_replace(p.with_check, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    if v_using is distinct from p.qual or v_check is distinct from p.with_check then
      execute format('alter policy %I on public.%I', p.policyname, p.tablename) || coalesce(' using (' || v_using || ')', '') || coalesce(' with check (' || v_check || ')', '');
    end if;
  end loop;
end $$;
alter policy "visible listings are readable" on public.listings
  using ((status = 'published' and not is_hidden) or owner_id = (select auth.uid()) or (select private.is_admin()));

-- Khóa ngoại chưa có chỉ mục: xóa một bài hay một tài khoản sẽ phải quét cả bảng.
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_post_idx on public.notifications (post_id);
create index notifications_comment_idx on public.notifications (comment_id);
create index reports_listing_idx on public.reports (listing_id);
create index reports_store_idx on public.reports (store_id);
create index reports_reviewed_by_idx on public.reports (reviewed_by);
create index store_categories_category_idx on public.store_categories (category_id);

-- ---------------------------------------------------------------- 5. Ai gọi được hàm nào
-- Danh mục chỉ sửa ở Dashboard. RLS vốn đã chặn; bỏ luôn quyền thừa.
revoke insert, update, delete on public.categories from anon, authenticated;
revoke execute on function private.count_action(text, int, int), private.limit_rate(), private.can_upload(), public.listing_contact(uuid) from public, anon, authenticated;
grant execute on function private.can_upload(), public.listing_contact(uuid) to authenticated;

commit;
