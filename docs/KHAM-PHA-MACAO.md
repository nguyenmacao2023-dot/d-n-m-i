# Khám phá Macao

Khu bốn thẻ trên trang chủ, giữa banner cộng đồng và banner Đăng tin miễn phí. Không đổi database, không khóa API, không dịch vụ trả phí.

| Mục | Đường dẫn | Mã | Dữ liệu |
|---|---|---|---|
| Trang tổng hợp | `#/kham-pha-macao` | `js/pages/discover.js`, `js/ui/discover.js` | |
| Xe buýt | `#/xe-buyt`, `/tuyen/:id`, `/tram/:id` | `js/pages/bus.js`, `js/services/bus.js` | `assets/data/bus.json`, `js/data/bus-names.js`, `js/data/bus-text.js` |
| Địa điểm | `#/dia-diem`, `/:id` | `js/pages/places.js` | `js/data/places.js`, `place-more.js`, `place-photos.js`, `assets/photos/macao` |
| Góc ảnh | `#/goc-anh`, `?muc=cong-dong` | `js/pages/snaps.js` | Địa điểm gợi ý; bài cộng đồng có ảnh |
| Chỉ đường | hộp mở từ nút Chỉ đường | `js/ui/directions.js` | Điểm đi do người dùng chọn |
| Pháp luật | `#/phap-luat`, `?nuoc=vn`, `?nuoc=tat-ca`, `/:id` | `js/pages/law.js` | `js/data/law.js` (Macao), `js/data/law-vn.js` (Việt Nam), tin gov.mo |

Mã và dữ liệu từng mục chỉ tải khi mở mục đó. Trang chủ chỉ hỏi `api/news` khi khu này sắp vào màn hình.

## Chỉ đường

Liên kết chỉ đường của Google Maps **phải có cả điểm đi và điểm đến**. Trước đây chỉ có điểm đến: Google tự đoán điểm đi, máy đang ở nơi khác hoặc chưa cho xem vị trí thì báo "nằm ngoài phạm vi chỉ đường" và hiện bản đồ thế giới. Nay `routeUrl()` trả về rỗng nếu thiếu điểm đi hoặc điểm đến không nằm trong Macao. Người dùng chọn vị trí hiện tại, một nơi có sẵn, hoặc tự gõ. Vị trí không được lưu. "Chỉ xem vị trí" dùng liên kết tìm tọa độ, không cần điểm đi.

## Xe buýt

- **Chưa có giờ xe đến thật.** DSAT có trang xem giờ xe đến nhưng không công bố API cho ứng dụng bên ngoài. Theo quy định dữ liệu mở của DSAT (29/11/2023), dữ liệu GPS xe buýt thuộc loại phải nộp đơn, cần tổ chức có điểm phục vụ ở Macao, máy chủ ở Macao và cam kết bảo mật. Ứng dụng không đọc lén trang đó, chỉ mở liên kết chính thức. Liên hệ DSAT: info@dsat.gov.mo, 8866 6363.
- Tuyến, trạm, giờ theo lịch: [OneDirect Open Data](https://github.com/OneDirect-Macau/Macau-Public-Transport-Data) (Apache-2.0, bên thứ ba), bản ghi trong `bus.json`. Chưa đối chiếu từng tuyến với DSAT.
- Tên trạm: `NAMES` trong `js/data/bus-names.js`, khóa là chữ Hán gốc, giá trị là `[tên Việt, tên Bồ hoặc Anh, từ tìm thêm]`. `bus.json` giữ nguyên bản gốc. Tên đường không có cách gọi tiếng Việt thì giữ tên Bồ. Trạm mới chưa có trong bảng thì bài kiểm thử báo lỗi.
- Cập nhật: tải bộ dữ liệu mới rồi chạy `node tools/xe-buyt.mjs <thư mục>`, sau đó `node --test tests/kham-pha-macao.test.mjs`. Quá 60 ngày chưa cập nhật thì trang tự cảnh báo.
- Thay đổi lớn đã có thông báo của DSAT mà bộ dữ liệu chưa kịp sửa: ghi vào `CHANGES` trong `js/data/bus-text.js`, kèm ngày và liên kết.

## Tin gov.mo (`api/news.mjs`)

Đọc danh sách tin 120 ngày của CPSP, DSAL, DSI, PJ, DSAT; chỉ lấy tiêu đề, ngày, cơ quan, liên kết. Vercel giữ bản trả lời 15 phút. Tiêu đề giữ nguyên tiếng Trung, không tự dịch. Thẻ hiện "Tin mới" khi có tin xe buýt trong 2 ngày hoặc tin chính sách trong 7 ngày; tin cảnh báo lừa đảo không tính. Trang gov.mo đổi cấu trúc thì khung tin báo lỗi, các phần khác vẫn chạy.

## Pháp luật

Bài Macao ở `js/data/law.js`, bài Việt Nam ở `js/data/law-vn.js`; mỗi bài có `country` và giao diện luôn ghi nhãn nước. Mỗi bài phải có nguồn chính thức, ngày hiệu lực và ngày kiểm tra (`checked`). Đọc lại nguồn rồi mới đổi `checked`. Trạng thái "sắp áp dụng", "đang áp dụng" tự tính từ ngày. Nhãn "Mới" chỉ hiện khi ngày đăng hoặc ngày hiệu lực nằm trong 30 ngày qua. Đây là bản tóm tắt, không phải bản dịch chính thức.

Phần Việt Nam **chưa có tin tự cập nhật**: `api/news` chỉ đọc gov.mo. Muốn có thì phải mở rộng API này. Người biên tập đọc chinhphu.vn, bocongan.gov.vn rồi sửa tệp.

## Địa điểm và ảnh

- Tọa độ từ OpenStreetMap (ODbL), đối chiếu trang Cục Du lịch (MGTO). Giờ, giá vé, địa chỉ từ MGTO hoặc trang chính thức; không có nguồn thì để trống và trang nói rõ. Lời mô tả tự viết. Bài giới thiệu, lý do nên đến, mẹo và loại nơi ở `js/data/place-more.js`.
- Ảnh từ Wikimedia Commons, mỗi nơi 3 ảnh. Thêm ảnh: `assets/photos/macao/<id>.webp` (880×550), `<id>-nho.webp` (360×300), `<id>-2.webp` và `<id>-3.webp` (720×450), khai tác giả và giấy phép trong `js/data/place-photos.js`, ghi vào `assets/photos/CREDITS.md`.

## Góc ảnh

**Địa điểm gợi ý** do ban biên tập chọn: các nơi có loại `photo`, ghi rõ nhãn, tác giả và giấy phép ảnh, không có lượt thích. **Ảnh cộng đồng** là bài của thành viên.

Ảnh cộng đồng: lấy 100 bài cộng đồng mới nhất, giữ bài có ảnh. Điểm quan tâm: thích 1, bình luận 2. Chỉ ghi "Đang thịnh hành" khi có ít nhất 5 bài trong 7 ngày đạt từ 5 điểm. Bài viết không có trường khu vực, nên lọc khu vực dựa vào tên nơi được nhắc trong bài. Muốn chọn khu vực khi đăng thì phải thêm cột vào `posts`.

## Trước khi phát hành thương mại

Điều khoản của gov.mo và MGTO chỉ cho dùng lại nội dung khi phi thương mại. Nếu ứng dụng có thu tiền, cần xin phép bằng văn bản (gov.mo: Cục Hành chính và Công vụ SAFP).
