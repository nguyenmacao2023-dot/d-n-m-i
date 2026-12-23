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

## Phần backend đề xuất, CHƯA áp dụng ở đâu

Preview và Production dùng chung dự án Supabase CHỢ MACAO (`js/core/config.js`), nên phải có dự án staging riêng trước.

### Đợt 1, đã soạn và thử trên Postgres tạm: cộng đồng đề xuất địa điểm

`supabase/proposals/places.sql`, hoàn tác bằng `places_rollback.sql`, thử bằng `bash supabase/proposals/run_local.sh`. Thư mục này tách khỏi `migrations` để không bị chạy nhầm.

- Thêm bảng `places` và bốn hàm. Thay ba hàm báo cáo đang chạy (`check_report`, `moderate_content`, `admin_reports`), mỗi hàm thêm một dòng. Nếu ba hàm này được sửa sau ngày 24/12/2026 thì phải cập nhật lại đề xuất trước khi chạy.
- Thành viên đăng nhập mới gửi được, tối đa 5 lần một ngày và 5 đề xuất đang chờ. Không ai ghi thẳng vào bảng.
- Chỉ quản trị viên duyệt, với hai mức: "Cộng đồng đề xuất, chưa xác minh" và "Đã kiểm tra thông tin". "Chủ đã xác minh" vẫn chỉ có ở cửa hàng.
- API công khai không trả về người đề xuất và lý do từ chối.
- Không nhận nhà trọ và không có ô số điện thoại, để không ai ghim chỗ ở hay số của người khác.
- Chủ quán muốn tự quản lý thì đi theo luồng xin làm thương gia có sẵn, rồi quản trị viên ẩn địa điểm trùng.
- Hoàn tác sẽ xóa các đề xuất đã nhận.

### Đợt sau, chưa soạn

- Phòng trọ: giá, tiền cọc, tiện nghi, tình trạng; vị trí chỉ tới khu vực.
- Bằng chứng xác minh trong kho riêng tư, chỉ người gửi và quản trị viên đọc.
- Lịch sử thay đổi của cửa hàng.

### Staging

Tổ chức đang ở gói Free, chỉ có hai dự án được chạy cùng lúc, và đã dùng đủ hai: CHỢ MACAO và một ứng dụng khác không thuộc dự án này. Không dùng ứng dụng kia làm staging.
