# Thời tiết và lịch Âm – Dương

## Thời tiết

- Nguồn: Cục Khí tượng và Địa vật lý Macao (DSMG), dữ liệu XML công khai tại <https://xml.dsmg.gov.mo/>. Không cần khóa.
- Trình duyệt không đọc thẳng được nguồn này (nguồn không bật CORS), nên có một hàm nhỏ trên Vercel: `api/weather.mjs`. Hàm không dùng khóa, không đụng Supabase, không nhận dữ liệu người dùng.
- Số đo lấy ở trạm Taipa Grande; trạm này thiếu số thì dùng Fortaleza do Monte. Mô tả bầu trời lấy từ bản tin mỗi giờ. "Cảm giác" là thang 9 mức của DSMG, nguồn không công bố số độ cảm nhận.
- Chu kỳ: trạm đo ghi khoảng 5 phút một lần và lên mạng chậm vài phút; Vercel giữ bản trả lời 3 phút; ứng dụng hỏi lại sau mỗi 10 phút khi đang mở.
- Số đo cũ hơn 45 phút được ghi "Số cũ, đo lúc…"; cũ hơn một ngày thì không hiện.
- Cảnh báo: bão, mưa lớn, gió mùa mạnh, dông, nước dâng do bão, sóng thần. Không đọc được thì báo "chưa đọc được", không báo "không có".  Cảnh báo được trả về và lưu riêng với số đo: trạm đo hỏng thì vẫn hiện cảnh báo. Lần tải gần nhất hỏng, mất mạng hoặc đọc đã quá 45 phút thì ghi "tính đến lúc…", không nói "hiện không có".
- **Bắt buộc trước khi phát hành chính thức:** điều khoản của DSMG (<https://www.dsmg.gov.mo/zh-hant/declaration>, đọc ngày 24/12/2026) cấm chép, phân phối, đưa cho công chúng hoặc dùng thương mại nếu chưa có **đồng ý bằng văn bản**. Trang chỉ dẫn XML thì mời tải về để xử lý, nhưng không nói thay cho điều khoản trên. Phải gửi email xin phép tới meteo@smg.gov.mo và có trả lời rồi mới đưa số đo và dự báo lên Production.
- Chạy trên máy: máy chủ tĩnh không có `api/weather`, thẻ sẽ hiện "Chưa có dữ liệu thời tiết". Dùng `vercel dev` để có đủ.

### Dự báo 7 ngày

- Nguồn: `e_7daysforecast.xml` (số và câu tiếng Anh) và `c_7daysforecast.xml` (câu tiếng Trung), đọc trong cùng hàm `api/weather.mjs`. Hàm giữ bản dự báo 15 phút. Dự báo hỏng thì số đo vẫn hiện, và ngược lại.
- Lấy đúng số của nguồn: nhiệt độ và độ ẩm (cao nhất, thấp nhất), mã hình, câu mô tả, gió, giờ phát. Nguồn **không có xác suất mưa** nên ứng dụng không hiện.
- Tên bầu trời theo mã hình: chỉ ghi mã đã thấy đi cùng chữ mô tả trong dữ liệu của Cục (`CODES` trong `js/services/weather.js`). Mã 02 và 10 suy từ câu mô tả của chính các ngày mang mã đó. Mã lạ không được gọi tên.
- `js/data/forecast-words.js` dịch theo bảng từ chính thức của Cục. Câu không khớp hoàn toàn thì hiện nguyên văn.
- Ngày mai và thứ tính theo giờ Macao. Bản phát quá 24 giờ có nhãn bản cũ; ngày đã qua tự bỏ; lần tải lỗi không xóa bản tốt.
- Đối chiếu ngày 24/12/2026: cả 7 ngày trùng với trang <https://www.dsmg.gov.mo/zh-hans/weather-forecast> (bản phát 00:02).

## Lịch âm

- `js/core/lunar.js` tính điểm Sóc và tiết khí theo thuật toán thiên văn (Jean Meeus) cho các năm 2000–2050. Lịch Việt Nam dùng UTC+7, lịch Trung Quốc dùng UTC+8. "Hôm nay" luôn theo giờ Macao.
- Lịch Trung Quốc đã đối chiếu với bảng của Đài thiên văn Hồng Kông: 18.628 ngày, không lệch ngày nào.
- Hai lịch có tháng lệch nhau một ngày. Tết lệch vào năm 2007 (17/2 và 18/2) và 2030 (2/2 và 3/2).
- Tháng âm Việt Nam bắt đầu ngày 21/4/2031 có điểm Sóc chỉ cách nửa đêm khoảng 3 phút; nên so lại với lịch nhà nước Việt Nam khi có.

## Ngày lễ — việc cần làm mỗi năm

1. Khoảng cuối năm, mở `https://www.gov.mo/en/public-holidays/year-<năm>/`.
2. Chép bảng của năm đó vào `MACAO` trong `js/data/holidays.js`: ngày lễ vào `days` (thêm số `1` nếu có dấu `*`), nghỉ bù và nghỉ buổi chiều vào `off`.
3. Thêm năm đó vào bài "ngày nghỉ Macao" trong `tests/lich-thoi-tiet.test.mjs` rồi chạy `node --test tests/lich-thoi-tiet.test.mjs`. Bài này báo lỗi nếu ngày chép không khớp lịch tính ra.

Năm chưa có bảng thì ứng dụng không gắn nhãn "Nghỉ lễ Macao" cho ngày nào và ghi rõ điều đó. Hiện có: 2026, 2027.

Lễ Việt Nam và Trung Quốc tính từ ngày cố định hoặc âm lịch. Lịch hoán đổi ngày làm việc, nghỉ nối dài của Việt Nam và Trung Quốc không nằm trong ứng dụng.
