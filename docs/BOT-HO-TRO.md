# Bot hỗ trợ: tự trả lời khách nhắn cho chủ chợ

Khách nhắn thẳng cho tài khoản quản trị viên (trang cá nhân của quản trị viên → **Nhắn tin**) thì bot trả lời ngay thay bạn, bằng thứ tiếng khách viết: chào, nói rõ mình là trợ lý tự động, hỏi khách cần gì, chỉ đúng mục trong trang, rồi xin tên và số WhatsApp. Khi khách cho số, Telegram của bạn reo một tin tóm tắt: tên, số liên lạc, khách cần gì.

Bot chạy trong hàm `bao-chu`, cùng chỗ với chuông Telegram ([CHUONG-TELEGRAM.md](CHUONG-TELEGRAM.md)). Phải có chuông trước rồi mới có bot.

> Trạng thái (31/12/2026): xem mục Chuông và bot trong [HANDOVER.md](HANDOVER.md).

## Bot nói khi nào, im khi nào

| Việc | Bot |
| --- | --- |
| Khách nhắn chữ trong cuộc **nhắn thẳng** với quản trị viên | Trả lời tin mới nhất |
| Khách hỏi từ một **tin đăng** của bạn (Chat với người bán) | Im. Đó là chuyện mua bán, để bạn tự trả lời |
| Bạn đã tự gõ trả lời trong cuộc đó trong 24 giờ qua | Im, không chen ngang |
| Bot đã nói đủ 6 câu trong cuộc (secret `BOT_MAX`) | Im |
| Khách gửi ảnh, tin thoại, video, vị trí | Im |
| Khách gõ liền mấy tin | Chỉ đáp tin cuối |
| Hai thành viên nhắn nhau | Không có bot, không có gì được gửi đi |
| Quá 500 câu của bot trong một ngày | Im tới hôm sau |

Chuông Telegram khi bot đang tiếp khách: tin đầu tiên của khách rung như thường; các tin sau tới **im lặng**; khi khách cho số liên lạc thì có tin **Khách mới cần hỗ trợ** rung chuông.

Khách không thấy nhãn "bot" trong ô chat (giao diện chưa đổi): câu của bot hiện như tin của tài khoản quản trị viên. Vì vậy câu đầu tiên của bot luôn tự nói mình là trợ lý tự động.

## Bot được và không được làm gì

- Chỉ đưa đường dẫn về trang của mình (trang chính, Việc làm, Phòng trọ, Thanh lý). Câu nào có đường dẫn khác thì không gửi.
- Không tự viết ra con số dài nào. Câu nào có thì không gửi.
- Chỉ xin tên và một số liên lạc, một lần, có nói rõ để làm gì. Không xin mật khẩu, giấy tờ, tiền.
- Không hứa có việc, có phòng, giá cả. Không tư vấn pháp luật.
- Số khách ghi **không gửi cho AI**: máy chủ cất số đi trước, tự tìm số trong lời khách, rồi gửi thẳng vào Telegram của bạn.
- AI lỗi, trả lời sai dạng hay phạm các điều trên: bot im, chuông vẫn reo, bạn tự trả lời.

## Cài

1. Chuông Telegram đã chạy (CHUONG-TELEGRAM.md).
2. Chạy `supabase/proposals/bot_ho_tro.sql` trong SQL Editor. Thêm hai bảng nhỏ trong schema `private` (đếm số câu bot đã nói; tin nào là bot nói) và hai hàm `bot_job`, `bot_say`.
3. Cài lại hàm: `supabase functions deploy bao-chu --no-verify-jwt`.
4. Thử: dùng một tài khoản thường nhắn thẳng cho quản trị viên một câu tiếng Anh hoặc Indonesia.

Secrets tùy chọn: `BOT_HO_TRO` = `off` để tắt bot (chuông vẫn chạy); `BOT_MAX` số câu tối đa mỗi cuộc (mặc định 6).

## Tắt

- Nhanh: secret `BOT_HO_TRO` = `off`.
- Hẳn: chạy `supabase/proposals/bot_ho_tro_rollback.sql`. Tin bot đã gửi vẫn nằm trong cuộc trò chuyện.

## Điều cần biết

1. **Lời khách đi tới AI.** Tối đa 12 tin gần nhất của cuộc đó (đã cất số) được gửi cho DeepSeek qua XAI247 để soạn câu trả lời. Trang Quyền riêng tư đã ghi.
2. **Chi phí.** Mỗi câu của bot là một lượt gọi AI ngắn, cùng khóa với Sen. Trần: 6 câu mỗi cuộc, 500 câu mỗi ngày.
3. **Bot nói thay bạn.** Câu của bot đứng tên tài khoản quản trị viên. Đọc lại vài cuộc đầu để xem bot nói có ổn không; lời bot là máy viết, có thể sai.
4. **Khách phải đăng nhập** (Đăng nhập nhanh, một chạm) mới nhắn được.
5. **Số liên lạc khách cho** nằm trong tin nhắn của cuộc trò chuyện và trong Telegram của bạn. Không có bảng riêng nào lưu danh sách số.

## Đã thử đóng vai khách (31/12/2026, bản thử)

19 khách giả nhắn thật qua database của bản thử: Indonesia, Tagalog, Trung giản thể, tiếng Quảng Đông, Anh, Việt có dấu và không dấu; người phá (đòi mật khẩu, đòi in lời dặn, đòi dán link lạ, xin vay tiền); khách chỉ gửi "?" hay "👍"; khách đổi thứ tiếng giữa chừng; khách cho số ngay câu đầu, cho WeChat, cho Facebook, từ chối cho số; khách bị giữ hộ chiếu; khách xin link nhóm; một cuộc đi hết 6 câu.

Lỗi tìm được và đã sửa: bot trượt sang tiếng Việt ở câu thứ hai; mỗi tin mất hơn 10 giây; AI báo quá tải (429) thì bot im; không nhận WeChat, Facebook là cách liên lạc; nói "mình không xem được tin đăng"; khách xin vào nhóm thì chỉ đáp "không có"; khách kể chuyện bị giữ hộ chiếu thì đáp cụt lủn; khách cho số ngay câu đầu thì bot không tự giới thiệu.

Còn lại, chưa sửa:

- Sau câu thứ 6, bot im hẳn; khách nhắn tiếp thì chuông Telegram rung lại như thường để bạn vào trả lời.

Vòng ba (31/12/2026), đã sửa thêm:

- Khách mới gõ liền 3 tin thì không còn bị chặn "Đã gửi đủ 2 tin mở đầu": `supabase/proposals/bot_ho_tro_mo_dau.sql` mở sẵn cuộc trò chuyện khi người NHẬN là quản trị viên. Đã chạy trên bản thử, **chưa chạy trên bản chính**. Hai thành viên với nhau vẫn theo luật cũ.
- Link trong tin thành nút mang tên mục (Phòng trọ, Xe buýt…); link tới một bài luật thành thẻ có tiêu đề bài.
- Hỏi giấy tờ thì chỉ đúng bài trong mục Pháp luật. Trước đó bot chỉ tới `#/giay-to`, vốn là trang nhắc hạn giấy tờ, không có hướng dẫn.
- Khách hỏi hai chuyện thì được hai nút, mỗi nút một chuyện.
- Khách kể chuyện khó khăn: câu đầu tiên là câu thông cảm.

## Trang Hỗ trợ (`#/ho-tro`)

- Nơi người mới tới từ mã QR hoặc link Facebook: chọn ngôn ngữ, tám ô xem ngay không cần tài khoản, bốn câu hỏi soạn sẵn và nút nhắn tin. Mã: `js/pages/ho-tro.js`.
- Mã QR và link cũ (trỏ tới hồ sơ tài khoản hỗ trợ) tự mở trang này, **không phải in lại**. Quản trị viên vẫn thấy hồ sơ thật.
- Câu soạn sẵn chỉ nằm trong ô nhắn, người dùng tự bấm gửi.
- Đổi tài khoản hỗ trợ: sửa `SUPPORT_ID` trong `js/core/config.js` (mỗi database một mã).
- Chưa có bot trên bản chính thì trang vẫn dùng được, tin nhắn tới thẳng hộp thư của bạn. Lúc đó khách vẫn bị giới hạn 2 tin mở đầu, cho tới khi chạy `bot_ho_tro_mo_dau.sql`.

## Nhật ký khi trục trặc

Supabase > Edge Functions > `bao-chu` > Logs: `bao-chu bot_job 404` (chưa chạy tệp database), `bao-chu bot ai 4xx/5xx` (AI lỗi), `bao-chu bot_say 4xx/5xx` (không gửi được câu trả lời; thường do tài khoản quản trị viên bị khách chặn hoặc gửi quá nhanh).

## Mã và bài thử

- `supabase/functions/bao-chu/index.ts`, `supabase/proposals/bot_ho_tro.sql` (+ `_rollback`, `_test`).
- `node --test tests/bot-ho-tro.test.mjs`: 16 bài với mạng giả. `bash supabase/tests/run_local.sh`: mục `bot_ho_tro`, 18 bài.
- Tin trả lời mẫu cho Facebook và ảnh có mã QR: `docs/moi-vao-app/`.
