# Nguồn dữ liệu "Macao về đêm"

Tài liệu này nói về 43 nơi trong `js/data/night-places.js`. 646 nơi của danh mục chung có tài liệu riêng: [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md).

## Đã truy cập được gì (25/12/2026)

| Nguồn | Cách truy cập | Dùng cho |
| --- | --- | --- |
| Overture Maps, bản `2026-12-16.0`, lớp `places` (S3 công khai) | Tải thật | Tọa độ. Mỗi điểm gốc từ Meta, Microsoft hoặc Foursquare theo giấy phép ghi trong Overture |
| Công cụ tìm kiếm web | Chỉ đọc **tóm tắt kết quả**, không mở được trang | Tên, địa chỉ, giờ, giá, điện thoại, mô tả |
| `api/events` của ứng dụng (macaotourism.gov.mo, gov.mo) | Máy chủ Vercel đọc khi người dùng mở | Sự kiện (nguồn có sẵn từ trước) |

**Không mở được trang nào** của các khách sạn, resort, Michelin, macaonews, Tatler, Cathay, Marriott: mạng của phiên làm việc chặn.
**Không truy cập:** Google Maps, 大众点评, 小红书, 美团, mạng xã hội của địa điểm. Vì vậy không có đánh giá, số nhận xét hay ảnh.

Vì chưa đọc trang gốc, mọi mục trong `js/data/night-places.js` hiện nhãn **Chưa xác minh**.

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
- Giờ mở cửa quá 30 ngày (`HOURS_TTL` trong `js/services/night.js`): ứng dụng tự ngừng nói đang mở hay đóng. Đợt này hết hạn ngày 24/01/2027.
- Địa chỉ, tọa độ: rà 6 tháng một lần. Sự kiện: máy chủ đọc lại theo lịch có sẵn, quá 24 giờ ghi "cần kiểm tra".
- Tạm đóng có thông báo: ghi vào `CLOSURES`.

## Khi một nguồn ngừng hoạt động

- Lịch sự kiện lỗi: giữ bản đã lưu kèm cảnh báo; chưa có bản nào thì hiện nút Thử lại. Danh sách địa điểm vẫn dùng được.
- Nền bản đồ lỗi: tự chuyển nền OpenStreetMap; vẫn lỗi thì hiện thông báo.
- Trang của một địa điểm chết hoặc quán đã đóng: xóa mục đó khỏi tệp dữ liệu.
