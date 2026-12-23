-- ĐỀ XUẤT, mới áp dụng ở CHỢ MACAO STAGING. Không chạy trên CHỢ MACAO khi chưa được duyệt; xem docs/BAN-DO.md.
-- Bản đồ người Việt: thành viên đề xuất địa điểm, quản trị viên duyệt.
-- Chạy SAU 20261224020000_v17_message_requests.sql. Thêm một bảng và bốn hàm, thay ba hàm báo cáo có sẵn để nhận thêm loại 'place'. Không sửa dữ liệu cũ.
-- Hoàn tác: places_rollback.sql.
begin;

-- ---------------------------------------------------------------- 1. Bảng
-- Không có nhà trọ: người khác không nên ghim chỗ ở của ai lên bản đồ. Không có số điện thoại, vì người đề xuất có thể ghi số của người khác.
create table public.places (
  id uuid primary key,
  submitted_by uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  kind text not null check (kind in ('quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong')),
  about text not null default '' check (char_length(about) <= 500),
  area text not null check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  address text not null check (char_length(btrim(address)) between 3 and 200),
  latitude double precision not null check (latitude between 22.10 and 22.22),
  longitude double precision not null check (longitude between 113.52 and 113.61),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  checked_at timestamptz, -- quản trị viên đã kiểm tra thông tin; khác hẳn "Chủ đã xác minh" của cửa hàng
  is_hidden boolean not null default false,
  reply text not null default '' check (char_length(reply) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint checked_needs_approval check (checked_at is null or status = 'approved')
);
create index places_pending_idx on public.places (created_at) where status = 'pending';
create index places_submitter_idx on public.places (submitted_by);
alter table public.places enable row level security;
revoke all on public.places from anon, authenticated;
-- Cột nào không có ở đây thì API không trả về: ai đề xuất, lời nhắn từ chối. Không ai được ghi thẳng vào bảng.
grant select (id, name, kind, about, area, address, latitude, longitude, checked_at) on public.places to anon, authenticated;
create policy "read approved places" on public.places for select to anon, authenticated using (status = 'approved' and not is_hidden);

-- Người đề xuất xóa tài khoản: nơi đã duyệt ở lại không kèm tên ai, đề xuất chưa duyệt đi theo.
create function private.drop_orphan_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.places where id = new.id and status <> 'approved';
  return null;
end $$;
create trigger drop_orphan_place after update of submitted_by on public.places for each row when (new.submitted_by is null and old.submitted_by is not null) execute function private.drop_orphan_place();

-- ---------------------------------------------------------------- 2. Thành viên đề xuất, tối đa 5 lần một ngày và 5 đề xuất đang chờ
create function public.suggest_place(p_id uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v public.places := jsonb_populate_record(null::public.places, p_data);
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('place:' || v_me::text)); -- hai yêu cầu cùng lúc không vượt được mức
  if exists (select 1 from public.places where id = p_id and submitted_by = v_me) then return; end if; -- gửi lại sau khi mất mạng
  if (select count(*) from public.places where submitted_by = v_me and status = 'pending') >= 5 then raise exception 'Còn nhiều đề xuất đang chờ' using errcode = 'CB005'; end if;
  perform private.count_action('place', 5, 86400);
  insert into public.places (id, submitted_by, name, kind, about, area, address, latitude, longitude)
    values (p_id, v_me, btrim(v.name), v.kind, btrim(coalesce(v.about, '')), v.area, btrim(v.address), v.latitude, v.longitude);
end $$;
create function public.my_places() returns table (id uuid, name text, kind text, status text, reply text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.kind, p.status, p.reply, p.created_at from public.places p where p.submitted_by = auth.uid() order by p.created_at desc limit 50
$$;

-- ---------------------------------------------------------------- 3. Quản trị viên duyệt
create function public.admin_places() returns table (id uuid, name text, kind text, about text, area text, address text, latitude double precision, longitude double precision, created_at timestamptz, user_id uuid, display_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query select p.id, p.name, p.kind, p.about, p.area, p.address, p.latitude, p.longitude, p.created_at, p.submitted_by, f.display_name
    from public.places p left join public.profiles f on f.id = p.submitted_by where p.status = 'pending' order by p.created_at limit 100;
end $$;
-- p_result: 'approved' (hiện, ghi "Cộng đồng đề xuất"), 'checked' (hiện, ghi "Đã kiểm tra thông tin") hoặc 'rejected'.
create function public.review_place(p_id uuid, p_result text, p_reply text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if p_result is null or p_result not in ('approved', 'checked', 'rejected') then raise exception 'Thiếu quyết định' using errcode = '22023'; end if;
  update public.places set status = case when p_result = 'rejected' then 'rejected' else 'approved' end, checked_at = case when p_result = 'checked' then now() end,
      reply = case when p_result = 'rejected' then btrim(coalesce(p_reply, '')) else '' end, decided_at = now()
    where id = p_id and (status = 'pending' or (status = 'approved' and p_result <> 'rejected'));
  if not found then raise exception 'Đề xuất không còn chờ duyệt' using errcode = 'P0002'; end if;
end $$;

-- ---------------------------------------------------------------- 4. Báo cáo và ẩn địa điểm. Ba hàm dưới giữ nguyên bản đang chạy, mỗi hàm thêm đúng một dòng 'place'.
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('post', 'comment', 'profile', 'listing', 'store', 'conversation', 'message', 'place'));

create or replace function private.check_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  case new.target_type
    when 'post' then select author_id into v_owner from public.posts where id = new.target_id and private.can_view_post(id);
    when 'comment' then select author_id into v_owner from public.post_comments where id = new.target_id and status = 'published' and private.can_view_post(post_id);
    when 'profile' then select id into v_owner from public.profiles where id = new.target_id;
    when 'listing' then select owner_id into v_owner from public.listings where id = new.target_id and status = 'published' and not is_hidden; new.listing_id := new.target_id;
    when 'store' then select owner_id into v_owner from public.stores where id = new.target_id; new.store_id := new.target_id;
    -- Chat: chỉ người trong cuộc báo cáo được, và chỉ khi đã có tin của người kia.
    when 'conversation' then select m.sender_id into v_owner from public.conversations c join public.messages m on m.conversation_id = c.id
      where c.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id) and m.sender_id <> new.reporter_id limit 1;
    when 'message' then select m.sender_id into v_owner from public.messages m join public.conversations c on c.id = m.conversation_id
      where m.id = new.target_id and new.reporter_id in (c.buyer_id, c.seller_id);
    when 'place' then select coalesce(submitted_by, id) into v_owner from public.places where id = new.target_id and status = 'approved' and not is_hidden;
    else null;
  end case;
  if v_owner is null then raise exception 'Không tìm thấy nội dung cần báo cáo' using errcode = '23514'; end if;
  if v_owner = new.reporter_id then raise exception 'Không thể tự báo cáo nội dung của mình' using errcode = '23514'; end if;
  if new.reason = 'other' and coalesce(btrim(new.details), '') = '' then raise exception 'Hãy ghi rõ lý do' using errcode = '23514'; end if;
  return new;
end $$;

create or replace function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden where id = p_id;
    when 'store' then
      update public.listings set is_hidden = p_hidden where store_id = p_id; -- tin của cửa hàng ẩn và hiện theo cửa hàng
      update public.stores set is_hidden = p_hidden where id = p_id;
    when 'avatar' then update public.profiles set avatar_url = null where id = p_id and p_hidden;
    when 'place' then update public.places set is_hidden = p_hidden where id = p_id and status = 'approved';
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;

create or replace function public.admin_reports(p_open boolean default true) returns table (id uuid, target_type text, target_id uuid, reason text, details text, status text, created_at timestamptz,
  reporter_name text, owner_id uuid, owner_name text, content text, is_hidden boolean, post_id uuid, listing_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return query
    select r.id, r.target_type::text, r.target_id, r.reason::text, r.details, r.status::text, r.created_at, w.display_name, x.owner_id, o.display_name, left(x.content, 200), x.is_hidden, x.post_id, x.listing_id
    from public.reports r
    left join public.profiles w on w.id = r.reporter_id
    left join lateral (
      select l.owner_id, l.title as content, l.is_hidden, null::uuid as post_id, l.id as listing_id from public.listings l where r.target_type = 'listing' and l.id = r.target_id
      union all select p.author_id, p.content, p.status = 'hidden', p.id, p.listing_id from public.posts p where r.target_type = 'post' and p.id = r.target_id
      union all select c.author_id, c.content, c.status = 'hidden', c.post_id, cp.listing_id from public.post_comments c join public.posts cp on cp.id = c.post_id where r.target_type = 'comment' and c.id = r.target_id
      union all select f.id, f.display_name, null, null, null from public.profiles f where r.target_type = 'profile' and f.id = r.target_id
      union all select s.owner_id, concat_ws(': ', s.name, nullif(s.description, '')), s.is_hidden, null, null from public.stores s where r.target_type = 'store' and s.id = r.target_id
      union all select c.submitted_by, concat_ws(': ', c.name, nullif(c.address, '')), c.is_hidden, null, null from public.places c where r.target_type = 'place' and c.id = r.target_id
      union all select m.sender_id, m.body, null, null, null from public.messages m where r.target_type = 'message' and m.id = r.target_id
      union all select case when v.buyer_id = r.reporter_id then v.seller_id else v.buyer_id end, v.listing_title, null, null, null from public.conversations v where r.target_type = 'conversation' and v.id = r.target_id
    ) x on true
    left join public.profiles o on o.id = x.owner_id
    where (r.status in ('open', 'reviewing')) = p_open order by r.created_at desc limit 100;
end $$;

-- ---------------------------------------------------------------- 5. Ai gọi được hàm nào
revoke execute on function private.drop_orphan_place(), public.suggest_place(uuid, jsonb), public.my_places(), public.admin_places(), public.review_place(uuid, text, text) from public, anon, authenticated;
grant execute on function public.suggest_place(uuid, jsonb), public.my_places(), public.admin_places(), public.review_place(uuid, text, text) to authenticated;

commit;
