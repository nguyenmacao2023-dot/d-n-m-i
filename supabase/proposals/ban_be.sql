-- Bạn bè 2 chiều, mã QR kết bạn cá nhân, và mục giới thiệu / ảnh bìa cho hồ sơ cá nhân. CHƯA chạy lên staging hay Production.
-- Chạy SAU authors_private.sql và ban_do_dong.sql. Hoàn tác: ban_be_rollback.sql. Kiểm thử: ban_be_test.sql.
-- Nguyên tắc riêng tư: không lộ danh sách bạn bè của người khác (chỉ trả số bạn chung), không có trạng thái online,
-- từ chối im lặng không báo người gửi, chặn thì tự động hủy kết bạn và mọi lời mời hai chiều.
-- Bảng nằm ở schema private, mọi đọc/ghi qua hàm public.* security definer.

alter type public.notification_type add value if not exists 'friend_request';
alter type public.notification_type add value if not exists 'friend_accepted';
alter type public.post_visibility add value if not exists 'friends';

begin;

-- ---------------------------------------------------------------- 1. Mở rộng hồ sơ cá nhân (tất cả đều tùy chọn)
alter table public.profiles
  add column cover_url text,
  add column home_area text,
  add column hometown text,
  add column job_field text,
  add column languages text[] not null default '{}',
  add constraint profile_cover_own check (cover_url is null or cover_url ~ ('^' || id::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') or cover_url ~ '^preset:[a-z0-9-]{2,40}$'),
  add constraint profile_home_area check (home_area is null or home_area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  add constraint profile_hometown check (hometown is null or char_length(btrim(hometown)) <= 40),
  add constraint profile_job_field check (job_field is null or char_length(btrim(job_field)) <= 40),
  add constraint profile_languages check (cardinality(languages) <= 6 and languages <@ array['vi', 'yue', 'zh', 'en', 'id', 'tl']);

grant select (cover_url, home_area, hometown, job_field, languages) on public.profiles to anon, authenticated;
grant update (cover_url, home_area, hometown, job_field, languages) on public.profiles to authenticated;

-- ---------------------------------------------------------------- 2. Bảng riêng tư: quan hệ bạn bè & mã QR kết bạn
create table private.friendships (
  low uuid not null references public.profiles (id) on delete cascade,
  high uuid not null references public.profiles (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (low, high),
  constraint friend_order check (low < high),
  constraint friend_requester check (requester_id in (low, high))
);
create index friendships_high_idx on private.friendships (high);
create index friendships_status_idx on private.friendships (status);
create index friendships_requester_idx on private.friendships (requester_id);
alter table private.friendships enable row level security;

create table private.friend_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{10}$'),
  created_at timestamptz not null default now()
);
alter table private.friend_codes enable row level security;

revoke all on private.friendships, private.friend_codes from public, anon, authenticated;

-- ---------------------------------------------------------------- 3. Hàm nội bộ kiểm tra bạn bè & cắt khi chặn
create function private.is_friend(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_a is not null and p_b is not null and p_a <> p_b and exists (
    select 1 from private.friendships f
    where f.low = least(p_a, p_b) and f.high = greatest(p_a, p_b) and f.status = 'accepted'
  )
$$;

-- Chỉ kiểm với chính người đang gọi: dùng trong RLS/view mà không thể dò quan hệ của hai người khác.
create function private.is_my_friend(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_friend(auth.uid(), p_other)
$$;

create function private.block_ends_friend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.friendships
  where low = least(new.blocker_id, new.blocked_id) and high = greatest(new.blocker_id, new.blocked_id);
  return null;
end $$;
create trigger block_ends_friend after insert on public.user_blocks for each row execute function private.block_ends_friend();

-- Dọn cặp đã chặn từ trước (nếu có).
delete from private.friendships f using public.user_blocks b
where f.low = least(b.blocker_id, b.blocked_id) and f.high = greatest(b.blocker_id, b.blocked_id);

revoke execute on function private.is_friend(uuid, uuid), private.is_my_friend(uuid), private.block_ends_friend() from public, anon, authenticated;
grant execute on function private.is_my_friend(uuid) to anon, authenticated;

-- ---------------------------------------------------------------- 4. Cập nhật quyền đọc hồ sơ, ảnh đại diện, bài viết, chat thẳng & Quanh đây
-- Chính sách hạn chế "guests read profiles with public content" cho anon vẫn giữ nguyên nên khách không thấy hồ sơ riêng tư.
drop policy "public or own profiles readable" on public.profiles;
create policy "public or own profiles readable" on public.profiles for select
  using (is_public or id = (select auth.uid()) or private.is_admin() or private.is_my_friend(id));

-- Như authors_private.sql, thêm cho bạn bè xem ảnh đại diện của nhau kể cả khi hồ sơ riêng tư.
create or replace view public.public_authors as
  select p.id,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then p.display_name end as display_name,
    case when (p.is_public or p.id = auth.uid() or (select private.is_admin()) or private.is_my_friend(p.id)) and (current_user <> 'anon' or private.guest_sees_author(p.id)) then p.avatar_url end as avatar_url,
    p.is_public,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') else 'user' end as role
  from public.profiles p;

-- Bài viết phạm vi 'friends': chỉ bạn bè (và tác giả, quản trị viên) đọc được.
create or replace function private.can_view(p_author uuid, p_type public.post_type, p_visibility public.post_visibility, p_status public.content_status, p_listing uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
    or (p_author = auth.uid() and p_status <> 'deleted')
    or (p_status = 'published' and case
      when p_type = 'listing' then exists (select 1 from public.listings l where l.id = p_listing and l.status = 'published' and not l.is_hidden)
      when p_visibility::text = 'public' then exists (select 1 from public.profiles p where p.id = p_author and p.is_public)
      when p_visibility::text = 'followers' then exists (select 1 from public.user_follows f where f.follower_id = auth.uid() and f.following_id = p_author)
      when p_visibility::text = 'friends' then private.is_friend(auth.uid(), p_author)
      else false end)
$$;

alter policy "read visible posts" on public.posts using (
  (status = 'published' and visibility = 'public' and case post_type
    when 'community' then exists (select 1 from public.profiles p where p.id = author_id and p.is_public)
    else exists (select 1 from public.listings l where l.id = listing_id and l.status = 'published' and not l.is_hidden) end)
  or (author_id = (select auth.uid()) and status <> 'deleted')
  or (select private.is_admin())
  or (visibility in ('followers', 'friends') and private.can_view(author_id, post_type, visibility, status, listing_id)));

-- Bạn bè mở chat thẳng được với nhau kể cả khi hồ sơ riêng tư.
create or replace function public.start_direct_conversation(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_buyer uuid; v_last timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user = v_me then raise exception 'Không nhắn cho chính mình' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  select id, buyer_id, last_message_at into v_id, v_buyer, v_last from public.conversations
    where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
  if v_last is not null or v_buyer = v_me then return v_id; end if;
  if not private.is_public_profile(p_user) and not private.is_friend(v_me, p_user) then raise exception 'Không tìm thấy người này' using errcode = 'P0002'; end if;
  if private.is_blocked(v_me, p_user) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  if v_id is not null then
    update public.conversations set seller_opened = true where id = v_id;
    return v_id;
  end if;
  if (select count(*) from public.conversations where buyer_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Mở quá nhiều cuộc trò chuyện' using errcode = 'PT429';
  end if;
  insert into public.conversations (buyer_id, seller_id) values (v_me, p_user) on conflict do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.conversations
      where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
    update public.conversations set seller_opened = true where id = v_id and seller_id = v_me;
  end if;
  return v_id;
end $$;

-- Quanh đây: thêm lựa chọn "Chỉ bạn bè" (is_friends).
alter table private.near add column is_friends boolean not null default false;

create or replace function private.near_sees(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (n.is_all
    or exists (select 1 from private.near_pals l where l.near_id = n.id and l.user_id = p_me and l.state = 'yes')
    or (n.is_friends and private.is_friend(p_me, n.user_id))
    or (not n.is_pick and not n.is_friends and exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id))))) $$;

create or replace function public.near_put(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_body text := btrim(coalesce(p->>'body', '')); v_spot text := btrim(coalesce(p->>'spot', '')); v_lat float8 := (p->>'lat')::float8; v_lng float8 := (p->>'lng')::float8; v_hours numeric := coalesce((p->>'hours')::numeric, 2); v_id uuid; v_held text; v_live boolean := coalesce((p->>'live')::boolean, false); v_pick boolean := coalesce((p->>'pick')::boolean, false); v_friends boolean := coalesce((p->>'friends')::boolean, false) and not v_pick and not coalesce((p->>'all')::boolean, false); v_x float8; v_y float8; v_pals uuid[];
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.cat_on('near') then raise exception 'Quanh đây đang tạm tắt' using errcode = 'CB020'; end if;
  if (p->>'adult')::boolean is not true then raise exception 'Chỉ dành cho người từ 18 tuổi' using errcode = 'CB023'; end if;
  if v_hours not in (0.5, 1, 2, 4) then raise exception 'Thời gian không hợp lệ' using errcode = '22023'; end if;
  perform private.near_check(v_body); perform private.near_check(v_spot);
  if v_pick then
    select array_agg(distinct u::uuid) into v_pals from (select jsonb_array_elements_text(p->'pals') u limit 30) x where u::uuid <> v_me and not private.is_blocked(v_me, u::uuid) and exists (select 1 from public.profiles f where f.id = u::uuid);
    if v_pals is null then raise exception 'Chưa chọn ai' using errcode = 'CB024'; end if;
  end if;
  perform private.count_action('near', 15, 3600);
  if v_live then v_spot := ''; v_x := round(v_lat::numeric, 5); v_y := round(v_lng::numeric, 5); end if;
  if v_spot = '' then v_lat := round(v_lat / 0.0023)::float8 * 0.0023; v_lng := round(v_lng / 0.0025)::float8 * 0.0025; end if; -- ô khoảng 250 m
  v_lat := round(v_lat::numeric, 5); v_lng := round(v_lng::numeric, 5);
  v_held := case when public.cat_on('land') and private.near_bad(v_body || ' ' || v_spot) then 'words' else '' end;
  delete from private.near where user_id = v_me;
  insert into private.near (user_id, mood, body, lat, lng, spot, is_all, is_friends, ends_at, held, is_live, is_open, is_pick, x_lat, x_lng, moved_at) values (v_me, p->>'mood', v_body, v_lat, v_lng, v_spot, coalesce((p->>'all')::boolean, false) and not v_pick and not v_friends, v_friends, now() + make_interval(secs => v_hours * 3600), v_held, v_live, v_live and coalesce((p->>'open')::boolean, false), v_pick, v_x, v_y, case when v_live then now() end) returning id into v_id;
  if v_pick then insert into private.near_pals (near_id, user_id, state) select v_id, u, 'yes' from unnest(v_pals) u; end if;
  if v_held <> '' then perform private.office_tell('office_land'); else perform private.office_wake('near'); end if;
  return v_id;
end $$;

create or replace function public.near_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select n.id, n.user_id, f.display_name, f.avatar_url, n.mood, n.body, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lat else n.lat end as lat, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lng else n.lng end as lng,
      n.is_live, n.is_open, n.is_pick, n.is_friends, n.is_paused, n.moved_at, private.near_exact(auth.uid(), n) as is_exact, coalesce((select l.state from private.near_pals l where l.near_id = n.id and l.user_id = auth.uid()), '') as asked, exists (select 1 from public.user_follows w where w.follower_id = auth.uid() and w.following_id = n.user_id) as follows, private.is_friend(auth.uid(), n.user_id) as is_friend,
      case when n.user_id = auth.uid() then (select coalesce(jsonb_agg(jsonb_build_object('user_id', l.user_id, 'state', l.state, 'display_name', g.display_name, 'avatar_url', g.avatar_url) order by l.at), '[]') from private.near_pals l join public.profiles g on g.id = l.user_id where l.near_id = n.id and l.state <> 'no') end as pals,
       n.spot, n.is_all, n.created_at, n.ends_at, n.user_id = auth.uid() as is_mine, case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id where private.near_sees(auth.uid(), n) order by n.created_at desc limit 200) x $$;

-- ---------------------------------------------------------------- 5. Các hàm RPC cho tính năng Bạn bè
-- Hàm nội bộ đồng bộ chat_pairs thành 'accepted' khi hai người trở thành bạn bè.
create function private.open_friend_chat(p_a uuid, p_b uuid) returns void
language sql security definer set search_path = '' as $$
  insert into private.chat_pairs (low, high, requester_id, status, decided_at)
    values (least(p_a, p_b), greatest(p_a, p_b), p_a, 'accepted', now())
    on conflict (low, high) do update set status = 'accepted', decided_at = now()
$$;
create function private.make_friend_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
  v_out text := '';
begin
  for i in 0..9 loop
    v_out := v_out || pg_catalog.substr(v_chars, (pg_catalog.get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_out;
end $$;

create function public.friend_send(p_user uuid, p_note text default '', p_code text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_low uuid; v_high uuid;
  v_note text := pg_catalog.left(btrim(coalesce(p_note, '')), 120);
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_code_ok boolean := false;
  v_row private.friendships;
  v_cnt int;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me then raise exception 'Không thể kết bạn với chính mình' using errcode = '22023'; end if;
  if p_user in ('00000000-0000-4000-8000-0000000000c1'::uuid, '00000000-0000-4000-8000-00000000a0a0'::uuid) then
    raise exception 'Không thể kết bạn với tài khoản này' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Không tìm thấy người này' using errcode = 'P0002';
  end if;
  if private.is_blocked(v_me, p_user) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  if v_code <> '' then
    select exists (select 1 from private.friend_codes where user_id = p_user and code = v_code) into v_code_ok;
    if not v_code_ok then raise exception 'Mã kết bạn không hợp lệ hoặc đã đổi' using errcode = 'P0002'; end if;
  end if;

  v_low := least(v_me, p_user);
  v_high := greatest(v_me, p_user);
  perform pg_advisory_xact_lock(hashtextextended('friend:' || v_low::text || ':' || v_high::text, 0));
  select * into v_row from private.friendships where low = v_low and high = v_high for update;

  if v_row.status = 'accepted' then return 'accepted'; end if;
  if v_row.status = 'pending' and v_row.requester_id = v_me then return 'pending'; end if;

  if not v_code_ok and not private.is_public_profile(p_user) then
    raise exception 'Không tìm thấy người này' using errcode = 'P0002';
  end if;

  -- Hai người cùng gửi lời mời cho nhau: tự chấp nhận luôn.
  if v_row.status = 'pending' and v_row.requester_id = p_user then
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = v_me or high = v_me);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè đã đầy' using errcode = 'CB030'; end if;
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = p_user or high = p_user);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè của người này đã đầy' using errcode = 'CB030'; end if;
    update private.friendships set status = 'accepted', decided_at = now() where low = v_low and high = v_high;
    perform private.open_friend_chat(v_me, p_user);
    insert into public.notifications (recipient_id, actor_id, type) values (p_user, v_me, 'friend_accepted'::public.notification_type);
    return 'accepted';
  end if;

  if v_row.status = 'declined' and v_row.requester_id = v_me and v_row.decided_at > now() - interval '7 days' then
    raise exception 'Hiện chưa gửi lại lời mời được cho người này' using errcode = 'CB031';
  end if;

  select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = v_me or high = v_me);
  if v_cnt >= 500 then raise exception 'Danh sách bạn bè đã đầy' using errcode = 'CB030'; end if;
  perform private.count_action('friend-send', 20, 86400);

  if v_row.low is null then
    insert into private.friendships (low, high, requester_id, status, note) values (v_low, v_high, v_me, 'pending', v_note);
  else
    update private.friendships set requester_id = v_me, status = 'pending', note = v_note, created_at = now(), decided_at = null where low = v_low and high = v_high;
  end if;
  delete from public.notifications where recipient_id = p_user and actor_id = v_me and type::text = 'friend_request';
  insert into public.notifications (recipient_id, actor_id, type) values (p_user, v_me, 'friend_request'::public.notification_type);
  return 'pending';
end $$;

create function public.friend_respond(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_low uuid; v_high uuid;
  v_row private.friendships;
  v_cnt int;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v_low := least(v_me, p_user);
  v_high := greatest(v_me, p_user);
  select * into v_row from private.friendships where low = v_low and high = v_high for update;
  if v_row.low is null or v_row.status <> 'pending' or v_row.requester_id = v_me then
    raise exception 'Không còn lời mời kết bạn này' using errcode = 'P0002';
  end if;
  if p_accept then
    if private.is_blocked(v_me, p_user) then raise exception 'Không thực hiện được với người này' using errcode = 'CB001'; end if;
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = v_me or high = v_me);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè đã đầy' using errcode = 'CB030'; end if;
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = p_user or high = p_user);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè của người này đã đầy' using errcode = 'CB030'; end if;
    update private.friendships set status = 'accepted', decided_at = now() where low = v_low and high = v_high;
    perform private.open_friend_chat(v_me, p_user);
    insert into public.notifications (recipient_id, actor_id, type) values (p_user, v_me, 'friend_accepted'::public.notification_type);
  else
    -- Từ chối im lặng: không gửi thông báo cho người gửi.
    update private.friendships set status = 'declined', decided_at = now() where low = v_low and high = v_high;
  end if;
  delete from public.notifications where recipient_id = v_me and actor_id = p_user and type::text = 'friend_request';
end $$;

create function public.friend_cancel(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  delete from private.friendships
  where low = least(v_me, p_user) and high = greatest(v_me, p_user) and status = 'pending' and requester_id = v_me;
  delete from public.notifications where recipient_id = p_user and actor_id = v_me and type::text = 'friend_request';
end $$;

create function public.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  delete from private.friendships
  where low = least(v_me, p_user) and high = greatest(v_me, p_user) and status = 'accepted';
end $$;

create function public.friend_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(to_jsonb(x) order by x.display_name) from (
      select p.id, p.display_name, p.avatar_url, coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role,
        p.home_area, p.hometown, f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = case when f.low = v_me then f.high else f.low end
      where f.status = 'accepted' and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 500
    ) x), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.display_name, p.avatar_url, coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role,
        p.home_area, p.hometown, f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = f.requester_id
      where f.status = 'pending' and f.requester_id <> v_me and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 100
    ) x), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.display_name, p.avatar_url, coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role,
        p.home_area, p.hometown, f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = case when f.low = v_me then f.high else f.low end
      where f.status = 'pending' and f.requester_id = v_me and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 100
    ) x), '[]'::jsonb)
  );
end $$;

create function public.friend_status(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row private.friendships;
  v_state text := 'none';
  v_mutual int := 0;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me or private.is_blocked(v_me, p_user) then
    return jsonb_build_object('state', 'none', 'mutual_count', 0);
  end if;
  select * into v_row from private.friendships where low = least(v_me, p_user) and high = greatest(v_me, p_user);
  if v_row.status = 'accepted' then v_state := 'friends';
  elsif v_row.status = 'pending' then v_state := case when v_row.requester_id = v_me then 'outgoing' else 'incoming' end;
  end if;
  select count(*)::int into v_mutual
  from (select case when f.low = v_me then f.high else f.low end as fid from private.friendships f where f.status = 'accepted' and (f.low = v_me or f.high = v_me)) a
  join (select case when f.low = p_user then f.high else f.low end as fid from private.friendships f where f.status = 'accepted' and (f.low = p_user or f.high = p_user)) b on a.fid = b.fid;
  return jsonb_build_object('state', v_state, 'mutual_count', v_mutual);
end $$;

create function public.friend_mutuals(p_users uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me_friends as (
    select case when f.low = auth.uid() then f.high else f.low end as fid
    from private.friendships f
    where auth.uid() is not null and f.status = 'accepted' and (f.low = auth.uid() or f.high = auth.uid())
  ), targets as (
    select distinct u as uid from unnest((coalesce(p_users, '{}'::uuid[]))[1:50]) u where u is not null and u <> auth.uid()
  )
  select coalesce(jsonb_object_agg(t.uid::text, jsonb_build_object(
    'is_friend', exists (select 1 from me_friends m where m.fid = t.uid) and not private.is_blocked(auth.uid(), t.uid),
    'mutual_count', case when auth.uid() is null or private.is_blocked(auth.uid(), t.uid) then 0 else (
      select count(*)::int from private.friendships f
      join me_friends m on m.fid = case when f.low = t.uid then f.high else f.low end
      where f.status = 'accepted' and (f.low = t.uid or f.high = t.uid)
    ) end
  )), '{}'::jsonb)
  from targets t
$$;

create function public.friend_code_get(p_rotate boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_code text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select code into v_code from private.friend_codes where user_id = v_me;
  if v_code is not null and not p_rotate then return v_code; end if;
  if p_rotate then perform private.count_action('friend-code', 10, 86400); end if;
  for _ in 1..5 loop
    v_code := private.make_friend_code();
    begin
      insert into private.friend_codes (user_id, code, created_at) values (v_me, v_code, now())
        on conflict (user_id) do update set code = excluded.code, created_at = now();
      return v_code;
    exception when unique_violation then
      null;
    end;
  end loop;
  raise exception 'Chưa tạo được mã kết bạn, vui lòng thử lại' using errcode = '22023';
end $$;

create function public.friend_code_lookup(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_uid uuid;
  v_st jsonb;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if v_code !~ '^[A-Z2-9]{10}$' then return null; end if;
  perform private.count_action('friend-lookup', 30, 3600);
  select user_id into v_uid from private.friend_codes where code = v_code;
  if v_uid is null or private.is_blocked(v_me, v_uid) then return null; end if;
  v_st := public.friend_status(v_uid);
  return (
    select jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'avatar_url', p.avatar_url,
      'role', coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user'),
      'home_area', p.home_area,
      'hometown', p.hometown,
      'is_me', p.id = v_me,
      'state', coalesce(v_st->>'state', 'none'),
      'mutual_count', coalesce((v_st->>'mutual_count')::int, 0)
    )
    from public.profiles p where p.id = v_uid
  );
end $$;

revoke execute on function
  private.open_friend_chat(uuid, uuid),
  private.make_friend_code(),
  public.friend_send(uuid, text, text),
  public.friend_respond(uuid, boolean),
  public.friend_cancel(uuid),
  public.friend_remove(uuid),
  public.friend_list(),
  public.friend_status(uuid),
  public.friend_mutuals(uuid[]),
  public.friend_code_get(boolean),
  public.friend_code_lookup(text)
from public, anon, authenticated;

grant execute on function
  public.friend_send(uuid, text, text),
  public.friend_respond(uuid, boolean),
  public.friend_cancel(uuid),
  public.friend_remove(uuid),
  public.friend_list(),
  public.friend_status(uuid),
  public.friend_mutuals(uuid[]),
  public.friend_code_get(boolean),
  public.friend_code_lookup(text)
to authenticated;

commit;
