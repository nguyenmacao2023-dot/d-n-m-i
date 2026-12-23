# Chat giữa người mua và người bán

Trang tin đăng → **Chat với người bán**. Hộp thư: Tài khoản → Tin nhắn. Chế độ xem thử không có chat, vì dữ liệu ở đó là mẫu.

## Cách hoạt động

- Mỗi người mua có đúng một cuộc trò chuyện với người bán cho mỗi tin. Bấm lại thì mở cuộc cũ.
- Người bán chỉ thấy cuộc trò chuyện sau khi có tin nhắn đầu tiên.
- Tin nhắn: chữ, tối đa 2.000 ký tự, và ảnh (xem mục Ảnh trong chat ở [KE-HOACH.md](KE-HOACH.md)).
- Mỗi tin có một mã do máy người gửi tạo. Mất mạng rồi gửi lại dùng đúng mã đó nên không bị lặp. Tin chưa gửi được giữ trên máy, tải lại trang vẫn còn, và tự gửi lại khi có mạng.
- Báo tức thì qua Supabase Realtime. Khi không nối được, cuộc trò chuyện đang mở tự hỏi lại mỗi 5 giây, hộp thư mỗi 10 giây. Bật lại màn hình thì kiểm tra kết nối ngay, chết thì nối lại.
- Có thông báo đẩy ra màn hình khóa cho máy đã bật (xem mục Thông báo đẩy ở [KE-HOACH.md](KE-HOACH.md)).

## Nhắn thẳng từ trang cá nhân

Trang cá nhân của người khác → **Nhắn tin**. Không cần tin đăng.

- Hai người chỉ có một cuộc nhắn thẳng, ai bấm trước cũng vậy. Cuộc này không có `listing_id` và `listing_title` để trống.
- Hồ sơ đang ẩn thì không có nút và database cũng từ chối. Đã nhắn với nhau từ trước thì vẫn mở lại được.
- Chặn, báo cáo, giới hạn và quyền đọc giống hệt chat theo tin.
- File: `supabase/migrations/20261224010000_v17_direct_chat.sql`. Thêm một chỉ mục, cột `conversations.seller_opened` và hàm `start_direct_conversation`. **Chưa áp dụng vào CHỢ MACAO**; phải áp dụng trước khi đưa giao diện này lên web.

## Yêu cầu trò chuyện

Lần đầu nhắn cho một người, dù từ trang cá nhân hay từ tin đăng, là một yêu cầu. Trạng thái tính theo từng cặp người, không theo từng cuộc, nên mở cuộc khác với cùng người không có thêm lượt.

- Trước khi được chấp nhận: tối đa **2 tin, chỉ gồm chữ**. Giới hạn nằm trong hàm `send_message` của database (mã `CB003`, `CB004`), giao diện chỉ hiển thị lại.
- Người nhận thấy ở Tin nhắn → **Yêu cầu đang chờ**: Chấp nhận, Từ chối, Chặn, Báo cáo. Xem yêu cầu chưa tính là "đã xem".
- Người nhận trả lời thẳng (hoặc hai người nhắn cho nhau gần như cùng lúc) cũng là chấp nhận.
- Từ chối hoặc chặn: người gửi chỉ thấy "Hiện không nhắn tin được cho người này", không biết vì sao. Đã từ chối vẫn chấp nhận lại được.
- Thông báo đẩy của yêu cầu mới không hiện nội dung tin.
- Cuộc trò chuyện đã có tin từ trước được coi là đã chấp nhận.

| Loại | Giới hạn | Ghi chú |
|---|---|---|
| Ảnh | 5 mỗi lần gửi | Thu nhỏ trên máy, xóa vị trí ẩn trong ảnh |
| Video | 20 MB, 60 giây; MP4, MOV, WebM | Không tự tải, không tự phát |
| Tin thoại | 2 phút | Tắt màn hình hoặc rời trang thì dừng ghi |
| Vị trí | | Vị trí hiện tại, địa điểm có sẵn hoặc gõ tay; luôn phải xác nhận. Chưa có ghim trên bản đồ |

Video và tin thoại nằm ở kho riêng tư `chat-media`: 30 tệp mỗi giờ, 200 MB mỗi người. Tệp đang chờ gửi chỉ giữ trong bộ nhớ, đóng ứng dụng thì mất; chữ, ảnh và vị trí thì còn.

File: `supabase/migrations/20261224020000_v17_message_requests.sql` (cách hoàn tác ghi ở đầu file). Kèm theo phải cập nhật hai Edge Function `account` và `push`. **Chưa áp dụng vào CHỢ MACAO**; phải áp dụng sau `20261224010000`. Database chưa có phần này thì chat theo tin vẫn chạy như cũ, chưa có nút video, micro, vị trí.

## Quyền

File: `supabase/migrations/20261222210000_v17_chat.sql`. Đã áp dụng vào CHỢ MACAO ngày 22/12/2026. Dùng lại bảng `conversations` và `messages` có sẵn; thêm `user_blocks` và `private.chat_access_log`.

| Ai | Được gì |
|---|---|
| Khách | Không đọc, không gửi |
| Hai người trong cuộc | Đọc, gửi, đánh dấu đã đọc |
| Người khác, kể cả quản trị viên | Không đọc được |

- Không ai ghi thẳng vào bảng. Mọi việc đi qua hàm trong database, người gửi luôn lấy từ phiên đăng nhập.
- Giới hạn: 20 tin mỗi phút, 1.000 tin mỗi ngày, 30 cuộc trò chuyện mới mỗi ngày.
- Kênh tức thì chỉ gửi mã cuộc trò chuyện, không gửi nội dung. Mỗi người chỉ vào được kênh của mình.

## Chặn và báo cáo

- Chặn: hai bên không nhắn được cho nhau. Người bị chặn chỉ thấy câu "Hiện không nhắn tin được cho người này". Chặn chỉ áp dụng cho chat, chưa ẩn bài viết hay bình luận.
- Báo cáo một tin: quản trị viên chỉ thấy tin đó.
- Báo cáo cả cuộc trò chuyện: quản trị viên mở được tối đa 20 tin trước lúc báo cáo, chỉ khi báo cáo còn mở. Mỗi lần mở được ghi vào `private.chat_access_log`. Form báo cáo nói rõ điều này với người gửi.

# Khách

Người mới vào thẳng trang chủ và xem được mọi nội dung công khai. Bấm việc cần tài khoản thì hiện hộp thoại Đăng nhập / Đăng ký / Để sau; đăng nhập xong tiếp tục đúng việc đang làm.

Không dùng anonymous sign-in của Supabase và không tạo bản ghi cho khách. Khách đọc bằng quyền `anon` theo RLS; migration này thu hồi hết quyền ghi của `anon` trên mọi bảng.
