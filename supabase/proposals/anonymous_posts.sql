-- Đăng bài và bình luận ẩn danh. Người khác thấy tài khoản chung "Người dùng ẩn danh";
-- người thật nằm trong private.anon_authors, không đọc được qua API. Quản trị viên thấy khi có báo cáo.
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-00000000a0a0', 'authenticated', 'authenticated', 'an-danh@invalid.local', now(), now())
  on conflict (id) do nothing;
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000a0a0', 'Người dùng ẩn danh')
  on conflict (id) do update set display_name = excluded.display_name, is_public = true, avatar_url = null, bio = null;

create table private.anon_authors (
  kind text not null check (kind in ('post', 'comment')),
  id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (kind, id)
);
create index on private.anon_authors (user_id);
revoke all on private.anon_authors from public, anon, authenticated;

create function private.anon_owner(p_kind text, p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select user_id from private.anon_authors where kind = p_kind and id = p_id $$;
revoke execute on function private.anon_owner(text, uuid) from public, anon, authenticated;

create function private.mine_anon(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.anon_authors where kind = p_kind and id = p_id and user_id = auth.uid()) $$;
grant execute on function private.mine_anon(text, uuid) to anon, authenticated;

create function public.my_anon() returns table (kind text, id uuid)
language sql stable security definer set search_path = '' as $$ select kind, id from private.anon_authors where user_id = auth.uid() $$;

create function public.save_anon_post(p_id uuid, p_topic public.post_topic, p_content text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bài viết đang trống' using errcode = '23514'; end if;
  if private.mine_anon('post', p_id) then
    update public.posts set topic = p_topic, content = btrim(p_content) where id = p_id and status = 'published';
    if not found then raise exception 'Không sửa được bài này' using errcode = '42501'; end if;
  else
    insert into public.posts (id, author_id, topic, content, visibility) values (p_id, '00000000-0000-4000-8000-00000000a0a0', p_topic, btrim(p_content), 'public');
    insert into private.anon_authors values ('post', p_id, auth.uid());
  end if;
end $$;

create function public.add_anon_comment(p_post uuid, p_parent uuid, p_content text, p_client uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid(); v_old uuid;
begin
  if auth.uid() is null or not private.can_view_post(p_post) then raise exception 'Không bình luận được' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bình luận đang trống' using errcode = '23514'; end if;
  select c.id into v_old from public.post_comments c join private.anon_authors a on a.kind = 'comment' and a.id = c.id
    where a.user_id = auth.uid() and c.client_id = p_client;
  if found then return v_old; end if;
  -- Chỉ xét chặn với người đứng tên thật. Xét cả chủ bài ẩn danh thì chặn thử rồi bình luận là đoán ra họ.
  if exists (select 1 from (select p.author_id as o from public.posts p where p.id = p_post
      union all select c.author_id from public.post_comments c where c.id = p_parent) x
      where private.is_blocked(auth.uid(), x.o)) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  -- Ghi người thật trước, để bộ báo tin không báo cho chính người vừa viết.
  insert into private.anon_authors values ('comment', v_id, auth.uid());
  insert into public.post_comments (id, post_id, author_id, parent_id, content, client_id)
    values (v_id, p_post, '00000000-0000-4000-8000-00000000a0a0', p_parent, btrim(p_content), p_client);
  return v_id;
end $$;

revoke execute on function public.my_anon(), public.save_anon_post(uuid, public.post_topic, text), public.add_anon_comment(uuid, uuid, text, uuid) from public, anon;
grant execute on function public.my_anon(), public.save_anon_post(uuid, public.post_topic, text), public.add_anon_comment(uuid, uuid, text, uuid) to authenticated;

create or replace function public.delete_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.post_comments set status = 'deleted', content = '' where id = p_comment and (author_id = auth.uid() or private.mine_anon('comment', p_comment)) and status = 'published';
  if not found then raise exception 'Bạn chỉ xóa được bình luận của mình' using errcode = '42501'; end if;
end $$;

alter policy "delete own posts" on public.posts using ((author_id = (select auth.uid()) or private.mine_anon('post', id)) and post_type = 'community');

-- Báo tin đi tới người thật; người làm nên tin ẩn danh vẫn mang tên chung.
create or replace function private.on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_delta int; v_post_author uuid; v_parent_author uuid; v_me uuid;
begin
  v_delta := (case when tg_op <> 'DELETE' and new.status = 'published' then 1 else 0 end) - (case when tg_op <> 'INSERT' and old.status = 'published' then 1 else 0 end);
  if v_delta <> 0 then update public.posts set comment_count = comment_count + v_delta where id = coalesce(new.post_id, old.post_id); end if;
  if tg_op = 'INSERT' then
    v_me := coalesce(private.anon_owner('comment', new.id), new.author_id);
    select coalesce(private.anon_owner('post', id), author_id) into v_post_author from public.posts where id = new.post_id;
    select coalesce(private.anon_owner('comment', id), author_id) into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> v_me then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id) values (v_parent_author, new.author_id, 'reply', new.post_id, new.id);
    end if;
    if v_post_author <> v_me and v_post_author is distinct from v_parent_author then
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
    update public.posts set like_count = like_count + 1 where id = new.post_id returning coalesce(private.anon_owner('post', id), author_id) into v_author;
    if v_author <> new.user_id then
      insert into public.notifications (recipient_id, actor_id, type, post_id) values (v_author, new.user_id, 'like', new.post_id) on conflict do nothing;
    end if;
  else
    update public.posts set like_count = like_count - 1 where id = old.post_id;
    delete from public.notifications where type = 'like' and post_id = old.post_id and actor_id = old.user_id;
  end if;
  return null;
end $$;

-- Không theo dõi hay chặn được tài khoản chung. Xóa tài khoản thì bài ẩn danh của người đó cũng đi.
alter table public.user_follows add constraint follow_not_anon check (following_id <> '00000000-0000-4000-8000-00000000a0a0');
alter table public.user_blocks add constraint block_not_anon check (blocked_id <> '00000000-0000-4000-8000-00000000a0a0');
create function private.drop_anon_content() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.post_comments set status = 'deleted', content = '' where id in (select id from private.anon_authors where kind = 'comment' and user_id = old.id);
  delete from public.posts where id in (select id from private.anon_authors where kind = 'post' and user_id = old.id);
  return old;
end $$;
create trigger drop_anon_content before delete on public.profiles for each row execute function private.drop_anon_content();

-- Báo cáo: quản trị viên thấy người thật đằng sau nội dung ẩn danh.
do $do$
declare d text := pg_get_functiondef('public.admin_reports(boolean)'::regprocedure);
begin
  d := replace(d, 'x.owner_id, o.display_name,', 'coalesce(private.anon_owner(r.target_type::text, r.target_id), x.owner_id), o.display_name || case when private.anon_owner(r.target_type::text, r.target_id) is null then '''' else '' (đăng ẩn danh)'' end,');
  d := replace(d, 'o.id = x.owner_id', 'o.id = coalesce(private.anon_owner(r.target_type::text, r.target_id), x.owner_id)');
  if d not like '%đăng ẩn danh%' then raise exception 'admin_reports khác dự kiến'; end if;
  execute d;
end $do$;

-- TIN ĐĂNG ẨN DANH. Trừ Gửi tiền và Việc làm, không gắn cửa hàng, không chat (người mua gọi số trên tin).
alter table private.anon_authors drop constraint anon_authors_kind_check, add check (kind in ('post', 'comment', 'listing'));

create function private.guard_anon_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.category_id in ('gui-tien', 'viec-lam') or new.store_id is not null then raise exception 'Tin này không đăng ẩn danh được' using errcode = '23514'; end if;
  new.category_data := new.category_data - 'seller' - 'proxy' - 'source';
  return new;
end $$;
create trigger guard_anon_listing before insert or update on public.listings
  for each row when (new.owner_id = '00000000-0000-4000-8000-00000000a0a0') execute function private.guard_anon_listing();

create function public.save_anon_listing(p_id uuid, p_data jsonb, p_images text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.listings := jsonb_populate_record(null::public.listings, p_data);
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  -- Ảnh phải nằm trong thư mục chung (đường dẫn thư mục riêng mang mã tài khoản) và là ảnh mới của mình hoặc ảnh sẵn có của tin.
  if exists (select 1 from unnest(coalesce(p_images, '{}')) x(path) where x.path not like '00000000-0000-4000-8000-00000000a0a0/%'
      or not (exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = x.path and o.owner_id = auth.uid()::text)
        or exists (select 1 from public.listing_images i where i.listing_id = p_id and i.storage_path = x.path and private.mine_anon('listing', p_id)))) then
    raise exception 'Ảnh không hợp lệ' using errcode = '23514';
  end if;
  if private.mine_anon('listing', p_id) then
    update public.listings set category_id = v.category_id, title = btrim(v.title), description = btrim(v.description), price = v.price, currency = v.currency, area = v.area, category_data = coalesce(v.category_data, '{}') where id = p_id;
  else
    insert into private.anon_authors values ('listing', p_id, auth.uid()); -- ghi trước, để bài trong dòng tin biết người thật
    insert into public.listings (id, owner_id, category_id, title, description, price, currency, area, category_data, status)
      values (p_id, '00000000-0000-4000-8000-00000000a0a0', v.category_id, btrim(v.title), btrim(v.description), v.price, v.currency, v.area, coalesce(v.category_data, '{}'), 'published');
  end if;
  insert into public.listing_contacts (listing_id, phone) values (p_id, btrim(p_data ->> 'phone')) on conflict (listing_id) do update set phone = excluded.phone;
  delete from public.listing_images where listing_id = p_id;
  insert into public.listing_images (listing_id, storage_path, sort_order) select p_id, x.path, x.n - 1 from unnest(coalesce(p_images, '{}')) with ordinality as x(path, n);
end $$;
revoke execute on function public.save_anon_listing(uuid, jsonb, text[]) from public, anon;
grant execute on function public.save_anon_listing(uuid, jsonb, text[]) to authenticated;

create policy "anon listing images: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and (storage.foldername(name))[1] = '00000000-0000-4000-8000-00000000a0a0');
create policy "anon listing images: see own" on storage.objects for select to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = '00000000-0000-4000-8000-00000000a0a0' and owner_id = (select auth.uid())::text);
create policy "anon listing images: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = '00000000-0000-4000-8000-00000000a0a0' and owner_id = (select auth.uid())::text);

-- Cột owner_id không nằm trong quyền sửa, nên người đăng ẩn danh không đổi được tên chủ tin.
alter policy "owners update listings" on public.listings using (owner_id = (select auth.uid()) or private.mine_anon('listing', id))
  with check (owner_id = (select auth.uid()) or private.mine_anon('listing', id));
alter policy "owners delete listings" on public.listings using (owner_id = (select auth.uid()) or private.mine_anon('listing', id));
alter policy "visible listings are readable" on public.listings using ((status = 'published' and not is_hidden) or owner_id = (select auth.uid()) or private.mine_anon('listing', id) or (select private.is_admin()));
alter table public.conversations add constraint seller_not_anon check (seller_id <> '00000000-0000-4000-8000-00000000a0a0');

create or replace function private.sync_listing_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_post uuid;
begin
  if new.status = 'published' then
    insert into public.profiles (id) values (new.owner_id) on conflict (id) do nothing;
    insert into public.posts (author_id, post_type, listing_id, created_at)
      values (new.owner_id, 'listing', new.id, now()) on conflict (listing_id) do nothing returning id into v_post;
    if v_post is not null and private.anon_owner('listing', new.id) is not null then
      insert into private.anon_authors values ('post', v_post, private.anon_owner('listing', new.id));
    end if;
  end if;
  return new;
end $$;

create function private.drop_anon_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.anon_authors where (kind = 'listing' and id = old.id) or (kind = 'post' and id in (select id from public.posts where listing_id = old.id));
  return old;
end $$;
create trigger drop_anon_listing before delete on public.listings for each row when (old.owner_id = '00000000-0000-4000-8000-00000000a0a0') execute function private.drop_anon_listing();

create or replace function private.drop_anon_content() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.post_comments set status = 'deleted', content = '' where id in (select id from private.anon_authors where kind = 'comment' and user_id = old.id);
  delete from public.listings where id in (select id from private.anon_authors where kind = 'listing' and user_id = old.id);
  delete from public.posts where id in (select id from private.anon_authors where kind = 'post' and user_id = old.id);
  return old;
end $$;

-- Quản trị viên xem người thật đằng sau một tin hoặc bài ẩn danh.
create function public.admin_anon_author(p_kind text, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return (select p.display_name from private.anon_authors a join public.profiles p on p.id = a.user_id where a.kind = p_kind and a.id = p_id);
end $$;
revoke execute on function public.admin_anon_author(text, uuid) from public, anon;
grant execute on function public.admin_anon_author(text, uuid) to authenticated;

-- Các hàm sẵn có: chủ tin ẩn danh vẫn gia hạn, xem số, nhận nhắc hết hạn.
do $do$
declare r record; d text; n text;
begin
  for r in select * from (values
    ('public.listing_contact(uuid)', 'l.owner_id = v_me);', '(l.owner_id = v_me or private.mine_anon(''listing'', l.id)));'),
    ('public.renew_listing(uuid)', 'owner_id = auth.uid()', '(owner_id = auth.uid() or private.mine_anon(''listing'', id))'),
    ('private.clear_expiry_notice()', 'n.recipient_id = new.owner_id', 'n.recipient_id = coalesce(private.anon_owner(''listing'', new.id), new.owner_id)'),
    ('private.expire_listings()', 'select l.owner_id, l.owner_id,', 'select coalesce(private.anon_owner(''listing'', l.id), l.owner_id), l.owner_id,'),
    ('private.expire_listings()', 'n.recipient_id = l.owner_id', 'n.recipient_id = coalesce(private.anon_owner(''listing'', l.id), l.owner_id)'),
    ('private.tell_saved_searches()', 'l.owner_id <> q.user_id and not private.is_blocked(q.user_id, l.owner_id)', 'coalesce(private.anon_owner(''listing'', l.id), l.owner_id) <> q.user_id and not private.is_blocked(q.user_id, l.owner_id)')
  ) as x(fn, old, new)
  loop
    d := pg_get_functiondef(r.fn::regprocedure);
    n := replace(d, r.old, r.new);
    if n = d then raise exception '% khác dự kiến', r.fn; end if;
    execute n;
  end loop;
end $do$;
