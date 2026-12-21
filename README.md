# Chợ Tốt Macao V17 — Fresh Mobile-first Prototype

Đây là bản dựng mới từ đầu, không phụ thuộc vào mã nguồn V16.

## Mở bản mẫu
- Giải nén ZIP.
- Mở `index.html` bằng trình duyệt hiện đại.
- Nên chạy bằng VS Code Live Server hoặc một static web server để trải nghiệm ổn định hơn.

## Những phần đã có
- Trang chủ mobile-first, tông xanh đen và xanh ngọc.
- 16 chuyên mục cộng đồng.
- Tìm kiếm toàn cục và tìm kiếm trong chuyên mục.
- Danh sách tin, trang chi tiết, trang cửa hàng đa ngành, trang liên hệ.
- Hồ sơ thành viên, dashboard thương gia và dashboard Admin demo.
- Đăng tin mẫu, trạng thái tin và thao tác demo lưu trong localStorage.
- Bộ quy đổi VND, MOP, HKD, CNY, USD.
- Thanh điều hướng dưới cùng, responsive cho mobile và desktop.

## Cần lưu ý trước khi phát hành
- Đây là prototype front-end. Dữ liệu mẫu và thao tác demo lưu trong localStorage trên trình duyệt hiện tại.
- Vai trò User/Merchant/Admin chỉ để xem thử UI, không phải xác thực hay phân quyền an toàn.
- Chưa tích hợp Supabase, upload ảnh, xác thực tài khoản, tin nhắn thật hay kiểm duyệt server-side.
- Tỷ giá trong `app.js` là số minh họa cố định, không phải dữ liệu thị trường trực tiếp. Phải thay bằng nguồn đáng tin cậy trước khi sử dụng thực tế.
- Ảnh minh họa và font Google Fonts tải từ Internet; nên thay bằng tài sản được cấp phép và tự host nếu cần hoạt động ổn định ngoại tuyến.
- Không có giỏ hàng, đặt hàng, checkout hoặc phí giao hàng.

## Kiến trúc tiếp theo
1. Tạo schema Supabase cho profiles, stores, listings, categories, follows, reviews, reports và audit logs.
2. Cấu hình Row Level Security cho quyền sở hữu tin/cửa hàng và quyền quản trị.
3. Tích hợp đăng nhập, lưu dữ liệu, upload ảnh và quy trình duyệt tin.
4. Thay tỷ giá mẫu bằng API hoặc dữ liệu được cập nhật có ghi rõ thời điểm.
