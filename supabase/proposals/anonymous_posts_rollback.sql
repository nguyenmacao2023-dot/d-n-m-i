-- Hoàn tác anonymous_posts.sql (và anonymous_posts_kin.sql nếu đã chạy: chạy anonymous_posts_kin_rollback.sql TRƯỚC tệp này).
-- TRƯỚC KHI CHẠY: tắt cờ anDanh trong js/core/config.js (LIVE_READY) và đẩy mã, để web thôi gọi các hàm sắp bị xóa.
-- Mất gì:
--   * Bảng private.anon_authors (ai đứng sau nội dung ẩn danh) bị XÓA và không lấy lại được. Muốn giữ thì chép ra trước:
--       select a.kind, a.id, a.user_id, p.display_name from private.anon_authors a join public.profiles p on p.id = a.user_id;
--   * Bài, bình luận, tin ẩn danh ĐANG CÓ được giữ nguyên dưới tên "Người dùng ẩn danh", nhưng người viết thật không còn sửa, xóa,
--     gia hạn hay nhận thông báo cho chúng nữa; quản trị viên vẫn ẩn và xóa được như mọi nội dung khác.
--     Muốn xóa hết nội dung ẩn danh thì chạy thêm câu ở cuối tệp (đang để trong chú thích).
--   * Ảnh của tin ẩn danh vẫn nằm trong kho listing-images, thư mục 00000000-0000-4000-8000-00000000a0a0.
-- Hàm, chính sách và ràng buộc trở lại đúng bản ở 20261222120000_social_discovery.sql, 20261222230000_v17_hardening.sql,
-- 20261223030000_v17_expiry.sql và saved_searches.sql. Sáu hàm mà anonymous_posts.sql sửa bằng cách thay chữ thì được thay ngược lại,
-- nên các thay đổi khác tới sau trên những hàm đó (nếu có) vẫn còn; chữ không khớp thì tệp dừng và không đổi gì.
begin;

-- ---------------------------------------------------------------- 1. Sáu hàm sửa bằng cách thay chữ: thay ngược lại
do $do$
declare r record; d text; n text;
begin
  for r in select * from (values
    ('public.listing_contact(uuid)', 'l.owner_id = v_me);', '(l.owner_id = v_me or private.mine_anon(''listing'', l.id)));'),
    ('public.renew_listing(uuid)', 'owner_id = auth.uid()', '(owner_id = auth.uid() or private.mine_anon(''listing'', id))'),
    ('private.clear_expiry_notice()', 'n.recipient_id = new.owner_id', 'n.recipient_id = coalesce(private.anon_owner(''listing'', new.id), new.owner_id)'),
    ('private.expire_listings()', 'select l.owner_id, l.owner_id,', 'select coalesce(private.anon_owner(''listing'', l.id), l.owner_id), l.owner_id,'),
    ('private.expire_listings()', 'n.recipient_id = l.owner_id', 'n.recipient_id = coalesce(private.anon_owner(''listing'', l.id), l.owner_id)'),
    ('private.tell_saved_searches()', 'l.owner_id <> q.user_id and not private.is_blocked(q.user_id, l.owner_id)', 'coalesce(private.anon_owner(''listing'', l.id), l.owner_id) <> q.user_id and not private.is_blocked(q.user_id, l.owner_id)'),
    ('public.admin_reports(boolean)', 'x.owner_id, o.display_name,', 'coalesce(private.anon_owner(r.target_type::text, r.target_id), x.owner_id), o.display_name || case when private.anon_owner(r.target_type::text, r.target_id) is null then '''' else '' (đăng ẩn danh)'' end,'),
    ('public.admin_reports(boolean)', 'o.id = x.owner_id', 'o.id = coalesce(private.anon_owner(r.target_type::text, r.target_id), x.owner_id)')
  ) as x(fn, old, new)
  loop
    d := pg_get_functiondef(r.fn::regprocedure);
    n := replace(d, r.new, r.old);
    if n = d then raise exception '% khác dự kiến, chưa hoàn tác gì', r.fn; end if;
    execute n;
  end loop;
end $do$;

-- ---------------------------------------------------------------- 2. Bốn hàm thay cả thân: bản ở 20261222120000_social_discovery.sql
create or replace function public.delete_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.post_comments set status = 'deleted', content = '' where id = p_comment and author_id = auth.uid() and status = 'published';
  if not found then raise exception 'Bạn chỉ xóa được bình luận của mình' using errcode = '42501'; end if;
end $$;
create or replace function private.on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_delta int; v_post_author uuid; v_parent_author uuid;
begin
  v_delta := (case when tg_op <> 'DELETE' and new.status = 'published' then 1 else 0 end) - (case when tg_op <> 'INSERT' and old.status = 'published' then 1 else 0 end);
  if v_delta <> 0 then update public.posts set comment_count = comment_count + v_delta where id = coalesce(new.post_id, old.post_id); end if;
  if tg_op = 'INSERT' then
    select author_id into v_post_author from public.posts where id = new.post_id;
    select author_id into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> new.author_id then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id) values (v_parent_author, new.author_id, 'reply', new.post_id, new.id);
    end if;
    if v_post_author <> new.author_id and v_post_author is distinct from v_parent_author then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id) values (v_post_author, new.author_id, 'comment', new.post_id, new.id);
    end if;
  elsif tg_op = 'UPDATE' and new.status <> 'published' then
    delete from public.notifications where comment_id = new.id;
  end if;
  return null;
end $$;
create or replace function private.on_like() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_author uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id returning author_id into v_author;
    if v_author <> new.user_id then
      insert into public.notifications (recipient_id, actor_id, type, post_id) values (v_author, new.user_id, 'like', new.post_id) on conflict do nothing;
    end if;
  else
    update public.posts set like_count = like_count - 1 where id = old.post_id;
    delete from public.notifications where type = 'like' and post_id = old.post_id and actor_id = old.user_id;
  end if;
  return null;
end $$;
create or replace function private.sync_listing_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' then
    insert into public.profiles (id) values (new.owner_id) on conflict (id) do nothing;
    insert into public.posts (author_id, post_type, listing_id, created_at)
      values (new.owner_id, 'listing', new.id, now()) on conflict (listing_id) do nothing;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- 3. Chính sách và ràng buộc
alter policy "delete own posts" on public.posts using (author_id = (select auth.uid()) and post_type = 'community');
alter policy "owners update listings" on public.listings using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
alter policy "owners delete listings" on public.listings using (owner_id = (select auth.uid()));
alter policy "visible listings are readable" on public.listings using ((status = 'published' and not is_hidden) or owner_id = (select auth.uid()) or (select private.is_admin()));
drop policy "anon listing images: upload" on storage.objects;
drop policy "anon listing images: see own" on storage.objects;
drop policy "anon listing images: delete own" on storage.objects;
alter table public.user_follows drop constraint follow_not_anon;
alter table public.user_blocks drop constraint block_not_anon;
alter table public.conversations drop constraint seller_not_anon;

-- ---------------------------------------------------------------- 4. Trigger, hàm và bảng của riêng phần ẩn danh
drop trigger drop_anon_content on public.profiles;
drop trigger drop_anon_listing on public.listings;
drop trigger guard_anon_listing on public.listings;
drop function public.admin_anon_author(text, uuid), public.save_anon_listing(uuid, jsonb, text[]), public.add_anon_comment(uuid, uuid, text, uuid),
  public.save_anon_post(uuid, public.post_topic, text), public.my_anon(), private.drop_anon_content(), private.drop_anon_listing(), private.guard_anon_listing(),
  private.mine_anon(text, uuid), private.anon_owner(text, uuid);
do $do$ declare n bigint; begin
  select count(*) into n from private.anon_authors;
  if n > 0 then raise notice 'Bỏ bảng private.anon_authors: mất dấu người viết thật của % nội dung ẩn danh', n; end if;
end $do$;
drop table private.anon_authors;

-- Tài khoản chung chỉ bị xóa khi không còn đứng tên nội dung nào (xóa tài khoản là xóa luôn nội dung của nó).
delete from auth.users u where u.id = '00000000-0000-4000-8000-00000000a0a0'
  and not exists (select 1 from public.posts p where p.author_id = u.id) and not exists (select 1 from public.post_comments c where c.author_id = u.id)
  and not exists (select 1 from public.listings l where l.owner_id = u.id);
delete from public.profiles p where p.id = '00000000-0000-4000-8000-00000000a0a0' and not exists (select 1 from auth.users u where u.id = p.id);

commit;

-- TÙY CHỌN, chỉ khi chủ dự án muốn gỡ hết nội dung ẩn danh (KHÔNG lấy lại được; ảnh trong kho phải xóa riêng trong Dashboard):
-- delete from auth.users where id = '00000000-0000-4000-8000-00000000a0a0';
