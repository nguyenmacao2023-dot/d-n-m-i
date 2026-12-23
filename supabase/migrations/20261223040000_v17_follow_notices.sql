-- Theo dõi có tác dụng thật: có tin mới thì người theo dõi được báo. Quản trị viên cấp và gỡ huy hiệu xác minh cửa hàng.
-- Chạy SAU 20261223030000_v17_expiry.sql. Chỉ thêm, không xóa bảng, cột hay dữ liệu.
begin;

alter type public.notification_type add value if not exists 'listing_new';
alter type public.notification_type add value if not exists 'store_verified';

-- ---------------------------------------------------------------- 1. Tin mới của nơi mình theo dõi
-- Mỗi tin có đúng một dòng trong posts, tạo lúc lên chợ lần đầu; nên sửa, gia hạn hay đăng lại không báo thêm.
-- Tin của cửa hàng báo cho người theo dõi cửa hàng, tin cá nhân báo cho người theo dõi người đó.
create function private.notify_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_store uuid := (select store_id from public.listings where id = new.listing_id);
begin
  with r as (
    select f.u from (select user_id as u from public.store_follows where store_id = v_store union all select follower_id from public.user_follows where v_store is null and following_id = new.author_id) f
      where f.u <> new.author_id and not private.is_blocked(f.u, new.author_id)
  ), k as (
    -- Đăng nhiều tin liền nhau: lời báo chưa đọc trong ngày được chuyển sang tin mới nhất, máy không reo thêm.
    update public.notifications n set post_id = new.id from public.posts p join public.listings l on l.id = p.listing_id
      where n.type::text = 'listing_new' and n.actor_id = new.author_id and n.read_at is null and n.created_at > now() - interval '1 day' and p.id = n.post_id and l.store_id is not distinct from v_store and n.recipient_id in (select u from r)
      returning n.recipient_id
  )
  insert into public.notifications (recipient_id, actor_id, type, post_id) select u, new.author_id, 'listing_new', new.id from r where u not in (select recipient_id from k);
  return null;
end $$;
create trigger posts_notify_followers after insert on public.posts for each row when (new.post_type = 'listing') execute function private.notify_followers();

-- Tin không còn hiện thì lời báo về tin đó cũng mất, để không ai bấm vào rồi gặp trang trống.
create function private.clear_listing_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.type::text = 'listing_new';
  return null;
end $$;
create trigger listings_new_notice after update on public.listings for each row
  when (old.status = 'published' and not old.is_hidden and (new.status <> 'published' or new.is_hidden)) execute function private.clear_listing_notice();

-- ---------------------------------------------------------------- 2. Huy hiệu xác minh
-- Đổi tên cửa hàng thì huy hiệu tự mất (private.guard_store), quản trị viên phải kiểm tra lại.
create function public.set_store_verified(p_store uuid, p_verified boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores where id = p_store and not (p_verified and is_hidden)) then raise exception 'Không tìm thấy cửa hàng' using errcode = 'P0002'; end if;
  update public.stores set is_verified = p_verified where id = p_store and is_verified <> p_verified returning owner_id into v_owner;
  if p_verified and v_owner <> auth.uid() then
    insert into public.notifications (recipient_id, actor_id, type) values (v_owner, auth.uid(), 'store_verified');
  end if;
end $$;

-- ---------------------------------------------------------------- 3. Thông báo đẩy: tin của cửa hàng mang tên cửa hàng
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
    select n.recipient_id, jsonb_build_object('type', n.type, 'name', case when n.type::text = 'listing_new' then coalesce(s.name, a.display_name) else a.display_name end,
        'text', left(case when n.type::text like 'listing_%' then l.title else k.content end, 160), 'ref', n.id, 'actor', n.actor_id, 'post', p.id, 'listing', p.listing_id)
      into v_user, v_out from public.notifications n left join public.public_authors a on a.id = n.actor_id left join public.posts p on p.id = n.post_id left join public.listings l on l.id = p.listing_id
        left join public.stores s on s.id = l.store_id left join public.post_comments k on k.id = n.comment_id
      where n.id = p_id and n.read_at is null;
  elsif p_kind = 'test' then
    v_user := p_id; v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)) from private.push_devices d where d.user_id = v_user), '[]'));
end $$;

revoke execute on function public.set_store_verified(uuid, boolean), private.notify_followers(), private.clear_listing_notice() from public, anon, authenticated;
grant execute on function public.set_store_verified(uuid, boolean) to authenticated;

commit;
