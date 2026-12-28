-- ĐÃ CHẠY trên Production ngày 28/12/2026, không chạy lại. Gợi ý tin có sẵn cho người đang tìm: người có phòng, có việc, có đồ chọn tin hoặc cửa hàng của mình gửi vào tin "Cần mua", "Cần dịch vụ", "Cần thuê", "Tìm việc", "Cần tìm".
-- Chỉ người tìm đọc được danh sách; người khác chỉ biết số lượng. Mỗi người gợi ý một lần cho mỗi tin tìm. Thử ở máy: bash supabase/tests/run_local.sh
-- Chỉ thêm: một bảng, năm hàm, một loại thông báo; thay hàm clear_listing_notice để lời báo tự gỡ khi tin tìm không còn hiện. Không sửa dữ liệu cũ.
-- Cần saved_searches.sql. Đưa hàm push bản mới lên TRƯỚC, chạy tệp này, rồi mới bật goiY trong js/core/config.js. Hoàn tác: listing_offers_rollback.sql.
begin;

alter type public.notification_type add value if not exists 'listing_offer';

create table public.listing_offers (
  id uuid primary key default gen_random_uuid(),
  wanted_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete cascade,
  store_id uuid references public.stores(id) on delete cascade,
  message text not null default '' check (char_length(message) <= 200),
  status text not null default 'new' check (status in ('new', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(listing_id, store_id) = 1),
  unique (wanted_id, user_id)
);
create index listing_offers_user_idx on public.listing_offers (user_id);
create index listing_offers_listing_idx on public.listing_offers (listing_id);
create index listing_offers_store_idx on public.listing_offers (store_id);
alter table public.listing_offers enable row level security; -- không có quyền nào trên bảng: chỉ đi qua các hàm dưới đây
revoke all on public.listing_offers from public, anon, authenticated;

-- Tin của người đang tìm. Giống isSeeking trong js/data/goi-y.js.
create function private.is_seeking(l public.listings) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(l.category_data ->> 'roomKind' = 'Cần thuê' or l.category_data ->> 'jobKind' = 'Tìm việc' or l.category_data ->> 'needKind' in ('Cần mua', 'Cần dịch vụ') or l.category_data ->> 'adType' = 'Cần tìm', false)
$$;
-- Gợi ý còn đáng xem: người gửi chưa rút, người tìm chưa bỏ qua, tin hay cửa hàng còn hiện, hai người không chặn nhau.
create function private.live_offers(p_wanted uuid) returns setof public.listing_offers
language sql stable security definer set search_path = '' as $$
  select o.* from public.listing_offers o join public.listings w on w.id = o.wanted_id
    left join public.listings l on l.id = o.listing_id left join public.stores ls on ls.id = l.store_id left join public.stores s on s.id = o.store_id
    where o.wanted_id = p_wanted and o.status = 'new' and not private.is_blocked(w.owner_id, o.user_id)
      and case when o.store_id is not null then not s.is_hidden and s.owner_id = o.user_id
        else l.status = 'published' and not l.is_hidden and l.is_available and l.owner_id = o.user_id and not coalesce(ls.is_hidden, false) end
$$;

create function public.offer_listing(p_wanted uuid, p_listing uuid default null, p_store uuid default null, p_message text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_goods constant text[] := array['cho-viet', 'am-thuc', 'thanh-ly', 'cong-nghe', 'thuoc-my-pham']; -- như GOODS trong js/data/goi-y.js
  w public.listings; l public.listings; v_post uuid; v_old public.listing_offers;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('offer', 30, 3600);
  select * into w from public.listings where id = p_wanted and status = 'published' and not is_hidden and is_available;
  -- Tin quản trị viên đăng hộ thì người tìm không có mặt trên web để nhận.
  if w.id is null or not private.is_seeking(w) or w.owner_id = v_me or w.category_data ? 'proxy' then raise exception 'Tin này không nhận gợi ý' using errcode = 'CB010'; end if;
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
  -- Rút lại để đổi tin khác thì được, nhưng không báo người tìm lần nữa. Người tìm đã bỏ qua thì thôi.
  update public.listing_offers set listing_id = p_listing, store_id = p_store, message = btrim(coalesce(p_message, '')), status = 'new', created_at = now()
    where wanted_id = p_wanted and user_id = v_me and status = 'withdrawn' returning * into v_old;
  if not found then raise exception 'Đã gợi ý rồi' using errcode = 'CB009'; end if;
end $$;

-- Số gợi ý, và gợi ý của chính người gọi: '' chưa có, 'new' đang chờ, 'closed' người tìm đã xem và bỏ qua.
create function public.offer_state(p_wanted uuid) returns table (total int, mine text)
language sql stable security definer set search_path = '' as $$
  select (select count(*)::int from private.live_offers(p_wanted)),
    coalesce((select case o.status when 'new' then 'new' when 'declined' then 'closed' else '' end from public.listing_offers o where o.wanted_id = p_wanted and o.user_id = auth.uid()), '')
    where exists (select 1 from public.listings l where l.id = p_wanted and (l.owner_id = auth.uid() or (l.status = 'published' and not l.is_hidden)))
$$;
create function public.my_offers(p_wanted uuid) returns table (id uuid, user_id uuid, user_name text, listing_id uuid, store_id uuid, message text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.user_id, a.display_name, o.listing_id, o.store_id, o.message, o.created_at from private.live_offers(p_wanted) o
    join public.listings w on w.id = o.wanted_id left join public.public_authors a on a.id = o.user_id
    where w.owner_id = auth.uid() order by o.created_at desc limit 50
$$;
create function public.decline_offer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.listing_offers o set status = 'declined' from public.listings w where o.id = p_id and w.id = o.wanted_id and w.owner_id = auth.uid() and o.status = 'new';
  if not found then raise exception 'Không tìm thấy' using errcode = 'P0002'; end if;
end $$;
create function public.withdraw_offer(p_wanted uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.listing_offers set status = 'withdrawn' where wanted_id = p_wanted and user_id = auth.uid() and status = 'new';
  if not found then raise exception 'Không tìm thấy' using errcode = 'P0002'; end if;
end $$;

create or replace function private.clear_listing_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.type::text in ('listing_new', 'listing_match', 'listing_offer');
  return null;
end $$;

revoke execute on function private.is_seeking(public.listings), private.live_offers(uuid), public.offer_listing(uuid, uuid, uuid, text), public.offer_state(uuid), public.my_offers(uuid), public.decline_offer(uuid), public.withdraw_offer(uuid) from public, anon, authenticated;
grant execute on function public.offer_listing(uuid, uuid, uuid, text), public.offer_state(uuid), public.my_offers(uuid), public.decline_offer(uuid), public.withdraw_offer(uuid) to authenticated;
commit;
