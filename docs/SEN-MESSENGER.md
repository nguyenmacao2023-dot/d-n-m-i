# Sen trả lời tin nhắn của trang Facebook (Messenger)

Khi bật, ai nhắn tin cho **trang Facebook của Chợ Việt Macao** sẽ được mèo Sen trả lời tự động, bằng đúng thứ tiếng họ viết (Việt, Trung giản thể, Anh, Indonesia). Bản đầu chỉ đọc và trả lời **chữ**.

> Trạng thái (30/12/2026): mã đã viết và thử bằng mạng giả. **Chưa** cài hàm, **chưa** chạy tệp database, **chưa** nối với Facebook. Công tắc mặc định **TẮT**.
>
> Lúc viết tài liệu này, máy viết **không mở được trang tài liệu của Meta** (developers.facebook.com), chỉ đọc được qua kết quả tìm kiếm. Chỗ nào ghi **"cần kiểm lại trên trang Meta"** là chỗ tên nút hay con số có thể khác với màn hình bạn thấy. Meta đổi giao diện thường xuyên: nếu tên nút khác đi, hãy tìm nút có nghĩa tương tự.

## Sen làm gì và không làm gì

| Việc | Cách Sen xử lý |
| --- | --- |
| Khách nhắn chữ | Sen trả lời bằng AI, theo kiến thức sẵn có về ứng dụng và các cơ quan ở Macao |
| Khách hỏi dữ liệu thật (phòng trọ, việc làm, xe buýt, thời tiết, tỷ giá…) | Sen nói phần biết chắc rồi mời mở web. Trên Messenger Sen **không** tra được tin đăng như trong ứng dụng |
| Khách gửi ảnh, nhãn dán, giọng nói, tệp | Một câu soạn sẵn mời gõ chữ hoặc mở web. Không gọi AI |
| Tin đầu tiên của mỗi người | Sen tự giới thiệu là **trợ lý tự động (AI)**, câu trả lời có thể sai, kèm đường dẫn trang Quyền riêng tư |
| Khách nhắn "gặp người" (hoặc "human", "人工") | Sen báo một câu rồi **im 24 giờ** với người đó, để bạn tự trả lời trong hộp thư của trang. Khách nhắn "Sen" thì Sen trả lời lại |
| Một người nhắn quá nhiều | Mỗi người 30 lượt một ngày, cả trang 1.500 lượt một ngày. Quá thì Sen báo một câu mời mở web rồi thôi |
| Số điện thoại, số tài khoản trong tin | Được che thành `[số]` trước khi gửi cho AI |

Sen **không** tự nhắn trước cho ai, không gửi quảng cáo, không đọc ảnh.

**Lưu ý khi bạn tự trả lời khách:** Sen không biết bạn đang trả lời. Nếu khách chưa nhắn "gặp người" mà bạn muốn tự nói chuyện, hãy tắt công tắc (mục "Cách tắt") hoặc nhờ khách nhắn "gặp người", kẻo Sen chen vào.

## Việc bạn phải tự làm

Làm theo đúng thứ tự. Cần máy tính, tài khoản Facebook đang là **quản trị viên của trang**, và quyền vào Supabase của dự án.

### Bước 1. Chạy tệp database

Supabase > SQL Editor > dán nội dung tệp `supabase/proposals/sen_messenger.sql` > Run. Làm ở bản thử trước, bản chính sau. (Phải đã chạy `doi_meo.sql`, tức là trang Văn phòng đã có công tắc cho từng bé mèo.)

Muốn gỡ: chạy `supabase/proposals/sen_messenger_rollback.sql`.

### Bước 2. Tạo app trên Meta for Developers

1. Mở https://developers.facebook.com, đăng nhập bằng tài khoản Facebook quản trị trang, bấm **My Apps** > **Create App**.
2. Chọn loại app có **Messenger** (ví dụ mục "Engage with customers on Messenger from Meta" hoặc loại "Business"). *Tên mục cần kiểm lại trên trang Meta.*
3. Đặt tên app (ví dụ "Sen Cho Viet Macao"), điền email liên hệ. Nếu được hỏi "Business portfolio", chọn tài khoản doanh nghiệp của bạn nếu có.
4. Trong app, tìm sản phẩm **Messenger** và bấm **Set up** (nếu chưa có sẵn).

### Bước 3. Lấy ba mã bí mật

Ba mã này là chìa khóa: **không dán vào cuộc trò chuyện, không gửi cho ai, không đưa lên GitHub.** Chỉ dán thẳng vào Supabase ở bước 4.

| Tên | Lấy ở đâu |
| --- | --- |
| `MESSENGER_APP_SECRET` | App > **App settings** > **Basic** > ô **App secret** > bấm **Show** |
| `MESSENGER_PAGE_TOKEN` | App > **Messenger** > **Messenger API Settings** > phần **Access Tokens** (hoặc "Generate access tokens"): bấm **Add or remove Pages** (hoặc "Connect"), chọn trang Chợ Việt Macao, cấp quyền, rồi bấm **Generate token** cạnh tên trang. Chép ngay vì Meta chỉ hiện một lần. *Tên nút cần kiểm lại trên trang Meta* |
| `MESSENGER_VERIFY_TOKEN` | **Bạn tự nghĩ ra**: một chuỗi dài khó đoán (chừng 30 chữ và số, không dấu cách). Dùng ở cả Supabase lẫn Meta |

### Bước 4. Đặt secrets trong Supabase

Supabase > **Edge Functions** > **Secrets** > thêm ba tên ở bảng trên, mỗi tên một giá trị.

- Các khóa AI của Sen (`DEEPSEEK_API_KEY`, và `SEN_GPT_KEY`, `SEN_API_URL` nếu đang dùng) đã có sẵn: không cần đặt lại.
- Nên đặt thêm `SITE_URL` = địa chỉ web của chợ (ví dụ `https://d-n-m-i-tau.vercel.app`). Không đặt thì hàm dùng địa chỉ này.
- Tùy chọn: `MESSENGER_PER_DAY` (số lượt mỗi người mỗi ngày, mặc định 30), `MESSENGER_ALL_DAY` (cả trang, mặc định 1500), `MESSENGER_GRAPH_VERSION` (xem mục "Phiên bản Graph API").

### Bước 5. Cài hàm

Nhờ người làm kỹ thuật (hoặc Claude) chạy:

```
supabase functions deploy sen-messenger --no-verify-jwt
supabase functions deploy sen
```

- `--no-verify-jwt` (tức **Verify JWT: tắt**) là bắt buộc: Meta không có khóa của Supabase. Thay vào đó hàm tự kiểm chữ ký của Meta trên từng tin, sai chữ ký thì từ chối.
- Cài lại cả `sen` vì hai hàm dùng chung một tệp "bộ não" (`supabase/functions/_chung/sen-nao.ts`).

Địa chỉ webhook của bạn sẽ là:

```
https://<mã-dự-án>.supabase.co/functions/v1/sen-messenger
```

(`<mã-dự-án>` xem ở Supabase > Project Settings > General > Reference ID.)

### Bước 6. Điền địa chỉ webhook bên Meta

1. App > **Messenger** > **Messenger API Settings** > phần **Webhooks** (hoặc "Configure webhooks").
2. **Callback URL**: dán địa chỉ ở bước 5. **Verify token**: dán đúng chuỗi `MESSENGER_VERIFY_TOKEN` bạn đã đặt.
3. Bấm **Verify and save**. Báo lỗi thì xem mục "Khi có trục trặc".
4. Ở dòng tên trang, bấm **Add subscriptions** (chọn sự kiện) và **chỉ tick `messages`**. Không cần tick gì khác. (Lỡ tick `message_echoes`, `message_deliveries`, `message_reads`, `messaging_postbacks` cũng không sao: hàm bỏ qua các loại đó.)

### Bước 7. Bật công tắc và thử

1. Mở web chợ bằng tài khoản quản trị > **Văn phòng** (`#/van-phong`) > bấm vào bàn **Sen** > bật **"Sen trả lời Messenger"**. (Công tắc chỉ hiện sau khi đã làm bước 1.)
2. Dùng Facebook của chính bạn (người có vai trò trong app), nhắn cho trang: `xin chào`.
3. Phải thấy: tin giới thiệu "mình là Sen, trợ lý tự động (AI)…", rồi câu trả lời.
4. Thử thêm: gửi một ảnh (phải nhận câu mời gõ chữ), nhắn `gặp người` (Sen báo ngừng 24 giờ), nhắn `Sen` (Sen trả lời lại), nhắn bằng tiếng Anh và tiếng Trung.

**Lúc app còn ở chế độ thử (Development):** chỉ những người có vai trò trong app (quản trị viên, nhà phát triển, người thử) nhắn thì Sen mới nhận được tin. Muốn mọi khách đều được trả lời, xem mục kế.

### Bước 8. Mở cho mọi khách

Theo kết quả tìm kiếm tài liệu Meta: mức quyền mặc định (Standard Access) chỉ cho dữ liệu của người có vai trò trong app hoặc trang; muốn nhận tin của **mọi người** thì quyền `pages_messaging` cần **Advanced Access**, tức phải qua **App Review**, và app dùng bởi người ngoài thì cần **xác minh doanh nghiệp (Business Verification)**. Điều này **khác** với nhận định sơ bộ ban đầu rằng "chỉ nhắn cho trang của chính mình thì không cần App Review". **Cần kiểm lại trên trang Meta** (App > **App Review** > **Permissions and Features** > dòng `pages_messaging`) trước khi tin vào bên nào. Việc cần làm nếu Meta đòi:

1. App > **App settings** > **Basic**: điền **Privacy Policy URL** = `<địa chỉ web>/quyen-rieng-tu.html`, biểu tượng app, danh mục.
2. Xin **Advanced Access** cho `pages_messaging`: mô tả "trợ lý tự động trả lời câu hỏi của khách nhắn cho trang, có nói rõ là AI và có cách gặp người thật", kèm video quay màn hình bước 7.
3. Làm **Business Verification** nếu được yêu cầu (cần giấy tờ doanh nghiệp).
4. Chuyển app sang **Live**.

## Cách tắt

- **Tắt nhanh nhất:** Văn phòng > Sen > tắt "Sen trả lời Messenger". Có tác dụng ngay, Sen im hẳn, không tốn lượt AI. Tin khách gửi vẫn nằm trong hộp thư của trang để bạn tự trả lời.
- **Tắt hẳn phía Meta:** App > Messenger > Webhooks > bỏ đăng ký trang (Remove subscription).
- **Lộ mã bí mật:** vào Meta tạo lại mã trang (Generate token) và đổi App secret (Reset), rồi đặt lại secrets trong Supabase.

## Chi phí

- **Meta:** dùng Messenger Platform để trả lời khách trong 24 giờ không mất phí. *(Cần kiểm lại trên trang Meta nếu sau này dùng tin nhắn quảng cáo.)*
- **AI:** mỗi câu trả lời là một lượt gọi AI như Sen trong ứng dụng, trừ vào cùng khóa XAI247. Lời dặn gửi kèm mỗi lượt khá dài nên mỗi lượt tốn hơn một câu hỏi thường. Trần mặc định 1.500 lượt một ngày cho cả trang; muốn chắc tay hơn thì đặt `MESSENGER_ALL_DAY` nhỏ lại (ví dụ 300).
- **Supabase:** mỗi tin là một lần gọi hàm và vài lệnh database nhỏ. Nằm trong gói đang dùng trừ khi tin nhắn rất nhiều.
- Số lượt Messenger **chưa** hiện ở bàn Tiền trong Văn phòng. Xem tạm bằng SQL: `select * from private.messenger_day order by day desc;`

## Rủi ro cần biết

1. **Xác minh doanh nghiệp.** Nhật ký thay đổi của Meta có ghi: app không hoàn tất xác minh doanh nghiệp trước hạn thì không gửi nhận tin Messenger được nữa và bị thu quyền `pages_messaging`. Máy viết **không đọc được ngày hạn cụ thể**: cần kiểm lại trên trang Meta (Messenger Platform > Changelog, và mục thông báo trong App Dashboard).
2. **Quy định 24 giờ.** Trang chỉ được trả lời trong 24 giờ kể từ tin gần nhất của khách (có thể tới 7 ngày nếu khách tới từ quảng cáo bấm-để-nhắn). Sen luôn trả lời ngay nên không phạm; tin cũ quá 23 giờ thì hàm bỏ qua. Khi **bạn** tự trả lời sau 24 giờ, Facebook có thể không cho gửi.
3. **Phải nói rõ là máy.** Chính sách của Meta yêu cầu (ở nơi luật đòi) và khuyên (ở mọi nơi) báo cho khách biết họ đang nói chuyện với máy, lúc bắt đầu, sau khi im lâu, và khi chuyển từ người sang máy. Sen đã làm cả ba. Đừng xóa câu giới thiệu.
4. **Sen có thể nói sai.** Sen trên Messenger không tra tin đăng, luật, thủ tục như trong ứng dụng, nên với chuyện giấy tờ, luật, tiền bạc Sen được dặn chỉ nói điều chắc và mời mở web hoặc hỏi cơ quan. Vẫn nên thỉnh thoảng đọc lại hộp thư của trang.
5. **Mã trang hết hạn hoặc bị thu.** Đổi mật khẩu Facebook, gỡ quyền quản trị trang, hay Meta thu quyền thì Sen im (nhật ký hàm ghi `messenger send 400 190`). Tạo lại mã ở bước 3 và đặt lại secret.
6. **Phiên bản Graph API cũ đi.** Xem mục dưới.
7. **Chưa dùng Handover Protocol.** "Gặp người" hiện chỉ là Sen im 24 giờ; chưa chuyển cuộc trò chuyện cho hộp thư trang theo cách chính thức của Meta (pass_thread_control), vì chưa đọc được tài liệu để làm cho đúng. Bạn phải tự mở hộp thư trang để thấy ai đang chờ; Sen chưa báo cho bạn.

## Phiên bản Graph API

Hàm gọi `https://graph.facebook.com/v26.0/me/messages`. Số `v26.0` lấy từ kết quả tìm kiếm (trang tham khảo của Meta ghi "Graph API Reference v26.0"), **chưa kiểm trực tiếp**. Meta ra bản mới vài lần mỗi năm và tắt bản cũ sau khoảng hai năm. Xem bản hiện hành ở App Dashboard (App settings > Advanced > "Upgrade API version") rồi đặt secret `MESSENGER_GRAPH_VERSION` (ví dụ `v27.0`) nếu khác. Không cần sửa mã.

## Khi có trục trặc

| Hiện tượng | Nguyên nhân thường gặp |
| --- | --- |
| Meta báo không xác minh được Callback URL | Chưa cài hàm; chưa tắt Verify JWT; `MESSENGER_VERIFY_TOKEN` trong Supabase khác chuỗi điền bên Meta; đặt secret xong chưa cài lại hàm |
| Nhắn mà Sen không trả lời gì | Công tắc đang tắt; chưa chạy tệp database; chưa tick sự kiện `messages`; app còn ở chế độ thử mà người nhắn không có vai trò trong app; người đó đã nhắn "gặp người" trong 24 giờ qua |
| Nhật ký hàm ghi `403` cho mọi yêu cầu POST | `MESSENGER_APP_SECRET` sai (chữ ký không khớp) |
| Nhật ký ghi `messenger send 400 190` | Mã trang hết hạn hoặc sai |
| Nhật ký ghi `messenger send 403 10` hoặc `200` | Thiếu quyền `pages_messaging`, hoặc đã quá 24 giờ |
| Nhật ký ghi `messenger messenger_take 404` | Chưa chạy `sen_messenger.sql` |
| Sen chỉ nói "đang trục trặc" | Khóa AI hết tiền hoặc nơi bán AI lỗi (giống Sen trong ứng dụng) |

Nhật ký hàm: Supabase > Edge Functions > `sen-messenger` > Logs. Nhật ký **không** chứa nội dung tin nhắn hay danh tính người nhắn, chỉ có trạng thái và mã lỗi.

## Dữ liệu và quyền riêng tư

- Không lưu tên, ảnh hay mã Facebook (PSID) của khách. Database chỉ giữ một mã băm có muối của PSID (muối là App Secret, chỉ máy chủ biết).
- Giữ tối đa **6 câu gần nhất** của mỗi người (đã che số), **mỗi câu tự xóa sau 24 giờ**; người im 24 giờ thì xóa cả dòng. Có lịch dọn mỗi giờ.
- Tin nhắn đi qua Meta, rồi máy chủ của ứng dụng, rồi XAI247 và model AI (GPT, GLM hoặc DeepSeek). Trang Quyền riêng tư đã ghi đoạn này bằng ba thứ tiếng.
- Tin nhắn gốc vẫn nằm trong hộp thư của trang trên Facebook như mọi tin gửi cho trang: đó là phần của Meta, ứng dụng không xóa được.

## Cho người làm kỹ thuật

| Phần | Tệp |
| --- | --- |
| Hàm webhook | `supabase/functions/sen-messenger/index.ts` (Verify JWT: tắt) |
| Bộ não dùng chung (gọi AI, lời dặn hệ thống) | `supabase/functions/_chung/sen-nao.ts`, dùng bởi `sen` và `sen-messenger` |
| Database | `supabase/proposals/sen_messenger.sql`, `_test.sql`, `_rollback.sql` |
| Công tắc | bàn `messenger` trong `private.cats`; nút nằm trong bảng của bàn Sen ở `js/pages/office.js` |
| Bài thử | `tests/sen-messenger.test.mjs` (mạng giả), `bash supabase/tests/run_local.sh` |

Luồng: Meta gọi POST → kiểm `X-Hub-Signature-256` (HMAC-SHA256 thân thô với App Secret) → trả 200 ngay → phần còn lại chạy trong `EdgeRuntime.waitUntil` → `messenger_take` (công tắc, chống trùng theo `mid`, gặp người, giới hạn lượt) → AI → Send API → `messenger_keep`.

`js/services/sen-tra.js` (phần tìm tài liệu kèm câu hỏi trong ứng dụng) **không** chạy ở máy chủ trong bản này: nó kéo theo `js/core/i18n.js` (đụng tới `document`) và cả kho dữ liệu của web. Vì vậy Sen trên Messenger trả lời theo `kien-thuc.ts` và mời mở web cho chuyện cần tra cứu.

Chưa làm: Handover Protocol; báo cho chủ trang khi có người xin gặp; tự im khi chủ trang đang trả lời tay; đọc ảnh và giọng nói; nút bấm nhanh (quick replies); hiện số lượt Messenger ở Văn phòng; Instagram, WhatsApp, Zalo.

### Đã kiểm và chưa kiểm trong tài liệu Meta (30/12/2026)

Máy viết không mở được developers.facebook.com. Các điểm dưới đây chỉ đọc qua **tóm tắt của công cụ tìm kiếm** trên các trang tài liệu chính thức, không phải đọc nguyên văn:

- Xác minh webhook: so `hub.verify_token`, đúng thì trả 200 kèm `hub.challenge`, sai thì 403.
- Chữ ký: `X-Hub-Signature-256` = `sha256=` + HMAC-SHA256 của thân thô với App Secret.
- Meta chờ webhook tối đa khoảng 20 giây (trang FAQ), nên trả 200 ngay và xử lý sau; gửi hỏng thì Meta gửi lại nhiều lần, thưa dần (tài liệu chung nói tới 36 giờ; riêng Messenger có nhịp khác, chưa rõ) nên phải chống trùng.
- Tin chữ của Send API: UTF-8, dưới 2000 ký tự. `messaging_type: RESPONSE` cho câu trả lời trong khung 24 giờ. `sender_action: typing_on` phải là một yêu cầu riêng, tự tắt sau 20 giây.
- Sự kiện `messages`: có `sender` (PSID), `recipient`, `timestamp`, `message.mid`, `text` hoặc `attachments` (image, video, audio, file, reel, ig_reel, fallback). Tin vọng lại có `is_echo`.
- Nhãn dán: sau 30/8/2026 webhook chỉ gửi loại `sticker` (không còn kèm loại `image`). Hàm coi mọi tin không có chữ là "không phải chữ" nên không bị ảnh hưởng.
- Khung trả lời chuẩn 24 giờ; tới 7 ngày cho khách tới từ quảng cáo bấm-để-nhắn (mục 28/9/2026 trong changelog).
- Chính sách: nên/ phải báo cho khách biết đang nói chuyện với máy.
- Supabase: `EdgeRuntime.waitUntil(promise)` giữ hàm chạy sau khi đã trả lời (trang Background Tasks).

**Chưa kiểm được:** phiên bản Graph API hiện hành; dạng chính xác của địa chỉ Send API (`/me/messages` hay `/<PAGE-ID>/messages`, mã truy cập trong địa chỉ hay trong tiêu đề); ngày hạn xác minh doanh nghiệp; có cần App Review cho trang của chính mình không (kết quả tìm kiếm nghiêng về **có**, xem bước 8); chi tiết Handover Protocol; tên các nút trong App Dashboard; chính sách dành riêng cho trợ lý AI nếu có.
