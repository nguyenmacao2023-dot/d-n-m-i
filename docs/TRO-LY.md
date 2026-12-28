# Trợ lý Sen

Sen là chú mèo nhỏ nổi trên màn hình (`js/ui/cat.js` vẽ, `js/ui/buddy.js` điều khiển). Kéo đi được và nhớ chỗ; nép sang mép khi đang gõ; ẩn ở bản đồ, trang có thanh hành động, ô soạn tin.

| Lựa chọn | Mã | Trạng thái |
| --- | --- | --- |
| **Hỗ trợ**: hướng dẫn soạn sẵn, nút đọc | `js/pages/guide.js`, `js/ui/speak.js` | Chạy trên máy, không tốn tiền |
| **Nói chuyện**: gõ, bấm để nói, trò chuyện liên tục (không cần gọi tên) | `js/ui/sen-talk.js`, `js/ui/sen-chat.js` | Bật trên web chính (`LIVE_READY.sen`); cần đăng nhập |
| **Chơi**: cho ăn, vuốt ve, ném len, đố tiếng Quảng | `js/ui/sen-play.js` | Chạy trên máy |
| **Cho nghỉ** | `js/ui/buddy.js` | Chạy trên máy |

Phần nói dùng nhận giọng nói của trình duyệt; máy không có thì nút micro ẩn đi. Chưa thử trên điện thoại thật.
Nghe liên tục chỉ chạy khi ứng dụng đang mở trên màn hình.

## Bật trò chuyện trên web chính

Làm trên staging trước, rồi mới làm trên Production.

1. Chạy `supabase/proposals/sen_chat.sql` (hoàn tác: `sen_chat_rollback.sql`).
2. Đặt secret `DEEPSEEK_API_KEY` trong Supabase. Không đưa khóa vào kho mã.
3. Cài hàm: `supabase functions deploy sen`.
4. Hỏi thử trên bản staging: câu gõ không dấu, câu ngoài lề, câu về tính năng không có.
5. Đổi `sen: false` thành `sen: true` rồi đưa lên.

Chỉ người đăng nhập mới trò chuyện được. Trần: 30 câu mỗi người một ngày, 500 câu cả ứng dụng một ngày.
Trả lời qua XAI247 (`https://xai247.xyz/v1`): model chính `glm-5.4`, dự phòng `deepseek-v4.1-flash`. Khóa mua qua nơi bán lại thì đặt thêm secret `SEN_API_URL` và nêu tên nơi đó trong trang Quyền riêng tư, đổi model chính bằng secret `SEN_MODEL`.

## Dạy Sen việc mới

1. Thêm một dòng vào `js/data/guide.js` và các khóa `guide.<mã>.*` trong ba tệp `js/i18n`.
2. Chạy `node tools/sen-kien-thuc.mjs`.
3. Cài lại hàm `sen` để phần trò chuyện biết việc mới.

## Sen dẫn từng bước

Mỗi việc trong `js/data/tours.js` là một chuỗi bước: số câu hướng dẫn và nút cần khoanh trên trang. Đổi giao diện (đổi nút, đổi trang) thì sửa bộ chọn ở đó; bài thử `32-dan-duong` sẽ báo khi vòng sáng không còn khớp.

Câu Sen đáp ngay trên máy (không qua AI, chỉ tiếng Việt): thời tiết, lễ tết, ngày giờ, đổi tiền, quán ăn, phòng trọ (lọc theo khu, giá trần), việc làm, "còn nữa không", "cái thứ hai", "mở bản đồ…", chào hỏi, số khẩn cấp, câu tiếng Quảng, tìm đồ đang bán, tuyến xe buýt, địa chỉ cơ quan, thời tiết ngày mai, đếm ngày tới lễ, tính nhẩm, "nói lại"/"nói chậm", hỏi nối sau khi xem phòng, việc ("còn ở Taipa thì sao", "rẻ hơn không"), chuyện cười, lời than buồn, lời khen. Câu nói không muốn sống được đáp nhẹ nhàng kèm số gọi khẩn cấp. Ô trò chuyện có nút gợi ý, đổi theo câu vừa trả lời. Sen còn đọc hạn giấy tờ đã ghi và tóm tắt "hôm nay có gì"; câu chứa hạn giấy tờ không được gửi cho AI. Số nói bằng chữ được đổi ra số; hỏi "có tin nhắn mới không" thì đếm tin và thông báo chưa đọc. Trêu Sen thì có nhiều câu đáp xoay vòng, rồi Sen rủ một việc trong ứng dụng; người ta "ừ" thì làm luôn. AI rủ thì ghi việc đó vào `offer` (chưa làm, hiện thành nút), và ứng dụng xoay vòng `VIỆC NÊN RỦ` gửi kèm để AI không rủ mãi một thứ. Đang buồn thì Sen chỉ an ủi, không mời chào. Hỏi thủ tục (gia hạn thẻ xanh, mất hộ chiếu, nợ lương, khám bệnh…) thì đọc lại `js/data/gov-tasks.js`, kèm nguồn và ngày xem. Luật nhận câu ở `js/core/sen-nhanh.js`, câu trả lời ở `js/services/sen-du-lieu.js`.

Câu không khớp luật nào thì tới AI. AI trả thêm `look`: một câu tra cứu theo dạng cho sẵn trong `supabase/functions/sen/index.ts`; ứng dụng tự tra bằng `lookUp` rồi hiện kết quả dưới lời dẫn. AI không thấy dữ liệu trên máy và không tự mở trang được. Bản web mới chạy được với hàm cũ (không có `look`), nên cài hàm trước hay sau đều được.

## Tên địa điểm nói lệch

`js/services/sen-cho-nao.js` gom tên các khu (`js/data/khu-vuc.js`), mốc quen (`js/data/moc-macao.js`) và mọi nơi trên bản đồ; `js/core/gan-am.js` so theo âm đọc nên "cam lùn", "hắc sau bản" vẫn ra Khu Cam Lùng, Hắc Sao Bản. Chạy trên máy, không tốn lượt AI.
Không đúng hẳn tên thì Sen nói là đang đoán; giống hai chỗ thì đưa cả hai. Câu có tên chỗ nhưng nói chuyện khác thì AI trả lời, kèm tên đúng trong phần thông tin gửi đi.
Dạy thêm cách gọi: ghi vào `khac` của khu đó, hoặc thêm một mốc vào `LANDMARKS`. Hai âm hay lẫn mà chưa nhận ra thì thêm vào bảng `CLOSE`, rồi thêm câu vào `tests/gan-am.test.mjs`.

## Tốc độ trả lời

- Hàm `sen` trả chữ dần khi ứng dụng gửi `stream: true`; ứng dụng bản cũ vẫn nhận trọn câu một lần.
- Model chính là `glm-5.4`. Nó lỗi, hoặc im quá 3,5 giây, thì hàm gọi thêm `deepseek-v4.1-flash`, bên nào có chữ trước thì lấy. Tán gẫu quá 4 giây chưa có chữ thì ứng dụng dùng câu soạn sẵn.
- Mở bảng trò chuyện là ứng dụng gửi `{ warm: true }` để đánh thức hàm; việc này không tính lượt.
- Khi nói chuyện: ngừng nói 1,5 giây là gửi luôn, và Sen đọc câu đầu ngay khi câu đó viết xong.
