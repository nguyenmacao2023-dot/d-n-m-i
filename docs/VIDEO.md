# Video cho tin đăng và bài Cộng đồng

Tệp đang nằm ở kho `videos` (riêng tư) của Supabase. Đặt khóa R2 thì video mới chuyển sang Cloudflare R2, video cũ vẫn xem được. Video trong tin nhắn chat vẫn ở kho chat như cũ.

| Phần | Tệp |
| --- | --- |
| Bảng, quyền, hạn mức | `supabase/proposals/video.sql`, rồi `video_han_muc.sql` (hoàn tác theo thứ tự ngược: `*_rollback.sql`) |
| Cấp đường dẫn ký sẵn, dọn kho | `supabase/functions/video/` (Verify JWT: tắt) |
| Giao diện | `js/services/video.js`, `js/ui/video-field.js`, `js/ui/video.js` |

Giới hạn: 20 MB và 60 giây mỗi video; một video mỗi tin hay bài; mỗi người 20 video một ngày. Bài và tin ẩn danh không có video. Form "Đăng tin cùng Sen" (chờ duyệt) chưa có ô video: đăng xong rồi mở **Sửa tin** để thêm.

| Kho | Mỗi người | Cả kho |
| --- | --- | --- |
| Supabase (đang dùng) | 100 MB | 600 MB |
| Cloudflare R2 | 200 MB | 9 GB |

Gói Supabase miễn phí: khoảng 1 GB lưu trữ (chung với ảnh và chat) và 5 GB lượt tải ra mỗi tháng. Video 10 MB được xem khoảng 500 lần là hết 5 GB. Theo dõi ở Supabase > Usage.

## Trạng thái

- Bản thử: đã chạy `video.sql` và triển khai hàm `video`, lưu ở Supabase. Chưa chạy `video_han_muc.sql`, chưa triển khai lại `video` và `account`.
- Xóa tài khoản thì tệp video của người đó xóa ngay. Xóa tin hay bài thì web gọi dọn luôn; video mới tải chưa quá 3 giờ đợi lượt dọn sau.
- Web chính: chưa bật (`video: false` trong `js/core/config.js`).

## Chuyển sang R2 (khi cần thêm chỗ)

Đặt ở Supabase > Edge Functions > Secrets: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Không gửi vào cuộc trò chuyện và không đưa vào GitHub.

CORS của kho (R2 > kho > Settings > CORS Policy):

```json
[{ "AllowedOrigins": ["https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app", "https://d-n-m-i-tau.vercel.app"], "AllowedMethods": ["GET", "PUT", "HEAD"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
```

## Trước khi bật trên web chính

1. Thử tải và xem thật trên bản thử, bằng iPhone và Android.
2. Chạy `video.sql` rồi `video_han_muc.sql`, triển khai hàm `video` và `account` ở dự án Production.
3. Đổi `video: true` trong `LIVE_READY`.
4. Nếu sau này dùng R2: nêu trong trang quyền riêng tư rằng video lưu ở Cloudflare; nên dùng kho riêng cho web chính.
