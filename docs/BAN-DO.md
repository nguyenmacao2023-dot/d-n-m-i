# Bản đồ người Việt

Trang `#/ban-do`, chi tiết `#/ban-do/:id`, lối vào là banner trên trang chủ (`mapPromo` trong `js/pages/home.js`). Hiện **chỉ đọc dữ liệu**, không thêm bảng, hàm hay quyền nào trong database.

| Tệp | Việc |
|---|---|
| `js/pages/vn-map.js` | Trang bản đồ kèm danh sách, trang chi tiết |
| `js/services/vn-map.js` | Gom dữ liệu, lọc, tìm, gộp ghim, nhãn trạng thái |
| `js/ui/map-view.js` | Nơi duy nhất chạm vào Leaflet và ảnh nền bản đồ |
| `js/data/map-demo.js` | Địa điểm mẫu, chỉ hiện ở localhost, bản Preview và chế độ Xem thử |
| `css/map.css`, `assets/brand/banner-map.svg` | Giao diện |
| `tests/ban-do.test.mjs` | Kiểm thử, không gọi mạng |

## Dữ liệu

- **Cửa hàng**: bảng `stores` qua `listStores` có sẵn. Chủ mở cửa hàng và ghim vị trí là lên bản đồ.
- **Địa điểm cộng đồng**: cơ quan giấy tờ, lao động và bệnh viện trong `js/data/gov-places.js`.
- **Nhà trọ**: tin Tìm trọ chỉ có khu vực, không có tọa độ, nên chưa có ghim. Trang dẫn người xem sang mục Tìm trọ.

Nhãn không gộp chung: `owner` (cột `is_verified`, quản trị viên đã kiểm tra đúng chủ), `checked` (đã đối chiếu nguồn chính thức), `listed` (chủ tự khai), `community` (cộng đồng đề xuất, chưa có dữ liệu), `demo`.

## Vì sao chọn Leaflet

| | Leaflet + OpenStreetMap | MapLibre | Google Maps |
|---|---|---|---|
| Tải thêm (nén) | khoảng 43 KB | khoảng 270 KB, chưa kể phần worker | tải từ máy chủ Google |
| Khóa API | không | tùy nơi cấp bản đồ | có, phải giới hạn theo tên miền |
| Chi phí | không mất phí, không cam kết luôn chạy | tùy nơi cấp bản đồ | miễn phí 10.000 lượt mở mỗi tháng, sau đó 7 USD mỗi 1.000 lượt (đọc 24/12/2026) |
| Hợp với dự án | có, OpenStreetMap đã dùng sẵn | cần WebGL | phải nới CSP cho mã của Google |

Chỉ đường vẫn mở Google Maps bằng liên kết như các trang khác, không cần khóa. Khi đông người dùng, nên chuyển ảnh nền sang nhà cung cấp có cam kết dịch vụ: đổi `TILES` và `img-src` trong `index.html`.

## Phần backend đề xuất, CHƯA làm

Preview và Production dùng chung dự án Supabase (`js/core/config.js`), nên phải có dự án staging riêng trước.

- Dùng lại `stores`, `reports`, luồng xin làm thương gia và `is_verified`. Không tạo bảng cửa hàng thứ hai.
- `place_suggestions`: cộng đồng đề xuất địa điểm. Người gửi chỉ đọc đề xuất của mình, quản trị viên duyệt, có giới hạn số lần gửi.
- `store_claims`: xin nhận quyền quản lý. Bằng chứng nằm trong bucket riêng tư, chỉ người gửi và quản trị viên đọc.
- `rooms`: giá, tiền cọc, tiện nghi, tình trạng, `updated_at`. Tọa độ làm tròn tới khu vực để không lộ chỗ ở.
- `store_changes`: lịch sử, ghi bằng trigger, không ai sửa được.
- Quay lui: chỉ thêm bảng mới nên gỡ bằng cách xóa bảng mới, không đụng bảng cũ.
