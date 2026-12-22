# Phần cộng đồng trên Supabase: bản chờ duyệt

File: `supabase/migrations/20261222120000_social_discovery.sql`. **Chưa chạy trên dự án Supabase nào.** Chạy sau `supabase/schema.sql`, chỉ thêm bảng/cột và siết quyền, không xóa dữ liệu.

## Bảng

| Bảng | Dùng để |
|---|---|
| `profiles` (có sẵn) | Thêm giới thiệu, công khai/riêng tư, số người theo dõi |
| `posts` (mới) | Bài cộng đồng, hoặc một dòng trỏ tới `listings` |
| `post_media` (mới) | Tối đa 4 ảnh mỗi bài |
| `post_likes` (mới) | Mỗi người thích một bài một lần. Tin rao vặt dùng `favorites` có sẵn |
| `post_comments` (mới) | Bình luận và trả lời, hai tầng |
| `user_follows` (mới) | Theo dõi người, cấm tự theo dõi. Cửa hàng vẫn dùng `store_follows` |
| `notifications` (mới) | Do hệ thống tạo khi có thích, bình luận, trả lời, theo dõi |
| `reports` (có sẵn) | Thêm loại nội dung bị báo cáo và người xử lý |

## Ai làm được gì

| | Khách | Người dùng | Quản trị viên |
|---|---|---|---|
| Bài công khai | Xem | Xem, thích, bình luận | Xem |
| Bài cho người theo dõi | Không | Nếu đang theo dõi | Xem |
| Bài chỉ mình tôi | Không | Chỉ chủ bài | Xem |
| Sửa, xóa bài | Không | Chỉ bài của mình | Chỉ ẩn/hiện |
| Số điện thoại trong hồ sơ | Không | Chỉ của mình | Không |
| Báo cáo | Không | Gửi | Xem, xử lý |

- Người dùng xóa bài thì bài mất hẳn. Xóa bình luận thì còn dòng trống để giữ câu trả lời. Quản trị viên chỉ ẩn, chủ bài không tự bỏ ẩn được.
- Báo cáo không bao giờ tự xóa nội dung và vẫn còn sau khi bài bị xóa.
- Quyền quản trị nằm ở `user_roles`, chỉ thêm được trong Supabase Dashboard.
- Ảnh: JPG/PNG/WebP, tối đa 5 MB, mỗi người một thư mục riêng, chỉ người xem được bài mới xem được ảnh.

## Lỗ hổng cũ được vá

1. Ai cũng đọc được số điện thoại/WhatsApp trong `profiles`.
2. Chủ cửa hàng tự bật được huy hiệu xác minh.
3. Đăng tin dưới tên cửa hàng của người khác.

## Cần bạn quyết định

1. **Dự án Supabase.** Nên tạo dự án mới để thử. Bản SQL cũ trong lịch sử git có policy `allow_all_demo_*` cho phép bất kỳ ai đọc và ghi mọi bảng; nếu dự án cũ đang dùng bản đó thì cần khóa lại hoặc xóa.
2. **Quản trị viên có được đọc bài "Chỉ mình tôi" không?** Hiện là có, để xử lý vi phạm.
3. **Tin rao vặt có cần duyệt trước khi hiện không?** Hiện chủ tin tự đăng được ngay, quản trị viên ẩn sau.

## Kiểm thử

Trên máy (không chạm Supabase): `bash supabase/tests/run_local.sh`.

Sau khi được duyệt, trên **dự án thử nghiệm**:

1. SQL Editor: chạy `schema.sql`, rồi file migration. Không chạy các file trong `supabase/tests`.
2. Authentication: tạo ba tài khoản thử A, B, M bằng email không phải của người thật.
3. Table Editor: thêm M vào `user_roles` với `role = admin`.
4. Đăng nhập lần lượt và thử theo bảng quyền ở trên, gồm cả sửa bài của người khác, tự thêm quyền admin và mở ảnh của bài riêng tư: tất cả phải bị từ chối.
5. Kiểm tra giới hạn dung lượng và loại ảnh (Postgres tạm không kiểm tra được phần này).
