# Hai bản đồ: Bản đồ Macao và Bản đồ người Việt

Một bộ máy, một nguồn dữ liệu, hai điều kiện hiển thị. `#/ban-do` là Bản đồ người Việt, `#/ban-do-macao` là Bản đồ Macao, trang chi tiết chung là `#/ban-do/:id` (`?tu=macao` khi mở từ Bản đồ Macao). Trang bản đồ chỉ đọc dữ liệu. Đề xuất địa điểm ở `#/de-xuat-dia-diem`, duyệt ở Quản trị → Địa điểm; hai phần này tự ẩn khi database chưa có bảng `places`.

| Tệp | Việc |
|---|---|
| `js/pages/vn-map.js` | Trang của cả hai bản đồ kèm danh sách, trang chi tiết |
| `js/services/vn-map.js` | Gom dữ liệu, **quy tắc hiển thị** (`allPlaces`, `isMappable`, `servesVietnamese`), lọc, tìm, gộp ghim |
| `js/pages/suggest-place.js`, `js/services/places.js` | Gửi, theo dõi và duyệt đề xuất |
| `js/ui/map-view.js` | Nơi duy nhất chạm vào Leaflet và ảnh nền bản đồ |
| `js/data/map-demo.js` | Địa điểm mẫu, chỉ hiện ở localhost, bản Preview và chế độ Xem thử |
| `css/map.css`, `assets/brand/banner-map.svg` | Giao diện |
| `tests/ban-do.test.mjs`, `tests/trinh-duyet/kich-ban/10-ban-do.mjs` | Kiểm thử, không gọi mạng |

## Ai được hiện ở đâu

| Nguồn | Bản đồ Macao | Bản đồ người Việt |
|---|---|---|
| Cửa hàng (`stores`) đã xác minh, không ẩn | Có | Chỉ loại "Nhà hàng Việt Nam"; loại khác đang chờ xác định |
| Cửa hàng chưa xác minh, đang ẩn, hoặc "Dịch vụ tại nhà" | Không | Không |
| Đề xuất (`places`) đã duyệt | Chỉ khi "Đã kiểm tra thông tin" | Có |
| Đề xuất chờ duyệt, bị từ chối, đang ẩn | Không (RLS chặn) | Không (RLS chặn) |
| Cơ quan, bệnh viện (`gov-places.js`) | Mọi nơi có tọa độ | 11 nơi về giấy tờ, lao động, bệnh viện, kèm hàng mở nhanh |
| Điểm tham quan (`places.js`) | Có | Không |
| Tin đăng, tin trọ (`listings`) | Không bao giờ | Không bao giờ |

- Tiêu chí của Bản đồ người Việt: bán món ăn hoặc hàng Việt, hay phục vụ người Việt, hoặc có hỗ trợ tiếng Việt. Không xét quốc tịch của chủ. Database chưa có chỗ ghi tiêu chí, nên không đoán theo tên quán hay loại hình; Bản đồ người Việt ghi rõ số cửa hàng đang chờ xác định và dẫn sang Bản đồ Macao.
- Cùng tên và cách nhau dưới 80 m: chỉ hiện cửa hàng của chủ, bỏ bản cộng đồng đề xuất.
- Trang đang mở đọc lại mỗi phút và khi người xem quay lại tab, nên nơi vừa bị ẩn hoặc xóa sẽ mất ở cả hai bản đồ. Mở thẳng `#/ban-do/:id` cũng theo đúng các điều kiện trên.
- Đây là điều kiện ở giao diện. Bảng `stores` vẫn cho đọc công khai cửa hàng chưa xác minh (trang cửa hàng cần), nên API không phải là nơi chặn.
- Đổi địa chỉ, ghim hoặc loại hình chưa làm mất dấu xác minh; chỉ đổi tên mới mất. Muốn sửa phải đổi database.

Nhãn không gộp chung: `owner` (cột `is_verified`, quản trị viên đã kiểm tra đúng chủ), `checked` (đã đối chiếu nguồn chính thức), `community` (cộng đồng đề xuất, chưa kiểm tra), `demo`.

## Vị trí của tin trọ

Người đăng chọn một trong ba mức ở ô Địa điểm; mặc định là chỉ khu vực.

- **Chỉ khu vực**: không gửi tọa độ hay liên kết nào.
- **Gần đúng**: `nearby()` trong `js/services/rules.js` đưa điểm về lưới cố định 0,003 độ (lệch tối đa khoảng 230 m) **ngay trong form**, trước khi ghi nháp và trước khi gửi. `category_data.place` chỉ có tọa độ đã làm tròn và `near: true`; điểm thật không tới máy chủ. Không nhận liên kết rút gọn, vì liên kết trỏ đúng nhà.
- **Chính xác**: như trước.

Tin trọ cũ giữ nguyên ghim cũ tới khi chủ tự đổi. Ô tên địa điểm là chữ tự gõ: ai ghi số nhà vào đó thì người xem vẫn đọc được, form có nhắc. Tọa độ làm tròn không che được nếu ảnh hay mô tả nói rõ địa chỉ.

## Bộ lọc

Loại (`loai`), khu vực (`khu`), từ khóa (`q`), nơi đang chọn (`chon`) và số trang (`xem`) nằm trên địa chỉ, nên xem chi tiết rồi quay lại vẫn đúng chỗ. Địa điểm cộng đồng được giữ một phút trong máy; vừa ghi gì thì đọc lại ngay.

## Vì sao chọn Leaflet

| | Leaflet + OpenStreetMap | MapLibre | Google Maps |
|---|---|---|---|
| Tải thêm (nén) | khoảng 43 KB | khoảng 270 KB, chưa kể phần worker | tải từ máy chủ Google |
| Khóa API | không | tùy nơi cấp bản đồ | có, phải giới hạn theo tên miền |
| Chi phí | không mất phí, không cam kết luôn chạy | tùy nơi cấp bản đồ | miễn phí 10.000 lượt mở mỗi tháng, sau đó 7 USD mỗi 1.000 lượt (đọc 24/12/2026) |
| Hợp với dự án | có, OpenStreetMap đã dùng sẵn | cần WebGL | phải nới CSP cho mã của Google |

Chỉ đường vẫn mở Google Maps bằng liên kết như các trang khác, không cần khóa. Khi đông người dùng, nên chuyển ảnh nền sang nhà cung cấp có cam kết dịch vụ: đổi `TILES` và `img-src` trong `index.html`.

## Phần backend, đã áp dụng vào CHỢ MACAO và staging ngày 24/12/2026

### Đợt 1: cộng đồng đề xuất địa điểm

`supabase/migrations/20261224030000_v17_places.sql`, hoàn tác bằng tệp cùng tên trong `supabase/rollback`, thử bằng `bash supabase/tests/run_local.sh`.

- Thêm bảng `places` và bốn hàm. Thay ba hàm báo cáo đang chạy (`check_report`, `moderate_content`, `admin_reports`), mỗi hàm thêm một dòng. Nếu ba hàm này được sửa sau ngày 24/12/2026 thì phải cập nhật bản hoàn tác trước khi chạy.
- Thành viên đăng nhập mới gửi được, tối đa 5 lần một ngày và 5 đề xuất đang chờ. Không ai ghi thẳng vào bảng.
- Chỉ quản trị viên duyệt, với hai mức: "Cộng đồng đề xuất, chưa xác minh" và "Đã kiểm tra thông tin". "Chủ đã xác minh" vẫn chỉ có ở cửa hàng.
- API công khai không trả về người đề xuất và lý do từ chối.
- Không nhận nhà trọ và không có ô số điện thoại, để không ai ghim chỗ ở hay số của người khác.
- Chủ quán muốn tự quản lý thì đi theo luồng xin làm thương gia có sẵn, rồi quản trị viên ẩn địa điểm trùng.
- Hoàn tác sẽ xóa các đề xuất đã nhận.

### Đợt sau, chưa soạn

- Dấu hiển thị cho từng bản đồ và lý do phục vụ cộng đồng Việt, do quản trị viên đặt; đổi địa chỉ hoặc ghim thì duyệt lại; nhật ký duyệt.
- Người bán lưu động: tự bật "Đang bán ở đây" có hạn giờ.
- Bằng chứng xác minh trong kho riêng tư, chỉ người gửi và quản trị viên đọc.
- Lịch sử thay đổi của cửa hàng.

### Staging

- Dự án Supabase CHỢ MACAO STAGING (`orxwmpcytgmdqzpwbwqy`), tạo ngày 24/12/2026, gói Free. Cấu trúc và quyền đã so khớp với CHỢ MACAO trước khi thêm `places.sql`. Không chép dữ liệu thật sang.
- Chọn database: `HOSTS` trong `js/core/config.js` là danh sách tên máy so khớp nguyên văn. `d-n-m-i-tau.vercel.app` dùng dự án thật; localhost và `d-n-m-i-git-preview-ui-nguyenmacao.vercel.app` dùng staging. Địa chỉ khác, kể cả địa chỉ có mã ngẫu nhiên của từng lần triển khai, không nối database nào.
- Lớp thứ hai: `js/boot.js` thêm CSP để trình duyệt chặn mọi yêu cầu tới dự án thật khi không ở website chính thức. Thêm tên miền chính thức thì sửa cả hai chỗ. Hàm `api/page.mjs` chọn theo `VERCEL_ENV`; thiếu biến này thì không đọc database.
- Đây là lớp chống nhầm lẫn, không phải lớp bảo mật: khóa publishable là công khai, quyền thật do RLS trong database quyết định.
- Tài khoản ở staging tách riêng với chợ thật. Đăng nhập Google và thông báo đẩy chưa bật ở staging.
- Edge Function `account` ở staging chạy mã trong repo, ghim theo commit 3128ca0. Sửa hàm này thì phải triển khai lại.
- Để có staging, dự án "nguyenmacao2023-dot's Project" đã được tạm dừng; mở lại trong Supabase Dashboard trong vòng 1 năm. Gói Free chỉ chạy được hai dự án cùng lúc.

### Lần thay đổi database sau

1. Chạy trên staging và thử trên bản Preview.
2. Chủ dự án duyệt riêng việc chạy trên CHỢ MACAO.
3. Chạy SQL trước, rồi mới gộp nhánh vào `main`.
