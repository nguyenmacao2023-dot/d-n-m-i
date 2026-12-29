# Bài từ nhóm Facebook: xin phép rồi mới đăng

Trạng thái: chờ chủ dự án duyệt. Chưa viết mã.

## Để làm gì

Chủ dự án là thành viên (không phải quản trị viên) của một nhóm chợ người Việt ở Macao trên Facebook. Muốn bài mới trong nhóm về web mỗi ngày mà không phải tự chép từng bài. AI hỏi người đăng, ghi lại ai đồng ý, ai không, và chủ dự án là người duyệt cuối.

## Phải có

1. Bài mới trong nhóm tự vào danh sách "Bài từ nhóm" và AI viết sẵn thành tin.
2. Mỗi bài có tin nhắn xin phép soạn sẵn, kèm giới thiệu web và một link riêng.
3. Người đăng mở link: AI xin phép, hỏi chỗ còn thiếu, họ điền rồi bấm "Đồng ý đăng" hoặc "Không đồng ý".
4. Sổ ghi: Đồng ý, Không đồng ý, Chưa trả lời, kèm ngày giờ.
5. Chỉ bài đã đồng ý mới có nút "Đăng luôn", và chỉ lên web sau khi quản trị viên bấm.

## Không làm

- Bot không đăng nhập hay đọc trang Facebook. Nguồn tự động duy nhất là email thông báo Facebook gửi cho chủ dự án.
- Bot không tự gửi tin nhắn Facebook cho người lạ. Quản trị viên bấm gửi tin đầu; từ link trở đi là AI lo.
- Không đăng bài khi chưa có đồng ý, kể cả bản tóm tắt.

## Các cách đã cân nhắc

| Cách | Được | Mất |
| --- | --- | --- |
| **1. Link riêng, AI hỏi trên web (đề xuất)** | Dùng lại phần Sen hỏi người gửi đã có; đồng ý được ghi thẳng vào web | Người đăng phải mở link |
| 2. Trang Facebook, AI trả lời trong Messenger | Người dùng quen Messenger | Họ vẫn phải nhắn trước, thường chỉ trả lời được trong 24 giờ; thêm một hệ thống phải giữ |
| 3. Bot tự vào nhóm và tự nhắn | Không phải bấm gì | Trái quy định Facebook, dễ mất tài khoản. Loại |

Chủ dự án chưa chọn thẳng cách 1 hay 2. Bản này viết theo cách 1; cách 2 thêm sau được, dùng chung sổ ghi.

## Làm hai đợt

- **Đợt 1:** mọi thứ trừ phần đọc email. Bài vào danh sách bằng ảnh chụp màn hình, như "Đưa nhiều bài lên một lượt" hiện nay. Dùng được ngay, không phụ thuộc Facebook.
- **Đợt 2:** đọc email. Chỉ làm sau khi thử một ngày và thấy email có đủ nội dung bài. Chỉ đọc email thông báo nhóm từ Facebook, không đọc thư khác.

## Cách chạy

- **Danh sách riêng.** Không dùng chung hàng chờ Đăng nhanh: hàng đó giới hạn 100 tin chờ và 30 tin không ghi số một ngày, đổ bài nhóm vào thì khách thật có thể không gửi được.
- **Trạng thái của một bài:** Mới → Đã nhắn → Đồng ý / Không đồng ý → Đã đăng / Không duyệt. Quá 14 ngày không trả lời thì là Chưa trả lời, và đóng lại.
- **Nút của quản trị viên:** "Chép tin nhắn", "Mở bài gốc", "Đã gửi".
- **Trang xin phép:** mở bằng link có mã ngẫu nhiên khó đoán, không phải đăng nhập, không cho máy tìm kiếm đọc. Ghi rõ người hỏi là trợ lý AI của Chợ Việt Macao. Cho chọn riêng từng thứ: hiện số điện thoại, dùng ảnh, hiện tên. Không chọn sẵn ô nào. AI hỏi thêm tối đa 3 lần, như Đăng nhanh.
- **Đổi ý:** link đó còn dùng được sau khi đăng; người đăng bấm "Gỡ tin" là tin ẩn ngay, sổ ghi thêm ngày gỡ.
- **Ghi đồng ý:** lưu câu đã hỏi, các ô đã chọn, ngày giờ. Database tự chặn việc đăng bài chưa có đồng ý, không chỉ ẩn nút.
- **Không cho hiện số:** web hiện bắt buộc có số điện thoại. Riêng tin đã xin phép và có link bài gốc thì được để trống, người xem liên hệ qua bài gốc.
- **Báo điện thoại:** một lần mỗi sáng (số bài mới, theo loại) và khi có người đồng ý. Chỉ có con số, không có nội dung bài.
- **Giới hạn AI:** tối đa 30 bài nhóm một ngày, đếm riêng với mức 50 của Đăng nhanh.

## Riêng tư

- Không đồng ý, hoặc 14 ngày không trả lời: xóa chữ, ảnh, tên, số điện thoại. Chỉ giữ link bài gốc, kết quả và ngày, để không hỏi lại người đó về bài đó.
- Danh sách và sổ chỉ quản trị viên đọc được.
- Thêm một mục vào `quyen-rieng-tu.html`, đủ ba ngôn ngữ, trước khi bật.

## Người làm tự quyết

Tên bảng và hàm, chia tệp, chữ trên nút (đủ ba tệp `js/i18n`), cách gửi bản tóm tắt buổi sáng.

## Đưa lên web

Có công tắc riêng, mặc định tắt trên web chính. Chạy staging trước. SQL và hàm trên Production chỉ chạy khi chủ dự án duyệt.

## Xong là khi

- Bài chưa đồng ý không đăng được, kể cả gọi thẳng vào database.
- Người đăng đồng ý trên điện thoại không cần đăng nhập, dưới một phút.
- Sổ đếm đúng ba nhóm Đồng ý, Không đồng ý, Chưa trả lời.
- Bấm "Không đồng ý" thì nội dung bài không còn trong database.
