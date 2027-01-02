-- Hoàn tác saved_searches_smart.sql: trả lại hàm private.fits_search đúng như bản salary_unit.sql và xóa private.search_synonyms.
begin;

create or replace function private.fits_search(l public.listings, r jsonb) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb := l.category_data; s public.stores; x jsonb; v text;
  v_price numeric := case when r ? 'payMonth' and l.category_id = 'viec-lam' then l.pay_month else l.price end; -- khoảng lương so theo tháng khi ứng dụng yêu cầu
begin
  if r ? 'cats' and not r -> 'cats' ? l.category_id then return false; end if;
  if r ? 'area' and l.area is distinct from r ->> 'area' then return false; end if;
  if r ? 'currency' and l.currency::text is distinct from r ->> 'currency' then return false; end if;
  if r ? 'min' and (v_price is null or v_price < (r ->> 'min')::numeric) then return false; end if;
  if r ? 'max' and (v_price is null or v_price > (r ->> 'max')::numeric) then return false; end if;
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

drop function if exists private.search_synonyms(text);

commit;
