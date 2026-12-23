# Khám phá Macao

Khu bốn thẻ trên trang chủ, giữa banner cộng đồng và banner Đăng tin miễn phí. Không đổi database, không khóa API, không dịch vụ trả phí.

| Mục | Đường dẫn | Mã | Dữ liệu |
|---|---|---|---|
| Trang tổng hợp | `#/kham-pha-macao` | `js/pages/discover.js`, `js/ui/discover.js` | |
| Xe buýt | `#/xe-buyt`, `/tuyen/:id`, `/tram/:id` | `js/pages/bus.js`, `js/services/bus.js` | `assets/data/bus.json`, `js/data/bus-text.js` |
| Địa điểm | `#/dia-diem`, `/:id` | `js/pages/places.js` | `js/data/places.js`, `assets/photos/macao` |
| Góc ảnh | `#/goc-anh` | `js/pages/snaps.js` | Bài cộng đồng có ảnh, đọc như trang Khám phá |
| Pháp luật | `#/phap-luat`, `/:id` | `js/pages/law.js` | `js/data/law.js` và tin gov.mo |

Mã và dữ liệu từng mục chỉ tải khi mở mục đó. Trang chủ chỉ hỏi `api/news` khi khu này sắp vào màn hình.

## Xe buýt

- **Chưa có giờ xe đến thật.** DSAT có trang xem giờ xe đến nhưng không công bố API cho ứng dụng bên ngoài. Theo quy định dữ liệu mở của DSAT (29/11/2023), dữ liệu GPS xe buýt thuộc loại phải nộp đơn, cần tổ chức có điểm phục vụ ở Macao, máy chủ ở Macao và cam kết bảo mật. Ứng dụng không đọc lén trang đó, chỉ mở liên kết chính thức. Liên hệ DSAT: info@dsat.gov.mo, 8866 6363.
- Tuyến, trạm, giờ theo lịch: [OneDirect Open Data](https://github.com/OneDirect-Macau/Macau-Public-Transport-Data) (Apache-2.0, bên thứ ba), bản ghi trong `bus.json`. Chưa đối chiếu từng tuyến với DSAT.
- Cập nhật: tải bộ dữ liệu mới rồi chạy `node tools/xe-buyt.mjs <thư mục>`, sau đó `node --test tests/kham-pha-macao.test.mjs`. Quá 60 ngày chưa cập nhật thì trang tự cảnh báo.
- Thay đổi lớn đã có thông báo của DSAT mà bộ dữ liệu chưa kịp sửa: ghi vào `CHANGES` trong `js/data/bus-text.js`, kèm ngày và liên kết.

## Tin gov.mo (`api/news.mjs`)

Đọc danh sách tin 120 ngày của CPSP, DSAL, DSI, PJ, DSAT; chỉ lấy tiêu đề, ngày, cơ quan, liên kết. Vercel giữ bản trả lời 15 phút. Tiêu đề giữ nguyên tiếng Trung, không tự dịch. Thẻ hiện "Tin mới" khi có tin xe buýt trong 2 ngày hoặc tin chính sách trong 7 ngày; tin cảnh báo lừa đảo không tính. Trang gov.mo đổi cấu trúc thì khung tin báo lỗi, các phần khác vẫn chạy.

## Pháp luật

Mỗi bài trong `js/data/law.js` phải có nguồn chính thức, ngày hiệu lực và ngày kiểm tra (`checked`). Đọc lại nguồn rồi mới đổi `checked`. Trạng thái "sắp áp dụng", "đang áp dụng" tự tính từ ngày. Đây là bản tóm tắt, không phải bản dịch chính thức.

## Địa điểm và ảnh

- Tọa độ từ OpenStreetMap (ODbL), đối chiếu trang Cục Du lịch (MGTO). Giờ, giá vé, địa chỉ từ MGTO hoặc trang chính thức; không có nguồn thì để trống và trang nói rõ. Lời mô tả tự viết.
- Ảnh từ Wikimedia Commons. Thêm ảnh: `assets/photos/macao/<id>.webp` (880×550) và `<id>-nho.webp` (360×300), khai tác giả và giấy phép trong `PHOTOS`, ghi vào `assets/photos/CREDITS.md`.

## Góc ảnh

Lấy 100 bài cộng đồng mới nhất, giữ bài có ảnh. Điểm quan tâm: thích 1, bình luận 2. Chỉ ghi "Đang thịnh hành" khi có ít nhất 5 bài trong 7 ngày đạt từ 5 điểm. Bài viết không có trường khu vực, nên lọc khu vực dựa vào tên nơi được nhắc trong bài. Muốn chọn khu vực khi đăng thì phải thêm cột vào `posts`.

## Trước khi phát hành thương mại

Điều khoản của gov.mo và MGTO chỉ cho dùng lại nội dung khi phi thương mại. Nếu ứng dụng có thu tiền, cần xin phép bằng văn bản (gov.mo: Cục Hành chính và Công vụ SAFP).
