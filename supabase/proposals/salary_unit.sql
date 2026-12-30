-- CHƯA ÁP DỤNG ở đâu. Sắp xếp và lọc lương ở Việc làm có tính tới đơn vị: 45 MOP mỗi giờ không còn đứng dưới 9.000 MOP mỗi tháng. Thử ở máy: bash supabase/tests/run_local.sh
-- Thêm cột public.listings.pay_month: lương của tin việc làm quy về MỘT THÁNG, database tự tính từ giá và ô "Lương tính theo" (category_data.payPer). Tin danh mục khác và tin không ghi lương: trống.
--
-- CÁCH QUY ĐỔI, CHỦ DỰ ÁN QUYẾT ĐỊNH. Đang lấy đúng số mặc định của trang Tính lương (js/pages/pay.js, js/core/pay.js): làm 8 giờ một ngày, 6 ngày một tuần, một tháng có 52/12 tuần.
--   giờ   × 208       (8 giờ × 26 ngày)
--   ngày  × 26        (6 ngày × 52/12 tuần)
--   tuần  × 52/12     (khoảng 4,33)
--   tháng × 1
--   tin việc làm cũ không ghi đơn vị: coi là lương tháng.
-- Đây chỉ là số để xếp thứ tự và lọc, không phải lương thật của ai: việc làm thêm vài giờ mỗi tuần mà trả 45 MOP mỗi giờ vẫn được xếp như 9.360 MOP mỗi tháng. Trang tin vẫn hiện đúng số người đăng ghi.
-- Đổi các hệ số thì sửa ở BA nơi cho khớp: biểu thức dưới đây, PAY_MONTH trong js/core/pay.js, và payMonth trong tests/trinh-duyet/may-chu-gia.mjs. Cột tự tính nên đổi hệ số là phải bỏ cột rồi thêm lại.
--
-- Cũng thay hàm private.fits_search (bản ở saved_searches.sql): tìm kiếm đã lưu có "payMonth" thì so khoảng lương với cột mới, để chuông báo tin khớp với danh sách người dùng thấy. Tìm kiếm lưu từ trước không có khóa này nên vẫn so như cũ.
-- Thêm cột kiểu này Postgres phải viết lại cả bảng listings và khóa bảng trong lúc đó; bảng nhỏ nên chỉ mất chốc lát, nhưng nên chạy lúc vắng. Không sửa, không xóa dữ liệu cũ; ngày đăng, hạn tin, ngày sửa không đổi.
-- Chưa thêm chỉ mục: cùng lý do với mục 9-2 trong docs/KNOWN_ISSUES.md (chỉ cần khi có nhiều nghìn tin).
-- Sau khi chạy trên Production mới đổi luongThang trong LIVE_READY (js/core/config.js) thành true. Hoàn tác: salary_unit_rollback.sql, nhớ tắt luongThang TRƯỚC khi hoàn tác.
begin;

alter table public.listings
  add column pay_month numeric generated always as (
    case when category_id <> 'viec-lam' or price is null then null
      else round(price * case category_data ->> 'payPer' when 'giờ' then 208 when 'ngày' then 26 when 'tuần' then 52.0 / 12 else 1 end, 2) end) stored;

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

commit;
