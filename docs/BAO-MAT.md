# Bảo mật

Việc còn lại và thứ tự áp dụng: [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Rà soát ngày 24/12/2026 trên mã nguồn và Postgres tạm ở máy. Chưa kiểm tra cấu hình của Supabase và Vercel đang chạy thật.

## Ai làm được gì

| Vai | Đọc | Ghi |
| --- | --- | --- |
| Khách | Tin, cửa hàng, bài công khai, hồ sơ công khai, địa điểm đã duyệt | Không gì cả. Hàm duy nhất gọi được là `login_handle` |
| Thành viên | Thêm phần của chính mình và cuộc trò chuyện mình tham gia | Phần của chính mình; không tự đặt được chủ, vai trò, dấu xác minh, trạng thái ẩn |
| Người bị chặn | Như thành viên | Không nhắn, không gọi được. Vẫn bình luận và theo dõi được |
| Thương gia | Như thành viên | Thêm cửa hàng của mình |
| Quản trị viên | Báo cáo, đơn, địa điểm chờ duyệt, bài và hồ sơ riêng tư | Ẩn, duyệt, đổi vai trò. Không đọc được tin nhắn ngoài phần bị báo cáo |

`supabase/tests/99g_ma_tran_quyen_test.sql` khóa bảng này lại: mở thêm quyền cho hàm, bảng hay cột mà không sửa bài thử thì bài thử hỏng. Khóa publishable nằm trong mã là chủ ý; quyền do RLS quyết định.

## Lỗi đã biết, chưa vá trên hệ thống thật

`security_fixes.sql` đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại: đã vá số lượt lưu và theo dõi, độ dài chữ (8-1), tệp trong thư mục con, theo dõi rồi bỏ liên tục.

| Mức | Lỗi | Cách vá |
| --- | --- | --- |
| Vừa | Người bị chặn vẫn bình luận, theo dõi, làm điện thoại người chặn reo | `supabase/proposals/block_scope.sql`: đã chạy trên staging và Production ngày 25/12/2026 |
| Thấp | Tệp trong thư mục con làm xóa tài khoản luôn lỗi | Sửa trong `supabase/functions/account/index.ts` (28/12/2026); cần triển khai lại hàm trên Production |
| Vừa | Khách đọc được tên và vai trò của mọi thành viên qua `public_authors`, kể cả hồ sơ riêng tư | `supabase/proposals/authors_private.sql`, chưa chạy ở đâu |
| Vừa | Quán đã xác minh đổi số điện thoại, địa chỉ, ghim, nghề vẫn giữ dấu ✔ | `supabase/proposals/badge_reset.sql`, chưa chạy ở đâu |
| Vừa (chỉ staging, nơi đã có đăng ẩn danh) | Bình luận ẩn danh gửi lại sau một lần gửi đứng tên mang cùng mã `client_id`, cột ai cũng đọc được; `private.anon_authors` chưa bật RLS | `supabase/proposals/anonymous_posts_kin.sql`, chưa chạy ở đâu |
| Thấp | Tin bị ẩn: chủ xóa rồi đăng lại được | Chưa có; cần quyết định có chặn xóa như cửa hàng không |

## Trước khi áp dụng

1. Chạy `bash supabase/tests/run_local.sh`. Mỗi đề xuất phải hỏng khi chưa vá, đạt hết khi đã vá, và hoàn tác sạch.
2. Dựng một staging mới thì kiểm dòng `push_url` (staging hiện tại đã kiểm ngày 24/12/2026, trỏ đúng vào chính nó): `select value from private.app_secret where name = 'push_url';` Kết quả phải có `orxwmpcytgmdqzpwbwqy`.
3. Áp dụng trên staging, thử tay, rồi mới tới Production. Mỗi bước cần chủ dự án duyệt.
