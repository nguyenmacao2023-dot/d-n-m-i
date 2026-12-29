# Bot nhận bài: tự hỏi, tự viết, chủ dự án chỉ duyệt

Trạng thái: chờ chủ dự án duyệt. Chưa viết mã.

## Để làm gì

Chủ dự án là thành viên (không phải quản trị viên) của một nhóm chợ người Việt ở Macao trên Facebook, muốn người trong nhóm có tin trên web. Mỗi ngày chủ dự án chỉ làm một việc: bấm duyệt.

## Phải có

1. Người đăng gửi bài của họ (chữ hoặc ảnh chụp) cho bot.
2. Bot xin phép, hỏi chỗ còn thiếu, viết thành tin.
3. Sổ ghi Đồng ý, Không đồng ý, Chưa trả lời, kèm ngày giờ.
4. Bot báo điện thoại. Chủ dự án bấm "Đăng luôn" thì tin mới lên web.

## Không làm

- Bot không vào Facebook đọc nhóm, không nhắn trước cho người lạ: trái quy định Facebook, dễ mất tài khoản.
- Không đăng bài khi chưa có đồng ý.
- Vì vậy web chỉ có tin của người tự gửi, không có hết mọi bài trong nhóm. Chủ dự án đã được báo điều này.

## Các cách đã cân nhắc

| Cách | Kết quả |
| --- | --- |
| **Người đăng nhắn cho bot trước (đề xuất)** | Tự động hết sau khi họ nhắn. Cần một bài mời trong nhóm lúc đầu |
| Đọc email thông báo của Facebook | Chủ dự án thấy không ổn, bỏ (29/12/2026) |
| Bot soạn sẵn, chủ dự án bấm gửi từng người | Chủ dự án không muốn làm tay ngoài bước duyệt, bỏ |
| Bot tự vào nhóm, tự nhắn người lạ | Trái quy định Facebook, loại |

## Hai cửa vào, chung một bot

- **Đợt 1, trang gửi 2 lần bấm:** một trang riêng, ngắn, để dán vào bài mời trong nhóm. Chọn ảnh chụp, bấm Gửi, hết. `#/dang-nhanh` giữ nguyên cho người muốn tự viết. Gửi một ảnh chụp ở `#/dang-nhanh` còn 4 lần bấm: chọn loại, chọn ảnh, cho Sen đọc, xem lại rồi gửi (trước 29/12/2026 là 5, đã bỏ bảng hỏi lại số và vị trí). Dùng lại phần Sen đọc ảnh, viết, hỏi lại và báo quản trị viên đã có. Làm thêm sổ ghi.
- **Đợt 2, Messenger:** Trang Facebook Chợ Việt Macao, tin nhắn đến được chuyển tới một Edge Function. Dùng chung phần viết, hỏi, sổ và duyệt của đợt 1. Bot chỉ trả lời người đã nhắn trước, trong 24 giờ kể từ tin cuối của họ. Thử nối Trang ngay đầu đợt, trước khi viết phần còn lại: tài liệu Meta nói bot chỉ phục vụ Trang của chính mình không phải xin duyệt ứng dụng, nhưng chưa thử thật. Khóa của Trang nằm trong secret của Supabase, không nằm trong kho.

## Quy tắc

- Bot nói rõ mình là trợ lý AI của Chợ Việt Macao.
- Người gửi lười (chủ dự án nhấn mạnh 29/12/2026): không bắt gõ chữ, không bắt đọc lại, không hỏi vị trí.
- Trên web, bấm Gửi là đồng ý. Ngay dưới nút ghi rõ: bài là của họ, họ đồng ý đăng cả ảnh và số điện thoại trong bài lên web, đổi ý thì bấm gỡ. Trong Messenger thì bot hỏi một câu, có nút Đồng ý và Không đồng ý.
- Chỉ hỏi thêm khi thiếu chuyện quan trọng, mỗi lần một câu, có nút để chạm và nút "Bỏ qua". Không trả lời thì tin vẫn sang trang duyệt.
- Lưu câu đã hỏi, câu trả lời, ngày giờ. Database tự chặn việc đăng bài chưa có đồng ý, không chỉ ẩn nút.
- Không cho hiện số: web hiện bắt buộc có số điện thoại, phải sửa để tin loại này được để trống khi có link bài gốc hoặc liên hệ được qua chat của web.
- Đổi ý: nhắn "gỡ tin" cho bot, hoặc bấm gỡ trên web, thì tin ẩn ngay và sổ ghi ngày gỡ.
- Không đồng ý, đổi ý trước khi đăng, hoặc 14 ngày không trả lời câu xin phép: xóa chữ, ảnh, tên, số điện thoại; chỉ giữ kết quả và ngày.
- Sổ chỉ quản trị viên đọc được. Thông báo chỉ có con số, không có nội dung bài.
- Thêm mục vào `quyen-rieng-tu.html`, đủ ba ngôn ngữ, trước khi bật.
- Mức AI đếm chung với Đăng nhanh (50 tin tự viết một ngày).

## Người làm tự quyết

Tên bảng và hàm, chia tệp, chữ trên nút (đủ ba tệp `js/i18n`).

## Đưa lên web

Có công tắc riêng cho từng đợt, mặc định tắt trên web chính. Chạy staging trước. SQL và hàm trên Production chỉ chạy khi chủ dự án duyệt.

## Xong là khi

- Từ lúc mở link, người đăng bấm 2 lần là tin sang trang duyệt, chủ dự án chưa phải làm gì.
- Bài chưa đồng ý không đăng được, kể cả gọi thẳng vào database.
- Sổ đếm đúng ba nhóm. Bấm "Không đồng ý" thì nội dung bài không còn trong database.
