# Chợ Tốt Macao V17 — Standalone UI Prototype

Dự án mới độc lập, ưu tiên trải nghiệm mobile theo mẫu V17: nền xanh đen, điểm nhấn xanh ngọc, banner Macao, thẻ bo góc và thanh điều hướng cố định phía dưới.

## Chạy thử

Mở `index.html` trực tiếp trong trình duyệt, hoặc chạy một static server trong thư mục dự án:

```bash
python -m http.server 8000
```

Sau đó truy cập `http://localhost:8000`.

## Đã có trong giai đoạn 1

- Trang chủ responsive với banner, tìm kiếm, 16 danh mục, tin nổi bật và tin mới.
- Trang khám phá: lọc theo danh mục, tìm kiếm và sắp xếp theo giá.
- Chi tiết tin dạng modal; nội dung linh hoạt theo danh mục, thông tin người đăng, lưu tin và nút liên hệ demo.
- Form đăng tin xem trước, chọn danh mục và một trong năm loại tiền: VND, MOP, HKD, CNY, USD.
- Trang thông báo, tài khoản và bộ chọn vai trò demo: người dùng, thương nhân, quản trị viên.
- Thiết kế mobile-first, có responsive breakpoint cho màn hình lớn.

## Giới hạn hiện tại

Đây là prototype giao diện phía trình duyệt. Tin đăng mới và danh sách lưu chỉ tồn tại trong bộ nhớ của phiên đang mở. Đăng nhập, phân quyền bảo mật, tin nhắn, tải ảnh, cửa hàng nhiều danh mục và quản trị thực tế chưa được kết nối. Nút liên hệ hiện chỉ hiển thị thông tin liên hệ trong thông báo demo. Không có giỏ hàng, checkout, thanh toán hay phí giao hàng.

## Giai đoạn tiếp theo: Supabase

1. Tạo project Supabase và cấu hình URL/anon key qua biến cấu hình phía client.
2. Áp dụng `supabase/schema.sql` trong SQL Editor.
3. Kết nối Auth, Storage và CRUD cho hồ sơ, cửa hàng, danh mục, tin đăng, ảnh, yêu thích, hội thoại và báo cáo.
4. Bổ sung Row Level Security (RLS) để kiểm soát quyền người dùng/thương nhân/quản trị viên ở phía database; không dựa vào bộ chọn vai trò demo ở giao diện để bảo vệ dữ liệu.
5. Kiểm thử luồng mobile và phân quyền trước khi đưa lên production.
