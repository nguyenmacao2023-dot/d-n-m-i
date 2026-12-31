---
name: them-trang
description: Thêm một màn hình (trang) mới vào Chợ Việt Macao đủ các bước - route, tệp trang, chữ ba ngôn ngữ, CSS, bài thử. Dùng khi được yêu cầu thêm trang, công cụ hoặc đường dẫn `#/...` mới.
---

# Thêm trang mới

Xem một trang nhỏ có sẵn làm mẫu trước khi viết, ví dụ `js/pages/remit.js` (công cụ có form) hoặc `js/pages/weather.js` (đọc dữ liệu).

## Các bước

1. **Tệp trang** `js/pages/<ten>.js`: xuất một hàm `async function <ten>Page(...)`. Dòng đầu là chú thích nói trang làm gì và đường dẫn của nó.
   - HTML dựng bằng `html` từ `js/core/html.js`. Không dùng `raw()` với dữ liệu người dùng.
   - Đầu trang dùng `topBar`, thông báo dùng `notice` trong `js/ui/components.js`. Icon lấy từ `js/ui/icons.js`.
   - Dữ liệu gọi qua `js/services/`, không gọi Supabase thẳng từ trang.
   - Ô nhập tiền dùng `js/core/amount.js` và `js/ui/amount-input.js`.
2. **Route** trong `js/main.js`: `route('/duong-dan', later('./pages/<ten>.js', '<ten>Page'));`
   - `later` chỉ tải mã khi mở trang. Chỉ nhập tĩnh khi trang phải có ngay lúc khởi động.
   - Đường dẫn cố định phải đứng trước đường dẫn có tham số cùng gốc (`/x/viet` trước `/x/:id`).
3. **Chữ**: thêm cùng khóa vào `js/i18n/vi.js`, `zh-CN.js`, `en.js`. Grep một khóa gần nghĩa để chèn đúng nhóm; không đọc cả tệp.
4. **CSS**: thêm vào tệp sẵn có hợp chủ đề (`css/pages.css` cho trang thường). Dùng biến màu trong `css/base.css`, không viết mã màu cứng. Kiểm ở rộng 320px tới 1280px và giao diện đêm.
5. **Lối vào**: nếu trang cần hiện ở "Tất cả chức năng" thì thêm trong `js/pages/functions.js`.
6. **Chia sẻ ra ngoài**: trang cần địa chỉ đẹp và ảnh xem trước thì thêm vào `rewrites` trong `vercel.json` và `api/page.mjs`. Không cần thì bỏ qua.
7. **Bài thử**:
   - Route có tham số (`:id`): thêm mẫu vào `SAMPLES` ở `tests/trinh-duyet/kich-ban/6-giao-dien.mjs`, nếu không bài này hỏng.
   - Trang dùng bảng, cột hoặc hàm Supabase mới: thêm vào `tests/trinh-duyet/may-chu-gia.mjs`.
   - Viết ít nhất một bài cho luồng chính trong `kich-ban/`.
8. **Chạy thử**: `node tests/trinh-duyet/chay.mjs . 6-giao-dien`, `node --test tests/ba-ngon-ngu.test.mjs` và bài vừa viết.
9. **Tài liệu**: tính năng đáng kể thì thêm một dòng vào bảng Cấu trúc trong `README.md` hoặc tệp `docs/` liên quan.

## Dễ quên

- Thiếu khóa ở `zh-CN.js` hoặc `en.js`: giao diện rơi về tiếng Việt và bài `55-chu-ba-ngon-ngu` hỏng.
- Gọi nguồn ngoài mới: phải thêm vào `connect-src` trong `index.html`.
- Chế độ Xem thử: trang đọc dữ liệu chợ hoặc cộng đồng phải chạy được với `js/services/demo/`.
