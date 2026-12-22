# Phần cộng đồng trên Supabase

## Cài đặt cần làm trong Dashboard

Dự án CHỢ MACAO, mục **Authentication**:

1. **URL Configuration.** Site URL: địa chỉ trang đang dùng. Redirect URLs: thêm địa chỉ đó kèm `/**`. Thiếu bước này thì liên kết trong email dẫn sai chỗ.
2. **Email.** Đăng ký bằng tên đăng nhập không cần email, xem [DANG-NHAP.md](DANG-NHAP.md). Phần này chỉ cần nếu còn tài khoản mở bằng email. Máy gửi thư có sẵn của Supabase chỉ gửi cho thành viên dự án và rất ít thư mỗi giờ. Muốn gửi cho người khác thì chọn một trong hai:
   - Nối SMTP của một dịch vụ gửi email (nên làm trước khi ra mắt, quên mật khẩu cũng cần).
   - Tạm tắt "Confirm email" để thử. Khi đó ai cũng đăng ký được bằng email không phải của mình.
3. **Mật khẩu.** Đặt độ dài tối thiểu 8 cho khớp với ứng dụng.

Máy chủ CHỢ MACAO đặt ở London nên mỗi lượt gọi từ Macao khá chậm. Muốn nhanh hơn thì tạo dự án ở Singapore hoặc Tokyo **trước khi có dữ liệu thật**, rồi chạy lại các file SQL.

## Các file SQL

File: `supabase/migrations/20261222120000_social_discovery.sql`. **Đã áp dụng vào dự án CHỢ MACAO ngày 22/12/2026.** Không chạy lại các file SQL này trên CHỢ MACAO; thay đổi sau này viết thành file mới. Chạy sau `supabase/schema.sql`, chỉ thêm bảng/cột và siết quyền, không xóa dữ liệu.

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
- Quyền quản trị nằm ở `user_roles`. Quản trị viên đầu tiên thêm trong Supabase Dashboard, sau đó quản trị viên cấp trong ứng dụng.
- Ảnh: JPG/PNG/WebP, tối đa 5 MB, mỗi người một thư mục riêng, chỉ người xem được bài mới xem được ảnh.

## Bổ sung cho tin đăng

File: `supabase/migrations/20261222190000_v17_listings.sql`, chạy sau hai file trên. Dự án dùng cho V17 là **CHỢ MACAO**.

- 16 danh mục dùng đúng mã của ứng dụng.
- Tin đăng có khu vực, còn/hết hàng, đơn vị giá. Giờ đăng do máy chủ ghi, tin nổi bật chỉ đặt được trong Dashboard.
- `listing_contacts` (mới): số điện thoại người đăng. Chỉ chủ tin đọc thẳng được bảng; người đã đăng nhập xem từng tin qua hàm `listing_contact()`, tối đa 60 số mỗi giờ.
- Cửa hàng có loại, khu vực, tọa độ, Zalo, Messenger, Facebook, TikTok, website và số người theo dõi.
- Ảnh tin: bucket công khai `listing-images`, tối đa 6 ảnh mỗi tin, 5 MB mỗi ảnh.
- Bảng tỷ giá đóng hoàn toàn vì ứng dụng chưa dùng. Tin nhắn: xem [CHAT.md](CHAT.md).

## Bổ sung cho ứng dụng

File: `supabase/migrations/20261222193000_v17_app.sql`.

- Tìm không dấu và xếp theo giá ngay trong database. Giá chỉ so trong cùng một loại tiền.
- `save_listing` và `save_post` lưu nội dung, số điện thoại và ảnh trong một lần, chạy bằng quyền của người gọi. Mất mạng rồi gửi lại không sinh tin trùng.
- Tên hiển thị 1–60 ký tự. Tài khoản mới có tên tạm "Thành viên 1234", đổi trong Sửa hồ sơ.

## Lỗ hổng cũ được vá

1. Ai cũng đọc được số điện thoại/WhatsApp trong `profiles`.
2. Chủ cửa hàng tự bật được huy hiệu xác minh.
3. Đăng tin dưới tên cửa hàng của người khác.

## Cần bạn quyết định

1. **Dự án Supabase.** Đã chọn: CHỢ MACAO.
2. **Quản trị viên có được đọc bài "Chỉ mình tôi" không?** Hiện là có, để xử lý vi phạm.
3. **Tin rao vặt có cần duyệt trước khi hiện không?** Hiện chủ tin tự đăng được ngay, quản trị viên ẩn sau.
4. **Khách chưa đăng nhập có xem được số điện thoại người đăng không?** Hiện là không.

## Kiểm thử

Trên máy (không chạm Supabase): `bash supabase/tests/run_local.sh`.

Sau khi được duyệt, trên **dự án thử nghiệm**:

1. SQL Editor: chạy `schema.sql`, rồi các file migration theo thứ tự tên. Không chạy các file trong `supabase/tests`.
2. Authentication: tạo ba tài khoản thử A, B, M bằng email không phải của người thật.
3. Table Editor: thêm M vào `user_roles` với `role = admin`.
4. Đăng nhập lần lượt và thử theo bảng quyền ở trên, gồm cả sửa bài của người khác, tự thêm quyền admin và mở ảnh của bài riêng tư: tất cả phải bị từ chối.
5. Kiểm tra giới hạn dung lượng và loại ảnh (Postgres tạm không kiểm tra được phần này).
