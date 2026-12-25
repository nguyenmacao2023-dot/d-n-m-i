# Giao diện Macao đêm, hai kiểu Cơ bản và Nâng cao

Đã gộp vào `preview-ui`, chưa lên `main`.

- Công tắc **Cơ bản / Nâng cao** ở trang chủ và Cài đặt, mặc định Cơ bản, nhớ trên máy (`ctm17:mode`). Cùng chức năng, cùng dữ liệu.
- **Màu nền** theo giờ Macao (`js/core/theme.js`): tối và đêm nạp bảng màu `css/night.css`; sáng và chiều dùng nền sáng gốc. Người dùng khóa được Sáng hoặc Tối (`ctm17:theme`).
- Bố cục chung ở `css/modes.css`.
- Thanh dưới: Chợ, Sống ở Macao, Cộng đồng, Tin nhắn, Cá nhân. "Đăng tin" là nút nổi.
- Trang `#/song-o-macao`: thời tiết, lịch, tỷ giá, bản đồ, công cụ.
- Chế độ Xem thử có tin nhắn và màn hình gọi mẫu (`js/pages/chat-demo.js`). Không gửi gì đi.

`quyen-rieng-tu.html` và trang khi không chạy JavaScript chưa đổi màu.
