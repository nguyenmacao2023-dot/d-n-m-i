# Chuông Telegram của chủ chợ

Khi bật, mỗi lần có người **nhắn tin cho tài khoản quản trị viên** trên web, điện thoại của bạn rung vì có một tin mới trong Telegram. Tin ghi tên người nhắn, nội dung (đã dịch sang tiếng Việt nếu họ viết tiếng Indonesia, Philippines, Trung, Anh…) và nút **Vào trả lời** mở đúng cuộc trò chuyện trên web.

Telegram chỉ là **cái chuông của riêng bạn**. Khách không dùng Telegram và không thấy gì khác đi: họ vẫn nhắn và nhận trả lời trong mục Tin nhắn của web. Bạn không trả lời được ngay trong Telegram: bấm nút để mở web rồi trả lời ở đó.

> Trạng thái (31/12/2026): **bản thử (staging)** đã cài hàm, đã chạy tệp database, đã đặt secrets và đã nhận được tin Telegram thật. **Bản chính** đã cài hàm và chạy tệp database nhưng **chưa đặt secrets**, nên chưa reo (hàm trả `not_ready`). Hàm ở cả hai nơi ghim commit `55cdbf6`; sửa mã thì phải cài lại.
>
> Ngay sau khi chạy tệp database, lần gọi đầu có thể báo `bell_job 404` vì API chưa nạp lại danh sách hàm. Chạy `notify pgrst, 'reload schema';` hoặc đợi một lát.

## Chuông reo khi nào

| Việc | Chuông |
| --- | --- |
| Một thành viên nhắn cho tài khoản có vai trò **admin** (từ tin đăng của bạn, hoặc nút **Nhắn tin** ở trang cá nhân của bạn) | Reo |
| Cùng người đó gửi thêm tin trong vòng một phút | Không reo thêm (người ta hay gửi liền mấy tin ngắn) |
| Bạn đã mở đọc tin trước khi chuông kịp gửi | Không reo |
| Bạn trả lời khách; hai thành viên nhắn nhau | Không reo, và không có gì được gửi đi |
| Ngoài giờ (mặc định 21 giờ tới 9 giờ sáng, giờ Macao) | Tin vẫn tới Telegram nhưng **không rung, không kêu** |
| Quá 300 lần reo trong một ngày | Thôi reo tới hôm sau (chống người phá gửi dồn dập). Tin nhắn vẫn nằm đủ trong web |

Ảnh, tin thoại, video, vị trí: chuông chỉ ghi `[Ảnh]`, `[Tin thoại]`… chứ không gửi tệp sang Telegram.

Thông báo đẩy sẵn có của web (Cài đặt > Thông báo) vẫn chạy như cũ. Chuông Telegram thêm ba điều: reo cả khi máy chưa bật thông báo của web, có bản dịch tiếng Việt, và báo được cho hơn một người.

## Khách tìm bạn ở đâu

Chuông chỉ reo khi khách nhắn vào tài khoản quản trị viên. Hai lối sẵn có:

- Trang cá nhân của bạn: `<địa chỉ web>/#/nguoi-dung/<mã tài khoản của bạn>` rồi bấm **Nhắn tin**. Đây là đường dẫn nên dán vào tin trả lời tự động của trang Facebook. Khách phải đăng nhập (Đăng nhập nhanh: một chạm) mới nhắn được.
- Bất kỳ tin đăng nào của bạn: nút **Chat với người bán**.

Web chưa có nút "gọi nhân viên" riêng trong bảng trò chuyện của Sen. Khi thêm nút đó, chỉ cần cho nó mở trang cá nhân của quản trị viên; chuông không phải sửa gì.

## Việc bạn phải tự làm

Cần Telegram trên điện thoại và quyền vào Supabase của dự án. Khoảng 10 phút.

### Bước 1. Tạo bot báo tin

1. Trong Telegram, tìm **@BotFather** (có dấu tích xanh), bấm **Start**.
2. Gõ `/newbot`. Đặt tên hiển thị, ví dụ `Chợ Việt báo tin`. Đặt tên người dùng kết thúc bằng `bot`, ví dụ `choviet_baotin_bot`.
3. BotFather trả về một dãy dạng `123456789:AAbb...`. Đó là **mã bot**: ai có mã này thì gửi tin được dưới tên bot. **Không dán vào cuộc trò chuyện, không gửi cho ai, không đưa lên GitHub.**

### Bước 2. Cho bot biết phải nhắn cho ai

1. Mở bot vừa tạo (bấm đường dẫn `t.me/...` BotFather đưa), bấm **Start**. Chưa bấm Start thì Telegram không cho bot nhắn cho bạn.
2. Trên **trình duyệt của chính bạn**, mở `https://api.telegram.org/bot<MÃ BOT>/getUpdates` (thay `<MÃ BOT>` bằng mã ở bước 1, giữ nguyên chữ `bot` đứng trước).
3. Tìm đoạn `"chat":{"id":123456789`. Con số đó là **số của bạn**. Đóng tab lại và xóa địa chỉ này khỏi lịch sử trình duyệt, vì nó chứa mã bot.

Muốn thêm một nhân viên: họ cũng bấm **Start** ở bot, rồi bạn làm lại mục 2 để lấy số của họ. Tối đa 5 người.

### Bước 3. Đặt secrets trong Supabase

Supabase > **Edge Functions** > **Secrets**, thêm:

| Tên | Giá trị |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Mã bot ở bước 1 |
| `TELEGRAM_CHAT_ID` | Số của bạn ở bước 2. Nhiều người thì cách nhau bằng dấu phẩy: `111,222` |

Tùy chọn:

| Tên | Ý nghĩa | Mặc định |
| --- | --- | --- |
| `BELL_QUIET` | Giờ không rung, theo giờ Macao, dạng `từ-đến`. `off` là lúc nào cũng rung | `21-9` |
| `BELL_ALL_DAY` | Số lần reo tối đa mỗi ngày | `300` |
| `SITE_URL` | Địa chỉ web để nút "Vào trả lời" mở | `https://d-n-m-i-tau.vercel.app` |

Khóa AI để dịch (`DEEPSEEK_API_KEY`) là khóa Sen đang dùng, đã có sẵn. Không có khóa này thì chuông vẫn reo, chỉ không có bản dịch.

### Bước 4. Cài hàm

Nhờ người làm kỹ thuật (hoặc Claude) chạy:

```
supabase functions deploy bao-chu --no-verify-jwt
```

`--no-verify-jwt` là bắt buộc: database gọi hàm mà không có khóa Supabase. Thay vào đó hàm chỉ làm việc khi yêu cầu mang đúng khóa riêng lưu trong database (`bell_key`).

### Bước 5. Chạy tệp database

Supabase > SQL Editor > dán nội dung `supabase/proposals/chuong_telegram.sql` > Run. Làm ở bản thử trước, bản chính sau.

Tệp này thêm một trigger trên bảng `messages` và một hàm `bell_job`. Không thêm bảng, không đổi dữ liệu đang có. Địa chỉ hàm tự lấy theo địa chỉ hàm `push` của cùng dự án.

### Bước 6. Thử

1. Dùng một tài khoản khác (hoặc nhờ một người), mở trang cá nhân của tài khoản quản trị viên, bấm **Nhắn tin**, gửi `xin chào`.
2. Trong vài giây Telegram phải có tin `🔔 <tên> nhắn bạn` kèm nút **Vào trả lời**. Bấm nút: web mở đúng cuộc trò chuyện đó.
3. Gửi thêm một câu tiếng Anh hoặc Indonesia sau hơn một phút: tin Telegram phải có bản dịch tiếng Việt ở trên và dòng `Gốc:` ở dưới.

## Cách tắt

- **Nhanh nhất:** trong Telegram, mở bot > bấm tên bot > **Stop bot** (hoặc tắt thông báo của bot nếu chỉ muốn im).
- **Tắt hẳn:** chạy `supabase/proposals/chuong_telegram_rollback.sql`. Không mất tin nhắn nào.
- **Lộ mã bot:** nhắn `/revoke` cho @BotFather để đổi mã, rồi đặt lại secret `TELEGRAM_BOT_TOKEN`.

## Điều cần biết trước khi bật

1. **Nội dung tin nhắn đi qua Telegram.** Tên hiển thị và phần chữ của tin khách gửi cho bạn được gửi tới máy chủ Telegram và nằm trong lịch sử trò chuyện của bot trên mọi máy bạn đăng nhập Telegram. Ai cầm điện thoại đó đều đọc được. Chỉ thêm số của người bạn tin. Trang Quyền riêng tư đã ghi điều này.
2. **Bản dịch là máy dịch.** Chuyện tiền bạc, giấy tờ, ngày giờ: đọc dòng `Gốc:` hoặc mở web xem lại trước khi trả lời. Số điện thoại, số tài khoản không gửi cho AI: chúng được cất ra trước khi dịch rồi đặt về đúng chỗ; AI làm rơi hay bịa số thì chuông bỏ bản dịch, chỉ gửi bản gốc.
3. **Chi phí.** Telegram không tính tiền. Mỗi tin không phải tiếng Việt tốn một lượt gọi AI ngắn, trừ vào cùng khóa XAI247 với Sen; trần 300 lần reo một ngày cũng là trần số lượt dịch.
4. **Chuông hỏng không làm hỏng chat.** Telegram sập, sai mã hay hết lượt thì tin nhắn vẫn lưu và hiện trong web như thường; chỉ không có tiếng chuông.
5. **Ngoài giờ không có tin tổng kết.** Tin vẫn tới từng cái, chỉ là không rung. Bản này chưa có tin nhắc "khách chờ 30 phút" hay tổng kết cuối ngày.

## Khi có trục trặc

Supabase > Edge Functions > `bao-chu` > **Logs**. Hàm chỉ ghi trạng thái, không ghi nội dung tin:

| Dòng nhật ký | Nghĩa | Cách sửa |
| --- | --- | --- |
| `bao-chu not ready` | Thiếu hoặc sai dạng `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Xem lại bước 3. Số người nhận phải là số, không phải `@tên` |
| `bao-chu telegram 401` | Mã bot sai hoặc đã đổi | Đặt lại `TELEGRAM_BOT_TOKEN` |
| `bao-chu telegram 403` | Người nhận chưa bấm Start, hoặc đã Stop bot | Mở bot, bấm Start |
| `bao-chu telegram 400` | Số người nhận sai, hoặc Telegram không nhận một trường trong tin | Xem lại bước 2. Nếu số đúng mà vẫn 400: báo người làm kỹ thuật kiểm tên trường của `sendMessage` trong `supabase/functions/bao-chu/index.ts` với tài liệu Bot API |
| `bao-chu bell_job 404` | Chưa chạy tệp database | Bước 5 |
| `bao-chu ai 4xx/5xx` | AI dịch lỗi | Chuông vẫn reo với bản gốc. Xem khóa `DEEPSEEK_API_KEY` |
| Không có dòng nào | Database chưa gọi hàm | Kiểm `select name from private.app_secret where name like 'bell%'` có hai dòng; người nhận tin phải có vai trò `admin` trong `user_roles` |

## Mã và bài thử

- Hàm: `supabase/functions/bao-chu/index.ts`. Database: `supabase/proposals/chuong_telegram.sql` (+ `_rollback`, `_test`).
- `node --test tests/chuong-telegram.test.mjs`: 17 bài với mạng giả (dịch, che số, chống chèn thẻ HTML, giờ không rung, nhật ký không lộ nội dung).
- `bash supabase/tests/run_local.sh`: mục `chuong_telegram`, 16 bài trên Postgres tạm (ai gọi được gì, khi nào reo, hoàn tác sạch).
- Chưa thử được: gọi Telegram thật, pg_net thật gọi hàm thật.
