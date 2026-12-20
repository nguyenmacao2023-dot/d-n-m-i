# Chợ Tốt Macao — Modern v11 (Gọn gàng / Chế độ Trưng bày & Tra cứu cộng đồng)

## Thay đổi ở bản v11
- **Chuyển sang chế độ Trưng bày / Tra cứu (`window.SHOWCASE_MODE = true`)**: gọn gàng giao diện, ẩn giỏ hàng nổi, ẩn theo dõi đơn hàng phức tạp, ẩn dropdown giao hàng, ẩn nút & badge thông báo đơn hàng trên header.
- **Giữ nguyên mục Thương nhân**: chủ gian hàng vẫn quản lý gian hàng, cập nhật giá, món mới, giảm giá/Flash Sale.
- **Đồng bộ Database Supabase**: giữ nguyên hoàn toàn `js/supabase-config.js`, `js/db-service.js` và `supabase/schema_complete_merchant_alerts.sql`.
- **Nút "Gần tôi" trên trang chủ**: thay cho nút "Theo dõi đơn" để người dùng tra cứu nhanh bản đồ/địa điểm.

---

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

---

# Gói hoàn thiện Supabase, Tài khoản & Đơn hàng Tiểu thương — Chợ Tốt Macao (V2)

## Các file nguồn trong gói ZIP
1. `supabase/schema_complete_merchant_alerts.sql`:
   - Tạo đủ bảng cơ sở dữ liệu (`profiles`, `categories`, `listings`, `market_products`, `market_orders`, `map_locations`, `bulletin_posts`, `reviews`, `notifications`, `app_settings`, `app_accounts`).
   - Đồng bộ cột `role` sang `text` để tránh xung đột kiểu `enum` cũ, bổ sung `shop_name` và `merchant_username` cho `market_orders`, bổ sung `recipient_username` và `shop_name` cho `notifications`.
   - Cập nhật trigger `notify_admin_new_order()` tự động tạo thông báo khi có đơn mới cho cả tiểu thương nhận đơn lẫn quản trị viên.
   - Bật Realtime và mở quyền `RLS` / `GRANT` cho `anon` & `authenticated`.
2. `js/supabase-config.js`:
   - Cấu hình `https://uyasjutdzckjaifmmtck.supabase.co` và `sb_publishable_8Zm8my0QNZqS-UG5Ymm-Bw_llJdMoHz`.
3. `js/auth-accounts-sync.js`:
   - Xử lý đăng ký/đăng nhập lưu trực tiếp vào bảng `app_accounts` trên Supabase, cập nhật trạng thái online và giữ đồng bộ phiên trên trình duyệt.
4. `js/merchant-order-alerts.js`:
   - Gửi đơn hàng vào `market_orders` kèm `shop_name` và `merchant_username`, cập nhật huy hiệu `#merchant-order-badge`, nhận thông báo realtime và mở danh sách đơn của tiệm (`openMerchantOrdersPanel()`).
5. `merchant-banner-snippet.html`:
   - Giao diện mẫu đặt nút **Đơn hàng & Thông báo tiệm** ngay cạnh nút **Đi chợ** trên banner xanh.

## Cách áp dụng
1. Chạy `supabase/schema_complete_merchant_alerts.sql` trong **Supabase SQL Editor** (bấm **Run**).
2. Đưa các file trong `js/` vào dự án web, gắn nút `#btn-merchant-orders` cạnh nút **Đi chợ** trên banner xanh, rồi deploy lại web.


## V14 Enhancements
- Glassmorphism & glow theme (`css/theme.css`)
- Top language switcher (VI / ZH / EN) & Admin WeChat (`62034176` - Nguyên Phạm)
- Post detail modal with map + 4 contact channels (FB, WeChat, Zalo, WhatsApp)
- Mandatory WeChat on post/shop creation & Merchant-only map binding
- Top featured post (most hearts + comments) & real-time ~5 Fresh Dishes Today
- Merchant menu modal with category filtering (food, rooms, flights, etc.)
---
## Cập nhật v14 (Merged Complete Edition)
- Đã gộp `V14Upgrade` (i18n VI/ZH/EN, thẻ Admin WeChat `62034176`, form đăng bài bắt buộc WeChat + 4 kênh liên hệ + khóa GPS tài khoản thường, bản tin nổi bật, 5 món mới ra lò realtime, modal chi tiết + bản đồ + modal gian hàng có bộ lọc & theo dõi) vào `js/v14-enhancements.js`.
- Đã bổ sung đầy đủ CSS tương ứng vào `css/theme.css`.
