-- Sửa hai lỗi hạn mức video (video.sql, đã chạy trên staging). Chạy sau video.sql; chỉ thay một hàm, không đụng bảng hay dữ liệu.
-- 1. Mỗi lần thử tải lại giữ thêm 20 MB: hỏng năm lần là khóa 3 giờ. 2. Dọn dòng bỏ dở làm lượt 20 video một ngày đếm lại từ đầu.
-- Kèm theo: triển khai lại hàm "video" (bỏ tệp của lần tải chưa kịp báo xong trước khi ký đường dẫn mới).
-- Hoàn tác: video_han_muc_rollback.sql (chạy trước video_rollback.sql). Kiểm thử: video_han_muc_test.sql.
-- ĐÃ áp dụng trên STAGING ngày 30/12/2026 (v17_video_han_muc). CHƯA áp dụng trên Production.
begin;
create or replace function public.video_reserve(p_owner uuid, p_mime text, p_size int, p_seconds int, p_store text default 'sb') returns table (id uuid, key text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_id uuid := gen_random_uuid(); v_key text; v_hits int;
begin
  if p_owner is null or p_mime is null or p_mime not in ('video/mp4', 'video/webm', 'video/quicktime')
    or p_size is null or p_size not between 1 and 20971520 or p_seconds is null or p_seconds not between 1 and 60
    or p_store is null or p_store not in ('sb', 'r2') then
    raise exception 'Video không hợp lệ' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('video:reserve', 0));
  -- Gửi lại đúng tệp lần trước chưa xong: trả lại chỗ đã giữ, không giữ thêm, không tính thêm lượt.
  -- Đường dẫn tải mới còn 2 giờ, nên tính lại mốc chờ dọn từ bây giờ.
  return query update public.videos v set created_at = now() where v.id = (select w.id from public.videos w
      where w.owner_id = p_owner and not w.ready and w.listing_id is null and w.post_id is null
        and w.store = p_store and w.mime = p_mime and w.size = p_size and w.seconds = p_seconds order by w.created_at desc limit 1)
    returning v.id, v.key;
  if found then return; end if;
  -- Kho Supabase gói miễn phí có khoảng 1 GB cho cả ảnh và chat: video được 600 MB, mỗi người 100 MB.
  -- Đường dẫn tải của Supabase không khóa dung lượng, nên tệp chưa xác nhận tính đủ 20 MB.
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.store = p_store)
    + p_size > (case p_store when 'r2' then 9663676416 else 629145600 end) then raise exception 'Kho video đã đầy' using errcode = 'VD001'; end if;
  if (select count(*) from public.videos v where v.owner_id = p_owner and v.created_at > now() - interval '1 day') >= 20 then raise exception 'Gửi quá nhiều' using errcode = 'PT429'; end if;
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.owner_id = p_owner and v.store = p_store)
    + p_size > (case p_store when 'r2' then 209715200 else 104857600 end) then raise exception 'Hết chỗ video của bạn' using errcode = 'VD002'; end if;
  -- Lượt trong ngày đếm riêng: dọn dòng bỏ dở không trả lại lượt. Bị từ chối ở trên hay ở đây thì không mất lượt.
  insert into private.throttle as x (key, hits, resets_at) values ('video-day:' || p_owner, 1, now() + interval '1 day')
    on conflict (key) do update set hits = case when x.resets_at <= now() then 1 else x.hits + 1 end, resets_at = case when x.resets_at <= now() then excluded.resets_at else x.resets_at end
    returning hits into v_hits;
  if v_hits > 20 then raise exception 'Gửi quá nhiều' using errcode = 'PT429'; end if;
  v_key := v_id || case p_mime when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' else '.mov' end;
  insert into public.videos (id, owner_id, key, mime, size, seconds, store) values (v_id, p_owner, v_key, p_mime, p_size, p_seconds, p_store);
  return query select v_id, v_key;
end $$;
commit;
