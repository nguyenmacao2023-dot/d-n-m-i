-- Mức trần chung cho ảnh của tin chờ duyệt: chạy sau quick_posts_split.sql.
-- 100 tin chờ, mỗi tin tới 5,4 MB ảnh, là đủ làm đầy database. Quá 150 MB thì tạm ngưng nhận cho tới khi quản trị viên duyệt bớt.
create or replace function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}', p_seller text default '', p_source text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(btrim(coalesce(p_phone, '')), '[ .-]', '', 'g');
begin
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  -- Tin không ghi số tính chung một nhóm, giới hạn rộng hơn. pg_column_size đọc cỡ đã lưu, không phải mở ảnh ra.
  if (select count(*) >= 100 or coalesce(sum(pg_column_size(q.images)::bigint + pg_column_size(q.shots)), 0) > 150000000 from public.quick_posts q)
     or (select count(*) from public.quick_posts q where q.phone = v_phone and q.created_at > now() - interval '1 day') >= (case when v_phone = '' then 30 else 5 end) then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;
  if exists (select 1 from unnest(p_images || p_shots) i where i is null or i !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ảnh không hợp lệ' using errcode = '22P02';
  end if;
  insert into public.quick_posts (body, phone, images, shots, seller, source)
    values (btrim(p_body), v_phone, coalesce(p_images, '{}'), coalesce(p_shots, '{}'), btrim(coalesce(p_seller, '')), coalesce(p_source, ''));
end $$;
