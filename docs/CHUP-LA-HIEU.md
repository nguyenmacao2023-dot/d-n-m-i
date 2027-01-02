# Chụp là hiểu và Viết giúp thư

Hai trang nhờ AI, đã **bật trên web chính** từ 02/01/2027 (cờ `chupHieu`, `vietThu` trong `js/core/config.js` là `true`). Chế độ xem thử luôn mở được hai trang, nhưng chỉ thấy kết quả mẫu cố định, không gửi gì đi.

| | Chụp là hiểu | Viết giúp thư |
|---|---|---|
| Trang | `#/chup-la-hieu` (`js/pages/chup-hieu.js`) | `#/viet-thu` (`js/pages/viet-thu.js`) |
| Hàm Edge | `supabase/functions/doc-giay` | `supabase/functions/viet-thu` |
| Kiểm khuôn dùng chung (máy khách và máy chủ) | `js/core/doc-giay.js` | `js/core/viet-thu.js` |
| Cổng dịch vụ | `js/services/giay.js` → `live/giay.js` hoặc `demo/giay.js` | như bên trái |

## Chụp là hiểu chạy thế nào

1. Người dùng chụp hoặc chọn 1 đến 3 ảnh. Ảnh được thu nhỏ, nén JPEG và bỏ EXIF ngay trên máy (`js/ui/image.js`), thử cạnh dài 1600, 1280, 1000 tới khi vừa mức máy chủ nhận.
2. Bấm "Nhờ Sen đọc": chưa đăng nhập thì mời đăng nhập; chưa từng đồng ý thì hiện bảng hỏi (ảnh gửi qua dịch vụ AI, không lưu trên máy chủ, đừng chụp thứ không cần). Không đồng ý thì không có gì rời khỏi máy. Lời đồng ý ghi theo tài khoản trong máy (khóa `chup-dong-y-xai`), rút lại được ngay trên trang.
3. Máy khách gửi ảnh, tiếng trả lời (`vi`, `zh-CN`, `en`, `id`, `tl`), và hai danh sách được phép chọn: cơ quan (`js/data/gov-places.js`) và bài pháp luật Macao (`js/data/law.js`), mỗi mục chỉ có mã và tên.
4. Hàm `doc-giay` xác thực phiên, trừ lượt, gọi AI với khuôn JSON cố định, rồi kiểm lại bằng `readPaper` trước khi trả: sai khuôn thì báo lỗi chứ không trả bừa; mã cơ quan, mã bài luật không có trong danh sách thì bỏ; ngày không có thật thì bỏ trống.
5. Trang hiện ảnh gốc ở trên, dòng "AI đọc, có thể sai. Việc quan trọng hãy hỏi lại cơ quan ghi trong giấy.", rồi năm mục: Đây là giấy gì, Bạn cần làm gì, Hạn, Cẩn thận, Chỗ Sen không đọc rõ.
6. Việc tiếp theo: đặt nhắc hạn (ghi vào Nhắc hạn giấy tờ trên máy, người dùng xem lại ngày trước khi lưu), mở trang cơ quan, mở bài pháp luật, Câu nói tiếng Quảng Đông, hỏi Sen thêm, gửi bản giải thích dạng chữ (không kèm ảnh).

"Hỏi Sen thêm" chỉ mở ô trò chuyện với Sen. Nội dung tờ giấy **không** được chuyển sang đó.

Ảnh và bản giải thích chỉ nằm trong bộ nhớ của trang: không ghi vào máy, không ghi database, đăng xuất là xóa.

## Viết giúp thư chạy thế nào

Chọn một trong sáu loại (xin nghỉ phép, báo ốm, đòi lại tiền cọc, báo hỏng đồ trong phòng, hỏi lương còn thiếu, thư khác ngắn), kể bằng tiếng của mình (10 đến 1500 ký tự), chọn phồn thể (mặc định) hoặc giản thể. Hàm `viet-thu` che số điện thoại, số tài khoản bằng `js/core/che-so.js` trước khi gọi AI (AI chỉ thấy `[#1]`, `[#2]`), rồi đặt số thật lại vào thư. Kết quả gồm thư tiếng Trung, bản dịch lại, và vài điều nên xem lại. Trang ghi rõ đây là thư thường, không phải đơn khiếu nại pháp lý, và dẫn sang trang Cục Lao động và mục Pháp luật. Lời kể giống đơn kiện, tố cáo thì AI được dặn từ chối (`tu_choi: phap_ly`).

## Nhà cung cấp AI

Phần chung `supabase/functions/_chung/truc-tiep.js`:
- Có `ANTHROPIC_API_KEY`: gọi **thẳng Anthropic** bằng SDK chính thức (không rơi về nơi khác).
- Chưa có `ANTHROPIC_API_KEY`: dùng khóa **XAI247** chung với Sen / `viet-tin` (`SEN_GPT_KEY`, `DEEPSEEK_API_KEY`, địa chỉ `SEN_API_URL` mặc định `https://xai247.xyz/v1`). Đọc ảnh (`doc-giay`): `gpt-6.1-sol`, lỗi thì rơi về `minimax-m4`. Soạn chữ (`viet-thu`): `gpt-6.1-sol`, lỗi thì rơi về `deepseek-v4.1-flash-1214`.

Đã cập nhật câu xin phép (`chup.askText`, `thu.sendNote` ở 5 ngôn ngữ), khóa đồng ý `chup-dong-y-xai` trong `js/services/giay.js`, và trang `quyen-rieng-tu.html` (3 ngôn ngữ).

## Secret và biến môi trường

| Tên | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | một trong hai | | Khóa gọi thẳng Anthropic (nếu có sẽ được ưu tiên). |
| `SEN_GPT_KEY` / `DEEPSEEK_API_KEY` | một trong hai | | Khóa XAI247 dùng chung với Sen/`viet-tin`. Thiếu tất cả thì trả 503 `not_ready`. |
| `DOC_GIAY_MODEL` | không | theo `VIET_TIN_MODEL`, rồi mặc định trong mã | Model đọc giấy (Anthropic). |
| `DOC_GIAY_NGUOI` | không | 5 | Lượt đọc giấy mỗi người mỗi ngày. |
| `DOC_GIAY_DAILY` | không | 60 | Lượt đọc giấy cả trang mỗi ngày. |
| `VIET_THU_MODEL` | không | theo `VIET_TIN_MODEL`, rồi mặc định trong mã | Model viết thư (Anthropic). |
| `VIET_THU_NGUOI` | không | 10 | Lượt viết thư mỗi người mỗi ngày. |
| `VIET_THU_DAILY` | không | 150 | Lượt viết thư cả trang mỗi ngày. |

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` có sẵn trong Edge Functions. Không có khóa nào nằm trong repo.

Giới hạn khác: tối đa 3 ảnh, mỗi ảnh tối đa 950.000 ký tự data URL (khoảng 700 KB), cả yêu cầu tối đa 3,3 MB; hàm đọc giấy tự bỏ cuộc sau 75 giây, viết thư sau 60 giây. Lượt đếm bằng `account_throttle` (khóa đã băm), tính theo 24 giờ. Hết lượt trả 429 `too_many`. Lượt bị trừ trước khi gọi AI, nên lần gọi lỗi cũng mất lượt (cố ý, để lỗi lặp không đốt tiền).

## Ghi log

Hai hàm chỉ ghi tên hàm và mã lỗi ngắn (ví dụ `ai 529`, `ai shape`). Không ghi ảnh, chữ trong giấy, lời kể, thư hay mã người dùng. Máy khách cũng chỉ ghi mã lỗi ra console.

## Lưu ý theo dõi sau khi bật

- Đã cài `doc-giay` và `viet-thu` trên cả Staging và Production (dùng khóa XAI247 chung với Sen/`viet-tin`) ngày 02/01/2027.
- Tắt gấp: đổi `chupHieu` / `vietThu` về `false` trong `js/core/config.js`.
- Theo dõi chất lượng đọc chữ Trung/Bồ/viết tay và mức tiêu hao lượt mỗi ngày khi bà con dùng thật.
