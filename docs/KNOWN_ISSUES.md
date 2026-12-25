# Việc còn lại (24/12/2026)

Các lỗi trong [AUDIT_REPORT.md](AUDIT_REPORT.md) chưa sửa, và lý do. Phần đã sửa ở [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md).

## 1. Cần duyệt riêng vì đụng tới database hoặc Edge Function

Bước 1 đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại. Bước 5 đã chạy trên staging và Production ngày 25/12/2026. Các bước còn lại chưa chạy ở đâu. Làm lần lượt, mỗi bước: chạy trên staging, thử tay, rồi mới tới Production.

| Thứ tự | Việc | Tác động | Kiểm thử | Hoàn tác |
| --- | --- | --- | --- | --- |
| 1 | `supabase/proposals/security_fixes.sql`: giới hạn độ dài thật cho tiêu đề, tên, số điện thoại, đường dẫn ảnh (**8-1**); chặn bơm số lượt lưu và theo dõi; chặn theo dõi rồi bỏ liên tục | Người dùng bình thường không thấy gì khác. Đếm dòng cũ vượt mức trước khi chạy, câu lệnh đếm nằm ở mục 3 của tệp | `security_fixes_test.sql`: 14 câu hỏng khi chưa vá, 21/21 đạt khi đã vá | `security_fixes_rollback.sql` |
| 2 | Triển khai lại Edge Function `account`: `account_subfolders.patch` (xóa tài khoản không còn kẹt), cùng 8-5 (máy chủ bận mà báo "sai mật khẩu") và 8-6 (giới hạn số lần thử theo dải IPv6) | Ba lỗi đều nhỏ. Mã cho 8-5 và 8-6 chưa viết | Thử tay trên staging: tạo mã khôi phục, xóa tài khoản thử | Triển khai lại bản cũ |
| 3 | `supabase/proposals/room_location.sql`: máy chủ tự làm tròn ghim "Gần đúng" của tin trọ | Hiện chỉ trình duyệt làm tròn. Tin cũ có ghim chính xác mà chỉ sửa tên địa điểm thì mất ghim, vì ứng dụng chưa hỏi xác nhận trong trường hợp đó: nên sửa giao diện cùng lúc | `room_location_test.sql`: 14/14 | `room_location_rollback.sql` |
| 4 | 8-2: đổi mật khẩu xong thì máy cũ thôi nhận thông báo đẩy | Cần thêm hàm giữ lại máy đang dùng, rồi mới gọi từ giao diện. SQL chưa viết | Cần viết | Xóa hàm |
| 5 | `supabase/proposals/block_scope.sql`: hai người đã chặn nhau thì không theo dõi, không bình luận bài của nhau; chặn là tự bỏ theo dõi. Chủ dự án quyết định ngày 25/12/2026. **Đã chạy trên staging và Production** cùng ngày (`v17_block_scope`), không chạy lại | Lượt thích, theo dõi cửa hàng và bình luận cũ không đổi. | `block_scope_test.sql`: 14/14; `18-chan.mjs`: 6/6 | `block_scope_rollback.sql`, không trả lại lượt theo dõi đã bỏ |
| 6 | 4-2 phần 2: tìm được theo nghề, hãng, tuyến gửi hàng, nhà mạng | Phải thêm các trường này vào `search_text` (hàm `private.stamp_listing`) và tính lại tin cũ. SQL chưa viết | Cần viết | Trả lại hàm cũ |
| 7 | 9-2: chỉ mục cho sắp theo giá và theo lượt lưu | Chưa gấp: chỉ thấy chậm khi có nhiều nghìn tin | `explain analyze` trên staging | `drop index` |
| 8 | 3-8 phần còn lại, 3-10, số bình luận trên thẻ vẫn tính câu trả lời của bình luận bị ẩn | Trường hợp hiếm. SQL chưa viết | Cần viết | |
| 9 | Gọi thoại: đặt khóa cho Edge Function `turn` (hàm đã cài trên Production ngày 25/12/2026): `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | Chưa có thì hai máy ở mạng chặn nối thẳng (4G, VPN) không gọi được. Chủ dự án phải có tài khoản Cloudflare | Gọi giữa hai mạng 4G khác nhau | Xóa khóa hoặc xóa hàm, ứng dụng quay về nối thẳng |

## 2. Cần chủ dự án quyết định

| Mã | Câu hỏi | Gợi ý |
| --- | --- | --- |
| | Tin tuyển người quá hạn nộp: chỉ ghi "Quá hạn nộp" (đang làm) hay ẩn luôn? | Giữ như đang làm |
| | Người bị chặn có còn thích bài được không? Thích bài không làm điện thoại reo | Hiện vẫn được |
| | Cho chủ bài sửa bài cộng đồng bị ẩn không? Hiện không, vì database từ chối | Tùy bạn |
| | Chủ bài có được xóa bình luận của người khác dưới bài mình không? | Tùy bạn |
| | Tìm chéo ngôn ngữ | Tính năng mới, xếp sau |
| | Chạy bộ thử tự động mỗi lần đẩy mã (GitHub Actions) | Nên có |
| | Đổi địa chỉ `#/…` thành địa chỉ thường để Google đọc được mọi trang | Thay đổi lớn, cần kế hoạch riêng |

## 3. Để sau

| Mã | Vấn đề | Vì sao để lại |
| --- | --- | --- |
| 3-7 | Ảnh thừa trong kho khi mất câu trả lời lúc tải ảnh | Cần biết mã lỗi thật của Supabase Storage |
| 4-10 | Rất nhiều cửa hàng thì địa chỉ truy vấn dài | Nghi vấn, chưa gặp |
| 6-1 | Bỏ tọa độ khỏi video chỉ làm với MP4 và MOV, ở phần mô tả của tệp. Máy quay hành động và flycam ghi đường đi vào một rãnh dữ liệu riêng thì chưa bỏ | Hiếm khi gửi trong chat; muốn bỏ phải ghép lại tệp |
| 7-5 | Đồng hồ máy chậm trên 15 phút: thời tiết, tin tức báo lỗi | Hiếm |
| 7-7, 7-8 | Tai thỏ khi xoay ngang và ô nhập dưới 16px đã sửa ngày 25/12/2026, mới đo trên Chromium giả lập | Cần xem lại trên iPhone thật |
| | Bài `thue-luong-2026` từ 1/1/2027 tự ghi "Số liệu năm cũ"; bài cho năm 2027 chưa có | Cần có quy định năm 2027 để viết |
| | Production ngày 25/12/2026: `/api/news?topic=law` và `topic=bus` trả 502 `source_unavailable` sau chưa tới 1 giây, gọi lại vẫn vậy; `topic=vn` chạy được | Mã trong `api` không đổi ở lần đưa lên này. Có thể gov.mo từ chối máy chủ Vercel hoặc đổi trang, chưa rõ; hàm nuốt lỗi gốc nên cần ghi lỗi ra nhật ký để biết |
| 7-9 | Tham số lạ đi vòng qua bộ đệm của `/api/news`, `/api/events` | Nghi vấn, cần đo trên Vercel |
| 9-7 | Máy chủ đăng nhập lỗi: thành viên hết phiên không xem được trang công khai | Hiếm; sửa vội dễ làm hỏng phần phiên |
| | Sắp xếp và lọc theo lương chưa quy đổi đơn vị: 45 MOP mỗi giờ đứng dưới 9.000 MOP mỗi tháng. Lọc "Lương tính theo" trước thì so sánh đúng | Muốn quy đổi phải thêm cột trong database |
| | Tìm kiếm đã lưu chỉ đếm tin mới khi mở ứng dụng, chưa gửi thông báo; đổi máy thì không theo sang | Muốn có thì phải lưu lên database và thêm phần gửi, cần duyệt riêng |
| | 91 câu tiếng Quảng Đông mới đối chiếu phiên âm bằng máy, chưa có người nói tiếng Quảng Đông duyệt; nút nghe chưa thử trên điện thoại thật | Nên nhờ một người đọc lại, trước hết là nhóm Khám bệnh và Khi gặp chuyện |
| | Nhắc hạn giấy tờ chỉ hiện khi mở ứng dụng; đổi máy thì không theo sang | Có nút đưa vào lịch của máy. Muốn tự gửi thông báo thì phải lưu lên database, cần duyệt riêng. Tệp lịch chưa thử trên iPhone và Android thật |
| | Số tin trọ trên bản đồ gộp cả tin cho thuê và tin cần thuê | Giống tin việc làm (gộp tuyển người và tìm việc); trong danh sách có nhãn và bộ lọc |
| | Nháp khi sửa tin không giữ ảnh vừa thêm hoặc vừa đổi thứ tự | Trang nói rõ điều này khi mở lại |
| | Trang Tính lương không ghi hệ số làm thêm theo luật, người dùng tự nhập theo hợp đồng | Chưa mở được văn bản Luật 7/2008 để kiểm. Xem [CONG-CU.md](CONG-CU.md) |
| | Đang gọi mà đổi từ Wi-Fi sang 4G thì cuộc gọi dừng sau 15 giây, phải gọi lại | Muốn tự nối tiếp phải gửi lời mời lần hai, cần đổi database |
| 10-10 | Trang chủ xê dịch lần mở đầu do đổi phông chữ | Nghi vấn, cần máy thật |

## 4. Luồng chưa có bài thử giao diện (10-4)

Xóa tài khoản, mã khôi phục, đổi mật khẩu, đăng nhập Google và Facebook, thao tác quản trị, xác minh và xóa cửa hàng, thông báo đẩy, ảnh và ghi âm trong chat. Phần quyền của các luồng này có bài thử SQL; phần màn hình thì phải thử tay.

## 5. Chưa kiểm tra được

- **Production với dữ liệu thật.** Máy làm việc mở được trang (đã so 50 tệp với `158b451`, khớp hết) nhưng không nối tới database Production. Bản Preview đòi đăng nhập Vercel.
- **Máy thật**: iPhone, Android, Safari, Firefox. Bộ thử chỉ chạy Chromium trên máy tính, với cỡ màn hình điện thoại.
- **Cấu hình Supabase và Vercel**: khóa, nhà cung cấp đăng nhập, sao lưu, giới hạn.
