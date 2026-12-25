# Kế hoạch mở rộng: việc làm, thuê phòng, đồ miễn phí, chat đa ngôn ngữ

Soạn ngày 24/12/2026. **Chưa triển khai mục nào ở đây.** Phần cần đổi database phải chạy trên staging trước và chờ chủ dự án duyệt riêng.

Đã có sẵn: mục Việc làm và Tìm trọ với trường riêng (`js/data/categories.js`), lọc theo trường, hết hạn sau 60 ngày, báo cáo, chat, bản đồ. Trường riêng nằm trong cột `listings.category_data` (tối đa 8.000 byte), nên **thêm trường mới thường không cần đổi database**.

## Thứ tự đề xuất

| Đợt | Việc | Cần database? | Vì sao xếp ở đây |
|---|---|---|---|
| A | Đồ miễn phí, bản đơn giản | Không | Nhỏ nhất, kéo người dùng quay lại |
| B | Thêm trường cho Việc làm và Tìm trọ | Không | Hai nhu cầu chính, dùng khung sẵn có |
| C | Dịch tin nhắn theo yêu cầu | Edge Function mới, một bảng đếm | Cần chọn nhà cung cấp và chi phí |
| D | Lưu bộ lọc, báo khi có tin mới phù hợp | Có | Dùng chung cho cả ba mục tin |
| E | Ghim khu vực phòng trọ trên bản đồ | Có | Phải giữ kín địa chỉ chính xác |

## A. Đồ miễn phí

- Tin giá 0 hiện chữ **Miễn phí** thay cho "0 MOP"; form có nút "Cho miễn phí". Có chip lọc "Miễn phí" và một ô trong Tất cả chức năng.
- Người nhận nhắn "Mình muốn nhận" bằng một nút trong tin. Người cho chọn và đánh dấu **Đã tặng** (dùng trạng thái đã bán).
- Chống lợi dụng: không cho ghi phí khác trong tin miễn phí, thêm lý do báo cáo "Không miễn phí như đã ghi". Lý do mới cần kiểm ràng buộc trong database trước.
- Đợt sau, cần database: giữ chỗ cho một người, giới hạn số món nhận mỗi tuần.

## B1. Việc làm

- Thêm trường: giờ làm, ngày nghỉ, bao ăn ở (có/không), ngôn ngữ cần biết, kinh nghiệm, có hỗ trợ giấy phép lao động không, hạn nộp.
- Tách **Tuyển người** và **Tìm việc**, để người tìm việc cũng đăng được.
- Bộ lọc: loại hình, bao ăn ở, mức lương, khu vực.
- An toàn: lời nhắc cố định "Không nộp tiền trước khi nhận việc, không đưa hộ chiếu cho người tuyển", liên kết sang trang Luật và cơ quan lao động đã có. Không thu hay lưu giấy tờ của người xin việc.
- Tin cũ thiếu trường mới vẫn hiện bình thường: trường mới không bắt buộc khi sửa tin cũ.

## B2. Thuê phòng

- Thêm trường: ngày vào ở, số người ở, phí điện nước, tiện nghi (điều hòa, máy giặt, bếp, wifi), nội quy, thời hạn thuê tối thiểu.
- Bộ lọc: loại phòng, giá, khu vực, tiện nghi, ngày vào ở.
- An toàn: không ghi số nhà và số phòng công khai; lời nhắc "Xem phòng và gặp chủ trước khi đặt cọc".

## C. Chat đa ngôn ngữ

Người đọc bấm **Dịch** dưới một tin. Bản gốc luôn còn. Không tự dịch mọi tin, vì tốn tiền và gửi nội dung riêng tư ra ngoài khi người dùng chưa đồng ý.

| Cách | Ưu | Nhược |
|---|---|---|
| Dịch ngay trên máy bằng Translator API của trình duyệt | Miễn phí, nội dung không rời máy, có tiếng Việt và tiếng Trung | Chrome và Edge trên máy tính có; Android mới được tài liệu ghi từ Chrome 161 trên một số máy; Safari và Firefox không có, nên **iPhone không dùng được** |
| Azure Translator, gói F0 | 2 triệu ký tự miễn phí mỗi tháng | Cần tài khoản Azure, nội dung đi qua Microsoft |
| Google Cloud Translation | 500.000 ký tự miễn phí mỗi tháng, sau đó khoảng 20 USD mỗi triệu ký tự | Cần thẻ thanh toán, nội dung đi qua Google |

Đề xuất: máy nào dịch tại chỗ được thì dùng cách đó, máy khác đi qua Edge Function `dich` với Azure F0.

- Khóa dịch chỉ nằm trong secret của Edge Function. Hàm kiểm người gọi có trong cuộc trò chuyện, nhận mã tin chứ không nhận chữ tự do, giới hạn mỗi người mỗi ngày.
- Lần đầu bấm Dịch: nói rõ nội dung được gửi cho ai và xin đồng ý. Cập nhật trang chính sách quyền riêng tư.
- Bản dịch giữ trên máy, không lưu vào database. Có nhãn "Máy dịch, có thể sai", nhất là với giá và ngày giờ.
- Database: một bảng đếm số ký tự theo người và ngày, để không vượt gói miễn phí.

## D. Báo tin mới theo bộ lọc

**Đã làm ở đợt lớn thứ ba, chạy trên web chính từ ngày 25/12/2026:** `supabase/proposals/saved_searches.sql`, `js/services/search-rule.js`, `js/services/searches.js`. Khác bản kế hoạch dưới đây: mỗi tìm kiếm báo nhiều nhất 3 tiếng một lần, chỉ từ 8:00 tới 22:50, và chạy theo giờ chứ không bằng trigger, để đăng tin không bị chậm.

- Bảng `saved_searches` (người dùng, bộ lọc, bật báo hay không), RLS chỉ chủ đọc và ghi, tối đa 10 mục mỗi người.
- Khi có tin mới lên chợ thì đối chiếu và tạo thông báo, gộp tối đa một lần mỗi ngày cho mỗi mục. Dùng lại đường thông báo của phần theo dõi.
- Hoàn tác: xóa bảng và trigger, không ảnh hưởng tin đăng.

## E. Phòng trọ trên bản đồ

- Chỉ ghim **khu vực gần đúng** (làm tròn khoảng 300 m ở máy chủ trước khi lưu), không bao giờ trả về vị trí chính xác.
- Chủ tin tự bật; mặc định tắt.

## Chủ dự án cần quyết định

1. Làm A và B ngay trên `preview-ui`? Không cần đổi database.
2. Chat đa ngôn ngữ: đồng ý gửi nội dung tin cho Microsoft khi người dùng bấm Dịch, hay chỉ làm bản dịch ngay trên máy?
3. Cho soạn SQL của D và E để xem trước?

## Nguồn giá và hỗ trợ (tra ngày 24/12/2026, cần xem lại trước khi mở tài khoản)

- Google: https://cloud.google.com/translate/pricing
- Azure: https://azure.microsoft.com/pricing/details/translator/
- Translator API trên trình duyệt: https://developer.chrome.com/docs/ai/translator-api
