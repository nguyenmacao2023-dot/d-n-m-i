# Nguồn dữ liệu "Macao về đêm"

Tài liệu này nói về 43 nơi trong `js/data/night-places.js` (32 nơi đã đối chiếu trang chính thức ngày 30/12/2026). 646 nơi của danh mục chung có tài liệu riêng: [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md).

## Đã truy cập được gì (25/12/2026)

| Nguồn | Cách truy cập | Dùng cho |
| --- | --- | --- |
| Overture Maps, bản `2026-12-16.0`, lớp `places` (S3 công khai) | Tải thật | Tọa độ. Mỗi điểm gốc từ Meta, Microsoft hoặc Foursquare theo giấy phép ghi trong Overture |
| Công cụ tìm kiếm web | Chỉ đọc **tóm tắt kết quả**, không mở được trang | Tên, địa chỉ, giờ, giá, điện thoại, mô tả |
| `api/events` của ứng dụng (macaotourism.gov.mo, gov.mo) | Máy chủ Vercel đọc khi người dùng mở | Sự kiện (nguồn có sẵn từ trước) |

**Không mở được trang nào** của các khách sạn, resort, Michelin, macaonews, Tatler, Cathay, Marriott: mạng của phiên làm việc chặn.
**Không truy cập:** Google Maps, 大众点评, 小红书, 美团, mạng xã hội của địa điểm. Vì vậy không có đánh giá, số nhận xét hay ảnh.

Vì chưa đọc trang gốc, sau đợt 25/12 mọi mục trong `js/data/night-places.js` hiện nhãn **Chưa xác minh**. Đợt 30/12 dưới đây đã đối chiếu 32 mục.

## Đợt đối chiếu 30/12/2026

Mạng của phiên làm việc được mở tới trang chính thức của từng nơi, nên lần này **đọc thẳng trang** (tải bằng `curl`, không qua công cụ tìm kiếm). 32 trong 43 nơi đã đối chiếu: có `verified: '2026-12-30'`, `checked` cùng ngày, bỏ cờ lệch nguồn vì trang chính thức được ưu tiên. 11 nơi còn lại giữ nguyên.

| Nơi (`id`) | Trang đã đọc ngày 30/12/2026 | Kết quả |
| --- | --- | --- |
| `lord-stows-bakery-coloane` | lordstow.com/macau-outlet/lord-stows-bakery/ | Khớp: mỗi ngày 7:00–21:00, điện thoại, địa chỉ |
| `a-lorcha` | www.alorcha.com/en/contact/, alorcha.com/ch/contact/ | Trang ghi **nghỉ thứ Ba** (逢星期二休息); thêm vào `hoursText`. Trang không ghi giờ mở nên `hours` vẫn trống |
| `cafe-hanoi-broadway` | www.galaxymacau.com/dining/restaurants/cafe-hanoi/ | **Thêm giờ**: thứ Hai–Năm 11:30–22:00, thứ Sáu–Chủ nhật 11:30–23:00; thêm điện thoại +853 6330 2166 |
| `cafe-hanoi-taipa` | www.taipavillagemacau.com/directory/cafe-hanoi/, dsedt.gov.mo (特色店 24301) | Khớp địa chỉ, điện thoại. Trang Taipa Village ghi 12:00 pm – 9:00 pm, không ghi ngày nào: chỉ thêm `hoursText`, `hours` vẫn trống |
| `cafe-nga-tim`, `pho-vietnam-kam-ut`, `fat-siu-lau`, `tai-lei-loi-kei`, `mok-yee-kei` | www.dsedt.gov.mo/lcp/…/store_detail.jsp (id 89, 408, 24225, 53, 74) | Danh sách 特色店 của Cục Kinh tế: khớp tên, địa chỉ, điện thoại. Trang không ghi giờ; các nơi này không có trang riêng |
| `tsui-wah-broadway`, `cafe-gausiu-broadway`, `goa-nights` | www.galaxymacau.com/dining/restaurants/… | Khớp giờ, vị trí, điện thoại |
| `ritz-carlton-bar-lounge` | www.galaxymacau.com/dining/restaurants/ritz-bar-lounge/ | Khớp 14:30–01:00; thêm quy định tuổi: dưới 18 không vào sau 18:00 |
| `long-bar-raffles`, `andaz-bar` | www.galaxymacau.com/dining/restaurants/long-bar/, …/andaz-bar/ | Khớp |
| `wing-lei-bar` | www.wynnresortsmacau.com/en/wynn-palace/dining/wing-lei-bar | Khớp: mỗi ngày 17:00–01:00, từ 18 tuổi |
| `vida-rica-bar` | www.mandarinoriental.com/en/macau/one-central/dine/vida-rica-bar | Trang khách sạn **vẫn dùng tên Vida Rica Bar**, không thấy tên "Ory". **Thêm giờ**: Chủ nhật–thứ Năm 18:00–24:00, thứ Sáu–Bảy 18:00–01:00. Đóng 31/12/2026 vì tiệc riêng: ghi vào `CLOSURES` |
| `bar-patua`, `aba-bar`, `mgm-spectacle` | www.mgm.mo/en/dining/…, www.mgm.mo/en/visit/operating-hours, …/spectacle-winter-performance-la-la-lights | Khớp. ABA Bar ngày 31/12 mở tối tới 1:00 (chưa ghi vào dữ liệu). La La Lights diễn tới 17/01/2027 |
| `blind-tiger`, `club-mop`, `super-fun-zone`, `studio-city-cinema` | www.studiocity-macau.com/en/… | Khớp giờ, giá, điện thoại |
| `para-club`, `kids-city`, `house-of-dancing-water` | www.cityofdreamsmacau.com/en/… | Khớp giờ và giá vé. Para Club không ghi mở những tối nào nên `hours` vẫn trống. Từ 1/1/2027 vé House of Dancing Water chịu thêm 10% thuế tem (trang ghi), chưa đưa vào `price` |
| `sky-21` | skyconceptmacau.com/en/sky21/ | Khớp |
| `wynn-palace-skycab`, `wynn-macau-performance-lake` | www.wynnresortsmacau.com/en/… | Khớp. SkyCab ngày 30/12 chạy tới 24:00, ngày 31/12 tới 1:00 (thông báo riêng, chưa ghi vào dữ liệu) |
| `galaxy-diamond-show` | www.galaxymacau.com/entertainment/galaxy-resort-diamond-show/ | Khớp |
| `teamlab-supernature-macao` | www.venetianmacao.com/entertainment/teamlab.html | Khớp: 11:00–19:00, vào trước 18:15; vé 288 và 208 |

**Chưa đối chiếu được, giữ nguyên (11 nơi):**

| Nơi | Vì sao |
| --- | --- |
| `the-st-regis-bar`, `londoner-changing-of-the-guard` | londonermacao.com trả `HTTP 405` cho máy không phải trình duyệt; không tìm cách lách. marriott.com chưa mở |
| `macau-2049` | macau2049.mgm.mo chỉ hiện nội dung khi chạy JavaScript; bản tải về trống |
| `prem1er-bar` | www.prem1er.com/contact_us còn mở, ghi đúng địa chỉ và điện thoại, nhưng chân trang ghi "Copyright 2020" và không có giờ: không đủ để nói quán còn hoạt động năm 2026 |
| `litoral-taipa`, `wong-chi-kei-senado`, `cheong-kei`, `chan-kwong-kei`, `lai-kei-sorvetes` | Trang macaotourism.gov.mo chỉ hiện nội dung khi chạy JavaScript; consumer.dsedt.gov.mo chưa mở |
| `fernandos-hac-sa`, `single-origin` | Không có nguồn chính thức nào trong danh sách nguồn |

## Tên miền xuất hiện trong kết quả tìm kiếm

| Tên miền | Số mục dẫn |
| --- | --- |
| macaotourism.gov.mo | 19 |
| galaxymacau.com | 10 |
| dsedt.gov.mo | 7 |
| wynnresortsmacau.com | 6 |
| mgm.mo | 6 |
| consumer.gov.mo | 5 |
| cityofdreamsmacau.com | 5 |
| guide.michelin.com | 4 |
| studiocity-macau.com | 4 |
| openrice.com | 3 |
| content.macaotourism.gov.mo | 3 |
| londonermacao.com | 3 |
| lordstow.com | 2 |
| macaulifestyle.com | 2 |
| broadwaymacau.com.mo | 2 |
| alorcha.com | 2 |
| mlocal.biz | 2 |
| hk.trip.com | 2 |
| timeout.com | 2 |
| tatlerasia.com | 2 |
| mandarinoriental.com | 2 |
| barmagazine.com | 2 |
| macautower.com.mo | 2 |
| parisianmacao.com | 2 |
| jp.openrice.com | 1 |
| frommers.com | 1 |
| taipavillagemacau.com | 1 |
| trip.com | 1 |
| beany.app | 1 |
| i-discoverasia.com | 1 |
| marriott.com | 1 |
| 100toptables.scmp.com | 1 |
| img.galaxymacau.com | 1 |
| ritzcarlton.com | 1 |
| thebay.mo | 1 |
| rafflesmacau.com | 1 |
| capellamacau.com | 1 |
| hyatt.com | 1 |
| you.ctrip.com | 1 |
| macaudailytimes.com.mo | 1 |
| hkclubbing.com | 1 |
| skyconceptmacau.com | 1 |
| prem1er.com | 1 |
| wanderlog.com | 1 |
| macaubusiness.com | 1 |
| macau2049.mgm.mo | 1 |
| bobbytravel.tw | 1 |
| en.sandsresortsmacao.com | 1 |
| venetianmacao.com | 1 |
| teamlab.art | 1 |
| hk.cotaiticketing.com | 1 |
| hk.venetianmacao.com | 1 |
| hk.parisianmacao.com | 1 |

## Quy tắc cập nhật

- Không tự đặt đánh giá, số nhận xét, giờ, giá, sự kiện hay địa điểm. Không có thì để trống.
- Ưu tiên: trang chính thức, rồi đánh giá công khai, bản đồ, nguồn thứ cấp. Nguồn lệch nhau thì `conflict: true`.
- Đã mở trang chính thức và đối chiếu một mục: thêm `verified: 'YYYY-MM-DD'`, cập nhật `checked`, `sources`.
- Giờ mở cửa quá 30 ngày (`HOURS_TTL` trong `js/services/night.js`): ứng dụng tự ngừng nói đang mở hay đóng và ghi "Giờ cần kiểm tra lại". Hạn tính từ `verified`, chưa có thì từ `checked`. 32 nơi đối chiếu ngày 30/12/2026 dùng được tới hết 29/01/2027; ba nơi chưa đối chiếu mà có giờ (Fernando's, Single Origin, The St. Regis Bar) hết hạn ngày 24/01/2027.
- Địa chỉ, tọa độ: rà 6 tháng một lần. Sự kiện: máy chủ đọc lại theo lịch có sẵn, quá 24 giờ ghi "cần kiểm tra".
- Tạm đóng có thông báo: ghi vào `CLOSURES`.

## Khi một nguồn ngừng hoạt động

- Lịch sự kiện lỗi: giữ bản đã lưu kèm cảnh báo; chưa có bản nào thì hiện nút Thử lại. Danh sách địa điểm vẫn dùng được.
- Nền bản đồ lỗi: tự chuyển nền OpenStreetMap; vẫn lỗi thì hiện thông báo.
- Trang của một địa điểm chết hoặc quán đã đóng: xóa mục đó khỏi tệp dữ liệu.
