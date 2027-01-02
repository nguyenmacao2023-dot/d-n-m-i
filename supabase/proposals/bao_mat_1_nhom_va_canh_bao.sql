-- Bảo mật toàn diện (Phần 1/3): public_authors (security_invoker), Nhóm, Nhắc giấy tờ, Ghim cá nhân, Cảnh báo tỷ giá.
-- Ghi chú: không bọc BEGIN/COMMIT ở ngoài để dùng trực tiếp với Supabase apply_migration.

-- =========================================================================
-- 1. F-04: public.public_authors -> security_invoker = true + private.visible_role
-- =========================================================================
create or replace function private.visible_role(p_id uuid)
returns public.app_role
language sql
stable
security definer
set search_path to ''
as $$
  select case
    when p_id = auth.uid() or private.is_admin() then
      coalesce((select max(r.role) from public.user_roles r where r.user_id = p_id), 'user'::public.app_role)
    when exists (select 1 from public.user_roles r where r.user_id = p_id and r.role = 'merchant'::public.app_role) then
      'merchant'::public.app_role
    else
      'user'::public.app_role
  end;
$$;

revoke all on function private.visible_role(uuid) from public;
grant execute on function private.visible_role(uuid) to anon, authenticated;

-- Dùng create or replace view (không DROP) để giữ nguyên phụ thuộc feed_items và suy diễn FK của PostgREST.
create or replace view public.public_authors
with (security_invoker = true) as
select
  p.id,
  p.display_name,
  p.avatar_url,
  p.is_public,
  private.visible_role(p.id) as role
from public.profiles p;

-- Chuyển JOIN sang LEFT JOIN để tin rao của hồ sơ riêng tư không bị mất khỏi feed_items.
create or replace view public.feed_items
with (security_invoker = true) as
select
  p.id,
  p.post_type,
  p.topic,
  p.content,
  p.visibility,
  p.created_at,
  p.edited_at,
  p.comment_count,
  case
    when p.post_type = 'listing'::public.post_type then l.favorite_count
    else p.like_count
  end as like_count,
  p.author_id,
  a.display_name as author_name,
  a.avatar_url as author_avatar,
  p.listing_id,
  l.title as listing_title,
  l.price,
  l.price_max,
  l.currency,
  l.category_id,
  l.store_id,
  l.status as listing_status
from public.posts p
left join public.public_authors a on a.id = p.author_id
left join public.listings l on l.id = p.listing_id
where p.status = 'published'::public.content_status;

-- =========================================================================
-- 2. F-01, F-02, M-16: Nhóm (Groups)
-- =========================================================================
create or replace function private.group_is_staff(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(
    p_user is not null and (
      (p_user = auth.uid() and private.is_admin())
      or (
        exists (select 1 from private.groups g where g.id = p_group and not g.is_hidden)
        and coalesce(private.group_role(p_group, p_user), '') in ('owner', 'mod')
      )
    ),
    false
  );
$$;

create or replace function public.group_detail(p_group uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_admin boolean := coalesce(private.is_admin(), false);
  v_g private.groups;
  v_role text;
  v_status text;
  v_staff boolean;
  v_locked boolean;
begin
  select * into v_g from private.groups where id = p_group;
  if not found or (v_g.is_hidden and not v_admin and v_g.owner_id is distinct from v_me) then return null; end if;

  if v_me is not null then
    select m.role, m.status into v_role, v_status
      from private.group_members m where m.group_id = p_group and m.user_id = v_me;
  end if;
  if coalesce(v_status, '') <> 'active' then v_role := null; end if;
  v_staff := v_admin or coalesce(v_role, '') in ('owner', 'mod');
  v_locked := v_g.join_mode = 'approval' and coalesce(v_status, '') <> 'active' and not v_admin;

  return jsonb_build_object(
    'id', v_g.id, 'name', v_g.name, 'category', v_g.category, 'area', v_g.area,
    'description', v_g.description, 'join_mode', v_g.join_mode, 'owner_id', v_g.owner_id,
    'pinned_post_id', case when v_locked then null else v_g.pinned_post_id end,
    'is_hidden', v_g.is_hidden,
    'created_at', v_g.created_at, 'updated_at', v_g.updated_at,
    'my_role', v_role, 'my_status', v_status, 'is_staff', v_staff, 'locked', v_locked,
    'member_count', (select count(*)::int from private.group_members m where m.group_id = p_group and m.status = 'active'),
    'posts', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ps.id, 'group_id', ps.group_id, 'author_id', ps.author_id,
        'author_name', case when v_me is null and not private.guest_sees_author(ps.author_id) then 'Thành viên' else coalesce(pr.display_name, 'Thành viên') end,
        'author_avatar', case when (coalesce(pr.is_public, false) or pr.id = v_me or v_admin or private.is_friend(v_me, pr.id)) and (v_me is not null or private.guest_sees_author(ps.author_id)) then pr.avatar_url else null end,
        'content', ps.content, 'is_pinned', ps.is_pinned, 'created_at', ps.created_at
      ) order by ps.is_pinned desc, ps.created_at desc)
      from (
        select * from private.group_posts gp
        where gp.group_id = p_group and not gp.is_hidden
          and (v_me is null or v_admin or not private.is_blocked(v_me, gp.author_id))
        order by gp.is_pinned desc, gp.created_at desc limit 50
      ) ps
      left join public.profiles pr on pr.id = ps.author_id
    ), '[]'::jsonb) end,
    'meetups', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', mt.id, 'group_id', mt.group_id, 'creator_id', mt.creator_id,
        'creator_name', case when v_me is null and not private.guest_sees_author(mt.creator_id) then 'Thành viên' else coalesce(pr.display_name, 'Thành viên') end,
        'title', mt.title, 'note', mt.note, 'starts_at', mt.starts_at,
        'max_people', mt.max_people, 'place_name', mt.place_name,
        'lat', mt.lat, 'lng', mt.lng, 'area', mt.area, 'is_cancelled', mt.is_cancelled,
        'created_at', mt.created_at,
        'going_count', (
          select count(*)::int from private.group_meetup_rsvps rv
          where rv.meetup_id = mt.id and rv.status = 'going'
            and exists (select 1 from private.group_members gm where gm.group_id = p_group and gm.user_id = rv.user_id and gm.status = 'active')
        ),
        'is_going', (v_me is not null and exists (select 1 from private.group_meetup_rsvps rv where rv.meetup_id = mt.id and rv.user_id = v_me and rv.status = 'going'))
      ) order by mt.is_cancelled asc, mt.starts_at asc)
      from (
        select * from private.group_meetups gm0
        where gm0.group_id = p_group
          and (v_me is null or v_admin or not private.is_blocked(v_me, gm0.creator_id))
        order by gm0.is_cancelled asc, gm0.starts_at asc limit 40
      ) mt
      left join public.profiles pr on pr.id = mt.creator_id
    ), '[]'::jsonb) end,
    'pins', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pn.id, 'group_id', pn.group_id, 'shared_by', pn.shared_by,
        'shared_by_name', case when v_me is null and not private.guest_sees_author(pn.shared_by) then 'Thành viên' else coalesce(pr.display_name, 'Thành viên') end,
        'title', pn.title, 'kind', pn.kind, 'note', pn.note,
        'lat', pn.lat, 'lng', pn.lng, 'area', pn.area, 'created_at', pn.created_at
      ) order by pn.created_at desc)
      from (
        select * from private.group_pins gp0
        where gp0.group_id = p_group and not gp0.is_hidden
          and (v_me is null or v_admin or not private.is_blocked(v_me, gp0.shared_by))
        order by gp0.created_at desc limit 200
      ) pn
      left join public.profiles pr on pr.id = pn.shared_by
    ), '[]'::jsonb) end,
    'members_pending', case when v_staff then coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'display_name', coalesce(pr.display_name, 'Thành viên'),
        'avatar_url', case when coalesce(pr.is_public, false) or pr.id = v_me or v_admin or private.is_friend(v_me, pr.id) then pr.avatar_url else null end,
        'joined_at', m.joined_at
      ) order by m.joined_at asc)
      from private.group_members m
      left join public.profiles pr on pr.id = m.user_id
      where m.group_id = p_group and m.status = 'pending'
    ), '[]'::jsonb) else '[]'::jsonb end,
    'members_active', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id,
        'display_name', case when v_me is null and not private.guest_sees_author(m.user_id) then 'Thành viên' else coalesce(pr.display_name, 'Thành viên') end,
        'avatar_url', case when (coalesce(pr.is_public, false) or pr.id = v_me or v_admin or private.is_friend(v_me, pr.id)) and (v_me is not null or private.guest_sees_author(m.user_id)) then pr.avatar_url else null end,
        'role', m.role, 'joined_at', m.joined_at
      ) order by case m.role when 'owner' then 0 when 'mod' then 1 else 2 end, m.joined_at asc)
      from (
        select * from private.group_members gm1
        where gm1.group_id = p_group and gm1.status = 'active'
          and (v_me is null or v_admin or not private.is_blocked(v_me, gm1.user_id))
        order by gm1.joined_at asc limit 50
      ) m
      left join public.profiles pr on pr.id = m.user_id
    ), '[]'::jsonb) end
  );
end $$;

create or replace function public.group_post_drop(p_post uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_p private.group_posts; v_admin boolean := coalesce(private.is_admin(), false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_p from private.group_posts where id = p_post and not is_hidden;
  if not found then return false; end if;
  if not v_admin and not exists (select 1 from private.groups g where g.id = v_p.group_id and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if v_p.author_id <> v_me and not coalesce(private.group_is_staff(v_p.group_id, v_me), false) then
    raise exception 'Không có quyền gỡ bài viết này' using errcode = '42501';
  end if;
  update private.group_posts set is_hidden = true, is_pinned = false where id = p_post;
  update private.groups set pinned_post_id = null where id = v_p.group_id and pinned_post_id = p_post;
  return true;
end $$;

create or replace function public.group_post_pin(p_post uuid, p_pin boolean)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_p private.group_posts; v_admin boolean := coalesce(private.is_admin(), false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_p from private.group_posts where id = p_post and not is_hidden;
  if not found then raise exception 'Không tìm thấy bài viết' using errcode = 'P0002'; end if;
  if not v_admin and not exists (select 1 from private.groups g where g.id = v_p.group_id and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if not coalesce(private.group_is_staff(v_p.group_id, v_me), false) then
    raise exception 'Chỉ trưởng hoặc phó nhóm mới ghim được bài' using errcode = '42501';
  end if;
  update private.group_posts set is_pinned = false where group_id = v_p.group_id and is_pinned;
  if coalesce(p_pin, false) then
    update private.group_posts set is_pinned = true where id = p_post;
    update private.groups set pinned_post_id = p_post, updated_at = now() where id = v_p.group_id;
  else
    update private.groups set pinned_post_id = null where id = v_p.group_id and pinned_post_id = p_post;
  end if;
  return coalesce(p_pin, false);
end $$;

create or replace function public.group_meetup_cancel(p_meetup uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_m private.group_meetups; v_admin boolean := coalesce(private.is_admin(), false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_m from private.group_meetups where id = p_meetup;
  if not found or v_m.is_cancelled then return false; end if;
  if not v_admin and not exists (select 1 from private.groups g where g.id = v_m.group_id and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if v_m.creator_id <> v_me and not coalesce(private.group_is_staff(v_m.group_id, v_me), false) then
    raise exception 'Không có quyền hủy kèo này' using errcode = '42501';
  end if;
  update private.group_meetups set is_cancelled = true where id = p_meetup;
  return true;
end $$;

create or replace function public.group_pin_drop(p_pin uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_pn private.group_pins; v_admin boolean := coalesce(private.is_admin(), false);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_pn from private.group_pins where id = p_pin and not is_hidden;
  if not found then return false; end if;
  if not v_admin and not exists (select 1 from private.groups g where g.id = v_pn.group_id and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if v_pn.shared_by <> v_me and not coalesce(private.group_is_staff(v_pn.group_id, v_me), false) then
    raise exception 'Không có quyền gỡ ghim này' using errcode = '42501';
  end if;
  update private.group_pins set is_hidden = true where id = p_pin;
  return true;
end $$;

create or replace function public.group_join(p_group uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_g private.groups;
  v_cur text;
  v_next text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('grp:join:' || v_me::text, 30, 3600) then
    raise exception 'Thao tác quá nhanh' using errcode = 'PT429';
  end if;
  select * into v_g from private.groups where id = p_group and not is_hidden;
  if not found then raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002'; end if;
  if private.is_blocked(v_me, v_g.owner_id) then
    raise exception 'Không tham gia được nhóm này' using errcode = 'CB001';
  end if;

  select status into v_cur from private.group_members where group_id = p_group and user_id = v_me;
  if v_cur = 'banned' then raise exception 'Bạn đã bị chặn khỏi nhóm này' using errcode = '42501'; end if;
  if v_cur in ('active', 'pending') then return v_cur; end if;

  v_next := case when v_g.join_mode = 'approval' then 'pending' else 'active' end;
  insert into private.group_members (group_id, user_id, role, status) values (p_group, v_me, 'member', v_next);
  return v_next;
end $$;

create or replace function public.group_leave(p_group uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_role text; v_status text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('grp:leave:' || v_me::text, 30, 3600) then
    raise exception 'Thao tác quá nhanh' using errcode = 'PT429';
  end if;
  select role, status into v_role, v_status from private.group_members where group_id = p_group and user_id = v_me;
  if not found then return false; end if;
  if v_status = 'banned' then raise exception 'Bạn đã bị chặn khỏi nhóm này' using errcode = '42501'; end if;
  if v_role = 'owner' then raise exception 'Trưởng nhóm không thể tự rời nhóm' using errcode = '22023'; end if;
  delete from private.group_meetup_rsvps
    where user_id = v_me
      and meetup_id in (select id from private.group_meetups where group_id = p_group);
  delete from private.group_members where group_id = p_group and user_id = v_me;
  return true;
end $$;

create or replace function public.group_decide_member(p_group uuid, p_user uuid, p_action text)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_my_role text;
  v_admin boolean := coalesce(private.is_admin(), false);
  v_target private.group_members;
  v_mods int;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('approve', 'reject', 'ban', 'make_mod', 'unmod') then
    raise exception 'Hành động không hợp lệ' using errcode = '22023';
  end if;
  if not v_admin and not exists (select 1 from private.groups g where g.id = p_group and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  v_my_role := private.group_role(p_group, v_me);
  if not v_admin and coalesce(v_my_role, '') not in ('owner', 'mod') then
    raise exception 'Không có quyền quản lý thành viên' using errcode = '42501';
  end if;
  if p_action in ('make_mod', 'unmod') and not v_admin and v_my_role <> 'owner' then
    raise exception 'Chỉ trưởng nhóm mới đổi quyền phó nhóm' using errcode = '42501';
  end if;

  select * into v_target from private.group_members where group_id = p_group and user_id = p_user for update;
  if not found then raise exception 'Không tìm thấy thành viên' using errcode = 'P0002'; end if;
  if v_target.role = 'owner' then raise exception 'Không tác động được lên trưởng nhóm' using errcode = '22023'; end if;
  if v_target.role = 'mod' and not v_admin and v_my_role <> 'owner' then
    raise exception 'Chỉ trưởng nhóm mới tác động lên phó nhóm' using errcode = '42501';
  end if;

  if p_action = 'approve' then
    if v_target.status <> 'pending' then return v_target.status; end if;
    update private.group_members set status = 'active', role = 'member' where group_id = p_group and user_id = p_user;
    return 'active';
  elsif p_action = 'reject' then
    if v_target.status <> 'pending' then return v_target.status; end if;
    delete from private.group_members where group_id = p_group and user_id = p_user;
    return 'rejected';
  elsif p_action = 'ban' then
    update private.group_members set status = 'banned', role = 'member' where group_id = p_group and user_id = p_user;
    delete from private.group_meetup_rsvps
      where user_id = p_user
        and meetup_id in (select id from private.group_meetups where group_id = p_group);
    return 'banned';
  elsif p_action = 'make_mod' then
    if v_target.status <> 'active' then raise exception 'Chỉ phong phó nhóm cho thành viên đang hoạt động' using errcode = '22023'; end if;
    if v_target.role <> 'mod' then
      select count(*)::int into v_mods from private.group_members where group_id = p_group and status = 'active' and role = 'mod';
      if v_mods >= 10 then raise exception 'Nhóm đã đạt tối đa 10 phó nhóm' using errcode = '22023'; end if;
    end if;
    update private.group_members set role = 'mod' where group_id = p_group and user_id = p_user;
    return 'mod';
  else
    if v_target.status <> 'active' then return v_target.status; end if;
    update private.group_members set role = 'member' where group_id = p_group and user_id = p_user;
    return 'member';
  end if;
end $$;

create or replace function public.group_meetup_rsvp(p_meetup uuid, p_going boolean)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_m private.group_meetups;
  v_cur text;
  v_count integer;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_m from private.group_meetups where id = p_meetup for update;
  if not found or v_m.is_cancelled then raise exception 'Kèo hẹn không còn hiệu lực' using errcode = 'P0002'; end if;
  if not exists (select 1 from private.groups g where g.id = v_m.group_id and not g.is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if private.group_role(v_m.group_id, v_me) is null then
    raise exception 'Hãy tham gia nhóm trước khi bấm đi kèo' using errcode = '42501';
  end if;

  select status into v_cur from private.group_meetup_rsvps where meetup_id = p_meetup and user_id = v_me;
  if coalesce(p_going, false) then
    if coalesce(v_cur, '') <> 'going' then
      select count(*)::int into v_count
      from private.group_meetup_rsvps rv
      where rv.meetup_id = p_meetup and rv.status = 'going'
        and exists (select 1 from private.group_members gm where gm.group_id = v_m.group_id and gm.user_id = rv.user_id and gm.status = 'active');
      if v_m.max_people is not null and v_count >= v_m.max_people then
        raise exception 'Kèo đã đủ số người' using errcode = 'CB045';
      end if;
      insert into private.group_meetup_rsvps (meetup_id, user_id, status, updated_at)
        values (p_meetup, v_me, 'going', now())
        on conflict (meetup_id, user_id) do update set status = 'going', updated_at = now();
    end if;
  else
    insert into private.group_meetup_rsvps (meetup_id, user_id, status, updated_at)
      values (p_meetup, v_me, 'left', now())
      on conflict (meetup_id, user_id) do update set status = 'left', updated_at = now();
  end if;

  select count(*)::int into v_count
  from private.group_meetup_rsvps rv
  where rv.meetup_id = p_meetup and rv.status = 'going'
    and exists (select 1 from private.group_members gm where gm.group_id = v_m.group_id and gm.user_id = rv.user_id and gm.status = 'active');
  return jsonb_build_object('meetup_id', p_meetup, 'going_count', v_count, 'is_going', coalesce(p_going, false));
end $$;

create or replace function public.group_meetup_create(p_group uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_title text := btrim(regexp_replace(coalesce(p ->> 'title', ''), '\s+', ' ', 'g'));
  v_note text := btrim(replace(coalesce(p ->> 'note', ''), E'\r\n', E'\n'));
  v_place text := btrim(regexp_replace(coalesce(p ->> 'place_name', ''), '\s+', ' ', 'g'));
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_starts timestamptz;
  v_max integer;
  v_lat double precision;
  v_lng double precision;
  v_row private.group_meetups;
  v_name text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from private.groups where id = p_group and not is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if private.group_role(p_group, v_me) is null then
    raise exception 'Hãy tham gia nhóm trước khi tạo kèo' using errcode = '42501';
  end if;
  if not public.account_throttle('grp:meetup:' || v_me::text, 15, 86400) then
    raise exception 'Tạo quá nhiều kèo trong ngày' using errcode = 'PT429';
  end if;
  begin
    v_starts := (p ->> 'starts_at')::timestamptz;
    v_max := nullif(btrim(coalesce(p ->> 'max_people', '')), '')::integer;
    v_lat := nullif(btrim(coalesce(p ->> 'lat', '')), '')::double precision;
    v_lng := nullif(btrim(coalesce(p ->> 'lng', '')), '')::double precision;
  exception when others then
    raise exception 'Giờ hẹn, số người hoặc tọa độ không hợp lệ' using errcode = '22023';
  end;
  if char_length(v_title) < 2 or char_length(v_title) > 80
    or char_length(v_note) > 300 or char_length(v_place) > 80
    or v_starts is null or not isfinite(v_starts)
    or v_starts < now() - interval '1 day'
    or v_starts > now() + interval '2 years'
    or (v_max is not null and (v_max < 2 or v_max > 100))
    or ((v_lat is null) <> (v_lng is null))
    or (v_lat is not null and (v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605))
  then
    raise exception 'Thông tin kèo hẹn không hợp lệ' using errcode = '22023';
  end if;
  if v_lat is not null and v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
    v_area := case
      when v_lat >= 22.18 then 'peninsula'
      when v_lat >= 22.15 then 'taipa'
      when v_lat >= 22.133 then 'cotai'
      else 'coloane'
    end;
  elsif v_area not in ('', 'peninsula', 'taipa', 'cotai', 'coloane') then
    v_area := '';
  end if;

  insert into private.group_meetups (group_id, creator_id, title, note, starts_at, max_people, place_name, lat, lng, area)
    values (p_group, v_me, v_title, v_note, v_starts, v_max, v_place,
      case when v_lat is not null then round(v_lat::numeric, 6)::double precision end,
      case when v_lng is not null then round(v_lng::numeric, 6)::double precision end,
      v_area)
    returning * into v_row;
  insert into private.group_meetup_rsvps (meetup_id, user_id, status) values (v_row.id, v_me, 'going');
  update private.groups set updated_at = now() where id = p_group;
  select display_name into v_name from public.profiles where id = v_me;

  return jsonb_build_object(
    'id', v_row.id, 'group_id', v_row.group_id, 'creator_id', v_row.creator_id,
    'creator_name', coalesce(v_name, 'Thành viên'), 'title', v_row.title, 'note', v_row.note,
    'starts_at', v_row.starts_at, 'max_people', v_row.max_people, 'place_name', v_row.place_name,
    'lat', v_row.lat, 'lng', v_row.lng, 'area', v_row.area, 'is_cancelled', v_row.is_cancelled,
    'created_at', v_row.created_at, 'going_count', 1, 'is_going', true);
end $$;

create or replace function public.group_list(
  p_category text default null::text,
  p_area text default null::text,
  p_q text default null::text,
  p_mine boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  with me as (select auth.uid() as id, coalesce(private.is_admin(), false) as is_admin),
       q as (select private.fold(btrim(coalesce(p_q, ''))) as text),
       rows as (
         select g.*
         from private.groups g, me, q
         where (not g.is_hidden or me.is_admin or g.owner_id = me.id)
           and (me.id is null or me.is_admin or not private.is_blocked(me.id, g.owner_id))
           and (coalesce(p_category, '') = '' or g.category = p_category)
           and (coalesce(p_area, '') = '' or g.area = p_area)
           and (q.text = '' or position(q.text in private.fold(g.name || ' ' || g.description)) > 0)
           and (not coalesce(p_mine, false) or (
             me.id is not null and exists (
               select 1 from private.group_members mm
               where mm.group_id = g.id and mm.user_id = me.id and mm.status in ('active', 'pending')
             )
           ))
         order by g.updated_at desc, g.created_at desc
         limit 100
       )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'category', g.category, 'area', g.area,
    'description', g.description, 'join_mode', g.join_mode, 'owner_id', g.owner_id,
    'is_hidden', g.is_hidden, 'created_at', g.created_at, 'updated_at', g.updated_at,
    'member_count', (select count(*)::int from private.group_members m where m.group_id = g.id and m.status = 'active'),
    'meetup_count', (select count(*)::int from private.group_meetups mt where mt.group_id = g.id and not mt.is_cancelled and mt.starts_at >= now() - interval '3 hours'),
    'pin_count', (select count(*)::int from private.group_pins pn where pn.group_id = g.id and not pn.is_hidden),
    'my_role', (select m.role from private.group_members m where m.group_id = g.id and m.user_id = (select id from me) and m.status = 'active'),
    'my_status', (select m.status from private.group_members m where m.group_id = g.id and m.user_id = (select id from me))
  ) order by g.updated_at desc, g.created_at desc), '[]'::jsonb)
  from rows g;
$$;

create or replace function private.group_member_push()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_group_name text;
  v_actor text;
  v_staff uuid;
  v_ev uuid;
begin
  select g.name into v_group_name from private.groups g where g.id = new.group_id and not g.is_hidden;
  if v_group_name is null then return null; end if;

  if tg_op = 'INSERT' and new.status = 'pending' then
    select coalesce(p.display_name, 'Thành viên') into v_actor from public.profiles p where p.id = new.user_id;
    for v_staff in
      select m.user_id from private.group_members m
      where m.group_id = new.group_id
        and m.status = 'active'
        and m.role in ('owner', 'mod')
        and m.user_id <> new.user_id
        and not private.is_blocked(m.user_id, new.user_id)
    loop
      if not public.account_throttle('grp:jpush:' || v_staff::text || ':' || new.group_id::text || ':' || new.user_id::text, 1, 86400) then
        continue;
      end if;
      insert into private.group_push_events (kind, recipient_id, group_id, actor_name, text)
        values ('group_join_request', v_staff, new.group_id, coalesce(v_actor, 'Thành viên'), v_group_name)
        returning id into v_ev;
      perform private.push_out(v_staff, 'group_join_request', v_ev);
    end loop;
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    insert into private.group_push_events (kind, recipient_id, group_id, actor_name, text)
      values ('group_approved', new.user_id, new.group_id, '', v_group_name)
      returning id into v_ev;
    perform private.push_out(new.user_id, 'group_approved', v_ev);
  end if;
  return null;
end $$;

-- =========================================================================
-- 3. F-03, M-16, F-13: Nhắc giấy tờ, Ghim cá nhân, Cảnh báo tỷ giá
-- =========================================================================
do $$
begin
  alter table private.paper_reminders
    add constraint paper_reminders_due_on_finite
    check (isfinite(due_on) and due_on between date '1900-01-01' and date '2150-01-01');
exception when duplicate_object then null;
end $$;

create or replace function public.save_paper_reminder(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_local text := btrim(coalesce(p ->> 'local_id', ''));
  v_name text := btrim(regexp_replace(coalesce(p ->> 'name', ''), '\s+', ' ', 'g'));
  v_kind text := coalesce(nullif(btrim(p ->> 'kind'), ''), 'khac');
  v_due date;
  v_enabled boolean;
  v_row private.paper_reminders;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('paper:save:' || v_me::text, 60, 3600) then
    raise exception 'Lưu nhắc giấy tờ quá nhiều lần' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Dữ liệu nhắc giấy tờ không hợp lệ' using errcode = '22023';
  end if;
  begin
    v_due := nullif(btrim(coalesce(p ->> 'due_on', '')), '')::date;
    v_enabled := coalesce((p ->> 'enabled')::boolean, true);
  exception when others then
    raise exception 'Ngày hết hạn hoặc trạng thái không hợp lệ' using errcode = '22023';
  end;
  if v_local = '' or char_length(v_local) > 80
    or v_name = '' or char_length(v_name) > 80
    or char_length(v_kind) > 40
    or v_due is null
    or not isfinite(v_due)
    or v_due < date '1900-01-01'
    or v_due > date '2150-01-01'
  then
    raise exception 'Thông tin nhắc giấy tờ không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if not exists (select 1 from private.paper_reminders where user_id = v_me and local_id = v_local)
    and (select count(*) from private.paper_reminders where user_id = v_me) >= 20
  then
    raise exception 'Đã đạt giới hạn 20 nhắc giấy tờ' using errcode = 'CB047';
  end if;

  insert into private.paper_reminders (user_id, local_id, name, kind, due_on, enabled, updated_at)
    values (v_me, v_local, v_name, v_kind, v_due, v_enabled, now())
    on conflict (user_id, local_id) do update
      set name = excluded.name, kind = excluded.kind, due_on = excluded.due_on,
          enabled = excluded.enabled, updated_at = now()
    returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id, 'local_id', v_row.local_id, 'name', v_row.name, 'kind', v_row.kind,
    'due_on', v_row.due_on, 'enabled', v_row.enabled, 'updated_at', v_row.updated_at
  );
end $$;

create or replace function private.paper_reminders_sweep()
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Macau')::date;
  v_rec record;
  v_ev uuid;
  v_sent integer := 0;
begin
  delete from private.personal_push_events where created_at < now() - interval '14 days';
  for v_rec in
    select r.id, r.user_id, r.name, r.due_on, (r.due_on - v_today) as days_left
    from private.paper_reminders r
    where r.enabled and r.due_on in (v_today, v_today + 1, v_today + 7, v_today + 30)
  loop
    v_ev := null;
    insert into private.personal_push_events (kind, recipient_id, ref_id, dedup_key, actor_name, text)
      values (
        'paper_due_soon',
        v_rec.user_id,
        v_rec.id,
        'paper:' || v_rec.id::text || ':' || v_rec.due_on::text || ':' || v_rec.days_left::text,
        v_rec.name,
        ''
      )
      on conflict (dedup_key) do nothing
      returning id into v_ev;
    if v_ev is not null then
      perform private.push_out(v_rec.user_id, 'paper_due_soon', v_ev);
      v_sent := v_sent + 1;
    end if;
  end loop;
  return v_sent;
end $$;

do $$
begin
  alter table private.personal_pins
    add constraint personal_pins_remind_on_finite
    check (remind_on is null or (isfinite(remind_on) and remind_on between date '1900-01-01' and date '2150-01-01'));
exception when duplicate_object then null;
end $$;

create or replace function public.save_personal_pin(p_id uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_title text := btrim(regexp_replace(coalesce(p ->> 'title', ''), '\s+', ' ', 'g'));
  v_kind text := coalesce(nullif(btrim(p ->> 'kind'), ''), 'luu-y');
  v_note text := btrim(replace(coalesce(p ->> 'note', ''), E'\r\n', E'\n'));
  v_source text := btrim(coalesce(p ->> 'source_ref', ''));
  v_photo text := nullif(btrim(coalesce(p ->> 'photo_path', '')), '');
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_lat double precision;
  v_lng double precision;
  v_remind date;
  v_row private.personal_pins;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('pin:save:' || v_me::text, 120, 3600) then
    raise exception 'Lưu ghim quá nhiều lần' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Dữ liệu ghim không hợp lệ' using errcode = '22023'; end if;
  begin
    v_lat := (p ->> 'lat')::double precision;
    v_lng := (p ->> 'lng')::double precision;
    v_remind := nullif(btrim(coalesce(p ->> 'remind_on', '')), '')::date;
  exception when others then
    raise exception 'Tọa độ hoặc ngày nhắc không hợp lệ' using errcode = '22023';
  end;
  if v_remind is not null and (not isfinite(v_remind) or v_remind < date '1900-01-01' or v_remind > date '2150-01-01') then
    raise exception 'Ngày nhắc không hợp lệ' using errcode = '22023';
  end if;
  if v_title = '' or char_length(v_title) > 80
    or v_kind not in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac')
    or char_length(v_note) > 300
    or v_lat is null or v_lng is null
    or v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605
    or (v_source <> '' and (left(v_source, 2) <> '#/' or char_length(v_source) > 120))
    or (v_photo is not null and v_photo !~ ('^' || v_me::text || '/[A-Za-z0-9_-]{1,64}\.jpg$'))
  then
    raise exception 'Thông tin ghim không hợp lệ' using errcode = '22023';
  end if;
  if v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
    v_area := case
      when v_lat >= 22.18 then 'peninsula'
      when v_lat >= 22.15 then 'taipa'
      when v_lat >= 22.133 then 'cotai'
      else 'coloane'
    end;
  end if;
  if v_photo is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'personal-pins' and o.name = v_photo) then
    raise exception 'Chưa có tệp ảnh' using errcode = 'P0002';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if p_id is null then
    if (select count(*) from private.personal_pins where user_id = v_me) >= 200 then
      raise exception 'Đã đạt giới hạn 200 ghim cá nhân' using errcode = 'CB043';
    end if;
    insert into private.personal_pins (user_id, title, kind, note, lat, lng, area, photo_path, remind_on, source_ref)
    values (v_me, v_title, v_kind, v_note, round(v_lat::numeric, 6)::double precision, round(v_lng::numeric, 6)::double precision, v_area, v_photo, v_remind, v_source)
    returning * into v_row;
  else
    update private.personal_pins
      set title = v_title, kind = v_kind, note = v_note,
          lat = round(v_lat::numeric, 6)::double precision,
          lng = round(v_lng::numeric, 6)::double precision,
          area = v_area, photo_path = v_photo, remind_on = v_remind,
          source_ref = v_source, updated_at = now()
      where id = p_id and user_id = v_me
      returning * into v_row;
    if not found then raise exception 'Không tìm thấy ghim này' using errcode = 'P0002'; end if;
  end if;
  return jsonb_build_object(
    'id', v_row.id, 'title', v_row.title, 'kind', v_row.kind, 'note', v_row.note,
    'lat', v_row.lat, 'lng', v_row.lng, 'area', v_row.area, 'photo_path', v_row.photo_path,
    'remind_on', v_row.remind_on, 'source_ref', v_row.source_ref,
    'created_at', v_row.created_at, 'updated_at', v_row.updated_at);
end $$;

create or replace function public.merge_personal_pins(p_pins jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := auth.uid();
  v_item jsonb;
  v_title text;
  v_kind text;
  v_note text;
  v_area text;
  v_source text;
  v_lat double precision;
  v_lng double precision;
  v_remind date;
  v_count integer;
  v_added integer := 0;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('pin:merge:' || v_me::text, 10, 3600) then
    raise exception 'Gộp ghim quá nhiều lần' using errcode = 'PT429';
  end if;
  if p_pins is null or jsonb_typeof(p_pins) <> 'array' then
    raise exception 'Danh sách ghim không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  select count(*) into v_count from private.personal_pins where user_id = v_me;

  for v_item in select value from jsonb_array_elements(p_pins) with ordinality as e(value, ord) where e.ord <= 50 loop
    exit when v_count >= 200;
    continue when jsonb_typeof(v_item) <> 'object';
    v_title := btrim(regexp_replace(coalesce(v_item ->> 'title', ''), '\s+', ' ', 'g'));
    continue when v_title = '' or char_length(v_title) > 80;
    begin
      v_lat := (v_item ->> 'lat')::double precision;
      v_lng := (v_item ->> 'lng')::double precision;
    exception when others then continue;
    end;
    continue when v_lat is null or v_lng is null or v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605;
    v_kind := coalesce(nullif(btrim(v_item ->> 'kind'), ''), 'luu-y');
    if v_kind not in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac') then v_kind := 'khac'; end if;
    v_note := left(btrim(replace(coalesce(v_item ->> 'note', ''), E'\r\n', E'\n')), 300);
    v_source := btrim(coalesce(v_item ->> 'source_ref', ''));
    if v_source <> '' and (left(v_source, 2) <> '#/' or char_length(v_source) > 120) then v_source := ''; end if;
    v_area := btrim(coalesce(v_item ->> 'area', ''));
    if v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
      v_area := case
        when v_lat >= 22.18 then 'peninsula'
        when v_lat >= 22.15 then 'taipa'
        when v_lat >= 22.133 then 'cotai'
        else 'coloane'
      end;
    end if;
    begin
      v_remind := nullif(btrim(coalesce(v_item ->> 'remind_on', '')), '')::date;
    exception when others then v_remind := null;
    end;
    if v_remind is not null and (not isfinite(v_remind) or v_remind < date '1900-01-01' or v_remind > date '2150-01-01') then
      v_remind := null;
    end if;

    if exists (
      select 1 from private.personal_pins x
      where x.user_id = v_me and (
        (v_source <> '' and x.source_ref = v_source)
        or (lower(x.title) = lower(v_title)
          and round(x.lat::numeric, 5) = round(v_lat::numeric, 5)
          and round(x.lng::numeric, 5) = round(v_lng::numeric, 5))
      )
    ) then
      continue;
    end if;

    insert into private.personal_pins (user_id, title, kind, note, lat, lng, area, remind_on, source_ref)
    values (v_me, v_title, v_kind, v_note, round(v_lat::numeric, 6)::double precision, round(v_lng::numeric, 6)::double precision, v_area, v_remind, v_source);
    v_added := v_added + 1;
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('added', v_added, 'total', v_count, 'pins', public.my_personal_pins());
end $$;

create or replace function private.personal_pin_can_upload(p_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and p_name ~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.jpg$')
    and (select count(*) from storage.objects o
      where o.bucket_id = 'personal-pins'
        and o.name collate "C" >= auth.uid()::text || '/'
        and o.name collate "C" < auth.uid()::text || '0') < 200
    and (select count(*) from storage.objects o
      where o.bucket_id = 'personal-pins'
        and o.name collate "C" >= auth.uid()::text || '/'
        and o.name collate "C" < auth.uid()::text || '0'
        and o.created_at > now() - interval '1 hour') < 30;
$$;

create or replace function public.rate_alerts_trigger(p_key text, p_rates jsonb)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_secret text;
  v_today date := (now() at time zone 'Asia/Macau')::date;
  v_rec record;
  v_denom double precision;
  v_num double precision;
  v_cur double precision;
  v_hit boolean;
  v_ev uuid;
  v_sent integer := 0;
begin
  select value into v_secret from private.app_secret where name = 'push_key';
  if coalesce(nullif(p_key, '') = nullif(v_secret, ''), false) is not true then
    return null;
  end if;
  if p_rates is null or jsonb_typeof(p_rates) <> 'object' then
    return 0;
  end if;
  delete from private.personal_push_events where created_at < now() - interval '14 days';
  for v_rec in
    select s.id, s.user_id, s.code, s.to_code, s.direction, s.target
    from private.rate_alert_subs s
    where s.enabled and (s.last_notified_on is null or s.last_notified_on < v_today)
  loop
    begin
      v_denom := case when v_rec.code = 'MOP' then 1 else (p_rates ->> v_rec.code)::double precision end;
      v_num := (p_rates ->> v_rec.to_code)::double precision;
    exception when others then
      continue;
    end;
    if v_denom is null or v_num is null
      or v_denom = 'NaN'::double precision or v_num = 'NaN'::double precision
      or v_denom = 'Infinity'::double precision or v_num = 'Infinity'::double precision
      or v_denom <= 0 or v_num <= 0 or v_denom >= 1e9 or v_num >= 1e9
    then
      continue;
    end if;
    v_cur := v_num / v_denom;
    v_hit := (v_rec.direction = 'above' and v_cur >= v_rec.target)
          or (v_rec.direction = 'below' and v_cur <= v_rec.target);
    if v_hit then
      v_ev := null;
      insert into private.personal_push_events (kind, recipient_id, ref_id, dedup_key, actor_name, text)
        values (
          'rate_target_hit',
          v_rec.user_id,
          v_rec.id,
          'fx:' || v_rec.id::text || ':' || v_today::text,
          v_rec.code || '→' || v_rec.to_code,
          ''
        )
        on conflict (dedup_key) do nothing
        returning id into v_ev;
      if v_ev is not null then
        update private.rate_alert_subs set last_notified_on = v_today where id = v_rec.id;
        perform private.push_out(v_rec.user_id, 'rate_target_hit', v_ev);
        v_sent := v_sent + 1;
      end if;
    end if;
  end loop;
  return v_sent;
end $$;
