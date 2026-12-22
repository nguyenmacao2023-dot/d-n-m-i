# Kế hoạch và bàn giao

## Giai đoạn 0: kết quả kiểm tra

- Bản cũ là một file `app.js` với dữ liệu viết cứng; tin đăng mất khi tải lại, ba nút lọc ở trang chủ không có tác dụng.
- Nội dung người dùng nhập được chèn thẳng vào HTML (lỗ hổng XSS).
- Banner đã có sẵn chữ nhưng trang lại chồng thêm một lớp chữ khác.
- `supabase/schema.sql` chưa được kết nối. Lịch sử git có khóa Supabase loại publishable (được phép công khai), không thấy khóa bí mật.
- Quyết định: giữ HTML/CSS/JS thuần, chia module, viết lại giao diện, giữ banner.

## Giai đoạn 1: đã có

Trang chủ, danh mục (16), khám phá, chi tiết tin, cửa hàng, liên hệ, tài khoản, giới thiệu, đăng tin, thông báo. Tìm kiếm không dấu, lọc, sắp xếp, tải thêm, yêu thích, theo dõi, khu vực và giờ mở cửa theo giờ Macao đều hoạt động trên dữ liệu mẫu.

### Giả định

- Chưa có ảnh tham chiếu V17 đầy đủ, chỉ có banner. Bố cục và màu theo đặc tả bằng chữ, chưa đo được độ giống 95%.
- Font Be Vietnam Pro và Dancing Script, logo túi hàng và icon là lựa chọn gần đúng.
- Số `+853 0000 xxxx`, cửa hàng, giá, lượt thích là dữ liệu mẫu. Liên kết mạng xã hội mẫu chỉ mở trang chủ của dịch vụ.
- Ảnh chưa có đúng nội dung thì hiện khung thay thế (bún thịt nướng, cơm tấm, gỏi cuốn, xôi, chuyển nhà).

### Checklist kiểm thử (Chromium)

- [x] Không tràn ngang ở 320, 360, 390, 430, 820, 1280 px trên 19 đường dẫn
- [x] Yêu thích giữ nguyên sau khi tải lại; khách bấm thì được mời đăng nhập
- [x] Lọc loại món, giá, tìm không dấu, tải thêm, kết quả rỗng
- [x] Chuyển ảnh, theo dõi, sao chép, liên kết gọi điện
- [x] Kênh liên hệ không khai báo thì không hiện
- [x] Form báo lỗi theo trường; mã HTML trong tin đăng không chạy
- [x] Quay lại giữ vị trí cuộn; đường dẫn sai có trang báo lỗi
- [ ] So sánh với ảnh tham chiếu gốc
- [ ] Điện thoại Android thật, Safari
- [ ] Nền bản đồ OpenStreetMap (khung và ghim đã tải, ảnh nền bản đồ chưa kiểm tra được)

## Tinh chỉnh UI 01 (nhánh `preview-ui`)

- Bàn phím mở: ẩn thanh điều hướng, cuộn ô đang nhập vào tầm nhìn (`js/ui/keyboard.js`). Mới kiểm tra bằng cách thu nhỏ khung nhìn, chưa thử bàn phím thật.
- Trạng thái tin và cửa hàng tách riêng: "Còn món · Cửa hàng đã đóng cửa". Thiếu dữ liệu thì không hiện.
- Lọc "Còn hàng" bỏ qua danh mục không có khái niệm còn/hết (tin tức, rao vặt).
- Khám phá và danh mục: nút Bộ lọc có chữ, ba lọc nhanh luôn thấy đủ, thêm ô sắp xếp ở trang danh mục.
- Trang chủ: banner và ô danh mục gọn hơn, thấy đủ 16 danh mục ở 360 x 800.

## Việc tiếp theo

2. Supabase: migration, 16 danh mục, RLS, Storage, kiểm thử ba vai (khách, người dùng, quản trị viên)
3. Đăng ký, đăng nhập, hồ sơ
4. Cửa hàng, đăng tin có ảnh, sửa tin, trạng thái duyệt
5. Tin nhắn, thông báo, báo cáo, quản trị, tỷ giá
6. Kiểm thử tổng thể và bàn giao
