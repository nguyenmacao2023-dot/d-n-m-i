-- Hoàn tác ban_be.sql (giá trị enum PostgreSQL không gỡ được, run_local.sh đã bỏ qua trong so sánh).
begin;

drop function if exists
  public.friend_code_lookup(text),
  public.friend_code_get(boolean),
  public.friend_mutuals(uuid[]),
  public.friend_status(uuid),
  public.friend_list(),
  public.friend_remove(uuid),
  public.friend_cancel(uuid),
  public.friend_respond(uuid, boolean),
  public.friend_send(uuid, text, text),
  private.make_friend_code(),
  private.open_friend_chat(uuid, uuid);

-- Khôi phục Quanh đây về đúng bản ban_do_dong.sql
create or replace function private.near_sees(p_me uuid, n private.near) returns boolean language sql stable security definer set search_path = '' as $$
  select p_me is not null and n.ends_at > now() and (n.user_id = p_me or (public.cat_on('near') and n.held = '' and not private.is_blocked(p_me, n.user_id) and (n.is_all or exists (select 1 from private.near_pals l where l.near_id = n.id and l.user_id = p_me and l.state = 'yes')
    or (not n.is_pick and exists (select 1 from public.user_follows f where f.follower_id = p_me and f.following_id = n.user_id))))) $$;

create or replace function public.near_put(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_body text := btrim(coalesce(p->>'body', '')); v_spot text := btrim(coalesce(p->>'spot', '')); v_lat float8 := (p->>'lat')::float8; v_lng float8 := (p->>'lng')::float8; v_hours numeric := coalesce((p->>'hours')::numeric, 2); v_id uuid; v_held text; v_live boolean := coalesce((p->>'live')::boolean, false); v_pick boolean := coalesce((p->>'pick')::boolean, false); v_x float8; v_y float8; v_pals uuid[];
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
  insert into private.near (user_id, mood, body, lat, lng, spot, is_all, ends_at, held, is_live, is_open, is_pick, x_lat, x_lng, moved_at) values (v_me, p->>'mood', v_body, v_lat, v_lng, v_spot, coalesce((p->>'all')::boolean, false) and not v_pick, now() + make_interval(secs => v_hours * 3600), v_held, v_live, v_live and coalesce((p->>'open')::boolean, false), v_pick, v_x, v_y, case when v_live then now() end) returning id into v_id;
  if v_pick then insert into private.near_pals (near_id, user_id, state) select v_id, u, 'yes' from unnest(v_pals) u; end if;
  if v_held <> '' then perform private.office_tell('office_land'); else perform private.office_wake('near'); end if;
  return v_id;
end $$;

create or replace function public.near_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('off', not public.cat_on('near'), 'items', coalesce(jsonb_agg(to_jsonb(x) order by x.is_mine desc, x.created_at desc), '[]')) from (
    select n.id, n.user_id, f.display_name, f.avatar_url, n.mood, n.body, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lat else n.lat end as lat, case when n.is_paused then null when private.near_exact(auth.uid(), n) then n.x_lng else n.lng end as lng,
      n.is_live, n.is_open, n.is_pick, n.is_paused, n.moved_at, private.near_exact(auth.uid(), n) as is_exact, coalesce((select l.state from private.near_pals l where l.near_id = n.id and l.user_id = auth.uid()), '') as asked, exists (select 1 from public.user_follows w where w.follower_id = auth.uid() and w.following_id = n.user_id) as follows,
      case when n.user_id = auth.uid() then (select coalesce(jsonb_agg(jsonb_build_object('user_id', l.user_id, 'state', l.state, 'display_name', g.display_name, 'avatar_url', g.avatar_url) order by l.at), '[]') from private.near_pals l join public.profiles g on g.id = l.user_id where l.near_id = n.id and l.state <> 'no') end as pals,
       n.spot, n.is_all, n.created_at, n.ends_at, n.user_id = auth.uid() as is_mine, case when n.user_id = auth.uid() then n.held else '' end as held,
      (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'join') as joins, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind = 'like') as likes, (select count(*) from private.near_talk t where t.near_id = n.id and t.kind in ('note', 'reply')) as talks
    from private.near n join public.profiles f on f.id = n.user_id where private.near_sees(auth.uid(), n) order by n.created_at desc limit 200) x $$;

alter table private.near drop column if exists is_friends;

-- Khôi phục chat thẳng về đúng bản 20261224010000_v17_direct_chat.sql
create or replace function public.start_direct_conversation(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_buyer uuid; v_last timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user = v_me then raise exception 'Không nhắn cho chính mình' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0)); -- đếm và ghi không bị chen ngang
  select id, buyer_id, last_message_at into v_id, v_buyer, v_last from public.conversations
    where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
  if v_last is not null or v_buyer = v_me then return v_id; end if; -- đã nhắn với nhau thì mở lại được, kể cả khi người kia vừa ẩn hồ sơ
  if not private.is_public_profile(p_user) then raise exception 'Không tìm thấy người này' using errcode = 'P0002'; end if;
  if private.is_blocked(v_me, p_user) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  if v_id is not null then
    update public.conversations set seller_opened = true where id = v_id; -- người kia từng mở nhưng chưa gửi gì
    return v_id;
  end if;
  if (select count(*) from public.conversations where buyer_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Mở quá nhiều cuộc trò chuyện' using errcode = 'PT429';
  end if;
  insert into public.conversations (buyer_id, seller_id) values (v_me, p_user) on conflict do nothing returning id into v_id;
  if v_id is null then -- hai người bấm cùng lúc
    select id into v_id from public.conversations
      where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
    update public.conversations set seller_opened = true where id = v_id and seller_id = v_me;
  end if;
  return v_id;
end $$;

-- Khôi phục can_view và policy posts về đúng bản 20261222120000_social_discovery.sql & 20261222230000_v17_hardening.sql
create or replace function private.can_view(p_author uuid, p_type public.post_type, p_visibility public.post_visibility, p_status public.content_status, p_listing uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
    or (p_author = auth.uid() and p_status <> 'deleted')
    or (p_status = 'published' and case
      when p_type = 'listing' then exists (select 1 from public.listings l where l.id = p_listing and l.status = 'published' and not l.is_hidden)
      when p_visibility = 'public' then exists (select 1 from public.profiles p where p.id = p_author and p.is_public)
      when p_visibility = 'followers' then exists (select 1 from public.user_follows f where f.follower_id = auth.uid() and f.following_id = p_author)
      else false end)
$$;

alter policy "read visible posts" on public.posts using (
  (status = 'published' and visibility = 'public' and case post_type
    when 'community' then exists (select 1 from public.profiles p where p.id = author_id and p.is_public)
    else exists (select 1 from public.listings l where l.id = listing_id and l.status = 'published' and not l.is_hidden) end)
  or (author_id = (select auth.uid()) and status <> 'deleted')
  or (select private.is_admin())
  or (visibility = 'followers' and private.can_view(author_id, post_type, visibility, status, listing_id)));

-- Khôi phục public_authors và profiles policy về đúng bản authors_private.sql & 20261222230000_v17_hardening.sql
create or replace view public.public_authors as
  select p.id,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then p.display_name end as display_name,
    case when (p.is_public or p.id = auth.uid() or (select private.is_admin())) and (current_user <> 'anon' or private.guest_sees_author(p.id)) then p.avatar_url end as avatar_url,
    p.is_public,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') else 'user' end as role
  from public.profiles p;

drop policy "public or own profiles readable" on public.profiles;
create policy "public or own profiles readable" on public.profiles for select using (is_public or id = (select auth.uid()) or private.is_admin());

drop trigger if exists block_ends_friend on public.user_blocks;
drop function if exists private.block_ends_friend();
drop function if exists private.is_my_friend(uuid);
drop function if exists private.is_friend(uuid, uuid);
drop table if exists private.friend_codes;
drop table if exists private.friendships;

alter table public.profiles
  drop constraint if exists profile_cover_own,
  drop constraint if exists profile_home_area,
  drop constraint if exists profile_hometown,
  drop constraint if exists profile_job_field,
  drop constraint if exists profile_languages,
  drop column if exists cover_url,
  drop column if exists home_area,
  drop column if exists hometown,
  drop column if exists job_field,
  drop column if exists languages;

delete from public.notifications where type::text in ('friend_request', 'friend_accepted');

commit;
