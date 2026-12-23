-- Tin đăng tự hết hạn. Tin cá nhân hiện 60 ngày rồi chuyển sang 'archived'; chủ tin gia hạn lúc nào cũng được.
-- Tin của cửa hàng và mục Tin tức & Luật không hết hạn. Chạy SAU 20261223020000_v17_push.sql. Không xóa tin hay ảnh nào.
begin;

alter type public.notification_type add value if not exists 'listing_expiring';
alter type public.notification_type add value if not exists 'listing_expired';

-- ---------------------------------------------------------------- 1. Ngày hết hạn
-- Cột này không cấp quyền ghi cho người dùng, nên chỉ đổi được qua trigger và renew_listing.
alter table public.listings add column expires_at timestamptz;
create index listings_expiry_idx on public.listings (expires_at) where status = 'published' and expires_at is not null;

create or replace function private.stamp_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then
    -- Đăng lại tin đã quá hạn thì tính như tin mới. Ẩn rồi hiện lại khi còn hạn thì giữ ngày cũ, để không ai đẩy tin lên đầu bằng cách đó.
    if tg_op = 'UPDATE' and old.status <> 'published' and old.expires_at <= now() then new.published_at := now(); end if;
    new.published_at := coalesce(new.published_at, now());
    if new.store_id is not null or new.category_id = 'tin-tuc-luat' then new.expires_at := null;
    elsif new.expires_at is null or (tg_op = 'UPDATE' and old.status <> 'published') then new.expires_at := now() + interval '60 days'; end if;
  end if;
  if tg_op = 'UPDATE' and (new.title, new.description, new.price, new.status, new.category_data) is distinct from (old.title, old.description, old.price, old.status, old.category_data) then
    new.updated_at := now();
  end if;
  new.search_text := private.fold(concat_ws(' ', new.title, new.description, (select c.name_vi from public.categories c where c.id = new.category_id)));
  return new;
end $$;
update public.listings set expires_at = null where status = 'published'; -- tin đang có: trigger tính 60 ngày từ hôm nay

create function public.renew_listing(p_id uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  update public.listings set status = 'published', expires_at = now() + interval '60 days' where id = p_id and owner_id = auth.uid() and status in ('published', 'archived') returning expires_at into v_until;
  if not found then raise exception 'Không có tin này' using errcode = 'P0002'; end if;
  return v_until;
end $$;

-- ---------------------------------------------------------------- 2. Nhắc chủ tin
-- Gia hạn, ẩn, bán xong hoặc đăng lại thì lời nhắc cũ không còn đúng nữa.
create function private.clear_expiry_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.recipient_id = new.owner_id and n.type::text in ('listing_expiring', 'listing_expired');
  return null;
end $$;
create trigger listings_expiry_notice after update on public.listings for each row
  when ((old.status, old.expires_at) is distinct from (new.status, new.expires_at)) execute function private.clear_expiry_notice();

-- Chạy mỗi ngày một lần. Trả về số tin vừa hết hạn.
create function private.expire_listings() returns int
language plpgsql security definer set search_path = '' as $$
declare v_done uuid[];
begin
  with x as (update public.listings set status = 'archived' where status = 'published' and expires_at <= now() returning id) select coalesce(array_agg(id), '{}') into v_done from x;
  insert into public.notifications (recipient_id, actor_id, type, post_id)
    select l.owner_id, l.owner_id, 'listing_expired', p.id from public.listings l join public.posts p on p.listing_id = l.id where l.id = any (v_done) and not l.is_hidden;
  -- Nhắc một lần, năm ngày trước khi hết hạn.
  insert into public.notifications (recipient_id, actor_id, type, post_id)
    select l.owner_id, l.owner_id, 'listing_expiring', p.id from public.listings l join public.posts p on p.listing_id = l.id
      where l.status = 'published' and not l.is_hidden and l.expires_at <= now() + interval '5 days'
        and not exists (select 1 from public.notifications n where n.post_id = p.id and n.recipient_id = l.owner_id and n.type::text = 'listing_expiring');
  return cardinality(v_done);
end $$;

-- 10:07 sáng giờ Macao, để thông báo không tới lúc nửa đêm.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('v17-expire-listings', '7 2 * * *', 'select private.expire_listings()');
  end if;
end $$;

-- ---------------------------------------------------------------- 3. Thông báo đẩy: hai loại trên cần tên tin
create or replace function public.push_job(p_key text, p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid; v_out jsonb;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'push_key') then return null; end if;
  if p_kind = 'message' then
    select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end,
        jsonb_build_object('type', 'message', 'name', a.display_name, 'text', left(m.body, 160), 'ref', c.id,
          -- Vừa báo cho cuộc trò chuyện này chưa đầy một phút thì không rung thêm.
          'quiet', exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at))
      into v_user, v_out from public.messages m join public.conversations c on c.id = m.conversation_id left join public.public_authors a on a.id = m.sender_id
      where m.id = p_id and m.read_at is null;
  elsif p_kind = 'notification' then
    select n.recipient_id, jsonb_build_object('type', n.type, 'name', a.display_name, 'text', left(case when n.type::text like 'listing_%' then l.title else k.content end, 160), 'ref', n.id, 'actor', n.actor_id, 'post', p.id, 'listing', p.listing_id)
      into v_user, v_out from public.notifications n left join public.public_authors a on a.id = n.actor_id left join public.posts p on p.id = n.post_id left join public.listings l on l.id = p.listing_id left join public.post_comments k on k.id = n.comment_id
      where n.id = p_id and n.read_at is null;
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $$;

revoke execute on function public.renew_listing(uuid), private.clear_expiry_notice(), private.expire_listings() from public, anon, authenticated;
grant execute on function public.renew_listing(uuid) to authenticated;

commit;
