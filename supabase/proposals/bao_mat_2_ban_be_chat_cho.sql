-- Bảo mật toàn diện (Phần 2/3): Hồ sơ & Bạn bè, Quanh đây & Địa điểm, Cuộc gọi & Chat & TURN, Bài viết / Tin rao / Cửa hàng / Báo cáo.
-- Ghi chú: không bọc BEGIN/COMMIT ở ngoài để dùng trực tiếp với Supabase apply_migration.

-- =========================================================================
-- 1. F-05, M-02..M-06: Hồ sơ & Bạn bè
-- =========================================================================
do $$
begin
  alter table public.profiles
    add constraint profiles_hometown_raw_len check (hometown is null or char_length(hometown) <= 60);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.profiles
    add constraint profiles_job_field_raw_len check (job_field is null or char_length(job_field) <= 60);
exception when duplicate_object then null;
end $$;

create or replace function private.limit_blocks()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is not null and not coalesce(private.is_admin(), false) then
    perform private.count_action('block', 60, 3600);
  end if;
  return new;
end $$;

drop trigger if exists b_limit_blocks on public.user_blocks;
create trigger b_limit_blocks
  before insert on public.user_blocks
  for each row execute function private.limit_blocks();

create or replace function private.block_ends_friend()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  delete from private.friendships
  where low = least(new.blocker_id, new.blocked_id)
    and high = greatest(new.blocker_id, new.blocked_id)
    and not (status = 'declined' and decided_at > now() - interval '7 days');
  return null;
end $$;

create or replace function public.friend_code_get(p_rotate boolean default false)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_code text;
  v_rotate boolean := coalesce(p_rotate, false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select code into v_code from private.friend_codes where user_id = v_me;
  if v_code is not null and not v_rotate then return v_code; end if;
  if v_rotate then perform private.count_action('friend-code', 10, 86400); end if;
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

create or replace function public.friend_mutuals(p_users uuid[])
returns jsonb
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_out jsonb;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('friend-mutuals', 60, 3600);
  with me_friends as (
    select case when f.low = v_me then f.high else f.low end as fid
    from private.friendships f
    where f.status = 'accepted' and (f.low = v_me or f.high = v_me)
  ), targets as (
    select distinct u as uid
    from unnest((coalesce(p_users, '{}'::uuid[]))[1:50]) u
    where u is not null and u <> v_me
  )
  select coalesce(jsonb_object_agg(t.uid::text, jsonb_build_object(
    'is_friend', exists (select 1 from me_friends m where m.fid = t.uid) and not private.is_blocked(v_me, t.uid),
    'mutual_count', case
      when private.is_blocked(v_me, t.uid) then 0
      when not (private.is_public_profile(t.uid) or exists (select 1 from me_friends m where m.fid = t.uid)) then 0
      else (
        select count(*)::int from private.friendships f
        join me_friends m on m.fid = case when f.low = t.uid then f.high else f.low end
        where f.status = 'accepted' and (f.low = t.uid or f.high = t.uid)
      )
    end
  )), '{}'::jsonb)
  into v_out
  from targets t;
  return v_out;
end $$;

create or replace function public.friend_status(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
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
  if private.is_public_profile(p_user) or v_state = 'friends' then
    select count(*)::int into v_mutual
    from (select case when f.low = v_me then f.high else f.low end as fid from private.friendships f where f.status = 'accepted' and (f.low = v_me or f.high = v_me)) a
    join (select case when f.low = p_user then f.high else f.low end as fid from private.friendships f where f.status = 'accepted' and (f.low = p_user or f.high = p_user)) b on a.fid = b.fid;
  end if;
  return jsonb_build_object('state', v_state, 'mutual_count', v_mutual);
end $$;

create or replace function public.friend_list()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(to_jsonb(x) order by x.display_name) from (
      select p.id, p.display_name, p.avatar_url, private.visible_role(p.id) as role,
        p.home_area, p.hometown, f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = case when f.low = v_me then f.high else f.low end
      where f.status = 'accepted' and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 500
    ) x), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.display_name,
        case when p.is_public then p.avatar_url else null end as avatar_url,
        private.visible_role(p.id) as role,
        case when p.is_public then p.home_area else null end as home_area,
        case when p.is_public then p.hometown else null end as hometown,
        f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = f.requester_id
      where f.status = 'pending' and f.requester_id <> v_me and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 100
    ) x), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.display_name,
        case when p.is_public then p.avatar_url else null end as avatar_url,
        private.visible_role(p.id) as role,
        case when p.is_public then p.home_area else null end as home_area,
        case when p.is_public then p.hometown else null end as hometown,
        f.note, f.created_at, f.decided_at
      from private.friendships f
      join public.profiles p on p.id = case when f.low = v_me then f.high else f.low end
      where f.status = 'pending' and f.requester_id = v_me and (f.low = v_me or f.high = v_me) and not private.is_blocked(v_me, p.id)
      limit 100
    ) x), '[]'::jsonb)
  );
end $$;

create or replace function public.friend_send(p_user uuid, p_note text default ''::text, p_code text default ''::text)
returns text
language plpgsql
security definer
set search_path to ''
as $$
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
  if v_code <> '' then
    perform private.count_action('friend-code-send', 15, 3600);
    select exists (select 1 from private.friend_codes where user_id = p_user and code = v_code) into v_code_ok;
    if not v_code_ok then raise exception 'Mã kết bạn không hợp lệ hoặc đã đổi' using errcode = 'P0002'; end if;
  end if;

  v_low := least(v_me, p_user);
  v_high := greatest(v_me, p_user);
  -- Khóa theo thứ tự cố định trên cả hai người để chống vượt trần 500 bạn khi chấp nhận đồng thời.
  perform pg_advisory_xact_lock(hashtextextended('friend-cap:' || v_low::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('friend-cap:' || v_high::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('friend:' || v_low::text || ':' || v_high::text, 0));
  select * into v_row from private.friendships where low = v_low and high = v_high for update;

  -- Tránh lộ oracle CB001 trên hồ sơ riêng tư khi chưa có mã hợp lệ.
  if not v_code_ok and not private.is_public_profile(p_user)
    and v_row.status is distinct from 'accepted'
    and not (v_row.status = 'pending' and v_row.requester_id = p_user)
  then
    raise exception 'Không tìm thấy người này' using errcode = 'P0002';
  end if;
  if private.is_blocked(v_me, p_user) or private.is_declined(v_me, p_user) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;

  if v_row.status = 'accepted' then return 'accepted'; end if;
  if v_row.status = 'pending' and v_row.requester_id = v_me then return 'pending'; end if;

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

create or replace function public.friend_respond(p_user uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_low uuid; v_high uuid;
  v_row private.friendships;
  v_cnt int;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me then raise exception 'Không còn lời mời kết bạn này' using errcode = 'P0002'; end if;
  v_low := least(v_me, p_user);
  v_high := greatest(v_me, p_user);
  perform pg_advisory_xact_lock(hashtextextended('friend-cap:' || v_low::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('friend-cap:' || v_high::text, 0));
  select * into v_row from private.friendships where low = v_low and high = v_high for update;
  if v_row.low is null or v_row.status <> 'pending' or v_row.requester_id = v_me then
    raise exception 'Không còn lời mời kết bạn này' using errcode = 'P0002';
  end if;
  if coalesce(p_accept, false) then
    if private.is_blocked(v_me, p_user) then raise exception 'Không thực hiện được với người này' using errcode = 'CB001'; end if;
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = v_me or high = v_me);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè đã đầy' using errcode = 'CB030'; end if;
    select count(*) into v_cnt from private.friendships where status = 'accepted' and (low = p_user or high = p_user);
    if v_cnt >= 500 then raise exception 'Danh sách bạn bè của người này đã đầy' using errcode = 'CB030'; end if;
    update private.friendships set status = 'accepted', decided_at = now() where low = v_low and high = v_high;
    perform private.open_friend_chat(v_me, p_user);
    insert into public.notifications (recipient_id, actor_id, type) values (p_user, v_me, 'friend_accepted'::public.notification_type);
  else
    update private.friendships set status = 'declined', decided_at = now() where low = v_low and high = v_high;
  end if;
  delete from public.notifications where recipient_id = v_me and actor_id = p_user and type::text = 'friend_request';
end $$;

create or replace function public.friend_remove(p_user uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  delete from private.friendships
  where low = least(v_me, p_user) and high = greatest(v_me, p_user) and status = 'accepted';
  -- Gỡ luôn quyền xem vị trí chính xác Quanh đây giữa hai người.
  delete from private.near_pals np
  using private.near n
  where np.near_id = n.id
    and ((n.user_id = v_me and np.user_id = p_user) or (n.user_id = p_user and np.user_id = v_me));
end $$;

create or replace function public.respond_chat_request(p_conversation uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_other uuid; v_pair private.chat_pairs;
begin
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other
    from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id) and last_message_at is not null;
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  select * into v_pair from private.chat_pairs where low = least(v_me, v_other) and high = greatest(v_me, v_other) for update;
  if v_pair.low is null or v_pair.requester_id = v_me then raise exception 'Chỉ người nhận mới trả lời được yêu cầu' using errcode = '42501'; end if;
  if v_pair.status = 'accepted' then
    if coalesce(p_accept, false) then return; end if;
    raise exception 'Hai bên đã trò chuyện, hãy dùng Chặn' using errcode = '22023';
  end if;
  if coalesce(p_accept, false) and private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  update private.chat_pairs set status = case when coalesce(p_accept, false) then 'accepted' else 'declined' end, decided_at = now()
    where low = v_pair.low and high = v_pair.high;
  if not coalesce(p_accept, false) then
    delete from private.friendships
      where low = v_pair.low and high = v_pair.high and status = 'pending';
  else
    perform private.ping(v_other, 'message', p_conversation);
  end if;
  perform private.ping(v_me, 'read', p_conversation);
end $$;

create or replace function private.push_notification()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.type::text = 'follow' and not public.account_throttle('follow-push:' || coalesce(new.actor_id::text, '') || ':' || new.recipient_id::text, 1, 86400) then
    return null;
  end if;
  if new.type::text in ('friend_request', 'friend_accepted')
    and not public.account_throttle('push:fr:' || new.type::text || ':' || coalesce(new.actor_id::text, '') || ':' || new.recipient_id::text, 1, 86400)
  then
    return null;
  end if;
  perform private.push_out(new.recipient_id, 'notification', new.id);
  return null;
end $$;

-- =========================================================================
-- 2. F-06, F-07, M-17: Quanh đây, Địa điểm, Ảnh địa điểm
-- =========================================================================
create or replace function private.near_sees(p_me uuid, n private.near)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (
    n.is_all
    or (n.is_pick and exists (select 1 from private.near_pals l where l.near_id = n.id and l.user_id = p_me and l.state = 'yes'))
    or (n.is_friends and private.is_friend(p_me, n.user_id))
    or (not n.is_pick and not n.is_friends and exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id))
  )));
$$;

create or replace function public.near_put(p jsonb)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_body text := btrim(coalesce(p->>'body', ''));
  v_spot text := btrim(coalesce(p->>'spot', ''));
  v_lat float8 := (p->>'lat')::float8;
  v_lng float8 := (p->>'lng')::float8;
  v_hours numeric := coalesce((p->>'hours')::numeric, 2);
  v_id uuid;
  v_held text;
  v_live boolean := coalesce((p->>'live')::boolean, false);
  v_pick boolean := coalesce((p->>'pick')::boolean, false);
  v_friends boolean := coalesce((p->>'friends')::boolean, false) and not v_pick and not coalesce((p->>'all')::boolean, false);
  v_x float8;
  v_y float8;
  v_pals uuid[];
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.cat_on('near') then raise exception 'Quanh đây đang tạm tắt' using errcode = 'CB020'; end if;
  if (p->>'adult')::boolean is not true then raise exception 'Chỉ dành cho người từ 18 tuổi' using errcode = 'CB023'; end if;
  if v_hours not in (0.5, 1, 2, 4) then raise exception 'Thời gian không hợp lệ' using errcode = '22023'; end if;
  perform private.near_check(v_body);
  perform private.near_check(v_spot);
  perform private.count_action('near', 15, 3600);
  if v_pick then
    select array_agg(distinct u::uuid) into v_pals
    from (select jsonb_array_elements_text(p->'pals') u limit 30) x
    where u::uuid <> v_me
      and not private.is_blocked(v_me, u::uuid)
      and (
        private.is_friend(v_me, u::uuid)
        or exists (select 1 from public.user_follows f where f.follower_id = v_me and f.following_id = u::uuid)
      );
    if v_pals is null then raise exception 'Chưa chọn ai' using errcode = 'CB024'; end if;
  end if;
  if v_live then v_spot := ''; v_x := round(v_lat::numeric, 5); v_y := round(v_lng::numeric, 5); end if;
  if v_spot = '' then v_lat := round(v_lat / 0.0023)::float8 * 0.0023; v_lng := round(v_lng / 0.0025)::float8 * 0.0025; end if;
  v_lat := round(v_lat::numeric, 5); v_lng := round(v_lng::numeric, 5);
  v_held := case when public.cat_on('land') and private.near_bad(v_body || ' ' || v_spot) then 'words' else '' end;
  delete from private.near where user_id = v_me;
  insert into private.near (user_id, mood, body, lat, lng, spot, is_all, is_friends, ends_at, held, is_live, is_open, is_pick, x_lat, x_lng, moved_at)
    values (v_me, p->>'mood', v_body, v_lat, v_lng, v_spot, coalesce((p->>'all')::boolean, false) and not v_pick and not v_friends, v_friends, now() + make_interval(secs => v_hours * 3600), v_held, v_live, v_live and coalesce((p->>'open')::boolean, false), v_pick, v_x, v_y, case when v_live then now() end)
    returning id into v_id;
  if v_pick then insert into private.near_pals (near_id, user_id, state) select v_id, u, 'yes' from unnest(v_pals) u; end if;
  if v_held <> '' then perform private.office_tell('office_land'); else perform private.office_wake('near'); end if;
  return v_id;
end $$;

create or replace function public.near_list()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select
      n.id,
      n.user_id,
      f.display_name,
      case when f.is_public or f.id = auth.uid() or private.is_admin() or private.is_friend(auth.uid(), f.id) then f.avatar_url else null end as avatar_url,
      n.mood, n.body,
      case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lat else n.lat end as lat,
      case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lng else n.lng end as lng,
      n.is_live, n.is_open, n.is_pick, n.is_friends, n.is_paused, n.moved_at,
      private.near_exact(auth.uid(), n) as is_exact,
      coalesce((select l.state from private.near_pals l where l.near_id = n.id and l.user_id = auth.uid()), '') as asked,
      exists (select 1 from public.user_follows w where w.follower_id = auth.uid() and w.following_id = n.user_id) as follows,
      private.is_friend(auth.uid(), n.user_id) as is_friend,
      case when n.user_id = auth.uid() then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'user_id', l.user_id,
          'state', l.state,
          'display_name', g.display_name,
          'avatar_url', case when g.is_public or g.id = auth.uid() or private.is_admin() or private.is_friend(auth.uid(), g.id) then g.avatar_url else null end
        ) order by l.at), '[]')
        from private.near_pals l join public.profiles g on g.id = l.user_id
        where l.near_id = n.id and l.state <> 'no'
      ) end as pals,
      n.spot, n.is_all, n.created_at, n.ends_at,
      n.user_id = auth.uid() as is_mine,
      case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id
    where private.near_sees(auth.uid(), n)
    order by n.created_at desc limit 200
  ) x;
$$;

create or replace function public.near_story(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from (
    select
      t.id, t.kind, t.body, t.image, t.zone, t.created_at, t.user_id,
      f.display_name,
      case when f.is_public or f.id = auth.uid() or private.is_admin() or private.is_friend(auth.uid(), f.id) then f.avatar_url else null end as avatar_url,
      t.user_id = auth.uid() as is_mine
    from private.near_talk t
    join private.near n on n.id = t.near_id
    join public.profiles f on f.id = t.user_id
    where n.id = p_id and private.near_sees(auth.uid(), n) and not private.is_blocked(auth.uid(), t.user_id)
    order by t.created_at desc limit 100
  ) x;
$$;

create or replace function public.spot_people()
returns table(place_id uuid, user_id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path to ''
as $$
  select
    p.id,
    f.id,
    case when auth.uid() is null and not private.guest_sees_author(f.id) then 'Thành viên' else f.display_name end,
    case when (f.is_public or f.id = auth.uid() or private.is_admin() or private.is_friend(auth.uid(), f.id))
      and (auth.uid() is not null or private.guest_sees_author(f.id))
      then f.avatar_url else null end
  from public.places p
  join public.profiles f on f.id = p.owner_id
  where p.status = 'approved' and not p.is_hidden
    and (auth.uid() is null or not private.is_blocked(auth.uid(), f.id))
  limit 500;
$$;

create or replace function public.near_say(p_id uuid, p_kind text, p_body text default ''::text, p_image text default ''::text, p_zone text default ''::text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); n private.near; v_body text := btrim(coalesce(p_body, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into n from private.near where id = p_id;
  if n.id is null or not private.near_sees(v_me, n) then raise exception 'Lượt chia sẻ đã tắt' using errcode = 'P0002'; end if;
  if (p_kind = 'note') <> (n.user_id = v_me) and p_kind in ('note', 'join', 'like') then raise exception 'Không hợp lệ' using errcode = '42501'; end if;
  if p_kind in ('join', 'like') then v_body := ''; p_image := ''; end if;
  if p_kind <> 'note' then p_zone := ''; end if;
  if p_kind in ('join', 'like') then
    delete from private.near_talk where near_id = p_id and user_id = v_me and kind = p_kind; if found then return; end if;
  elsif v_body = '' and coalesce(p_image, '') = '' then raise exception 'Chưa có nội dung' using errcode = '22023'; end if;
  perform private.near_check(v_body);
  perform private.near_check(coalesce(p_zone, ''));
  perform private.count_action('near-say', 60, 3600);
  if p_kind <> 'note' and p_image <> '' then raise exception 'Chỉ chủ lượt chia sẻ gửi ảnh' using errcode = '42501'; end if;
  if coalesce(p_image, '') <> '' and p_image !~ ('^' || v_me || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') then raise exception 'Ảnh không hợp lệ' using errcode = '42501'; end if;
  if public.cat_on('land') and private.near_bad(v_body || ' ' || coalesce(p_zone, '')) then
    if p_kind = 'reply' then raise exception 'Lời nhắn không phù hợp' using errcode = 'CB022'; end if;
    update private.near set held = 'words' where id = p_id;
    perform private.office_tell('office_land');
  end if;
  insert into private.near_talk (near_id, user_id, kind, body, image, zone) values (p_id, v_me, p_kind, v_body, coalesce(p_image, ''), left(coalesce(p_zone, ''), 60));
  if p_kind = 'note' then
    update private.near set is_fine = false, is_read = false where id = p_id;
    perform private.office_wake('near');
  end if;
end $$;

do $$
begin
  alter table private.near_reports
    add constraint near_reports_once_per_user unique (near_id, reporter_id);
exception when duplicate_object then null;
end $$;

create or replace function private.guard_spot()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if not new.is_home then return new; end if;
  if private.fold(new.name || ' ' || new.about || ' ' || new.price || ' ' || coalesce(new.kind_text, '') || ' ' || coalesce(new.hours, '')) ~ '\m(so nha|nha so|phong so|phong [0-9]+|can ho [0-9]+[a-z]?|lau [0-9]+|tang [0-9]+)\M'
    or (new.name || new.about || new.price || coalesce(new.kind_text, '') || coalesce(new.hours, '')) ~ '[0-9]+ ?[樓楼座室]'
  then
    raise exception 'Có số nhà hoặc số phòng' using errcode = 'CB021';
  end if;
  new.address := '';
  new.latitude := round((round(new.latitude / 0.0023) * 0.0023)::numeric, 5);
  new.longitude := round((round(new.longitude / 0.0025) * 0.0025)::numeric, 5);
  return new;
end $$;

create or replace function public.add_shot(p_id uuid, p_place text, p_name text, p_path text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> v_me::text then raise exception 'Ảnh không phải của bạn' using errcode = '42501'; end if;
  if exists (select 1 from public.place_shots where id = p_id and user_id = v_me) then return; end if;
  if exists (select 1 from public.place_shots where id = p_id) then raise exception 'Mã ảnh đã tồn tại' using errcode = '23505'; end if;
  perform private.count_action('shot', 10, 86400);
  insert into public.place_shots (id, place_id, place_name, user_id, path) values (p_id, p_place, left(btrim(coalesce(p_name, '')), 120), v_me, p_path);
end $$;

create or replace function public.add_tip(p_id uuid, p_place text, p_name text, p_body text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if exists (select 1 from public.place_tips where id = p_id and user_id = v_me) then return; end if;
  if exists (select 1 from public.place_tips where id = p_id) then raise exception 'Mã lời mách đã tồn tại' using errcode = '23505'; end if;
  perform private.count_action('tip', 10, 86400);
  insert into public.place_tips (id, place_id, place_name, user_id, body) values (p_id, p_place, left(btrim(coalesce(p_name, '')), 120), v_me, btrim(p_body));
end $$;

create or replace function public.suggest_spot(p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v public.places := jsonb_populate_record(null::public.places, p_data);
  v_ask text;
  v_mine boolean := coalesce((p_data->>'is_mine')::boolean, false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v.photo := coalesce(v.photo, ''); v.address := btrim(coalesce(v.address, '')); v.about := btrim(coalesce(v.about, '')); v.name := btrim(v.name);
  v.kind_text := case when v.kind = 'khac' then btrim(coalesce(v.kind_text, '')) else '' end; v.price := btrim(coalesce(v.price, '')); v.hours := btrim(coalesce(v.hours, ''));
  v.owner_id := case when v_mine then v_me end; v.is_home := v_mine and coalesce(v.is_home, false);
  if v.photo <> '' and split_part(v.photo, '/', 1) <> v_me::text then raise exception 'Ảnh không phải của bạn' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('place:' || v_me::text));
  if exists (select 1 from public.places where id = p_id) then
    if not exists (select 1 from public.places where id = p_id and submitted_by = v_me and status = 'pending') then
      raise exception 'Không sửa được đề xuất này' using errcode = '42501';
    end if;
    update public.places
      set name = v.name, kind = v.kind, about = v.about, area = v.area, address = v.address,
          latitude = v.latitude, longitude = v.longitude, kind_text = v.kind_text, price = v.price,
          hours = v.hours, owner_id = v.owner_id, is_home = v.is_home,
          photo = case when v.photo = '' then photo else v.photo end, ask = ''
      where id = p_id and submitted_by = v_me and status = 'pending';
    return;
  end if;
  if (select count(*) from public.places where submitted_by = v_me and status = 'pending') >= 5 then raise exception 'Còn nhiều đề xuất đang chờ' using errcode = 'CB005'; end if;
  perform private.count_action('place', 5, 86400);
  v_ask := case when not public.cat_on('land') then '' when v.photo = '' and not v_mine then 'photo' when v.address = '' and not v.is_home then 'address' else '' end;
  insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude, photo, ask, kind_text, price, hours, owner_id, is_home)
    values (p_id, v_me, v.name, v.kind, v.about, v.area, v.address, v.latitude, v.longitude, v.photo, v_ask, v.kind_text, v.price, v.hours, v.owner_id, v.is_home);
end $$;

create or replace function public.claim_state(p_place uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select case
    when exists (select 1 from public.places p where p.id = p_place and p.status = 'approved' and not p.is_hidden) then
      jsonb_build_object(
        'claimed', exists (select 1 from private.place_claims c where c.place_id = p_place and c.status = 'approved')
          or exists (select 1 from public.places p where p.id = p_place and p.owner_id is not null),
        'store_id', (select private.claim_store(c.user_id, c.store_id) from private.place_claims c where c.place_id = p_place and c.status = 'approved'),
        'mine', (select jsonb_build_object('status', c.status, 'reply', c.reply, 'created_at', c.created_at)
          from private.place_claims c where c.place_id = p_place and c.user_id = auth.uid() order by c.created_at desc limit 1)
      )
    else jsonb_build_object('claimed', false, 'store_id', null, 'mine', null)
  end;
$$;

create or replace function private.near_drop_image()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if coalesce(old.image, '') <> ''
    and not exists (select 1 from public.places p where p.photo = old.image)
    and not exists (select 1 from public.place_shots s where s.path = old.image)
  then
    insert into private.near_trash values (old.image) on conflict do nothing;
  end if;
  return null;
end $$;

create or replace function private.drop_spot_photo()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if coalesce(old.photo, '') <> ''
    and not exists (select 1 from public.places p where p.photo = old.photo)
    and not exists (select 1 from public.place_shots s where s.path = old.photo)
  then
    insert into private.near_trash values (old.photo) on conflict do nothing;
  end if;
  return null;
end $$;

create or replace function private.drop_shot_path()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if coalesce(old.path, '') <> ''
    and not exists (select 1 from public.places p where p.photo = old.path)
    and not exists (select 1 from public.place_shots s where s.path = old.path)
  then
    insert into private.near_trash values (old.path) on conflict do nothing;
  end if;
  return null;
end $$;

drop trigger if exists shot_gone on public.place_shots;
create trigger shot_gone
  after delete on public.place_shots
  for each row execute function private.drop_shot_path();

drop policy if exists "place photos cannot be deleted" on storage.objects;
create policy "place photos cannot be deleted"
  on storage.objects as restrictive for delete to authenticated
  using (
    bucket_id <> 'listing-images'
    or not exists (select 1 from public.places p where p.photo = storage.objects.name and p.status = 'approved')
  );

drop policy if exists "shot photos cannot be deleted" on storage.objects;
create policy "shot photos cannot be deleted"
  on storage.objects as restrictive for delete to authenticated
  using (
    bucket_id <> 'listing-images'
    or not exists (select 1 from public.place_shots s where s.path = storage.objects.name and s.is_shown)
  );

-- =========================================================================
-- 3. F-08, M-07..M-09: Cuộc gọi, Chat, TURN, Debounce pg_net
-- =========================================================================
alter table private.calls add column if not exists caller_seen_at timestamptz not null default now();
alter table private.calls add column if not exists callee_seen_at timestamptz;

update private.calls
set caller_seen_at = seen_at,
    callee_seen_at = case when status = 'active' then seen_at else callee_seen_at end
where callee_seen_at is null and status = 'active';

do $$
begin
  alter table private.calls
    add constraint calls_active_answered_check
    check (status <> 'active' or answered_at is not null);
exception when duplicate_object then null;
end $$;

create or replace function private.sweep_calls()
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare k record;
begin
  for k in
    select id, status, greatest(caller_seen_at, coalesce(callee_seen_at, answered_at, created_at)) as last_seen
    from private.calls
    where (status = 'ringing' and (created_at < now() - interval '50 seconds' or caller_seen_at < now() - interval '20 seconds'))
       or (status = 'active' and (
         caller_seen_at < now() - interval '90 seconds'
         or coalesce(callee_seen_at, answered_at) < now() - interval '90 seconds'
         or answered_at < now() - interval '4 hours'
       ))
    order by id for update skip locked
  loop
    perform private.close_call(k.id, k.status = 'active', case when k.status = 'active' then k.last_seen else clock_timestamp() end);
  end loop;
end $$;

create or replace function public.answer_call(p_id uuid, p_answer text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare k private.calls;
begin
  perform private.sweep_calls();
  select * into k from private.calls where id = p_id and callee_id = auth.uid() for update;
  if k.id is null then raise exception 'Không phải cuộc gọi của bạn' using errcode = '42501'; end if;
  if k.status = 'active' then return k.answer = p_answer; end if;
  if k.status = 'ended' or k.created_at < now() - interval '50 seconds' or private.is_blocked(k.caller_id, k.callee_id) then return false; end if;
  if p_answer is null then raise exception 'Thiếu lời đáp' using errcode = '22023'; end if;
  update private.calls
    set status = 'active', answer = p_answer, answered_at = clock_timestamp(),
        seen_at = clock_timestamp(), callee_seen_at = clock_timestamp()
    where id = p_id;
  perform private.ping_call(k.caller_id, p_id, k.conversation_id);
  perform private.ping_call(k.callee_id, p_id, k.conversation_id);
  return true;
end $$;

create or replace function public.call_state(p_id uuid)
returns table(status text, answer text)
language plpgsql
security definer
set search_path to ''
as $$
#variable_conflict use_column
begin
  perform private.sweep_calls();
  update private.calls k
    set seen_at = clock_timestamp(),
        caller_seen_at = case when k.caller_id = auth.uid() then clock_timestamp() else k.caller_seen_at end,
        callee_seen_at = case when k.callee_id = auth.uid() and k.status = 'active' then clock_timestamp() else k.callee_seen_at end
    where k.id = p_id
      and ((k.status = 'active' and k.callee_id = auth.uid()) or (k.status <> 'ended' and k.caller_id = auth.uid()));
  return query
    select k.status, case when k.caller_id = auth.uid() then k.answer end
    from private.calls k
    where k.id = p_id and auth.uid() in (k.caller_id, k.callee_id);
end $$;

create or replace function public.start_call(p_id uuid, p_conversation uuid, p_offer text)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_other uuid; k private.calls;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if nullif(btrim(coalesce(p_offer, '')), '') is null then raise exception 'Thiếu lời mời gọi' using errcode = '22023'; end if;
  select case when buyer_id = v_me then seller_id else buyer_id end into v_other
    from public.conversations where id = p_conversation and v_me in (buyer_id, seller_id) and last_message_at is not null;
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform private.sweep_calls();
  perform pg_advisory_xact_lock(hashtextextended('call:' || least(v_me, v_other)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('call:' || greatest(v_me, v_other)::text, 0));
  select * into k from private.calls where id = p_id;
  if k.id is not null then
    if k.caller_id <> v_me then raise exception 'Không phải cuộc gọi của bạn' using errcode = '42501'; end if;
    return k.status;
  end if;
  if private.is_blocked(v_me, v_other)
    or not exists (select 1 from private.chat_pairs where low = least(v_me, v_other) and high = greatest(v_me, v_other) and status = 'accepted')
  then
    raise exception 'Không gọi được cho người này' using errcode = 'CB001';
  end if;
  -- Chống gọi thẳng cho quản trị viên qua hội thoại chỉ mới có bot trả lời.
  if exists (select 1 from public.user_roles r where r.user_id = v_other and r.role = 'admin')
    and not private.is_friend(v_me, v_other)
    and not exists (
      select 1 from public.messages y
      where y.conversation_id = p_conversation and y.sender_id = v_other
        and not exists (select 1 from private.bot_said s where s.message_id = y.id)
    )
  then
    raise exception 'Không gọi được cho người này' using errcode = 'CB001';
  end if;
  if exists (select 1 from private.call_off where user_id = v_other) then raise exception 'Người này không nhận cuộc gọi' using errcode = 'CB006'; end if;
  if exists (select 1 from private.calls where status <> 'ended' and v_me in (caller_id, callee_id)) then raise exception 'Bạn đang có cuộc gọi khác' using errcode = 'CB007'; end if;
  if (select count(*) from private.calls where caller_id = v_me and callee_id = v_other and answered_at is null and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Gọi quá nhiều lần' using errcode = 'PT429';
  end if;
  perform private.count_action('call', 30, 3600);
  insert into private.calls (id, conversation_id, caller_id, callee_id, offer, caller_seen_at)
    values (p_id, p_conversation, v_me, v_other, p_offer, clock_timestamp());
  if exists (select 1 from private.calls where status <> 'ended' and id <> p_id and v_other in (caller_id, callee_id)) then
    perform private.close_call(p_id, false);
    return 'busy';
  end if;
  perform private.ping_call(v_other, p_id, p_conversation);
  perform private.push_out(v_other, 'call', p_id);
  return 'ringing';
end $$;

create or replace function public.can_request_turn(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select p_user is not null and (
    exists (select 1 from private.chat_pairs p where (p.low = p_user or p.high = p_user) and p.status = 'accepted')
    or exists (select 1 from private.calls k where (k.caller_id = p_user or k.callee_id = p_user) and k.status <> 'ended')
  );
$$;

revoke all on function public.can_request_turn(uuid) from public, anon, authenticated;
grant execute on function public.can_request_turn(uuid) to service_role;

create or replace function public.start_direct_conversation(p_user uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_id uuid; v_buyer uuid; v_last timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me
    or p_user in ('00000000-0000-4000-8000-0000000000c1'::uuid, '00000000-0000-4000-8000-00000000a0a0'::uuid)
  then
    raise exception 'Không nhắn cho người này' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  select id, buyer_id, last_message_at into v_id, v_buyer, v_last from public.conversations
    where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
  if v_last is not null then return v_id; end if;
  if not private.is_public_profile(p_user) and not private.is_friend(v_me, p_user) then
    raise exception 'Không tìm thấy người này' using errcode = 'P0002';
  end if;
  if private.is_blocked(v_me, p_user) or private.is_declined(v_me, p_user) then
    raise exception 'Không nhắn được cho người này' using errcode = 'CB001';
  end if;
  if v_id is not null then
    if v_buyer <> v_me then
      update public.conversations set seller_opened = true where id = v_id;
    end if;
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

create or replace function public.send_message(
  p_conversation uuid,
  p_body text,
  p_client_id uuid,
  p_image text default null::text,
  p_media text default null::text,
  p_kind text default null::text,
  p_seconds integer default null::integer,
  p_place jsonb default null::jsonb
)
returns table(id uuid, created_at timestamp with time zone)
language plpgsql
security definer
set search_path to ''
as $$
#variable_conflict use_column
declare v_me uuid := auth.uid(); v_other uuid; v_id uuid; v_at timestamptz; v_pair private.chat_pairs; v_listing uuid; v_last timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select case when c.buyer_id = v_me then c.seller_id else c.buyer_id end, c.listing_id, c.last_message_at
    into v_other, v_listing, v_last
    from public.conversations c
    where c.id = p_conversation and (c.buyer_id = v_me or (c.seller_id = v_me and (c.last_message_at is not null or c.seller_opened)));
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  select m.id, m.created_at into v_id, v_at from public.messages m where m.conversation_id = p_conversation and m.sender_id = v_me and m.client_id = p_client_id;
  if v_id is null then
    if private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
    if v_last is null and v_listing is null and not private.is_public_profile(v_other) and not private.is_friend(v_me, v_other) then
      raise exception 'Không tìm thấy người này' using errcode = 'P0002';
    end if;
    if (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 minute') >= 20
      or (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 day') >= 1000 then
      raise exception 'Gửi quá nhanh' using errcode = 'PT429';
    end if;
    insert into private.chat_pairs (low, high, requester_id) values (least(v_me, v_other), greatest(v_me, v_other), v_me) on conflict do nothing;
    select * into v_pair from private.chat_pairs x where x.low = least(v_me, v_other) and x.high = greatest(v_me, v_other) for update;
    if v_pair.status <> 'accepted' then
      if v_pair.requester_id <> v_me then
        update private.chat_pairs x set status = 'accepted', decided_at = now() where x.low = v_pair.low and x.high = v_pair.high;
      else
        if v_pair.status = 'declined' then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
        if v_pair.sent >= 2 then raise exception 'Đã gửi đủ 2 tin mở đầu' using errcode = 'CB003'; end if;
        if num_nonnulls(p_image, p_media, p_place) > 0 then raise exception 'Tin mở đầu chỉ gồm chữ' using errcode = 'CB004'; end if;
        update private.chat_pairs x set sent = x.sent + 1 where x.low = v_pair.low and x.high = v_pair.high;
      end if;
    end if;
    if (p_image is not null and split_part(p_image, '/', 1) <> v_me::text)
      or (p_media is not null and split_part(p_media, '/', 1) <> v_me::text)
    then
      raise exception 'Tệp không phải của bạn' using errcode = '42501';
    end if;
    if p_image is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-images' and o.name = p_image)
      or p_media is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-media' and o.name = p_media) then
      raise exception 'Chưa có tệp này trong kho' using errcode = '22023';
    end if;
    insert into public.messages (conversation_id, sender_id, body, client_id, image_path, media_path, media_kind, media_seconds, place, created_at)
      values (p_conversation, v_me, btrim(coalesce(p_body, '')), p_client_id, p_image, p_media, p_kind, p_seconds, p_place, clock_timestamp())
      returning messages.id, messages.created_at into v_id, v_at;
    update public.conversations c set last_message_at = v_at, updated_at = v_at where c.id = p_conversation;
    perform private.ping(v_other, 'message', p_conversation);
    perform private.ping(v_me, 'message', p_conversation);
  end if;
  return query select v_id, v_at;
end $$;

create or replace function private.valid_place(p jsonb)
returns boolean
language sql
immutable
set search_path to ''
as $$
  select coalesce(
    octet_length(p::text) <= 800
    and jsonb_typeof(p) = 'object'
    and p - array['name', 'address', 'lat', 'lng'] = '{}'::jsonb
    and jsonb_typeof(p->'name') = 'string'
    and char_length(btrim(p->>'name')) between 1 and 120
    and (not p ? 'address' or (jsonb_typeof(p->'address') = 'string' and char_length(p->>'address') <= 200))
    and p ? 'lat' = p ? 'lng'
    and (not p ? 'lat' or case when jsonb_typeof(p->'lat') = 'number' and jsonb_typeof(p->'lng') = 'number'
      then (p->>'lat')::numeric between -90 and 90 and (p->>'lng')::numeric between -180 and 180 else false end),
    false
  );
$$;

create or replace function private.bell_message()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_to uuid;
begin
  select case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end into v_to from public.conversations c where c.id = new.conversation_id;
  if exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then
    if not public.account_throttle('wake:bell:' || new.conversation_id::text, 1, 10) then
      return null;
    end if;
    perform net.http_post(url := (select value from private.app_secret where name = 'bell_url'), body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-bell-key', (select value from private.app_secret where name = 'bell_key')), timeout_milliseconds := 10000);
  end if;
  return null;
exception when others then return null;
end $$;

create or replace function private.push_message()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_to uuid;
begin
  select case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end into v_to
    from public.conversations c where c.id = new.conversation_id;
  if v_to is null or not public.account_throttle('wake:pushmsg:' || new.conversation_id::text || ':' || v_to::text, 1, 10) then
    return null;
  end if;
  perform private.push_out(v_to, 'message', new.id);
  return null;
end $$;

create or replace function private.office_wake(p_kind text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not public.cat_on(case p_kind when 'guard' then 'guard' when 'day' then 'notes' when 'press' then 'press' when 'near' then 'land' end) then return; end if;
  if p_kind = 'near' and not public.account_throttle('wake:near', 1, 10) then return; end if;
  perform net.http_post(url := (select value from private.app_secret where name = 'office_url'), body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from private.app_secret where name = 'push_key')), timeout_milliseconds := 60000);
exception when others then null;
end $$;

-- =========================================================================
-- 4. F-10, F-11, M-10..M-15: Bài viết, Tin rao, Bình luận, Yêu thích, Báo cáo, Cửa hàng
-- =========================================================================
create or replace function private.sync_listing_post()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_post uuid; v_anon uuid;
begin
  if new.status = 'published' and not new.is_hidden then
    insert into public.profiles (id) values (new.owner_id) on conflict (id) do nothing;
    insert into public.posts (author_id, post_type, listing_id, created_at)
      values (new.owner_id, 'listing', new.id, now()) on conflict (listing_id) do nothing returning id into v_post;
    v_anon := private.anon_owner('listing', new.id);
    if v_post is not null and v_anon is not null then
      insert into private.anon_authors (kind, id, user_id) values ('post', v_post, v_anon) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists listings_feed_post on public.listings;
create trigger listings_feed_post
  after insert or update of status, is_hidden on public.listings
  for each row execute function private.sync_listing_post();

create or replace function private.notify_followers()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_store uuid; v_hidden boolean;
begin
  select l.store_id, (l.is_hidden or coalesce(s.is_hidden, false))
    into v_store, v_hidden
    from public.listings l
    left join public.stores s on s.id = l.store_id
    where l.id = new.listing_id;
  if coalesce(v_hidden, false) then return null; end if;
  with r as (
    select f.u from (select user_id as u from public.store_follows where store_id = v_store union all select follower_id from public.user_follows where v_store is null and following_id = new.author_id) f
      where f.u <> new.author_id and not private.is_blocked(f.u, new.author_id)
  ), k as (
    update public.notifications n set post_id = new.id from public.posts p join public.listings l on l.id = p.listing_id
      where n.type::text = 'listing_new' and n.actor_id = new.author_id and n.read_at is null and n.created_at > now() - interval '1 day' and p.id = n.post_id and l.store_id is not distinct from v_store and n.recipient_id in (select u from r)
      returning n.recipient_id
  )
  insert into public.notifications (recipient_id, actor_id, type, post_id) select u, new.author_id, 'listing_new', new.id from r where u not in (select recipient_id from k);
  return null;
end $$;

create or replace function private.valid_price_list(p jsonb)
returns boolean
language sql
immutable
set search_path to ''
as $$
  select case
    when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) > 40 then false
    else not exists (
      select 1 from jsonb_array_elements(p) r
      where case when jsonb_typeof(r) <> 'object' then true
        else jsonb_typeof(r -> 'n') is distinct from 'string'
          or jsonb_typeof(r -> 'p') is distinct from 'string'
          or char_length(r ->> 'n') > 100
          or char_length(btrim(r ->> 'n')) not between 1 and 60
          or char_length(r ->> 'p') > 20
          or r - 'n' - 'p' <> '{}'::jsonb
      end
    )
  end;
$$;

create or replace function private.own_files(p text[], p_owner uuid)
returns boolean
language sql
immutable
set search_path to ''
as $$
  select cardinality(p) <= 6 and not exists (
    select 1 from unnest(p) f
    where f is null
      or char_length(f) > 300
      or f !~ ('^' || p_owner::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$')
  );
$$;

create or replace function private.valid_thuc_don(p jsonb)
returns boolean
language sql
immutable
set search_path to ''
as $$
  select case
    when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) not between 1 and 60 then false
    else exists (select 1 from jsonb_array_elements(p) r where r ->> 'k' = 'm') and not exists (
      select 1 from jsonb_array_elements(p) r
      where case when jsonb_typeof(r) <> 'object' then true
        else r - 'k' - 'n' - 'p' - 't' - 'heo' <> '{}'::jsonb
          or jsonb_typeof(r -> 'k') is distinct from 'string' or r ->> 'k' not in ('m', 'g')
          or jsonb_typeof(r -> 'n') is distinct from 'string'
          or char_length(r ->> 'n') > 100
          or char_length(btrim(r ->> 'n')) not between 1 and 80
          or r ->> 'n' ~ '[<>]'
          or not (r ? 'p') or jsonb_typeof(r -> 'p') not in ('null', 'number')
          or (r ->> 'k' = 'g' and (jsonb_typeof(r -> 'p') <> 'null' or r ? 'heo'))
          or (jsonb_typeof(r -> 'p') = 'number' and (
            char_length(r ->> 'p') > 12
            or (r ->> 'p')::numeric <= 0
            or (r ->> 'p')::numeric > 99999999
            or (r ->> 'p')::numeric <> round((r ->> 'p')::numeric, 2)
          ))
          or (r ? 'heo' and r -> 'heo' <> 'true'::jsonb)
          or not private.valid_thuc_don_names(r -> 't')
      end
    )
  end;
$$;

-- M-11: soft-delete anon_authors để giữ truy vết kiểm duyệt khi bài/tin ẩn danh bị xóa.
alter table private.anon_authors add column if not exists deleted_at timestamptz;

create or replace function private.anon_owner(p_kind text, p_id uuid)
returns uuid
language sql
stable
security definer
set search_path to ''
as $$
  select user_id from private.anon_authors where kind = p_kind and id = p_id;
$$;

create or replace function private.mine_anon(p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from private.anon_authors
    where kind = p_kind and id = p_id and user_id = auth.uid() and deleted_at is null
  );
$$;

create or replace function public.my_anon()
returns table(kind text, id uuid)
language sql
stable
security definer
set search_path to ''
as $$
  select kind, id from private.anon_authors where user_id = auth.uid() and deleted_at is null;
$$;

create or replace function private.drop_anon_listing()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  update private.anon_authors
    set deleted_at = coalesce(deleted_at, now())
    where (kind = 'listing' and id = old.id)
       or (kind = 'post' and id in (select id from public.posts where listing_id = old.id));
  return old;
end $$;

create or replace function private.limit_comment_links()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_link constant text := 'https?://(d-n-m-i-tau\.vercel\.app|d-n-m-i-git-preview-ui-nguyenmacao\.vercel\.app|localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?/([^[:space:]]*#/)?(tin|cua-hang|bai|dia-diem|co-quan|su-kien|phap-luat|ban-do|xe-buyt/tuyen)/';
  v_actor uuid;
begin
  if new.content ~* v_link then
    v_actor := coalesce(private.anon_owner('comment', new.id), new.author_id);
    if v_actor = '00000000-0000-4000-8000-00000000a0a0'::uuid then v_actor := auth.uid(); end if;
    if v_actor is not null and (
      select count(*) from public.post_comments c
      where c.post_id = new.post_id
        and coalesce(private.anon_owner('comment', c.id), c.author_id) = v_actor
        and c.status = 'published'
        and c.id is distinct from new.id
        and (new.client_id is null or c.client_id is distinct from new.client_id)
        and c.content ~* v_link
    ) >= 3 then
      raise exception 'Mỗi bài chỉ gắn được ba lần' using errcode = 'CB015';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists c_limit_links on public.post_comments;
create trigger c_limit_links
  before insert or update of content on public.post_comments
  for each row execute function private.limit_comment_links();

-- M-11: Chặn sửa/xóa tin đã bị ẩn (is_hidden = true) bởi người thường.
drop policy if exists "owners update listings" on public.listings;
create policy "owners update listings"
  on public.listings for update to public
  using (((owner_id = (select auth.uid())) or private.mine_anon('listing', id)) and (not is_hidden or (select private.is_admin())))
  with check (((owner_id = (select auth.uid())) or private.mine_anon('listing', id)) and (not is_hidden or (select private.is_admin())));

drop policy if exists "owners delete listings" on public.listings;
create policy "owners delete listings"
  on public.listings for delete to public
  using (((owner_id = (select auth.uid())) or private.mine_anon('listing', id)) and (not is_hidden or (select private.is_admin())));

create or replace function public.save_anon_listing(p_id uuid, p_data jsonb, p_images text[])
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v public.listings := jsonb_populate_record(null::public.listings, p_data);
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if exists (select 1 from unnest(coalesce(p_images, '{}')) x(path) where x.path not like '00000000-0000-4000-8000-00000000a0a0/%'
      or not (exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = x.path and o.owner_id = auth.uid()::text)
        or exists (select 1 from public.listing_images i where i.listing_id = p_id and i.storage_path = x.path and private.mine_anon('listing', p_id)))) then
    raise exception 'Ảnh không hợp lệ' using errcode = '23514';
  end if;
  if private.mine_anon('listing', p_id) then
    if not exists (select 1 from public.listings where id = p_id and not is_hidden) then
      raise exception 'Tin đang bị ẩn, không thể chỉnh sửa' using errcode = '42501';
    end if;
    update public.listings
      set category_id = v.category_id, title = btrim(v.title), description = btrim(v.description),
          price = v.price, currency = v.currency, area = v.area, category_data = coalesce(v.category_data, '{}')
      where id = p_id and not is_hidden;
  else
    insert into private.anon_authors (kind, id, user_id) values ('listing', p_id, auth.uid());
    insert into public.listings (id, owner_id, category_id, title, description, price, currency, area, category_data, status)
      values (p_id, '00000000-0000-4000-8000-00000000a0a0', v.category_id, btrim(v.title), btrim(v.description), v.price, v.currency, v.area, coalesce(v.category_data, '{}'), 'published');
  end if;
  insert into public.listing_contacts (listing_id, phone) values (p_id, btrim(p_data ->> 'phone')) on conflict (listing_id) do update set phone = excluded.phone;
  delete from public.listing_images where listing_id = p_id;
  insert into public.listing_images (listing_id, storage_path, sort_order) select p_id, x.path, x.n - 1 from unnest(coalesce(p_images, '{}')) with ordinality as x(path, n);
end $$;

create or replace function public.save_anon_post(p_id uuid, p_topic public.post_topic, p_content text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bài viết đang trống' using errcode = '23514'; end if;
  if private.mine_anon('post', p_id) then
    update public.posts set topic = p_topic, content = btrim(p_content) where id = p_id and status = 'published';
    if not found then raise exception 'Không sửa được bài này' using errcode = '42501'; end if;
  else
    insert into public.posts (id, author_id, topic, content, visibility) values (p_id, '00000000-0000-4000-8000-00000000a0a0', p_topic, btrim(p_content), 'public');
    insert into private.anon_authors (kind, id, user_id) values ('post', p_id, auth.uid());
  end if;
end $$;

create or replace function public.renew_listing(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path to ''
as $$
declare v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('renew', 20, 3600);
  update public.listings
    set status = 'published', expires_at = now() + interval '60 days'
    where id = p_id
      and (owner_id = auth.uid() or private.mine_anon('listing', id))
      and status in ('published', 'archived')
      and not is_hidden
    returning expires_at into v_until;
  if not found then raise exception 'Không có tin này' using errcode = 'P0002'; end if;
  return v_until;
end $$;

-- M-12: Chặn oracle parent_id chéo bài, chặn thông báo từ người bị chặn, sửa can_view('followers').
create or replace function private.refuse_blocked()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid; v_others uuid[];
begin
  if tg_table_name = 'user_follows' then
    v_me := new.follower_id;
    v_others := array[new.following_id];
  else
    v_me := coalesce(private.anon_owner('comment', new.id), new.author_id);
    if new.parent_id is not null and not exists (
      select 1 from public.post_comments pc where pc.id = new.parent_id and pc.post_id = new.post_id
    ) then
      raise exception 'Bình luận trả lời không thuộc bài viết này' using errcode = '23514';
    end if;
    v_others := array(
      select coalesce(private.anon_owner('post', id), author_id) from public.posts where id = new.post_id
      union all
      select coalesce(private.anon_owner('comment', id), author_id) from public.post_comments where id = new.parent_id and post_id = new.post_id
    );
  end if;
  if exists (select 1 from unnest(v_others) o where private.is_blocked(v_me, o)) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  return new;
end $$;

drop trigger if exists b_refuse_blocked on public.post_comments;
create trigger b_refuse_blocked
  before insert or update of content on public.post_comments
  for each row execute function private.refuse_blocked();

create or replace function public.add_anon_comment(p_post uuid, p_parent uuid, p_content text, p_client uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare v_id uuid := gen_random_uuid(); v_old uuid;
begin
  if auth.uid() is null or not private.can_view_post(p_post) then raise exception 'Không bình luận được' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bình luận đang trống' using errcode = '23514'; end if;
  if p_parent is not null and not exists (
    select 1 from public.post_comments c where c.id = p_parent and c.post_id = p_post
  ) then
    raise exception 'Bình luận trả lời không thuộc bài viết này' using errcode = '23514';
  end if;
  if p_client is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_client::text, 0));
    select a.id into v_old from private.anon_authors a where a.kind = 'comment' and a.user_id = auth.uid() and a.client_id = p_client;
    if found then return v_old; end if;
    select c.id into v_old from public.post_comments c where c.author_id = auth.uid() and c.client_id = p_client;
    if found then return v_old; end if;
  end if;
  if exists (select 1 from (
      select coalesce(private.anon_owner('post', p.id), p.author_id) as o from public.posts p where p.id = p_post
      union all
      select coalesce(private.anon_owner('comment', c.id), c.author_id) from public.post_comments c where c.id = p_parent and c.post_id = p_post
    ) x where private.is_blocked(auth.uid(), x.o))
  then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  insert into private.anon_authors (kind, id, user_id, client_id) values ('comment', v_id, auth.uid(), p_client);
  insert into public.post_comments (id, post_id, author_id, parent_id, content)
    values (v_id, p_post, '00000000-0000-4000-8000-00000000a0a0', p_parent, btrim(p_content));
  return v_id;
end $$;

create or replace function private.on_comment()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_delta int; v_post_author uuid; v_parent_author uuid; v_me uuid;
begin
  v_delta := (case when tg_op <> 'DELETE' and new.status = 'published' then 1 else 0 end) - (case when tg_op <> 'INSERT' and old.status = 'published' then 1 else 0 end);
  if v_delta <> 0 then update public.posts set comment_count = comment_count + v_delta where id = coalesce(new.post_id, old.post_id); end if;
  if tg_op = 'INSERT' then
    v_me := coalesce(private.anon_owner('comment', new.id), new.author_id);
    select coalesce(private.anon_owner('post', id), author_id) into v_post_author from public.posts where id = new.post_id;
    select coalesce(private.anon_owner('comment', id), author_id) into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> v_me and not private.is_blocked(v_parent_author, v_me) then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id) values (v_parent_author, new.author_id, 'reply', new.post_id, new.id);
    end if;
    if v_post_author <> v_me and v_post_author is distinct from v_parent_author and not private.is_blocked(v_post_author, v_me) then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id) values (v_post_author, new.author_id, 'comment', new.post_id, new.id);
    end if;
  elsif tg_op = 'UPDATE' and new.status <> 'published' then
    delete from public.notifications where comment_id = new.id;
  end if;
  return null;
end $$;

create or replace function private.on_like()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_author uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id returning coalesce(private.anon_owner('post', id), author_id) into v_author;
    if v_author <> new.user_id and not private.is_blocked(v_author, new.user_id) then
      insert into public.notifications (recipient_id, actor_id, type, post_id) values (v_author, new.user_id, 'like', new.post_id) on conflict do nothing;
    end if;
  else
    update public.posts set like_count = like_count - 1 where id = old.post_id;
    delete from public.notifications where type = 'like' and post_id = old.post_id and actor_id = old.user_id;
  end if;
  return null;
end $$;

create or replace function public.listing_contact(p_listing uuid)
returns table(phone text, whatsapp text)
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_owner uuid; v_real_owner uuid;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select l.owner_id, coalesce(private.anon_owner('listing', l.id), l.owner_id)
    into v_owner, v_real_owner
    from public.listings l
    where l.id = p_listing
      and ((l.status = 'published' and not l.is_hidden) or (l.owner_id = v_me or private.mine_anon('listing', l.id)));
  if v_owner is null then return; end if;
  if v_real_owner <> v_me and private.is_blocked(v_me, v_real_owner) then return; end if;
  if v_real_owner <> v_me then perform private.count_action('contact', 60, 3600); end if;
  return query select c.phone, c.whatsapp from public.listing_contacts c where c.listing_id = p_listing;
end $$;

create or replace function public.offer_listing(
  p_wanted uuid,
  p_listing uuid default null::uuid,
  p_store uuid default null::uuid,
  p_message text default ''::text
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_goods constant text[] := array['cho-viet', 'am-thuc', 'thanh-ly', 'cong-nghe', 'thuoc-my-pham'];
  w public.listings;
  l public.listings;
  v_post uuid;
  v_old public.listing_offers;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('offer', 30, 3600);
  select * into w from public.listings where id = p_wanted and status = 'published' and not is_hidden and is_available;
  if w.id is null or not private.is_seeking(w)
    or w.owner_id = v_me
    or w.owner_id = '00000000-0000-4000-8000-00000000a0a0'::uuid
    or w.category_data ? 'proxy'
  then
    raise exception 'Tin này không nhận gợi ý' using errcode = 'CB010';
  end if;
  if private.is_blocked(w.owner_id, v_me) then raise exception 'Không gửi được' using errcode = 'CB001'; end if;
  if num_nonnulls(p_listing, p_store) <> 1 then raise exception 'Chọn một tin hoặc một cửa hàng' using errcode = 'CB010'; end if;
  if p_listing is not null then
    select * into l from public.listings where id = p_listing and owner_id = v_me and status = 'published' and not is_hidden and is_available;
    if l.id is null or private.is_seeking(l) or l.category_id = 'tin-tuc-luat' or (w.category_id <> 'rao-vat' and l.category_id <> w.category_id
      and not (w.category_id = any (v_goods) and l.category_id = any (v_goods))) then raise exception 'Tin không hợp' using errcode = 'CB010'; end if;
  elsif not exists (select 1 from public.stores where id = p_store and owner_id = v_me and not is_hidden) then raise exception 'Cửa hàng không hợp' using errcode = 'CB010'; end if;
  insert into public.listing_offers (wanted_id, user_id, listing_id, store_id, message) values (p_wanted, v_me, p_listing, p_store, btrim(coalesce(p_message, ''))) on conflict (wanted_id, user_id) do nothing;
  if found then
    select id into v_post from public.posts where listing_id = p_wanted;
    insert into public.notifications (recipient_id, actor_id, type, post_id) values (w.owner_id, v_me, 'listing_offer', v_post);
    return;
  end if;
  update public.listing_offers set listing_id = p_listing, store_id = p_store, message = btrim(coalesce(p_message, '')), status = 'new', created_at = now()
    where wanted_id = p_wanted and user_id = v_me and status = 'withdrawn' returning * into v_old;
  if not found then raise exception 'Đã gợi ý rồi' using errcode = 'CB009'; end if;
end $$;

create or replace function private.live_offers(p_wanted uuid)
returns setof public.listing_offers
language sql
stable
security definer
set search_path to ''
as $$
  select o.* from public.listing_offers o
  join public.listings w on w.id = o.wanted_id
  left join public.listings l on l.id = o.listing_id
  left join public.stores ls on ls.id = l.store_id
  left join public.stores s on s.id = o.store_id
  where o.wanted_id = p_wanted
    and o.status = 'new'
    and w.owner_id <> '00000000-0000-4000-8000-00000000a0a0'::uuid
    and o.user_id <> '00000000-0000-4000-8000-00000000a0a0'::uuid
    and not private.is_blocked(w.owner_id, o.user_id)
    and case when o.store_id is not null then not s.is_hidden and s.owner_id = o.user_id
      else l.status = 'published' and not l.is_hidden and l.is_available and l.owner_id = o.user_id and not coalesce(ls.is_hidden, false) end;
$$;

create or replace function private.can_view(
  p_author uuid,
  p_type public.post_type,
  p_visibility public.post_visibility,
  p_status public.content_status,
  p_listing uuid
)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select private.is_admin()
    or (p_author = auth.uid() and p_status <> 'deleted')
    or (p_status = 'published' and case
      when p_type = 'listing' then exists (select 1 from public.listings l where l.id = p_listing and l.status = 'published' and not l.is_hidden)
      when p_visibility::text = 'public' then exists (select 1 from public.profiles p where p.id = p_author and p.is_public)
      when p_visibility::text = 'followers' then exists (select 1 from public.profiles p where p.id = p_author and p.is_public)
        and exists (select 1 from public.user_follows f where f.follower_id = auth.uid() and f.following_id = p_author)
      when p_visibility::text = 'friends' then private.is_friend(auth.uid(), p_author)
      else false end);
$$;

-- M-13: Tách policy favorites + throttle insert
drop policy if exists "users manage own favorites" on public.favorites;
drop policy if exists "users read own favorites" on public.favorites;
drop policy if exists "users insert visible favorites" on public.favorites;
drop policy if exists "users delete own favorites" on public.favorites;

create policy "users read own favorites"
  on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users insert visible favorites"
  on public.favorites for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.listings l where l.id = favorites.listing_id and l.status = 'published' and not l.is_hidden)
  );

create policy "users delete own favorites"
  on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.limit_favorites()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform private.count_action('fav', 120, 3600);
  return new;
end $$;

drop trigger if exists a_limit_favorites on public.favorites;
create trigger a_limit_favorites
  before insert on public.favorites
  for each row execute function private.limit_favorites();

-- M-14: Siết post_media và reports
drop policy if exists "add media to own posts" on public.post_media;
create policy "add media to own posts"
  on public.post_media for insert to authenticated
  with check (
    split_part(storage_path, '/', 1) = ((select auth.uid()))::text
    and exists (
      select 1 from public.posts p
      where p.id = post_media.post_id
        and p.author_id = (select auth.uid())
        and p.post_type = 'community'::public.post_type
        and p.status = 'published'::public.content_status
    )
  );

drop policy if exists "edit media of own posts" on public.post_media;
create policy "edit media of own posts"
  on public.post_media for update to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_media.post_id
        and p.author_id = (select auth.uid())
        and p.status = 'published'::public.content_status
    )
  )
  with check (
    split_part(storage_path, '/', 1) = ((select auth.uid()))::text
    and exists (
      select 1 from public.posts p
      where p.id = post_media.post_id
        and p.author_id = (select auth.uid())
        and p.post_type = 'community'::public.post_type
        and p.status = 'published'::public.content_status
    )
  );

create or replace function private.check_report()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_owner uuid;
begin
  case new.target_type
    when 'post' then
      select author_id into v_owner from public.posts
      where id = new.target_id and post_type = 'community'::public.post_type and private.can_view_post(id);
    when 'comment' then
      select author_id into v_owner from public.post_comments
      where id = new.target_id and status = 'published' and private.can_view_post(post_id);
    when 'profile' then
      select id into v_owner from public.profiles where id = new.target_id;
    when 'listing' then
      select owner_id into v_owner from public.listings where id = new.target_id and status = 'published' and not is_hidden;
      new.listing_id := new.target_id;
    when 'store' then
      select owner_id into v_owner from public.stores where id = new.target_id and not is_hidden;
      new.store_id := new.target_id;
    when 'conversation' then
      select m.sender_id into v_owner from public.conversations c join public.messages m on m.conversation_id = c.id
      where c.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id) and m.sender_id <> new.reporter_id limit 1;
    when 'message' then
      select m.sender_id into v_owner from public.messages m join public.conversations c on c.id = m.conversation_id
      where m.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id);
    when 'place' then
      select coalesce(submitted_by, id) into v_owner from public.places where id = new.target_id and status = 'approved' and not is_hidden;
    else null;
  end case;
  if v_owner is null then raise exception 'Không tìm thấy nội dung cần báo cáo' using errcode = '23514'; end if;
  if v_owner = new.reporter_id then raise exception 'Không thể tự báo cáo nội dung của mình' using errcode = '23514'; end if;
  if new.reason = 'other' and coalesce(btrim(new.details), '') = '' then raise exception 'Hãy ghi rõ lý do' using errcode = '23514'; end if;
  return new;
end $$;

drop index if exists public.reports_one_open;
create unique index reports_one_open
  on public.reports (reporter_id, target_type, target_id)
  where status in ('open', 'reviewing');

-- M-15: Cửa hàng
create or replace function private.guard_store()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and private.is_admin()) then return new; end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('store:' || new.owner_id::text));
    if (select count(*) from public.stores where owner_id = new.owner_id) >= 3 then raise exception 'Đã đủ số cửa hàng' using errcode = 'CB002'; end if;
  elsif new.name is distinct from old.name
    or coalesce(btrim(new.store_type), '') <> coalesce(btrim(old.store_type), '')
    or regexp_replace(coalesce(new.phone, ''), '\D', '', 'g') <> regexp_replace(coalesce(old.phone, ''), '\D', '', 'g')
    or regexp_replace(coalesce(new.whatsapp, ''), '\D', '', 'g') <> regexp_replace(coalesce(old.whatsapp, ''), '\D', '', 'g')
    or new.area is distinct from old.area
    or new.area_only is distinct from old.area_only
    or (case when new.area_only then '' else coalesce(btrim(new.address), '') end) <> (case when old.area_only then '' else coalesce(btrim(old.address), '') end)
    or ((old.latitude is not null or old.longitude is not null) and ((case when not new.area_only then new.latitude end) is distinct from old.latitude
      or (case when not new.area_only then new.longitude end) is distinct from old.longitude))
  then new.is_verified := false; end if;
  return new;
end $$;

create index if not exists store_hits_day_idx on private.store_hits (day);

create or replace function public.log_store_hit(p_store uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text; v_ip text;
begin
  if p_kind is null or p_kind not in ('view', 'contact', 'direction') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_ip := coalesce(
    nullif(trim(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'), ''),
    nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''),
    '?'
  );
  v_who := md5(coalesce(auth.uid()::text, v_ip) || v_day::text || p_store::text);
  if not public.account_throttle('store-hit:' || md5(coalesce(auth.uid()::text, v_ip)), 120, 3600) then return; end if;
  insert into private.store_hits values (p_store, p_kind, v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, views, contacts, directions)
    values (p_store, v_day, (p_kind = 'view')::int, (p_kind = 'contact')::int, (p_kind = 'direction')::int)
    on conflict (store_id, day) do update set views = t.views + excluded.views, contacts = t.contacts + excluded.contacts, directions = t.directions + excluded.directions;
end $$;

create or replace function public.log_store_lang(p_store uuid, p_lang text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text; v_ip text;
begin
  if p_lang is null or p_lang not in ('vi', 'zh-CN', 'en', 'id', 'tl') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_ip := coalesce(
    nullif(trim(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'), ''),
    nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''),
    '?'
  );
  v_who := md5(coalesce(auth.uid()::text, v_ip) || v_day::text || p_store::text);
  if not public.account_throttle('store-lang:' || md5(coalesce(auth.uid()::text, v_ip)), 120, 3600) then return; end if;
  insert into private.store_hits values (p_store, 'lang', v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, langs) values (p_store, v_day, jsonb_build_object(p_lang, 1))
    on conflict (store_id, day) do update set langs = t.langs || jsonb_build_object(p_lang, coalesce((t.langs ->> p_lang)::int, 0) + 1);
end $$;

drop policy if exists "users manage own follows" on public.store_follows;
drop policy if exists "users read own store follows" on public.store_follows;
drop policy if exists "users insert visible store follows" on public.store_follows;
drop policy if exists "users delete own store follows" on public.store_follows;

create policy "users read own store follows"
  on public.store_follows for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users insert visible store follows"
  on public.store_follows for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.stores s where s.id = store_follows.store_id and not s.is_hidden)
  );

create policy "users delete own store follows"
  on public.store_follows for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "store owner deletes categories" on public.store_categories;
create policy "store owner deletes categories"
  on public.store_categories for delete to authenticated
  using (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid()) and not s.is_hidden));

drop policy if exists "store owner inserts categories" on public.store_categories;
create policy "store owner inserts categories"
  on public.store_categories for insert to authenticated
  with check (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid()) and not s.is_hidden));

drop policy if exists "store owner updates categories" on public.store_categories;
create policy "store owner updates categories"
  on public.store_categories for update to authenticated
  using (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid()) and not s.is_hidden))
  with check (exists (select 1 from public.stores s where s.id = store_categories.store_id and s.owner_id = (select auth.uid()) and not s.is_hidden));

create or replace function public.save_thuc_don(p_store uuid, p_currency text, p_items jsonb, p_checked boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.id = p_store and s.owner_id = v_me and not s.is_hidden) then
    raise exception 'Bạn chỉ quản lý được cửa hàng của mình' using errcode = '42501';
  end if;
  if p_checked is distinct from true then raise exception 'Chủ quán chưa xác nhận đã kiểm thực đơn' using errcode = '22023'; end if;
  if p_currency is null or p_currency not in ('MOP', 'HKD', 'CNY', 'VND', 'USD') or p_items is null or not private.valid_thuc_don(p_items) then raise exception 'Thực đơn không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('thuc-don-luu', 30, 3600);
  insert into public.thuc_don as m (store_id, currency, items) values (p_store, p_currency, p_items)
    on conflict (store_id) do update set currency = excluded.currency, items = excluded.items, checked_at = now(), updated_at = now();
end $$;

create or replace function public.set_store_tongues(p_store uuid, p_tongues text[])
returns text[]
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v text[];
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.id = p_store and ((s.owner_id = v_me and not s.is_hidden) or private.is_admin())) then
    raise exception 'Không phải cửa hàng của bạn' using errcode = '42501';
  end if;
  if not public.account_throttle('tongues:' || v_me::text, 30, 3600) then raise exception 'Sửa quá nhiều lần' using errcode = 'PT429'; end if;
  v := private.clean_tongues(p_tongues);
  if cardinality(v) = 0 then delete from private.store_tongues where store_id = p_store;
  else insert into private.store_tongues as t (store_id, tongues) values (p_store, v) on conflict (store_id) do update set tongues = excluded.tongues, updated_at = now(); end if;
  return v;
end $$;
