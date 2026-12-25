-- ĐÃ ÁP DỤNG trên staging và Production ngày 25/12/2026 (v17_saved_searches), không chạy lại. Báo khi có tin mới hợp với tìm kiếm đã lưu. Thử ở máy: bash supabase/tests/run_local.sh
-- Người dùng bấm chuông ở một tìm kiếm đã lưu thì điều kiện của tìm kiếm đó được giữ ở đây; tắt chuông là xóa dòng đó. Không bấm chuông thì tìm kiếm vẫn chỉ nằm trên máy như trước.
-- Mỗi 10 phút, từ 8 giờ sáng tới 11 giờ đêm giờ Macao, database so tin mới lên chợ với các điều kiện này rồi tạo thông báo. Không so ngay lúc đăng, để đăng tin không chậm đi và lỗi ở đây không bao giờ làm hỏng việc đăng tin.
-- Chỉ thêm: một bảng, bốn hàm riêng, một lịch chạy, một loại thông báo; thay hàm clear_listing_notice để lời báo cũng tự gỡ khi tin bị bán hoặc ẩn. Không sửa hay xóa dữ liệu cũ.
-- Đưa hàm push bản mới lên TRƯỚC khi chạy tệp này, nếu không loại thông báo mới chỉ hiện trong ứng dụng, không ra điện thoại. Hoàn tác: saved_searches_rollback.sql.
begin;

alter type public.notification_type add value if not exists 'listing_match';

-- ---------------------------------------------------------------- 1. Bảng
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  hash text not null check (char_length(hash) <= 600 and hash ~ '^#/(danh-muc/|kham-pha\?)'),     -- địa chỉ của tìm kiếm trong ứng dụng
  rule jsonb not null check (jsonb_typeof(rule) = 'object' and octet_length(rule::text) <= 6000), -- điều kiện do ứng dụng soạn, xem js/services/search-rule.js
  created_at timestamptz not null default now(),
  checked_at timestamptz not null default now(), -- tin lên chợ tới lúc này đã xét rồi
  told_at timestamptz,                           -- lần báo gần nhất
  notice_id uuid references public.notifications(id) on delete set null,
  unique (user_id, hash)
);
alter table public.saved_searches enable row level security;
revoke all on public.saved_searches from anon, authenticated;
grant select (user_id, hash, created_at), insert (user_id, hash, rule), delete on public.saved_searches to authenticated;
create policy "own searches" on public.saved_searches for select to authenticated using (user_id = (select auth.uid()));
create policy "add own search" on public.saved_searches for insert to authenticated with check (user_id = (select auth.uid()));
create policy "drop own search" on public.saved_searches for delete to authenticated using (user_id = (select auth.uid()));

create function private.guard_search() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('search:' || new.user_id::text, 0)); -- hai yêu cầu cùng lúc không vượt được mức
  if (select count(*) from public.saved_searches where user_id = new.user_id) >= 10 then raise exception 'Đã đủ số tìm kiếm' using errcode = 'CB008'; end if;
  return new;
end $$;
create trigger a_limit_rate before insert on public.saved_searches for each row execute function private.limit_rate('search', '60');
create trigger b_guard_search before insert on public.saved_searches for each row execute function private.guard_search();

-- ---------------------------------------------------------------- 2. Một tin có hợp với điều kiện không
-- Khớp trọn từ, để người chờ tin "phở" không bị báo về mọi tin "phòng". Chữ Hán viết liền nên chỉ cần có mặt. Từ chỉ gồm chữ và số thì mới đưa vào mẫu so.
create function private.has_word(p_text text, p_word text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select case when p_word ~ '^[a-z0-9]+$' then p_text ~ ('\m' || p_word || '\M') else coalesce(p_word, '') <> '' and position(p_word in p_text) > 0 end
$$;

-- Bộ lọc hiểu giống searchListings trong js/services/live/marketplace.js. Điều kiện do người dùng gửi lên nên sai dạng thì coi như không hợp, không làm hỏng lượt chạy của người khác.
create function private.fits_search(l public.listings, r jsonb) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb := l.category_data; s public.stores; x jsonb; v text;
begin
  if r ? 'cats' and not r -> 'cats' ? l.category_id then return false; end if;
  if r ? 'area' and l.area is distinct from r ->> 'area' then return false; end if;
  if r ? 'currency' and l.currency::text is distinct from r ->> 'currency' then return false; end if;
  if r ? 'min' and (l.price is null or l.price < (r ->> 'min')::numeric) then return false; end if;
  if r ? 'max' and (l.price is null or l.price > (r ->> 'max')::numeric) then return false; end if;
  if r ? 'free' and not (coalesce(l.price = 0, false) or (l.price is null and d ->> 'adType' = 'Cho tặng')) then return false; end if;
  if r ? 'available' and not (l.is_available and coalesce(d ->> 'deadline' >= to_char(now() at time zone 'Asia/Macau', 'YYYY-MM-DD'), true)) then return false; end if;
  if l.store_id is not null then select * into s from public.stores where id = l.store_id; if s.is_hidden then return false; end if; end if;
  if r ? 'store' and l.store_id is null then return false; end if;
  if r ? 'map' and s.latitude is null then return false; end if;
  for x in select * from jsonb_array_elements(coalesce(r -> 'fields', '[]')) loop
    v := d ->> (x ->> 'k');
    if x ? 'until' then if v is null or v > x ->> 'until' then return false; end if;
    elsif x ? 'has' then if not coalesce(d -> (x ->> 'k') @> (x -> 'has'), false) then return false; end if;
    elsif v is null then if not x ? 'orNone' then return false; end if;
    elsif not x -> 'in' ? v then return false; end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(r -> 'words', '[]')) loop
    if not (private.has_word(l.search_text, x ->> 'w') or coalesce(x -> 'cats' ? l.category_id, false) or coalesce(x -> 'areas' ? l.area, false)
      or (s.id is not null and private.has_word(private.fold(s.name), x ->> 'w'))
      or exists (select 1 from jsonb_each(coalesce(x -> 'data', '{}')) o where o.value ? (d ->> o.key))) then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $$;

-- ---------------------------------------------------------------- 3. Báo
-- Mỗi tìm kiếm báo tối đa một lần trong 3 tiếng, chỉ tới tin mới nhất. Lời báo chưa đọc trong ngày thì chuyển sang tin mới hơn, máy không reo thêm.
-- Mỗi lượt xét tối đa 3.000 tìm kiếm, ai chờ lâu nhất trước (đo ở máy thử: khoảng 1 ms mỗi tìm kiếm khi có 20 tin mới); phần còn lại để lượt sau, không sót tin.
-- Chừa lại một phút cuối: tin đang ghi dở thì lượt sau xét, và người đăng nhầm kịp sửa. Trả về số lời báo mới.
create function private.tell_saved_searches() returns int
language plpgsql security definer set search_path = '' as $$
declare v_to timestamptz := now() - interval '1 minute'; v_last timestamptz; v_told int := 0; q record; v_post uuid; v_owner uuid; v_notice uuid;
begin
  select max(published_at) into v_last from public.listings where status = 'published' and not is_hidden and published_at <= v_to;
  for q in select * from public.saved_searches where checked_at < v_last and (told_at is null or told_at <= now() - interval '3 hours') order by checked_at limit 3000 loop
    select p.id, l.owner_id into v_post, v_owner from public.listings l join public.posts p on p.listing_id = l.id
      where l.status = 'published' and not l.is_hidden and l.published_at > greatest(q.checked_at, now() - interval '2 days') and l.published_at <= v_to
        and l.owner_id <> q.user_id and not private.is_blocked(q.user_id, l.owner_id) and private.fits_search(l, q.rule)
        -- Đã được báo về tin này rồi, vì theo dõi người đăng hoặc vì một tìm kiếm khác.
        and not exists (select 1 from public.notifications n where n.recipient_id = q.user_id and n.post_id = p.id and n.type::text in ('listing_new', 'listing_match'))
      order by l.published_at desc limit 1;
    if found then
      update public.notifications set post_id = v_post, actor_id = v_owner where id = q.notice_id and read_at is null and created_at > now() - interval '1 day' returning id into v_notice;
      if not found then
        insert into public.notifications (recipient_id, actor_id, type, post_id) values (q.user_id, v_owner, 'listing_match', v_post) returning id into v_notice;
        v_told := v_told + 1;
      end if;
      update public.saved_searches set checked_at = v_to, told_at = now(), notice_id = v_notice where id = q.id;
    else
      update public.saved_searches set checked_at = v_to where id = q.id;
    end if;
  end loop;
  return v_told;
end $$;

-- Tin không còn hiện thì lời báo về tin đó cũng mất (như với tin của nơi đang theo dõi).
create or replace function private.clear_listing_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n using public.posts p where p.listing_id = new.id and n.post_id = p.id and n.type::text in ('listing_new', 'listing_match');
  return null;
end $$;

revoke execute on function private.guard_search(), private.has_word(text, text), private.fits_search(public.listings, jsonb), private.tell_saved_searches() from public, anon, authenticated;

-- 8:00 tới 22:50 giờ Macao (giờ máy chủ là UTC), để điện thoại không reo lúc nửa đêm.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('v17-saved-searches', '*/10 0-14 * * *', 'select private.tell_saved_searches()'); end if;
end $$;

commit;
