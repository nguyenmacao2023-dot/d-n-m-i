-- Chỉ mục cho ba kiểu sắp xếp tin ở js/services/live/marketplace.js (SORT), mục 9-2 của AUDIT_REPORT. CHƯA áp dụng ở đâu.
-- Hoàn tác: listing_sort_indexes_rollback.sql. Kiểm thử: listing_sort_indexes_test.sql.
-- Chỉ THÊM ba chỉ mục; không đổi bảng, hàm hay quyền, bản web không phải đổi gì. Chưa có thì Postgres đọc hết tin đang hiện rồi mới xếp.
-- Thứ tự cột phải đúng y như câu hỏi của trang:
--   Giá tăng dần:  order=price_group.asc,price.asc,published_at.desc,id
--   Giá giảm dần:  order=price_group.asc,price.desc,published_at.desc,id
--   Nhiều lượt lưu: order=favorite_count.desc,published_at.desc,id
-- Điều kiện giống listings_new_idx: trang luôn hỏi status=eq.published và is_hidden=eq.false.
-- Tạo chỉ mục khóa việc ghi vào bảng tin trong lúc tạo (vài nghìn tin thì dưới một giây). Bảng lớn hơn nhiều thì chạy từng câu
-- ngoài giao dịch với "create index concurrently".
-- Đo trên Postgres 16 tạm với 6.000 tin gieo (bài thử làm lại đúng việc này), vai trò anon, câu "nhiều lượt lưu", 24 tin đầu:
--   trước: Limit -> Sort (top-N heapsort) -> Bitmap Heap Scan on listings (5.270 dòng) -> Bitmap Index Scan on listings_new_idx; khoảng 4 ms
--   sau:   Limit -> Index Scan using listings_saved_idx on listings (24 dòng); khoảng 0,1 ms
-- Hai câu theo giá cũng vậy (listings_price_up_idx, listings_price_down_idx), kể cả khi lọc thêm danh mục, loại tiền, khoảng giá.
-- Chưa đo trên staging: ở đó chạy lại bằng "explain analyze" như dòng 7 trong bảng của docs/KNOWN_ISSUES.md.
-- Không giúp được: trang còn xin tổng số tin (Prefer: count=exact), phần đếm đó vẫn đọc hết các tin khớp; và khi có chữ tìm kiếm.
-- Cái giá: mỗi lượt lưu tin (favorite_count đổi) phải ghi thêm vào chỉ mục thứ ba.
begin;
create index if not exists listings_price_up_idx on public.listings (price_group, price, published_at desc, id) where status = 'published' and not is_hidden;
create index if not exists listings_price_down_idx on public.listings (price_group, price desc, published_at desc, id) where status = 'published' and not is_hidden;
create index if not exists listings_saved_idx on public.listings (favorite_count desc, published_at desc, id) where status = 'published' and not is_hidden;
commit;
