# Chợ Tốt Macao - Phiên bản Modular (v5)

Dự án đã được gộp toàn bộ tính năng, dọn dẹp gọn gàng và tách thành các module rõ ràng để bạn dễ dàng chỉnh sửa, bảo trì hoặc nâng cấp.

## Cấu trúc thư mục

```text
cho-tot-macao/
├── index.html               # Giao diện chính (5 Tab, Header, Modal)
├── css/
│   └── theme.css            # Hệ thống màu sắc, style thẻ kính mờ, responsive
├── js/
│   ├── app-core.js          # Khởi tạo ứng dụng, chuyển tab, modal, toast, đa ngôn ngữ
│   ├── data-store.js        # Toàn bộ dữ liệu (16 danh mục, sản phẩm đi chợ, tin đăng, bản đồ, đơn hàng)
│   ├── home-feed.js         # Logic Trang chủ, lọc giá/khu vực/xuất xứ, đăng tin & xem chi tiết
│   ├── market-shop.js       # Logic Đi chợ Việt online, giỏ hàng, sơ chế, mã giảm giá & quy đổi VND
│   ├── map-gps.js           # Bản đồ GPS thời gian thực (MapTiler + Leaflet)
│   ├── bulletin-reviews.js  # Bản tin cộng đồng & đánh giá sao
│   └── role-manager.js      # Quản lý tiểu thương, poster song ngữ VI-ZH, khách thân thiết & tỉ giá
└── README.md                # Hướng dẫn cấu trúc này
```

## Cách chạy
- Chỉ cần giải nén và mở trực tiếp file `index.html` bằng trình duyệt (Chrome, Safari, Edge...).
- Hoặc tải toàn bộ thư mục này lên GitHub / Vercel để xuất bản thành website.


## Tích hợp Database Supabase (v6)
Dự án đã được bổ sung sẵn:
- `supabase/schema.sql`: Toàn bộ bảng dữ liệu (`profiles`, `categories`, `listings`, `market_products`, `market_orders`, `map_locations`, `bulletin_posts`, `reviews`, `notifications`, `app_settings`), trigger tự động bắn thông báo cho Admin khi có đơn hàng/tin đăng mới, và cấu hình Realtime.
- `js/supabase-config.js`: Nơi điền `url` và `anonKey` của dự án Supabase.
- `js/db-service.js`: Module `window.CTM_DB` kết nối Supabase (đọc/ghi tin đăng, đơn hàng, đánh giá, thông báo realtime) có chế độ fallback offline nếu chưa điền key.

### Cách bật Database chạy thật:
1. Mở **Supabase SQL Editor**, copy toàn bộ nội dung file `supabase/schema.sql` và bấm **Run**.
2. Vào **Settings -> API** trên Supabase, lấy **Project URL** và **anon public key**.
3. Dán 2 giá trị đó vào file `js/supabase-config.js`.
4. Upload lên GitHub / Vercel để xuất bản.
