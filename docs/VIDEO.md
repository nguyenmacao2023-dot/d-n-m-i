# Video cho tin đăng và bài Cộng đồng

Tệp nằm ở Cloudflare R2 (kho riêng tư). Database chỉ giữ thẻ ghi. Video trong tin nhắn chat vẫn ở Supabase như cũ.

| Phần | Tệp |
| --- | --- |
| Bảng, quyền, hạn mức | `supabase/proposals/video.sql` (hoàn tác: `video_rollback.sql`) |
| Cấp đường dẫn ký sẵn, dọn kho | `supabase/functions/video/` (Verify JWT: tắt) |
| Giao diện | `js/services/video.js`, `js/ui/video-field.js`, `js/ui/video.js` |

Giới hạn: 20 MB và 60 giây mỗi video; một video mỗi tin hay bài; mỗi người 200 MB và 20 video một ngày; cả kho 9 GB. Bài và tin ẩn danh không có video. Form "Đăng tin cùng Sen" (chờ duyệt) chưa có ô video: đăng xong rồi mở **Sửa tin** để thêm.

## Trạng thái

- Bản thử: đã chạy `video.sql` và triển khai hàm `video`. Chờ đặt khóa R2.
- Web chính: chưa bật (`video: false` trong `js/core/config.js`).

## Khóa R2

Đặt ở Supabase > Edge Functions > Secrets: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Không gửi vào cuộc trò chuyện và không đưa vào GitHub.

CORS của kho (R2 > kho > Settings > CORS Policy):

```json
[{ "AllowedOrigins": ["https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app", "https://d-n-m-i-tau.vercel.app"], "AllowedMethods": ["GET", "PUT", "HEAD"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
```

## Trước khi bật trên web chính

1. Thử tải và xem thật trên bản thử, bằng iPhone và Android.
2. Thêm vào trang quyền riêng tư: video lưu ở Cloudflare.
3. Chạy `video.sql`, triển khai hàm `video`, đặt khóa R2 ở dự án Production (nên dùng kho riêng).
4. Đổi `video: true` trong `LIVE_READY`.
