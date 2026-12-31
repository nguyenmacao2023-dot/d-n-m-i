-- Sửa sáu lỗi tìm thấy khi soát ngày 30/12/2026. ĐÃ áp dụng trên STAGING và Production ngày 29/12/2026 (v17_soat_loi_1230). Không chạy lại. Hoàn tác: soat_loi_1230_rollback.sql. Kiểm thử: soat_loi_1230_test.sql.
-- Chạy sau quick_posts_place.sql, quick_posts_handover.sql, quanh_day.sql (và ban_do_dong.sql), merchant_pages.sql.
-- Muốn hoàn tác các tệp đó thì hoàn tác tệp này TRƯỚC: trigger ở mục 2 ghi vào private.near_trash của quanh_day.
begin;

-- ---------------------------------------------------------------- 1. Tách tin: mỗi phần giữ số lần đã trả lời, và không vượt mức 100 tin chờ
create or replace function public.split_quick_post(p_id uuid, p_parts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare q public.quick_posts; part jsonb; n integer := 0; v_shots text[];
begin
  if not (private.is_admin() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_array_length(p_parts) not between 2 and 10 then
    raise exception 'Số bài không hợp lệ' using errcode = '22P02';
  end if;
  perform pg_advisory_xact_lock(hashtext('quick_posts')); -- cùng khóa với submit_quick_post
  select * into q from public.quick_posts where id = p_id for update;
  if not found then return 0; end if;
  -- Quá trần hàng chờ thì không tách: tin giữ nguyên, hàm viet-tin lưu một bản viết chung kèm lời nhắc "chưa tự tách được".
  if (select count(*) from public.quick_posts) - 1 + jsonb_array_length(p_parts) > 100 then return 0; end if;
  for part in select value from jsonb_array_elements(p_parts) loop
    v_shots := array(select q.shots[i::integer + 1] from jsonb_array_elements_text(part->'shots') i);
    insert into public.quick_posts (body, phone, images, shots, seller, source, draft, created_at, user_id, ai_tried_at, place, answers)
    values (case when part ? 'body' then left(part->>'body', 3000) when n = 0 then q.body else '' end, case when n = 0 or part ? 'body' then q.phone else '' end, case when n = 0 then q.images else '{}' end,
      v_shots, case when n = 0 then q.seller else '' end, case when n = 0 then q.source else '' end, part->'draft', q.created_at + n * interval '1 millisecond', q.user_id, q.ai_tried_at, case when n = 0 or part ? 'body' then q.place end, q.answers);
    n := n + 1;
  end loop;
  delete from public.quick_posts where id = p_id;
  return n;
end $$;

-- ---------------------------------------------------------------- 2. Xóa tin đã chuyển cho người gửi thì ảnh quản trị viên tải hộ cũng được xóa khỏi kho
-- Ảnh nằm trong thư mục của quản trị viên nên người nhận không xóa được, xóa tài khoản cũng không đụng tới.
-- Xếp vào thùng rác ảnh sẵn có: private.near_sweep đánh thức van-phong, việc "sweep" xóa khỏi kho listing-images.
create function private.trash_handed_images() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.near_trash (path)
    select h.storage_path from private.handed_images h where h.listing_id = old.id
      and not exists (select 1 from public.listing_images i where i.storage_path = h.storage_path and i.listing_id <> old.id)
    on conflict do nothing;
  return old;
end $$;
revoke execute on function private.trash_handed_images() from public, anon, authenticated;
create trigger trash_handed_images before delete on public.listings for each row execute function private.trash_handed_images();

-- ---------------------------------------------------------------- 3. Dấu băm người xem: quá hai ngày thì xóa, cho MỌI cửa hàng
create or replace function public.log_store_hit(p_store uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text;
begin
  if p_kind not in ('view', 'contact', 'direction') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_who := md5(coalesce(auth.uid()::text, trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), '') || v_day::text || p_store::text);
  delete from private.store_hits where day < v_day - 1;
  insert into private.store_hits values (p_store, p_kind, v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, views, contacts, directions)
    values (p_store, v_day, (p_kind = 'view')::int, (p_kind = 'contact')::int, (p_kind = 'direction')::int)
    on conflict (store_id, day) do update set views = t.views + excluded.views, contacts = t.contacts + excluded.contacts, directions = t.directions + excluded.directions;
end $$;
delete from private.store_hits where day < (now() at time zone 'Asia/Macau')::date - 1;
-- Không ai xem cửa hàng nào thì vẫn phải xóa: 16:00 UTC là nửa đêm ở Macao.
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then
  perform cron.schedule('v17-store-hits', '0 16 * * *', $q$delete from private.store_hits where day < (now() at time zone 'Asia/Macau')::date - 1$q$);
end if; end $$;

-- ---------------------------------------------------------------- 4. Quanh đây: AI đọc được thật thì lời nhắn mới tính là đã đọc
-- Trước đây near_brain_next đánh dấu đã đọc ngay khi đưa đi, gọi AI hỏng là không bao giờ được soi nữa.
-- Nay chỉ ghi "đang đọc". Hàm van-phong báo xong bằng near_brain_done. Không báo thì 4 phút sau thử lại, mỗi nội dung tối đa 3 lần.
alter table private.near add column read_mark text not null default '', add column read_tries smallint not null default 0, add column claimed_at timestamptz;
create function private.near_words(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select n.body || coalesce((select string_agg(E'\n' || t.body, '' order by t.created_at) from private.near_talk t where t.near_id = n.id and t.kind = 'note'), '')
    from private.near n where n.id = p_id $$;
-- Lời nhắn còn phải đọc lúc này, cũ trước. mark đổi khi chủ viết thêm, nên số lần thử tính lại từ đầu.
create function private.near_unread() returns table (id uuid, words text, mark text)
language sql stable security definer set search_path = '' as $$
  select x.id, left(x.words, 1500), md5(x.words) from (select n.*, private.near_words(n.id) as words from private.near n where not n.is_read and n.held = '' and not n.is_fine and n.ends_at > now()) x
    where x.read_mark <> md5(x.words) or (x.read_tries < 3 and x.claimed_at < now() - interval '4 minutes') order by x.created_at $$;
create or replace function public.near_brain_next(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.office_key(p_key) then return null; end if;
  if not public.cat_on('land') then return '[]'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'text', x.words, 'mark', x.mark)), '[]') into v from (select * from private.near_unread() limit 5) x;
  if v = '[]' or not public.account_throttle('van-phong:near', 300, 86400) then return '[]'; end if;
  update private.near n set read_tries = case when n.read_mark = x->>'mark' then n.read_tries + 1 else 1 end, read_mark = x->>'mark', claimed_at = now()
    from jsonb_array_elements(v) x where n.id = (x->>'id')::uuid;
  return v;
end $$;
-- Chủ viết thêm trong lúc AI đang đọc thì mark đã khác: chưa tính là đã đọc.
create function public.near_brain_done(p_key text, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.office_key(p_key) then return; end if;
  update private.near n set is_read = true from jsonb_array_elements(p_items) x where n.id = (x->>'id')::uuid and md5(private.near_words(n.id)) = x->>'mark';
end $$;
create or replace function private.near_sweep() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.near where ends_at <= now();
  delete from private.near_reports where created_at < now() - interval '30 days';
  if exists (select 1 from private.near_trash) and public.account_throttle('near:sweep', 1, 240) then perform private.office_wake('sweep'); end if;
  if exists (select 1 from private.near_unread()) and public.account_throttle('near:retry', 1, 240) then perform private.office_wake('near'); end if;
end $$;
revoke execute on function private.near_words(uuid), private.near_unread(), public.near_brain_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.near_brain_done(text, jsonb) to service_role;

-- ---------------------------------------------------------------- 5. Quản trị viên bỏ được lời xin ghé xác minh
-- RLS chỉ cho chủ cửa hàng sửa dòng của mình, và set_store_verified(false) không đụng tới cửa hàng chưa xác minh.
create function public.dismiss_visit_request(p_store uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  update public.stores set verify_asked_at = null where id = p_store and verify_asked_at is not null;
  return found;
end $$;
revoke execute on function public.dismiss_visit_request(uuid) from public, anon;
grant execute on function public.dismiss_visit_request(uuid) to authenticated;

-- ---------------------------------------------------------------- 6. Ảnh của một nơi đã gửi duyệt không tráo được
-- Người gửi xóa được tệp trong thư mục mình rồi tải tệp khác đúng tên đó: ảnh quản trị viên đã duyệt đổi thành ảnh khác.
-- Tên đã ghi vào một nơi thì không tải mới được nữa. Tệp còn đó thì quy tắc này cho qua, để kho báo "đã có" (gửi lại sau khi mất mạng).
create function private.is_photo_locked(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.places p where p.photo = p_name)
     and not exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = p_name)
$$;
revoke execute on function private.is_photo_locked(text) from public, anon, authenticated;
grant execute on function private.is_photo_locked(text) to authenticated;
create policy "place photos cannot be swapped" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'listing-images' or not private.is_photo_locked(name));

commit;
