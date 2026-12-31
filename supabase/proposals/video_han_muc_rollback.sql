-- Hoàn tác video_han_muc.sql: trả lại hàm giữ chỗ của video.sql. Không mất dữ liệu.
begin;
create or replace function public.video_reserve(p_owner uuid, p_mime text, p_size int, p_seconds int, p_store text default 'sb') returns table (id uuid, key text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_id uuid := gen_random_uuid(); v_key text;
begin
  if p_owner is null or p_mime is null or p_mime not in ('video/mp4', 'video/webm', 'video/quicktime')
    or p_size is null or p_size not between 1 and 20971520 or p_seconds is null or p_seconds not between 1 and 60
    or p_store is null or p_store not in ('sb', 'r2') then
    raise exception 'Video không hợp lệ' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('video:reserve', 0));
  -- Kho Supabase gói miễn phí có khoảng 1 GB cho cả ảnh và chat: video được 600 MB, mỗi người 100 MB.
  -- Đường dẫn tải của Supabase không khóa dung lượng, nên tệp chưa xác nhận tính đủ 20 MB.
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.store = p_store)
    + p_size > (case p_store when 'r2' then 9663676416 else 629145600 end) then raise exception 'Kho video đã đầy' using errcode = 'VD001'; end if;
  if (select count(*) from public.videos v where v.owner_id = p_owner and v.created_at > now() - interval '1 day') >= 20 then raise exception 'Gửi quá nhiều' using errcode = 'PT429'; end if;
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.owner_id = p_owner and v.store = p_store)
    + p_size > (case p_store when 'r2' then 209715200 else 104857600 end) then raise exception 'Hết chỗ video của bạn' using errcode = 'VD002'; end if;
  v_key := v_id || case p_mime when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' else '.mov' end;
  insert into public.videos (id, owner_id, key, mime, size, seconds, store) values (v_id, p_owner, v_key, p_mime, p_size, p_seconds, p_store);
  return query select v_id, v_key;
end $$;
commit;
