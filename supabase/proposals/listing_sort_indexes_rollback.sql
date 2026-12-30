-- Hoàn tác listing_sort_indexes.sql: bỏ ba chỉ mục. Không mất dữ liệu; sắp theo giá và theo lượt lưu lại đọc hết bảng như trước.
begin;
drop index if exists public.listings_price_up_idx, public.listings_price_down_idx, public.listings_saved_idx;
commit;
