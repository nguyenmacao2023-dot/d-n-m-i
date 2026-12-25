# Khám phá Macao

Trang chủ và trang tổng hợp đều có hai thẻ lớn (Cơ quan, Sự kiện) rồi bốn thẻ nhỏ. Trên trang chủ, khu này nằm giữa banner cộng đồng và banner Đăng tin miễn phí. Không đổi database, không khóa API, không dịch vụ trả phí.

| Mục | Đường dẫn | Mã | Dữ liệu |
|---|---|---|---|
| Trang tổng hợp | `#/kham-pha-macao` | `js/pages/discover.js`, `js/ui/discover.js` | |
| Cơ quan & Dịch vụ công | `#/co-quan`, `/:id`; `?can= &loai= &khu= &gan=1 &viec= &q=` | `js/pages/agencies.js` | `js/data/gov-places.js` (nơi), `js/data/gov-tasks.js` (việc), `js/data/civic-photos.js` |
| Giải trí & Sự kiện | `#/su-kien`, `/:key`; `?khi= &loai= &khu= &gia= &tt= &xep= &ngay= &q=` | `js/pages/events.js`, `js/services/events.js`, `js/core/event-time.js`, `api/events.mjs` | Đọc tự động; `js/data/event-names.js`, `event-words.js`, `venues.js` |
| Xe buýt | `#/xe-buyt`, `/tuyen/:id`, `/tram/:id` | `js/pages/bus.js`, `js/services/bus.js` | `assets/data/bus.json`, `js/data/bus-names.js`, `js/data/bus-text.js` |
| Địa điểm | `#/dia-diem`, `/:id` | `js/pages/places.js` | `js/data/places.js`, `place-more.js`, `place-photos.js`, `assets/photos/macao` |
| Góc ảnh | `#/goc-anh`, `?muc=cong-dong` | `js/pages/snaps.js` | Địa điểm gợi ý; bài cộng đồng có ảnh |
| Chỉ đường | hộp mở từ nút Chỉ đường | `js/ui/directions.js`, `js/ui/route-map.js`, `js/services/duong-di.js` | `assets/data/duong-di.json`, điểm đi do người dùng chọn |
| Pháp luật | `#/phap-luat`, `?nuoc=vn`, `?nuoc=tat-ca`, `/:id` | `js/pages/law.js` | `js/data/law.js` (Macao), `js/data/law-vn.js` (Việt Nam), tin gov.mo |

Mã và dữ liệu từng mục chỉ tải khi mở mục đó. Trang chủ chỉ hỏi `api/news` khi khu này sắp vào màn hình.

## Cơ quan & Dịch vụ công

- **Nhập tay, không tự cập nhật.** Mỗi nơi ghi `urls` (trang nguồn) và ngày đối chiếu `CHECKED`. Quá 90 ngày thì trang tự ghi "Cần xác minh".
- Mỗi ý phải có trong trang nguồn. Không có nguồn thì để trống hoặc ghi `note`; không suy việc giải quyết từ tên cơ quan. Tên tiếng Anh tự dịch thì đặt `ownEn: true`.
- Tọa độ từ OpenStreetMap (`at: [lat, lng, mã]`), cửa khẩu từ Cục Du lịch. Nếu tọa độ lệch với địa chỉ chính thức thì lấy theo tòa nhà ghi trong địa chỉ. Chưa có tọa độ chắc chắn thì `at: null`: trang bỏ nút bản đồ và chỉ đường.
- Thư viện: địa chỉ, giờ, số máy theo bảng giờ mở cửa của library.gov.mo.
- `er: true` chỉ dành cho bệnh viện có nguồn ghi rõ cấp cứu 24 giờ. Số khẩn cấp ở `SOS_LINES`, tách khỏi số hỏi đáp.
- Việc cần làm ở `gov-tasks.js`: tóm tắt trang thủ tục, `need` là nhu cầu, `at` là nơi làm. Phải đủ ba ngôn ngữ, số dòng bằng nhau.
- Công viên đã có trong Địa điểm du lịch thì thêm mã vào `OLD_PARKS`, không chép thành bản thứ hai. Nơi ngừng hoạt động: bỏ mục khỏi `DATA`, liên kết cũ hiện "Không tìm thấy nơi này".
- Đối chiếu lại: mở từng `urls`, sửa dữ liệu, đổi `CHECKED`, chạy `node --test tests/co-quan-su-kien.test.mjs`.

## Giải trí & Sự kiện (`api/events.mjs`)

| Nguồn | Đọc gì |
|---|---|
| macaotourism.gov.mo, `api/enf/whatson` | Danh sách tháng này và tháng sau, ba ngôn ngữ; chi tiết từng sự kiện khi mở |
| macaotourism.gov.mo, `api/enf/calendar` | Sự kiện lớn, kể cả sự kiện chưa chốt ngày |
| www.gov.mo/en/event-list | Hoạt động do cơ quan nhà nước đăng, bỏ mục trùng |

- Đây là API mà chính trang của Cục Du lịch dùng, không phải API công bố cho bên ngoài; có thể đổi mà không báo trước. Không có tác vụ chạy ngầm: đọc khi có người mở trang, Vercel giữ bản trả lời 30 phút (thiếu nguồn thì 3 phút). Trang đang mở tự hỏi lại sau 30 phút.
- Cục Du lịch chỉ đăng danh sách tháng sau khi gần đầu tháng. Trang nói rõ điều đó, không đoán.
- Chỉ lấy dữ kiện (tên, ngày, giờ, nơi, giá, đơn vị, liên kết). Không chép đoạn giới thiệu, không lấy ảnh. Tên và lời giới thiệu tiếng Việt do ứng dụng viết ở `event-names.js`; chưa có thì hiện tên tiếng Anh của nguồn.
- Trạng thái tính theo giờ Macao, kể cả sự kiện qua nửa đêm. Không rõ giờ thì chỉ nói "Hôm nay".
- Ảnh là ảnh nơi tổ chức (`venues.js`), chú thích nói rõ không phải ảnh sự kiện. Không khớp nơi thì không có ảnh.
- Nguồn hỏng: giữ bản tốt gần nhất, nêu nguồn không đọc được; bản cũ quá 24 giờ ghi "Cần xác minh".
- Lưu sự kiện: chỉ trên máy đang dùng (`events-saved`), báo khi ngày hoặc nơi đổi. Chưa có nhắc lịch.

## Chỉ đường

Đường đi **vẽ ngay trong ứng dụng**, không cần Google Maps, không cần khóa, không gửi điểm đi cho ai.

- `js/ui/directions.js`: bảng Chỉ đường. Điểm đi là vị trí của máy, một nơi có sẵn, nơi tìm được, hoặc chạm vào bản đồ. Chỉ tự lấy vị trí khi người dùng đã cho phép từ trước.
- `js/ui/route-map.js`: bản đồ nhỏ, cùng nền với Bản đồ Macao. `js/services/duong-di.js`: tìm đường (đi bộ, ô tô, đường xe buýt chạy giữa các trạm) và lời chỉ từng đoạn.
- `transferRoutes()` trong `js/services/bus.js`: khi không có tuyến thẳng nào đang chạy thì tìm cách đổi xe một lần. Không ghép tuyến đêm với tuyến ngày. Tuyến đang chạy lúc đó đứng trước.
- Mạng đường: `assets/data/duong-di.json` (653 KB, nén còn 236 KB, chỉ tải khi mở bảng), dựng từ OpenStreetMap qua Overture Maps bản 2026-12-16.0, giấy phép ODbL. Làm mới: `python3 -I tools/duong-di.py <thư mục tải về> <bản Overture>` (cần `pyarrow`), rồi `node --test tests/chi-duong.test.mjs`.
- Giữ luật của nguồn: một chiều, cấm rẽ, cấm người đi bộ, làn riêng xe buýt, lối riêng tư. Bỏ đường đang xây. Cầu vượt và hầm xe chạy chỉ cho đi bộ khi nguồn ghi rõ là được.
- Giới hạn: không biết kẹt xe, đường tạm đóng, giờ mở của thang máy và lối qua tòa nhà; không báo giờ lái xe. Giờ đi bộ tính 75 m mỗi phút, chưa tính dốc. 10 chặng xe buýt (chủ yếu qua Hoành Cầm) chưa có đường trong dữ liệu nên nối thẳng bằng nét đứt.

Google Maps và ứng dụng bản đồ trong máy (`geo:` trên Android, Apple Maps trên iPhone) là lựa chọn thêm ở cuối bảng.

Liên kết chỉ đường của Google Maps **phải có cả điểm đi và điểm đến**. Trước đây chỉ có điểm đến: Google tự đoán điểm đi, máy đang ở nơi khác hoặc chưa cho xem vị trí thì báo "nằm ngoài phạm vi chỉ đường" và hiện bản đồ thế giới. Nay `routeUrl()` trả về rỗng nếu thiếu điểm đi hoặc điểm đến không nằm trong Macao. Người dùng chọn vị trí hiện tại, một nơi có sẵn, hoặc tự gõ. Vị trí không được lưu. Chưa chọn điểm đi thì nút Google Maps chỉ mở vị trí của nơi đến.

## Xe buýt

- **Chưa có giờ xe đến thật.** DSAT có trang xem giờ xe đến nhưng không công bố API cho ứng dụng bên ngoài. Theo quy định dữ liệu mở của DSAT (29/11/2023), dữ liệu GPS xe buýt thuộc loại phải nộp đơn, cần tổ chức có điểm phục vụ ở Macao, máy chủ ở Macao và cam kết bảo mật. Ứng dụng không đọc lén trang đó, chỉ mở liên kết chính thức. Liên hệ DSAT: info@dsat.gov.mo, 8866 6363.
- Tuyến, trạm, giờ theo lịch: [OneDirect Open Data](https://github.com/OneDirect-Macau/Macau-Public-Transport-Data) (Apache-2.0, bên thứ ba), bản ghi trong `bus.json`. Chưa đối chiếu từng tuyến với DSAT.
- Tên trạm: `NAMES` trong `js/data/bus-names.js`, khóa là chữ Hán gốc, giá trị là `[tên Việt, tên Bồ hoặc Anh, từ tìm thêm]`. `bus.json` giữ nguyên bản gốc. Tên đường không có cách gọi tiếng Việt thì giữ tên Bồ. Trạm mới chưa có trong bảng thì bài kiểm thử báo lỗi.
- Cập nhật: tải bộ dữ liệu mới rồi chạy `node tools/xe-buyt.mjs <thư mục>`, sau đó `node --test tests/kham-pha-macao.test.mjs`. Quá 60 ngày chưa cập nhật thì trang tự cảnh báo.
- Thay đổi lớn đã có thông báo của DSAT mà bộ dữ liệu chưa kịp sửa: ghi vào `CHANGES` trong `js/data/bus-text.js`, kèm ngày và liên kết.

## Tin gov.mo (`api/news.mjs`)

Đọc danh sách tin 120 ngày của CPSP, DSAL, DSI, PJ, DSAT; chỉ lấy tiêu đề, ngày, cơ quan, liên kết. Vercel giữ bản trả lời 15 phút. Tiêu đề giữ nguyên tiếng Trung, không tự dịch. Thẻ hiện "Tin mới" khi có tin xe buýt trong 2 ngày hoặc tin chính sách trong 7 ngày; tin cảnh báo lừa đảo không tính. Trang gov.mo đổi cấu trúc thì khung tin báo lỗi, các phần khác vẫn chạy.

Không đọc được nguồn nào thì trả 502 kèm `why`: lý do của từng cơ quan (hết giờ, mã HTTP, đứt kết nối…), cũng ghi vào nhật ký Vercel; khung tin hiện liên kết tới trang chính thức. Phần dùng chung nằm ở `api/_nguon.mjs`. Địa chỉ có tham số lạ được chuyển về địa chỉ chuẩn (308), để không đi vòng qua bộ đệm. `vercel.json` đặt máy chủ ở Hồng Kông (`hkg1`), gần nguồn hơn; quay lại thì xóa dòng `regions`. Ngày 25/12/2026 cả năm trang vẫn trả `HTTP 405` cho máy chủ, xem [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Pháp luật

Bài Macao ở `js/data/law.js`, bài Việt Nam ở `js/data/law-vn.js`; mỗi bài có `country` và giao diện luôn ghi nhãn nước. Mỗi bài phải có nguồn chính thức, ngày hiệu lực và ngày kiểm tra (`checked`). Đọc lại nguồn rồi mới đổi `checked`. Trạng thái "sắp áp dụng", "đang áp dụng" tự tính từ ngày. Nhãn "Mới" chỉ hiện khi ngày đăng hoặc ngày hiệu lực nằm trong 30 ngày qua. Đây là bản tóm tắt, không phải bản dịch chính thức.

## Tin Việt Nam (`api/news?topic=vn`, `api/_vn.mjs`)

| Nguồn | Đọc gì | Điều khoản cuối trang (24/12/2026) |
|---|---|---|
| vanban.chinhphu.vn | Danh sách luật, nghị định, thông tư (50 dòng mỗi loại); mở trang từng văn bản để lấy ngày hiệu lực | Dùng lại phải ghi rõ nguồn |
| xaydungchinhsach.chinhphu.vn | 3 kênh RSS | Ghi rõ nguồn Báo Điện tử Chính phủ |
| baochinhphu.vn | 3 kênh RSS | Như trên |
| bocongan.gov.vn | 3 trang; dữ liệu bài có sẵn trong trang. RSS của Bộ chỉ có mục đối ngoại và chỉ đạo nên không dùng | Ghi rõ nguồn Cổng Thông tin điện tử Bộ Công an |

- Đọc khi có người mở trang; Vercel giữ bản trả lời 20 phút (thiếu nguồn thì 5 phút). Trang đang mở tự hỏi lại sau 15 phút. Không có tác vụ chạy ngầm.
- Chỉ lấy tiêu đề, đoạn dẫn tối đa 220 ký tự, ngày, liên kết. Không chép toàn văn, không lấy ảnh, bỏ mục hỏi đáp có tên người dân.
- Lọc theo từ trong tiêu đề (`TAGS`, `SKIP`, `ABROAD`), nên có thể sót hoặc lọt tin. `near` là tin nói thẳng tới người ở nước ngoài, xuất nhập cảnh, lãnh sự hoặc cảnh báo lừa đảo; các tin khác tối đa 12 mục và xếp sau.
- Nhãn "Đã/Sắp có hiệu lực" chỉ khi trang văn bản ghi ngày hiệu lực. Tin có chữ đề xuất, dự thảo, nghiên cứu được ghi "chưa phải quy định".
- Nguồn hỏng: giữ tin đã có của nguồn đó và ghi tên nguồn. Nguồn đọc được mà bài đã gỡ thì bài biến mất.
- Tiêu đề giữ tiếng Việt ở bản tiếng Trung và tiếng Anh, kèm liên kết dịch máy.
- Không đọc được khi khảo sát: xuatnhapcanh.gov.vn (trả về trang trống), lanhsuvietnam.gov.vn (lỗi chứng chỉ bảo mật). Không tìm cách vượt qua.

## Địa điểm và ảnh

- Tọa độ từ OpenStreetMap (ODbL), đối chiếu trang Cục Du lịch (MGTO). Giờ, giá vé, địa chỉ từ MGTO hoặc trang chính thức; không có nguồn thì để trống và trang nói rõ. Lời mô tả tự viết. Bài giới thiệu, lý do nên đến, mẹo và loại nơi ở `js/data/place-more.js`.
- Ảnh từ Wikimedia Commons, mỗi nơi 3 ảnh. Thêm ảnh: `assets/photos/macao/<id>.webp` (880×550), `<id>-nho.webp` (360×300), `<id>-2.webp` và `<id>-3.webp` (720×450), khai tác giả và giấy phép trong `js/data/place-photos.js`, ghi vào `assets/photos/CREDITS.md`.

## Góc ảnh

**Địa điểm gợi ý** do ban biên tập chọn: các nơi có loại `photo`, ghi rõ nhãn, tác giả và giấy phép ảnh, không có lượt thích. **Ảnh cộng đồng** là bài của thành viên.

Ảnh cộng đồng: lấy 100 bài cộng đồng mới nhất, giữ bài có ảnh. Điểm quan tâm: thích 1, bình luận 2. Chỉ ghi "Đang thịnh hành" khi có ít nhất 5 bài trong 7 ngày đạt từ 5 điểm. Bài viết không có trường khu vực, nên lọc khu vực dựa vào tên nơi được nhắc trong bài. Muốn chọn khu vực khi đăng thì phải thêm cột vào `posts`.

## Trước khi phát hành thương mại

Điều khoản của gov.mo và MGTO chỉ cho dùng lại nội dung khi phi thương mại, có ghi nguồn. Điều này áp dụng cho cả Cơ quan & Dịch vụ công và Giải trí & Sự kiện (MGTO: mgto@macaotourism.gov.mo). Nếu ứng dụng có thu tiền, cần xin phép bằng văn bản (gov.mo: Cục Hành chính và Công vụ SAFP).
