# Nhóm tương trợ (`#/nhom`, `#/nhom/:id`) — Đợt 3

Tính năng cộng đồng theo nhóm hỗ trợ lẫn nhau (nhậu & ăn uống, đi chơi, làm việc, bạn bè, ở ghép, khác), liên thông hai chiều với Bản đồ cá nhân (`#/ban-do-cua-toi`) và Chia tiền (`#/chia-tien`).

## Tệp chính
- Lõi: `js/core/nhom.js` (6 chủ đề, quy tắc kiểm tra dữ liệu, lọc, dữ liệu mẫu).
- Dịch vụ: `js/services/groups.js`, `js/services/live/groups.js`, `js/services/demo/groups.js`.
- Giao diện: `js/pages/nhom.js` (`groupsPage`, `groupDetailPage`), `css/social.css` (`.grp-*`).
- Đường dẫn: `js/main.js` (cờ `LIVE_READY.nhom`), tab `Nhóm` trong `js/pages/feed.js`, lối tắt trong `js/pages/functions.js`.
- Database đề xuất (chưa áp dụng): `supabase/proposals/groups.sql`, `groups_rollback.sql`, `groups_test.sql`.

## Cấu trúc bên trong nhóm
1. **Bài viết:** Đăng bài ngắn, ghim 1 thông báo đầu nhóm (trưởng/phó nhóm/admin), xóa, báo cáo, nhắn tin 1-1.
2. **Hẹn gặp (Kèo):** Tạo kèo có thời gian, số người tối đa, tùy chọn cắm ghim bản đồ; tham gia/rút, hủy kèo, nút **Chỉ đường**, **Lưu vào bản đồ tôi** và **Chia tiền** (`#/chia-tien?nguoi=<số người đi>`).
3. **Bản đồ nhóm:** Gom ghim chia sẻ cho nhóm (`group_pins`, bản sao tách biệt khỏi `personal_pins`) và điểm kèo hẹn; cho phép chia sẻ ghim từ Bản đồ cá nhân hoặc cắm ghim mới.

## Lưu ý triển khai
- Khi `groups.sql` chưa chạy trên máy chủ (hoặc ở chế độ Xem thử), `js/services/groups.js` tự chuyển sang bản chạy thử cục bộ kèm nhãn thông báo rõ ràng.
- Khi được duyệt triển khai: chạy `groups.sql` trên staging trước, kiểm tra trên Preview, rồi mới chạy Production và bật `LIVE_READY.nhom: true`.
