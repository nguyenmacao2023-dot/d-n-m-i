# Bản bấm thử: giao diện Macao đêm, hai kiểu Cơ bản và Nâng cao

Nhánh `dem-macao`, tách từ `preview-ui`. Chưa gộp vào `preview-ui` hay `main`.

## Đã đổi

- Toàn web chuyển sang nền đêm (`css/night.css`, nạp sau cùng).
- Công tắc **Cơ bản / Nâng cao** ở trang chủ và Cài đặt, mặc định Cơ bản, nhớ trên máy (`ctm17:mode`). Cùng chức năng, cùng dữ liệu.
- Thanh dưới: Chợ, Sống ở Macao, Cộng đồng, Tin nhắn, Cá nhân. "Đăng tin" là nút nổi phía trên thanh.
- Trang mới `#/song-o-macao`: thời tiết, lịch, tỷ giá, bản đồ, công cụ.
- Chế độ Xem thử có tin nhắn và màn hình gọi mẫu (`js/pages/chat-demo.js`). Không gửi gì đi, không dùng micro.

## Xem ở đâu

Địa chỉ Preview của nhánh (`d-n-m-i-git-dem-macao-nguyenmacao.vercel.app`) **không nối database nào** và luôn chạy bằng dữ liệu mẫu.
Vì vậy đăng nhập, nhắn tin thật và gọi thật không thử được ở đó.

## Trước khi gộp vào bản chính

- Bỏ `PROTOTYPE_HOST` trong `js/core/config.js`.
- Thử tin nhắn và gọi thoại thật bằng hai tài khoản trên staging.
- `quyen-rieng-tu.html` và trang khi không chạy JavaScript chưa đổi màu.
