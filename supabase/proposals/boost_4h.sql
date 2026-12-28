-- Cho nổi: mỗi lượt 4 giờ (trước là 24 giờ), và chủ cửa hàng tắt sớm được. Vẫn mỗi ngày (giờ Macao) một lượt, tắt sớm không trả lại lượt.
-- Chạy sau merchant_pages.sql. Chỉ thay một hàm và thêm một hàm, không đụng bảng hay dữ liệu. Hoàn tác: boost_4h_rollback.sql.
begin;

create or replace function public.boost_store(p_store uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare s public.stores; v_day date := (now() at time zone 'Asia/Macau')::date;
begin
  select * into s from public.stores where id = p_store and owner_id = auth.uid() for update;
  if not found then raise exception 'Chỉ chủ cửa hàng được thực hiện' using errcode = '42501'; end if;
  if s.is_hidden or not s.is_verified then raise exception 'Cửa hàng chưa được xác minh' using errcode = 'CB012'; end if;
  -- Không có chỗ trên bản đồ thì không lấy mất lượt: cần ghim, hoặc đã tích "chỉ hiện theo khu".
  if not s.area_only and (s.latitude is null or s.store_type = 'Dịch vụ tại nhà') then raise exception 'Cửa hàng chưa có trên bản đồ' using errcode = 'CB014'; end if;
  if s.boost_day = v_day then raise exception 'Hôm nay đã dùng lượt cho nổi' using errcode = 'CB013'; end if;
  update public.stores set boost_until = now() + interval '4 hours', boost_day = v_day where id = p_store;
  return now() + interval '4 hours';
end $$;

create function public.unboost_store(p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.stores set boost_until = null where id = p_store and owner_id = auth.uid();
  if not found then raise exception 'Chỉ chủ cửa hàng được thực hiện' using errcode = '42501'; end if;
end $$;
revoke execute on function public.unboost_store(uuid) from public, anon, authenticated;
grant execute on function public.unboost_store(uuid) to authenticated;

commit;
