-- Chợ Tốt Macao: phần cộng đồng cho mục Khám phá.
-- Chạy SAU supabase/schema.sql. Chỉ thêm và siết quyền, không xóa bảng hay dữ liệu.
-- Đã áp dụng vào dự án CHỢ MACAO ngày 22/12/2026. Không chạy lại; thay đổi sau này viết thành file mới.
--
-- Tái sử dụng: profiles, user_roles, listings, favorites, stores, store_follows, reports.
-- Thêm mới:    posts, post_media, post_likes, post_comments, user_follows, notifications.
begin;

-- ---------------------------------------------------------------- 1. Vá các quyền đang quá rộng
create schema if not exists private;           -- không mở qua API
grant usage on schema private to anon, authenticated;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;

-- Vai trò: chỉ đọc được của mình, không ai ghi được từ trình duyệt.
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;
create policy "users read own roles" on public.user_roles for select using (user_id = auth.uid());

-- Hồ sơ: thêm giới thiệu, chế độ riêng tư, số đếm. Số điện thoại và WhatsApp không còn đọc được qua bảng.
alter table public.profiles
  add column bio text check (char_length(bio) <= 300),
  add column is_public boolean not null default true,
  add column follower_count int not null default 0,
  add column following_count int not null default 0;
drop policy "profiles readable" on public.profiles;
create policy "public or own profiles readable" on public.profiles for select using (is_public or id = auth.uid() or private.is_admin());
revoke all on public.profiles from anon, authenticated;
grant select (id, display_name, avatar_url, bio, is_public, follower_count, following_count, preferred_currency, created_at) on public.profiles to anon, authenticated;
grant insert (id, display_name, avatar_url, bio, phone, whatsapp, preferred_currency, is_public) on public.profiles to authenticated;
grant update (display_name, avatar_url, bio, phone, whatsapp, preferred_currency, is_public) on public.profiles to authenticated;

create function public.get_my_contact() returns table (phone text, whatsapp text)
language sql stable security definer set search_path = '' as $$
  select p.phone, p.whatsapp from public.profiles p where p.id = auth.uid()
$$;

-- Tên và ảnh đại diện luôn hiện cạnh bài/bình luận, kể cả khi hồ sơ riêng tư.
create view public.public_authors as select id, display_name, avatar_url, is_public from public.profiles;
revoke all on public.public_authors from anon, authenticated;
grant select on public.public_authors to anon, authenticated;

-- Mỗi tài khoản luôn có hồ sơ.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute function private.create_profile();
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- Cửa hàng: chủ quán không tự bật được huy hiệu xác minh.
revoke insert, update on public.stores from anon, authenticated;
grant insert (owner_id, name, description, logo_url, cover_url, phone, whatsapp, address, location_label, opening_hours) on public.stores to authenticated;
grant update (name, description, logo_url, cover_url, phone, whatsapp, address, location_label, opening_hours) on public.stores to authenticated;

-- Tin đăng: cờ ẩn do quản trị viên quản lý và số lượt yêu thích do hệ thống đếm.
alter table public.listings
  add column is_hidden boolean not null default false,
  add column favorite_count int not null default 0;
update public.listings l set favorite_count = (select count(*) from public.favorites f where f.listing_id = l.id);
drop policy "published listings are readable" on public.listings;
create policy "visible listings are readable" on public.listings for select
  using ((status = 'published' and not is_hidden) or owner_id = auth.uid() or private.is_admin());
revoke insert, update on public.listings from anon, authenticated;
grant insert (owner_id, store_id, category_id, title, description, price, price_max, currency, location_label, status, category_data, published_at) on public.listings to authenticated;
grant update (store_id, category_id, title, description, price, price_max, currency, location_label, status, category_data, published_at) on public.listings to authenticated;
-- Chỉ chủ cửa hàng mới gắn được tin vào cửa hàng của mình (áp dụng thêm vào các policy sẵn có).
create policy "listing store must be own (insert)" on public.listings as restrictive for insert to authenticated
  with check (store_id is null or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
create policy "listing store must be own (update)" on public.listings as restrictive for update to authenticated
  using (true) with check (store_id is null or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
-- Ảnh của tin bị ẩn cũng phải ẩn theo.
drop policy "listing images readable for published listings or owner" on public.listing_images;
create policy "images readable with their listing" on public.listing_images for select
  using (exists (select 1 from public.listings l where l.id = listing_id));

-- ---------------------------------------------------------------- 2. Bảng mới
create type public.post_type as enum ('community', 'listing');
create type public.post_topic as enum ('share', 'question', 'experience');
create type public.post_visibility as enum ('public', 'followers', 'private');
create type public.content_status as enum ('published', 'hidden', 'deleted');
create type public.notification_type as enum ('like', 'comment', 'reply', 'follow');

create table public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint no_self_follow check (follower_id <> following_id)
);
create index user_follows_following_idx on public.user_follows (following_id);

-- Bài loại 'listing' chỉ trỏ tới tin đăng; tiêu đề, giá, tiền tệ, trạng thái luôn đọc từ listings.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  post_type public.post_type not null default 'community',
  topic public.post_topic,
  content text not null default '' check (char_length(content) <= 2000),
  listing_id uuid unique references public.listings(id) on delete cascade,
  visibility public.post_visibility not null default 'public',
  status public.content_status not null default 'published',
  like_count int not null default 0,
  comment_count int not null default 0,
  client_id uuid,                               -- chống gửi trùng khi mạng chập chờn
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  unique (author_id, client_id),
  constraint post_shape check (
    (post_type = 'community' and listing_id is null and topic is not null)
    or (post_type = 'listing' and listing_id is not null and topic is null and content = '' and visibility = 'public'))
);
create index posts_feed_idx on public.posts (created_at desc, id desc) where status = 'published';
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) <= 300),
  alt_text text check (char_length(alt_text) <= 200),
  sort_order smallint not null check (sort_order between 0 and 3),   -- tối đa 4 ảnh
  unique (post_id, sort_order)
);

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.post_comments(id) on delete cascade,
  content text not null,
  status public.content_status not null default 'published',
  client_id uuid,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  unique (author_id, client_id),
  constraint comment_length check (status = 'deleted' or (char_length(btrim(content)) >= 1 and char_length(content) <= 1000))
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_parent_idx on public.post_comments (parent_id);
create index post_comments_author_idx on public.post_comments (author_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type public.notification_type not null,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.post_comments(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;
-- Thích rồi bỏ thích nhiều lần không tạo thêm thông báo.
create unique index notifications_like_once on public.notifications (recipient_id, actor_id, post_id) where type = 'like';
create unique index notifications_follow_once on public.notifications (recipient_id, actor_id) where type = 'follow';

-- Mở rộng bảng reports sẵn có. target_id không có khóa ngoại để báo cáo còn lại sau khi nội dung bị xóa.
alter table public.reports
  add column target_type text check (target_type in ('post', 'comment', 'profile', 'listing', 'store')),
  add column target_id uuid,
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column reviewed_at timestamptz,
  add constraint report_details_length check (char_length(details) <= 500) not valid,
  add constraint report_reason_known check (reason in ('spam', 'abuse', 'illegal', 'false_info', 'privacy', 'other')) not valid;
update public.reports set target_type = case when listing_id is not null then 'listing' else 'store' end, target_id = coalesce(listing_id, store_id)
  where target_id is null and coalesce(listing_id, store_id) is not null;
create unique index reports_one_open on public.reports (reporter_id, target_type, target_id) where status = 'open';
create index reports_queue_idx on public.reports (status, created_at);

-- ---------------------------------------------------------------- 3. Ai xem được gì
create function private.can_view(p_author uuid, p_type public.post_type, p_visibility public.post_visibility, p_status public.content_status, p_listing uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
    or (p_author = auth.uid() and p_status <> 'deleted')
    or (p_status = 'published' and case
      when p_type = 'listing' then exists (select 1 from public.listings l where l.id = p_listing and l.status = 'published' and not l.is_hidden)
      when p_visibility = 'public' then exists (select 1 from public.profiles p where p.id = p_author and p.is_public)
      when p_visibility = 'followers' then exists (select 1 from public.user_follows f where f.follower_id = auth.uid() and f.following_id = p_author)
      else false end)
$$;
create function private.can_view_post(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts p where p.id = p_id and private.can_view(p.author_id, p.post_type, p.visibility, p.status, p.listing_id))
$$;
create function private.is_public_profile(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_id and is_public)
$$;

-- ---------------------------------------------------------------- 4. Trigger
-- Tin được xuất bản thì tự có một mục trong dòng tin (không sao chép giá hay trạng thái).
create function private.sync_listing_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' then
    insert into public.profiles (id) values (new.owner_id) on conflict (id) do nothing;
    insert into public.posts (author_id, post_type, listing_id, created_at)
      values (new.owner_id, 'listing', new.id, now()) on conflict (listing_id) do nothing;
  end if;
  return new;
end $$;
create trigger listings_feed_post after insert or update of status on public.listings for each row execute function private.sync_listing_post();
insert into public.posts (author_id, post_type, listing_id, created_at)
  select owner_id, 'listing', id, coalesce(published_at, created_at) from public.listings where status = 'published';

create function private.count_favorite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.listings set favorite_count = favorite_count + 1 where id = new.listing_id;
  else update public.listings set favorite_count = favorite_count - 1 where id = old.listing_id; end if;
  return null;
end $$;
create trigger favorites_count after insert or delete on public.favorites for each row execute function private.count_favorite();

create function private.on_like() returns trigger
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
create trigger post_likes_effects after insert or delete on public.post_likes for each row execute function private.on_like();

create function private.on_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
    update public.profiles set follower_count = follower_count + 1 where id = new.following_id;
    insert into public.notifications (recipient_id, actor_id, type) values (new.following_id, new.follower_id, 'follow') on conflict do nothing;
  else
    update public.profiles set following_count = following_count - 1 where id = old.follower_id;
    update public.profiles set follower_count = follower_count - 1 where id = old.following_id;
    delete from public.notifications where type = 'follow' and recipient_id = old.following_id and actor_id = old.follower_id;
  end if;
  return null;
end $$;
create trigger user_follows_effects after insert or delete on public.user_follows for each row execute function private.on_follow();

-- Chỉ hai tầng bình luận, trả lời phải nằm trong cùng bài.
create function private.check_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.post_comments c where c.id = new.parent_id and c.post_id = new.post_id and c.parent_id is null and c.status = 'published') then
    raise exception 'Không trả lời được bình luận này' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger post_comments_check before insert on public.post_comments for each row execute function private.check_comment();

create function private.on_comment() returns trigger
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
create trigger post_comments_effects after insert or delete or update of status on public.post_comments for each row execute function private.on_comment();

create function private.mark_edited() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.content is distinct from old.content then new.edited_at := now(); end if;
  return new;
end $$;
create trigger posts_edited before update of content on public.posts for each row execute function private.mark_edited();
create trigger comments_edited before update of content on public.post_comments for each row when (new.status = 'published') execute function private.mark_edited();

-- Chỉ báo cáo được thứ mình nhìn thấy và không phải của mình.
create function private.check_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  case new.target_type
    when 'post' then select author_id into v_owner from public.posts where id = new.target_id and private.can_view_post(id);
    when 'comment' then select author_id into v_owner from public.post_comments where id = new.target_id and status = 'published' and private.can_view_post(post_id);
    when 'profile' then select id into v_owner from public.profiles where id = new.target_id;
    when 'listing' then select owner_id into v_owner from public.listings where id = new.target_id and status = 'published' and not is_hidden; new.listing_id := new.target_id;
    when 'store' then select owner_id into v_owner from public.stores where id = new.target_id; new.store_id := new.target_id;
    else null;
  end case;
  if v_owner is null then raise exception 'Không tìm thấy nội dung cần báo cáo' using errcode = '23514'; end if;
  if v_owner = new.reporter_id then raise exception 'Không thể tự báo cáo nội dung của mình' using errcode = '23514'; end if;
  if new.reason = 'other' and coalesce(btrim(new.details), '') = '' then raise exception 'Hãy ghi rõ lý do' using errcode = '23514'; end if;
  return new;
end $$;
create trigger reports_check before insert on public.reports for each row execute function private.check_report();

-- ---------------------------------------------------------------- 5. RLS và quyền theo cột
alter table public.user_follows enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.notifications enable row level security;
revoke all on public.user_follows, public.posts, public.post_media, public.post_likes, public.post_comments, public.notifications, public.reports from anon, authenticated;

grant select on public.posts, public.post_media, public.post_comments to anon, authenticated;
grant insert (author_id, topic, content, visibility, client_id) on public.posts to authenticated;
grant update (topic, content, visibility) on public.posts to authenticated;
grant delete on public.posts to authenticated;
create policy "read visible posts" on public.posts for select using (private.can_view(author_id, post_type, visibility, status, listing_id));
create policy "create own posts" on public.posts for insert to authenticated with check (author_id = auth.uid() and post_type = 'community' and status = 'published');
create policy "edit own posts" on public.posts for update to authenticated using (author_id = auth.uid() and post_type = 'community' and status = 'published') with check (author_id = auth.uid());
create policy "delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid() and post_type = 'community');

grant insert (post_id, storage_path, alt_text, sort_order), update (alt_text), delete on public.post_media to authenticated;
create policy "read media of visible posts" on public.post_media for select using (private.can_view_post(post_id));
create policy "add media to own posts" on public.post_media for insert to authenticated with check (
  split_part(storage_path, '/', 1) = auth.uid()::text
  and exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid() and p.post_type = 'community'));
create policy "edit media of own posts" on public.post_media for update to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
create policy "remove media of own posts" on public.post_media for delete to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- Thích tin rao vặt dùng bảng favorites sẵn có, nên post_likes chỉ nhận bài cộng đồng.
grant select, delete on public.post_likes to authenticated;
grant insert (post_id, user_id) on public.post_likes to authenticated;
create policy "read own likes" on public.post_likes for select to authenticated using (user_id = auth.uid());
create policy "like visible posts" on public.post_likes for insert to authenticated with check (
  user_id = auth.uid() and private.can_view_post(post_id) and exists (select 1 from public.posts p where p.id = post_id and p.post_type = 'community'));
create policy "remove own likes" on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- Bình luận đã xóa vẫn đọc được dòng trống để giữ mạch trả lời. Xóa qua delete_comment().
grant insert (post_id, author_id, parent_id, content, client_id), update (content) on public.post_comments to authenticated;
create policy "read comments of visible posts" on public.post_comments for select using (
  private.can_view_post(post_id) and (status in ('published', 'deleted') or author_id = auth.uid() or private.is_admin()));
create policy "comment on visible posts" on public.post_comments for insert to authenticated with check (author_id = auth.uid() and status = 'published' and private.can_view_post(post_id));
create policy "edit own comments" on public.post_comments for update to authenticated using (author_id = auth.uid() and status = 'published') with check (author_id = auth.uid());

grant select, delete on public.user_follows to authenticated;
grant insert (follower_id, following_id) on public.user_follows to authenticated;
create policy "read own follow links" on public.user_follows for select to authenticated using (auth.uid() in (follower_id, following_id));
create policy "follow public profiles" on public.user_follows for insert to authenticated with check (follower_id = auth.uid() and private.is_public_profile(following_id));
create policy "unfollow or remove follower" on public.user_follows for delete to authenticated using (auth.uid() in (follower_id, following_id));

-- Thông báo chỉ do trigger tạo. Người nhận chỉ đổi được trạng thái đã đọc.
grant select, delete, update (read_at) on public.notifications to authenticated;
create policy "read own notifications" on public.notifications for select to authenticated using (recipient_id = auth.uid());
create policy "mark own notifications" on public.notifications for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "clear own notifications" on public.notifications for delete to authenticated using (recipient_id = auth.uid());

grant select on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reason, details) on public.reports to authenticated;
create policy "admins read reports" on public.reports for select to authenticated using (private.is_admin());

-- ---------------------------------------------------------------- 6. Thao tác có kiểm soát
create function public.delete_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.post_comments set status = 'deleted', content = '' where id = p_comment and author_id = auth.uid() and status = 'published';
  if not found then raise exception 'Bạn chỉ xóa được bình luận của mình' using errcode = '42501'; end if;
end $$;

create function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden where id = p_id;
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;

create function public.review_report(p_report uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  update public.reports set status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = p_report;
  if not found then raise exception 'Không tìm thấy báo cáo' using errcode = 'P0002'; end if;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.can_view(uuid, public.post_type, public.post_visibility, public.content_status, uuid), private.can_view_post(uuid), private.is_public_profile(uuid) to anon, authenticated;
revoke execute on function public.get_my_contact(), public.delete_comment(uuid), public.moderate_content(text, uuid, boolean), public.review_report(uuid, text) from public, anon;
grant execute on function public.get_my_contact(), public.delete_comment(uuid), public.moderate_content(text, uuid, boolean), public.review_report(uuid, text) to authenticated;

-- Dòng tin: một truy vấn lấy đủ tác giả, tin đăng và số đếm. security_invoker giữ nguyên RLS của người xem.
create view public.feed_items with (security_invoker = true) as
  select p.id, p.post_type, p.topic, p.content, p.visibility, p.created_at, p.edited_at, p.comment_count,
    case when p.post_type = 'listing' then l.favorite_count else p.like_count end as like_count,
    p.author_id, a.display_name as author_name, a.avatar_url as author_avatar,
    p.listing_id, l.title as listing_title, l.price, l.price_max, l.currency, l.category_id, l.store_id, l.status as listing_status
  from public.posts p
  join public.public_authors a on a.id = p.author_id
  left join public.listings l on l.id = p.listing_id
  where p.status = 'published';
revoke all on public.feed_items from anon, authenticated;
grant select on public.feed_items to anon, authenticated;

-- ---------------------------------------------------------------- 7. Storage
-- Bucket riêng tư: ảnh của bài "người theo dõi"/"chỉ mình tôi" không lộ qua đường dẫn. Ứng dụng xin signed URL khi hiển thị.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('post-images', 'post-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;
-- Đường dẫn bắt buộc: <user id>/<tên file>.
create policy "post images: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "post images: delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "post images: read when post is visible" on storage.objects for select
  using (bucket_id = 'post-images' and ((storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.post_media m where m.storage_path = name)));

commit;
