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


## Cập nhật v14.2 — UI, bài đăng và gian hàng
- Làm mới bố cục responsive, focus states, chuyển động giảm theo thiết lập hệ điều hành và tối ưu modal chi tiết.
- Trang chi tiết bài đăng bổ sung thông tin người đăng, kênh liên hệ Facebook/WeChat/Zalo/WhatsApp, bản đồ OpenStreetMap khi bài có tọa độ, và tương tác like/bình luận.
- Bắt buộc nhập thông tin WeChat khi đăng tin; chỉ tài khoản thương gia được hiển thị và sử dụng điều khiển đính kèm GPS.
- Bản tin nổi bật được xếp hạng theo lượt thích và bình luận; khu món mới ưu tiên các bài ẩm thực mới nhất và cập nhật khi dữ liệu danh sách thay đổi.
- Bài đăng của thương gia có tên gian hàng, nút xem menu, bộ lọc danh mục và theo dõi cửa hàng. Menu chỉ tổng hợp những bài đã được gắn cùng danh tính gian hàng; dữ liệu cũ không có thông tin chủ đăng sẽ không tự được gán chủ.
- Thẻ cá nhân hiển thị WeChat Admin: 62034176. Bộ chọn VI/EN/ZH lưu lựa chọn bằng localStorage.

### Kiểm tra
- Đã chạy `node --check` trên toàn bộ tệp JavaScript.
- Đã phân tích cú pháp HTML và kiểm tra không có ID trùng lặp.
- Dự án không có cấu hình package/build/lint trong gói nguồn này; vì vậy không thể báo cáo build hoặc lint riêng. Nên chạy thử trong trình duyệt với cấu hình Supabase thật trước khi triển khai.


## Chuyên mục mới: Ẩm thực Việt (Dark Showcase)
- Mở `food-vietnam.html` để dùng trang tra cứu món ăn theo phong cách mobile-first, dark mode.
- Có tìm kiếm, lọc đang mở/còn món/có ghim bản đồ, tabs danh mục cố định, 8 món mẫu và trạng thái quán/món.
- Bấm thẻ món để xem chi tiết; hai hành động chính là **Vị trí cửa hàng** và **Liên hệ**. Không có giỏ hàng, đặt món, checkout hoặc phí giao hàng trong chuyên mục này.
- Bản đồ dùng OpenStreetMap embed khi có tọa độ; nếu chưa có ghim chính xác, trang hiển thị tìm kiếm địa chỉ trên Google Maps.
- Thông tin liên hệ mẫu gồm điện thoại, Zalo, WhatsApp, Messenger, Facebook, TikTok, website, địa chỉ, giờ hoạt động và ngày nghỉ.
- i18n giao diện riêng hỗ trợ Tiếng Việt (mặc định) và English, lưu lựa chọn ở `localStorage` bằng khóa `ctm_food_lang`.
- Dữ liệu mock nằm trong `js/food-vietnam-data.js`; logic UI ở `js/food-vietnam.js`; giao diện ở `css/food-vietnam.css`.
- Đây là dữ liệu minh họa. Thay bằng dữ liệu cửa hàng thực và xác minh thông tin liên hệ/tọa độ trước khi xuất bản.
