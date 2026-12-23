-- Hoàn tác supabase/migrations/20261224030000_v17_places.sql. Chưa chạy ở đâu. Xóa bảng places cùng mọi đề xuất trong đó và các báo cáo về địa điểm; phần khác trở lại đúng như trước.
begin;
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
      union all select m.sender_id, m.body, null, null, null from public.messages m where r.target_type = 'message' and m.id = r.target_id
      union all select case when v.buyer_id = r.reporter_id then v.seller_id else v.buyer_id end, v.listing_title, null, null, null from public.conversations v where r.target_type = 'conversation' and v.id = r.target_id
    ) x on true
    left join public.profiles o on o.id = x.owner_id
    where (r.status in ('open', 'reviewing')) = p_open order by r.created_at desc limit 100;
end $$;

delete from public.reports where target_type = 'place';
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('post', 'comment', 'profile', 'listing', 'store', 'conversation', 'message'));
drop function public.suggest_place(uuid, jsonb), public.my_places(), public.admin_places(), public.review_place(uuid, text, text);
drop table public.places;
drop function private.drop_orphan_place();
commit;
