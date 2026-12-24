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

`security_fixes.sql` đã chạy trên staging ngày 24/12/2026 (`v17_security_fixes`), CHƯA chạy ở Production.

| Mức | Lỗi | Cách vá |
| --- | --- | --- |
| Vừa | Bơm hoặc dìm được số lượt lưu của tin và số người theo dõi cửa hàng | `supabase/proposals/security_fixes.sql` |
| Vừa | Tiêu đề tin, tên hiển thị, tên cửa hàng, số điện thoại, tên khu vực và đường dẫn ảnh không giới hạn khoảng trắng: một người ghi vài MB là trang chủ của mọi khách phải tải thêm chừng ấy | `supabase/proposals/security_fixes.sql` mục 3 |
| Vừa | Người bị chặn vẫn bình luận, theo dõi, làm điện thoại người chặn reo | `supabase/proposals/block_scope.sql`, cần quyết định vì đổi cách chặn hoạt động |
| Thấp | Theo dõi rồi bỏ liên tục làm điện thoại reo mỗi lần; tệp trong thư mục con | `supabase/proposals/security_fixes.sql` |
| Thấp | Tệp trong thư mục con làm xóa tài khoản luôn lỗi | `supabase/proposals/account_subfolders.patch` |
| Thấp | Tin bị ẩn: chủ xóa rồi đăng lại được | Chưa có; cần quyết định có chặn xóa như cửa hàng không |

## Trước khi áp dụng

1. Chạy `bash supabase/tests/run_local.sh`. Mỗi đề xuất phải hỏng khi chưa vá, đạt hết khi đã vá, và hoàn tác sạch.
2. Dựng một staging mới thì kiểm dòng `push_url` (staging hiện tại đã kiểm ngày 24/12/2026, trỏ đúng vào chính nó): `select value from private.app_secret where name = 'push_url';` Kết quả phải có `orxwmpcytgmdqzpwbwqy`.
3. Áp dụng trên staging, thử tay, rồi mới tới Production. Mỗi bước cần chủ dự án duyệt.
