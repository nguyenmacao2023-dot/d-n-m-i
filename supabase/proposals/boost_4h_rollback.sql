-- Hoàn tác boost_4h.sql: mỗi lượt lại là 24 giờ, bỏ nút tắt.
begin;
drop function public.unboost_store(uuid);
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
  update public.stores set boost_until = now() + interval '24 hours', boost_day = v_day where id = p_store;
  return now() + interval '24 hours';
end $$;
commit;
