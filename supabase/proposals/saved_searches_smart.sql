-- CHƯA ÁP DỤNG ở đâu. Mở rộng chuông tìm kiếm đã lưu (private.fits_search) hiểu từ đồng nghĩa đa ngôn ngữ Việt – Anh – Trung.
-- Chạy sau salary_unit.sql (và saved_searches.sql). Hoàn tác: saved_searches_smart_rollback.sql.
-- Quy tắc an toàn: không gộp hai từ có dấu khác nghĩa (ví dụ 'pho' không khớp 'phong').
begin;

create or replace function private.search_synonyms(p_word text) returns text[]
language sql immutable parallel safe set search_path = '' as $$
  select case lower(btrim(coalesce(p_word, '')))
    when 'waiter' then array['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员']
    when 'waitress' then array['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员']
    when 'server' then array['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员']
    when '服務員' then array['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员']
    when '服务员' then array['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员']
    when 'chef' then array['phu bep', 'dau bep', 'chef', 'cook', 'kitchen', '廚師', '厨师']
    when 'cook' then array['phu bep', 'dau bep', 'chef', 'cook', 'kitchen', '廚師', '厨师']
    when 'kitchen' then array['phu bep', 'dau bep', 'chef', 'cook', 'kitchen', '廚師', '厨师']
    when '廚師' then array['phu bep', 'dau bep', 'chef', 'cook', 'kitchen', '廚師', '厨师']
    when '厨师' then array['phu bep', 'dau bep', 'chef', 'cook', 'kitchen', '廚師', '厨师']
    when 'cleaner' then array['giup viec', 'tap vu', 'cleaner', 'housekeeping', '清潔', '清洁']
    when 'housekeeping' then array['giup viec', 'tap vu', 'cleaner', 'housekeeping', '清潔', '清洁']
    when '清潔' then array['giup viec', 'tap vu', 'cleaner', 'housekeeping', '清潔', '清洁']
    when '清洁' then array['giup viec', 'tap vu', 'cleaner', 'housekeeping', '清潔', '清洁']
    when 'nail' then array['lam mong', 'nail', 'noi mi', 'manicure', '美甲']
    when 'manicure' then array['lam mong', 'nail', 'noi mi', 'manicure', '美甲']
    when '美甲' then array['lam mong', 'nail', 'noi mi', 'manicure', '美甲']
    when 'room' then array['phong tro', 'nha tro', 'o ghep', 'room', 'rent', '租房']
    when 'rent' then array['phong tro', 'nha tro', 'o ghep', 'room', 'rent', '租房']
    when '租房' then array['phong tro', 'nha tro', 'o ghep', 'room', 'rent', '租房']
    when 'iphone' then array['dien thoai', 'iphone', 'smartphone', '手機', '手机']
    when 'smartphone' then array['dien thoai', 'iphone', 'smartphone', '手機', '手机']
    when '手機' then array['dien thoai', 'iphone', 'smartphone', '手機', '手机']
    when '手机' then array['dien thoai', 'iphone', 'smartphone', '手機', '手机']
    when 'laptop' then array['may tinh', 'laptop', 'macbook', '電腦', '电脑']
    when 'macbook' then array['may tinh', 'laptop', 'macbook', '電腦', '电脑']
    when '電腦' then array['may tinh', 'laptop', 'macbook', '電腦', '电脑']
    when '电脑' then array['may tinh', 'laptop', 'macbook', '電腦', '电脑']
    when 'secondhand' then array['thanh ly', 'pass', 'do cu', 'secondhand', '二手']
    when '二手' then array['thanh ly', 'pass', 'do cu', 'secondhand', '二手']
    when 'pass' then array['thanh ly', 'pass', 'do cu', 'secondhand', '二手']
    when 'taipa' then array['taipa', 'dang tu', '氹仔']
    when '氹仔' then array['taipa', 'dang tu', '氹仔']
    when 'cotai' then array['cotai', 'lo dang', '路氹']
    when '路氹' then array['cotai', 'lo dang', '路氹']
    when 'coloane' then array['coloane', 'lo hoan', '路環']
    when '路環' then array['coloane', 'lo hoan', '路環']
    else '{}'::text[]
  end
$$;

revoke execute on function private.search_synonyms(text) from public, anon, authenticated;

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
      or exists (select 1 from jsonb_each(coalesce(x -> 'data', '{}')) o where o.value ? (d ->> o.key))
      or exists (select 1 from unnest(private.search_synonyms(x ->> 'w')) alt
        where case when position(' ' in alt) > 0 then position(' ' || alt || ' ' in ' ' || l.search_text || ' ') > 0 else private.has_word(l.search_text, alt) end)) then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $$;

commit;
