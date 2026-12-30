-- Hoàn tác salary_unit.sql: trả lại hàm private.fits_search ở saved_searches.sql rồi bỏ cột pay_month.
-- Tắt luongThang trong LIVE_READY (js/core/config.js) và đưa bản web đó lên TRƯỚC khi chạy, nếu không trang Việc làm xếp theo lương sẽ báo lỗi vì hỏi cột đã mất.
-- Tìm kiếm đã lưu có "payMonth" vẫn nằm đó; hàm cũ bỏ qua khóa này và so với số người đăng ghi, như trước.
begin;
create or replace function private.fits_search(l public.listings, r jsonb) returns boolean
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
alter table public.listings drop column pay_month;
commit;
