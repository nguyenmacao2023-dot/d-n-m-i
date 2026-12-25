# Trợ lý Sen

| Phần | Trạng thái |
| --- | --- |
| Hướng dẫn soạn sẵn và nút **Nghe Sen đọc** | Chạy trên máy người dùng, không tốn tiền |
| Trò chuyện (AI) | **Chưa bật trên web chính** (`LIVE_READY.sen` trong `js/core/config.js`) |

## Bật trò chuyện trên web chính

Làm trên staging trước, rồi mới làm trên Production.

1. Chạy `supabase/proposals/sen_chat.sql` (hoàn tác: `sen_chat_rollback.sql`).
2. Đặt secret `ANTHROPIC_API_KEY` trong Supabase. Không đưa khóa vào kho mã.
3. Cài hàm: `supabase functions deploy sen`.
4. Hỏi thử trên bản staging: câu gõ không dấu, câu ngoài lề, câu về tính năng không có.
5. Đổi `sen: false` thành `sen: true` rồi đưa lên.

Chỉ người đăng nhập mới trò chuyện được. Trần: 30 câu mỗi người một ngày, 500 câu cả ứng dụng một ngày.
Model mặc định `claude-haiku-5-5`, đổi bằng secret `SEN_MODEL`.

## Dạy Sen việc mới

1. Thêm một dòng vào `js/data/guide.js` và các khóa `guide.<mã>.*` trong ba tệp `js/i18n`.
2. Chạy `node tools/sen-kien-thuc.mjs`.
3. Cài lại hàm `sen` để phần trò chuyện biết việc mới.
