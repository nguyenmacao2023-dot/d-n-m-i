-- Nhóm tương trợ (#/nhom, #/nhom/:id), Đợt 3: nhóm theo chủ đề (nhậu, đi chơi, làm việc, bạn bè, ở ghép, khác), bài viết, hẹn gặp (kèo) và bản đồ nhóm.
-- Chạy sau security_fixes.sql. Chưa áp dụng ở đâu. Hoàn tác: groups_rollback.sql.
-- Bật giao diện sau khi áp dụng: nhom: true trong js/core/config.js.
-- An toàn & tách biệt: toàn bộ 7 bảng nằm trong schema private, bật RLS, thu hồi quyền trực tiếp; mọi thao tác đi qua hàm RPC SECURITY DEFINER.
-- Bản đồ nhóm (private.group_pins) là bản sao độc lập mà thành viên chủ động chia sẻ, KHÔNG liên kết hay lộ dữ liệu từ private.personal_pins.
begin;

create table private.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 60),
  category text not null check (category in ('nhau', 'di-choi', 'lam-viec', 'ban-be', 'o-ghep', 'khac')),
  area text not null default '' check (area in ('', 'peninsula', 'taipa', 'cotai', 'coloane')),
  description text not null default '' check (char_length(description) <= 400),
  join_mode text not null default 'open' check (join_mode in ('open', 'approval')),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  pinned_post_id uuid,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

create index groups_cat_idx on private.groups (category, updated_at desc) where not is_hidden;
create index groups_owner_idx on private.groups (owner_id);

create table private.group_members (
  group_id uuid not null references private.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'mod', 'member')),
  status text not null default 'active' check (status in ('active', 'pending', 'banned')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id));

create index group_members_user_idx on private.group_members (user_id, status);

create table private.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references private.groups (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 2 and 1200),
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now());

create index group_posts_group_idx on private.group_posts (group_id, is_pinned desc, created_at desc) where not is_hidden;
create index group_posts_author_idx on private.group_posts (author_id);

create table private.group_meetups (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references private.groups (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  note text not null default '' check (char_length(note) <= 300),
  starts_at timestamptz not null,
  max_people integer check (max_people is null or max_people between 2 and 100),
  place_name text not null default '' check (char_length(place_name) <= 80),
  lat double precision,
  lng double precision,
  area text not null default '' check (area in ('', 'peninsula', 'taipa', 'cotai', 'coloane')),
  is_cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  check ((lat is null and lng is null) or (lat > 22.105 and lat < 22.222 and lng > 113.525 and lng < 113.605)));

create index group_meetups_group_idx on private.group_meetups (group_id, starts_at asc);
create index group_meetups_creator_idx on private.group_meetups (creator_id);

create table private.group_meetup_rsvps (
  meetup_id uuid not null references private.group_meetups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('going', 'left')),
  updated_at timestamptz not null default now(),
  primary key (meetup_id, user_id));

create index group_meetup_rsvps_user_idx on private.group_meetup_rsvps (user_id);

create table private.group_pins (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references private.groups (id) on delete cascade,
  shared_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'luu-y' check (kind in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac')),
  note text not null default '' check (char_length(note) <= 300),
  lat double precision not null check (lat > 22.105 and lat < 22.222),
  lng double precision not null check (lng > 113.525 and lng < 113.605),
  area text not null check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now());

create index group_pins_group_idx on private.group_pins (group_id, created_at desc) where not is_hidden;
create index group_pins_sharer_idx on private.group_pins (shared_by);

create table private.group_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('group', 'group_post', 'group_meetup', 'group_pin')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'scam', 'harassment', 'inappropriate', 'other')),
  details text not null default '' check (char_length(details) <= 300),
  created_at timestamptz not null default now());

create index group_reports_reporter_idx on private.group_reports (reporter_id);

alter table private.groups enable row level security;
alter table private.group_members enable row level security;
alter table private.group_posts enable row level security;
alter table private.group_meetups enable row level security;
alter table private.group_meetup_rsvps enable row level security;
alter table private.group_pins enable row level security;
alter table private.group_reports enable row level security;

revoke all on private.groups, private.group_members, private.group_posts, private.group_meetups,
  private.group_meetup_rsvps, private.group_pins, private.group_reports from public, anon, authenticated;

-- Hàm nội bộ lấy vai trò đang hoạt động trong nhóm.
create function private.group_role(p_group uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from private.group_members m
  where m.group_id = p_group and m.user_id = p_user and m.status = 'active'
$$;

create function private.group_is_staff(p_group uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    (p_user = auth.uid() and private.is_admin())
    or private.group_role(p_group, p_user) in ('owner', 'mod')
  )
$$;

-- Danh sách nhóm công khai (không lộ nhóm bị ẩn trừ quản trị viên hoặc chủ nhóm).
create function public.group_list(
  p_category text default null,
  p_area text default null,
  p_q text default null,
  p_mine boolean default false
) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id, private.is_admin() as is_admin),
       q as (select private.fold(btrim(coalesce(p_q, ''))) as text)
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
  from private.groups g, me, q
  where (not g.is_hidden or me.is_admin or g.owner_id = me.id)
    and (coalesce(p_category, '') = '' or g.category = p_category)
    and (coalesce(p_area, '') = '' or g.area = p_area)
    and (q.text = '' or position(q.text in private.fold(g.name || ' ' || g.description)) > 0)
    and (not coalesce(p_mine, false) or (
      me.id is not null and exists (
        select 1 from private.group_members mm
        where mm.group_id = g.id and mm.user_id = me.id and mm.status in ('active', 'pending')
      )
    ))
$$;

-- Chi tiết một nhóm. Nhóm duyệt vào (approval) khi chưa được duyệt chỉ trả thông tin chung và locked: true.
create function public.group_detail(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_admin boolean := private.is_admin();
  v_g private.groups;
  v_role text;
  v_status text;
  v_staff boolean;
  v_locked boolean;
begin
  select * into v_g from private.groups where id = p_group;
  if not found or (v_g.is_hidden and not v_admin and v_g.owner_id is distinct from v_me) then return null; end if;

  select m.role, m.status into v_role, v_status
    from private.group_members m where m.group_id = p_group and m.user_id = v_me;
  if v_status <> 'active' then v_role := null; end if;
  v_staff := v_admin or v_role in ('owner', 'mod');
  v_locked := v_g.join_mode = 'approval' and coalesce(v_status, '') <> 'active' and not v_admin;

  return jsonb_build_object(
    'id', v_g.id, 'name', v_g.name, 'category', v_g.category, 'area', v_g.area,
    'description', v_g.description, 'join_mode', v_g.join_mode, 'owner_id', v_g.owner_id,
    'pinned_post_id', v_g.pinned_post_id, 'is_hidden', v_g.is_hidden,
    'created_at', v_g.created_at, 'updated_at', v_g.updated_at,
    'my_role', v_role, 'my_status', v_status, 'is_staff', v_staff, 'locked', v_locked,
    'member_count', (select count(*)::int from private.group_members m where m.group_id = p_group and m.status = 'active'),
    'posts', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ps.id, 'group_id', ps.group_id, 'author_id', ps.author_id,
        'author_name', coalesce(pr.display_name, 'Thành viên'), 'author_avatar', pr.avatar_url,
        'content', ps.content, 'is_pinned', ps.is_pinned, 'created_at', ps.created_at
      ) order by ps.is_pinned desc, ps.created_at desc)
      from (select * from private.group_posts where group_id = p_group and not is_hidden order by is_pinned desc, created_at desc limit 50) ps
      left join public.profiles pr on pr.id = ps.author_id
    ), '[]'::jsonb) end,
    'meetups', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', mt.id, 'group_id', mt.group_id, 'creator_id', mt.creator_id,
        'creator_name', coalesce(pr.display_name, 'Thành viên'),
        'title', mt.title, 'note', mt.note, 'starts_at', mt.starts_at,
        'max_people', mt.max_people, 'place_name', mt.place_name,
        'lat', mt.lat, 'lng', mt.lng, 'area', mt.area, 'is_cancelled', mt.is_cancelled,
        'created_at', mt.created_at,
        'going_count', (select count(*)::int from private.group_meetup_rsvps rv where rv.meetup_id = mt.id and rv.status = 'going'),
        'is_going', (v_me is not null and exists (select 1 from private.group_meetup_rsvps rv where rv.meetup_id = mt.id and rv.user_id = v_me and rv.status = 'going'))
      ) order by mt.is_cancelled asc, mt.starts_at asc)
      from (select * from private.group_meetups where group_id = p_group order by is_cancelled asc, starts_at asc limit 40) mt
      left join public.profiles pr on pr.id = mt.creator_id
    ), '[]'::jsonb) end,
    'pins', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pn.id, 'group_id', pn.group_id, 'shared_by', pn.shared_by,
        'shared_by_name', coalesce(pr.display_name, 'Thành viên'),
        'title', pn.title, 'kind', pn.kind, 'note', pn.note,
        'lat', pn.lat, 'lng', pn.lng, 'area', pn.area, 'created_at', pn.created_at
      ) order by pn.created_at desc)
      from (select * from private.group_pins where group_id = p_group and not is_hidden order by created_at desc limit 200) pn
      left join public.profiles pr on pr.id = pn.shared_by
    ), '[]'::jsonb) end,
    'members_pending', case when not v_staff then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'display_name', coalesce(pr.display_name, 'Thành viên'),
        'avatar_url', pr.avatar_url, 'joined_at', m.joined_at
      ) order by m.joined_at asc)
      from private.group_members m
      left join public.profiles pr on pr.id = m.user_id
      where m.group_id = p_group and m.status = 'pending'
    ), '[]'::jsonb) end,
    'members_active', case when v_locked then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'display_name', coalesce(pr.display_name, 'Thành viên'),
        'avatar_url', pr.avatar_url, 'role', m.role, 'joined_at', m.joined_at
      ) order by case m.role when 'owner' then 0 when 'mod' then 1 else 2 end, m.joined_at asc)
      from (select * from private.group_members where group_id = p_group and status = 'active' order by joined_at asc limit 50) m
      left join public.profiles pr on pr.id = m.user_id
    ), '[]'::jsonb) end
  );
end $$;

-- Tạo nhóm mới: thành viên thường tối đa 2 nhóm chưa ẩn; quản trị viên không giới hạn.
create function public.group_create(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p ->> 'name', ''), '\s+', ' ', 'g'));
  v_cat text := btrim(coalesce(p ->> 'category', ''));
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_desc text := btrim(replace(coalesce(p ->> 'description', ''), E'\r\n', E'\n'));
  v_mode text := coalesce(nullif(btrim(p ->> 'join_mode'), ''), 'open');
  v_g private.groups;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('grp:new:' || v_me::text, 5, 86400) then
    raise exception 'Tạo quá nhiều nhóm trong ngày' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object'
    or char_length(v_name) < 3 or char_length(v_name) > 60
    or v_cat not in ('nhau', 'di-choi', 'lam-viec', 'ban-be', 'o-ghep', 'khac')
    or v_area not in ('', 'peninsula', 'taipa', 'cotai', 'coloane')
    or char_length(v_desc) > 400
    or v_mode not in ('open', 'approval')
  then
    raise exception 'Thông tin nhóm không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if not private.is_admin() and (select count(*) from private.groups where owner_id = v_me and not is_hidden) >= 2 then
    raise exception 'Mỗi tài khoản chỉ tự tạo tối đa 2 nhóm' using errcode = 'CB044';
  end if;

  insert into private.groups (name, category, area, description, join_mode, owner_id)
    values (v_name, v_cat, v_area, v_desc, v_mode, v_me)
    returning * into v_g;
  insert into private.group_members (group_id, user_id, role, status)
    values (v_g.id, v_me, 'owner', 'active');

  return jsonb_build_object(
    'id', v_g.id, 'name', v_g.name, 'category', v_g.category, 'area', v_g.area,
    'description', v_g.description, 'join_mode', v_g.join_mode, 'owner_id', v_g.owner_id,
    'is_hidden', v_g.is_hidden, 'member_count', 1, 'meetup_count', 0, 'pin_count', 0,
    'my_role', 'owner', 'my_status', 'active', 'created_at', v_g.created_at, 'updated_at', v_g.updated_at);
end $$;

-- Tham gia nhóm (nhóm open vào ngay, nhóm approval chờ duyệt). Người bị cấm không vào lại được.
create function public.group_join(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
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

  select status into v_cur from private.group_members where group_id = p_group and user_id = v_me;
  if v_cur = 'banned' then raise exception 'Bạn đã bị chặn khỏi nhóm này' using errcode = '42501'; end if;
  if v_cur in ('active', 'pending') then return v_cur; end if;

  v_next := case when v_g.join_mode = 'approval' then 'pending' else 'active' end;
  insert into private.group_members (group_id, user_id, role, status) values (p_group, v_me, 'member', v_next);
  return v_next;
end $$;

-- Rời nhóm (hoặc rút yêu cầu đang chờ duyệt). Trưởng nhóm không tự rời.
create function public.group_leave(p_group uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_role text; v_status text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select role, status into v_role, v_status from private.group_members where group_id = p_group and user_id = v_me;
  if not found then return false; end if;
  if v_status = 'banned' then raise exception 'Bạn đã bị chặn khỏi nhóm này' using errcode = '42501'; end if;
  if v_role = 'owner' then raise exception 'Trưởng nhóm không thể tự rời nhóm' using errcode = '22023'; end if;
  delete from private.group_members where group_id = p_group and user_id = v_me;
  return true;
end $$;

-- Trưởng nhóm / phó nhóm duyệt, từ chối, cấm thành viên; chỉ trưởng nhóm hoặc admin đổi quyền phó nhóm.
create function public.group_decide_member(p_group uuid, p_user uuid, p_action text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_my_role text;
  v_admin boolean := private.is_admin();
  v_target private.group_members;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_action not in ('approve', 'reject', 'ban', 'make_mod', 'unmod') then
    raise exception 'Hành động không hợp lệ' using errcode = '22023';
  end if;
  v_my_role := private.group_role(p_group, v_me);
  if not v_admin and coalesce(v_my_role, '') not in ('owner', 'mod') then
    raise exception 'Không có quyền quản lý thành viên' using errcode = '42501';
  end if;
  if p_action in ('make_mod', 'unmod') and not v_admin and v_my_role <> 'owner' then
    raise exception 'Chỉ trưởng nhóm mới đổi quyền phó nhóm' using errcode = '42501';
  end if;

  select * into v_target from private.group_members where group_id = p_group and user_id = p_user;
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
    return 'banned';
  elsif p_action = 'make_mod' then
    if v_target.status <> 'active' then raise exception 'Chỉ phong phó nhóm cho thành viên đang hoạt động' using errcode = '22023'; end if;
    update private.group_members set role = 'mod' where group_id = p_group and user_id = p_user;
    return 'mod';
  else
    if v_target.status <> 'active' then return v_target.status; end if;
    update private.group_members set role = 'member' where group_id = p_group and user_id = p_user;
    return 'member';
  end if;
end $$;

-- Đăng bài viết trong nhóm (chỉ thành viên active).
create function public.group_post_add(p_group uuid, p_content text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_text text := btrim(replace(coalesce(p_content, ''), E'\r\n', E'\n'));
  v_row private.group_posts;
  v_name text;
  v_avatar text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not exists (select 1 from private.groups where id = p_group and not is_hidden) then
    raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002';
  end if;
  if private.group_role(p_group, v_me) is null then
    raise exception 'Hãy tham gia nhóm trước khi đăng bài' using errcode = '42501';
  end if;
  if not public.account_throttle('grp:post:' || v_me::text, 30, 3600) then
    raise exception 'Đăng bài quá nhanh' using errcode = 'PT429';
  end if;
  if char_length(v_text) < 2 or char_length(v_text) > 1200 then
    raise exception 'Nội dung bài viết từ 2 đến 1200 ký tự' using errcode = '22023';
  end if;

  insert into private.group_posts (group_id, author_id, content)
    values (p_group, v_me, v_text)
    returning * into v_row;
  update private.groups set updated_at = now() where id = p_group;
  select display_name, avatar_url into v_name, v_avatar from public.profiles where id = v_me;
  return jsonb_build_object(
    'id', v_row.id, 'group_id', v_row.group_id, 'author_id', v_row.author_id,
    'author_name', coalesce(v_name, 'Thành viên'), 'author_avatar', v_avatar,
    'content', v_row.content, 'is_pinned', v_row.is_pinned, 'created_at', v_row.created_at);
end $$;

-- Xóa (ẩn) bài viết trong nhóm (tác giả, trưởng/phó nhóm hoặc admin).
create function public.group_post_drop(p_post uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_p private.group_posts;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_p from private.group_posts where id = p_post and not is_hidden;
  if not found then return false; end if;
  if v_p.author_id <> v_me and not private.group_is_staff(v_p.group_id, v_me) then
    raise exception 'Không có quyền gỡ bài viết này' using errcode = '42501';
  end if;
  update private.group_posts set is_hidden = true, is_pinned = false where id = p_post;
  update private.groups set pinned_post_id = null where id = v_p.group_id and pinned_post_id = p_post;
  return true;
end $$;

-- Ghim hoặc bỏ ghim 1 bài thông báo đầu nhóm (trưởng/phó nhóm hoặc admin).
create function public.group_post_pin(p_post uuid, p_pin boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_p private.group_posts;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_p from private.group_posts where id = p_post and not is_hidden;
  if not found then raise exception 'Không tìm thấy bài viết' using errcode = 'P0002'; end if;
  if not private.group_is_staff(v_p.group_id, v_me) then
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

-- Tạo kèo hẹn gặp trong nhóm (chỉ thành viên active; người tạo tự động tham gia).
create function public.group_meetup_create(p_group uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
    or v_starts is null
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

-- Tham gia hoặc rút khỏi kèo hẹn gặp. Khóa dòng meetup để tránh vượt quá số người tối đa.
create function public.group_meetup_rsvp(p_meetup uuid, p_going boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_m private.group_meetups;
  v_cur text;
  v_count integer;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_m from private.group_meetups where id = p_meetup for update;
  if not found or v_m.is_cancelled then raise exception 'Kèo hẹn không còn hiệu lực' using errcode = 'P0002'; end if;
  if private.group_role(v_m.group_id, v_me) is null then
    raise exception 'Hãy tham gia nhóm trước khi bấm đi kèo' using errcode = '42501';
  end if;

  select status into v_cur from private.group_meetup_rsvps where meetup_id = p_meetup and user_id = v_me;
  if coalesce(p_going, false) then
    if coalesce(v_cur, '') <> 'going' then
      select count(*)::int into v_count from private.group_meetup_rsvps where meetup_id = p_meetup and status = 'going';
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

  select count(*)::int into v_count from private.group_meetup_rsvps where meetup_id = p_meetup and status = 'going';
  return jsonb_build_object('meetup_id', p_meetup, 'going_count', v_count, 'is_going', coalesce(p_going, false));
end $$;

-- Hủy kèo hẹn gặp (người tạo, trưởng/phó nhóm hoặc admin).
create function public.group_meetup_cancel(p_meetup uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_m private.group_meetups;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_m from private.group_meetups where id = p_meetup;
  if not found or v_m.is_cancelled then return false; end if;
  if v_m.creator_id <> v_me and not private.group_is_staff(v_m.group_id, v_me) then
    raise exception 'Không có quyền hủy kèo này' using errcode = '42501';
  end if;
  update private.group_meetups set is_cancelled = true where id = p_meetup;
  return true;
end $$;

-- Chia sẻ một ghim độc lập vào bản đồ nhóm (tối đa 200 ghim/nhóm).
create function public.group_pin_share(p_group uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_title text := btrim(regexp_replace(coalesce(p ->> 'title', ''), '\s+', ' ', 'g'));
  v_kind text := coalesce(nullif(btrim(p ->> 'kind'), ''), 'luu-y');
  v_note text := btrim(replace(coalesce(p ->> 'note', ''), E'\r\n', E'\n'));
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_lat double precision;
  v_lng double precision;
  v_row private.group_pins;
  v_name text;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform 1 from private.groups where id = p_group and not is_hidden for update;
  if not found then raise exception 'Không tìm thấy nhóm này' using errcode = 'P0002'; end if;
  if private.group_role(p_group, v_me) is null then
    raise exception 'Hãy tham gia nhóm trước khi chia sẻ ghim' using errcode = '42501';
  end if;
  if not public.account_throttle('grp:pin:' || v_me::text, 40, 3600) then
    raise exception 'Chia sẻ ghim quá nhanh' using errcode = 'PT429';
  end if;
  begin
    v_lat := (p ->> 'lat')::double precision;
    v_lng := (p ->> 'lng')::double precision;
  exception when others then
    raise exception 'Tọa độ không hợp lệ' using errcode = '22023';
  end;
  if v_title = '' or char_length(v_title) > 80
    or v_kind not in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac')
    or char_length(v_note) > 300
    or v_lat is null or v_lng is null
    or v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605
  then
    raise exception 'Thông tin ghim nhóm không hợp lệ' using errcode = '22023';
  end if;
  if v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
    v_area := case
      when v_lat >= 22.18 then 'peninsula'
      when v_lat >= 22.15 then 'taipa'
      when v_lat >= 22.133 then 'cotai'
      else 'coloane'
    end;
  end if;
  if (select count(*) from private.group_pins where group_id = p_group and not is_hidden) >= 200 then
    raise exception 'Bản đồ nhóm đã đủ 200 ghim' using errcode = 'CB046';
  end if;

  insert into private.group_pins (group_id, shared_by, title, kind, note, lat, lng, area)
    values (p_group, v_me, v_title, v_kind, v_note, round(v_lat::numeric, 6)::double precision, round(v_lng::numeric, 6)::double precision, v_area)
    returning * into v_row;
  update private.groups set updated_at = now() where id = p_group;
  select display_name into v_name from public.profiles where id = v_me;

  return jsonb_build_object(
    'id', v_row.id, 'group_id', v_row.group_id, 'shared_by', v_row.shared_by,
    'shared_by_name', coalesce(v_name, 'Thành viên'), 'title', v_row.title,
    'kind', v_row.kind, 'note', v_row.note, 'lat', v_row.lat, 'lng', v_row.lng,
    'area', v_row.area, 'created_at', v_row.created_at);
end $$;

-- Xóa (ẩn) ghim khỏi bản đồ nhóm (người chia sẻ, trưởng/phó nhóm hoặc admin).
create function public.group_pin_drop(p_pin uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_pn private.group_pins;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into v_pn from private.group_pins where id = p_pin and not is_hidden;
  if not found then return false; end if;
  if v_pn.shared_by <> v_me and not private.group_is_staff(v_pn.group_id, v_me) then
    raise exception 'Không có quyền gỡ ghim này' using errcode = '42501';
  end if;
  update private.group_pins set is_hidden = true where id = p_pin;
  return true;
end $$;

-- Báo cáo nhóm hoặc nội dung trong nhóm.
create function public.group_report(p_target_type text, p_target_id uuid, p_reason text, p_details text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('grp:report:' || v_me::text, 20, 86400) then
    raise exception 'Gửi quá nhiều báo cáo trong ngày' using errcode = 'PT429';
  end if;
  if p_target_id is null
    or p_target_type not in ('group', 'group_post', 'group_meetup', 'group_pin')
    or p_reason not in ('spam', 'scam', 'harassment', 'inappropriate', 'other')
    or char_length(coalesce(p_details, '')) > 300
  then
    raise exception 'Thông tin báo cáo không hợp lệ' using errcode = '22023';
  end if;
  insert into private.group_reports (reporter_id, target_type, target_id, reason, details)
    values (v_me, p_target_type, p_target_id, p_reason, btrim(coalesce(p_details, '')))
    returning id into v_id;
  return v_id;
end $$;

-- Quản trị viên ẩn hoặc mở lại nhóm.
create function public.admin_group_hide(p_group uuid, p_hidden boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  update private.groups set is_hidden = coalesce(p_hidden, true), updated_at = now() where id = p_group;
  return found;
end $$;

revoke execute on function private.group_role(uuid, uuid), private.group_is_staff(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.group_list(text, text, text, boolean), public.group_detail(uuid),
  public.group_create(jsonb), public.group_join(uuid), public.group_leave(uuid),
  public.group_decide_member(uuid, uuid, text), public.group_post_add(uuid, text),
  public.group_post_drop(uuid), public.group_post_pin(uuid, boolean),
  public.group_meetup_create(uuid, jsonb), public.group_meetup_rsvp(uuid, boolean),
  public.group_meetup_cancel(uuid), public.group_pin_share(uuid, jsonb),
  public.group_pin_drop(uuid), public.group_report(text, uuid, text, text),
  public.admin_group_hide(uuid, boolean) from public, anon, authenticated;

grant execute on function public.group_list(text, text, text, boolean), public.group_detail(uuid) to anon, authenticated;
grant execute on function public.group_create(jsonb), public.group_join(uuid), public.group_leave(uuid),
  public.group_decide_member(uuid, uuid, text), public.group_post_add(uuid, text),
  public.group_post_drop(uuid), public.group_post_pin(uuid, boolean),
  public.group_meetup_create(uuid, jsonb), public.group_meetup_rsvp(uuid, boolean),
  public.group_meetup_cancel(uuid), public.group_pin_share(uuid, jsonb),
  public.group_pin_drop(uuid), public.group_report(text, uuid, text, text),
  public.admin_group_hide(uuid, boolean) to authenticated;
commit;
