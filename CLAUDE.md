# Chợ Việt Macao V17

Web mobile-first cho người Việt ở Macao. HTML, CSS, JavaScript thuần (ES modules). **Không có bước build, không có `package.json`, không cài thư viện.** Backend là Supabase (RLS + Edge Functions), thêm vài hàm Vercel trong `api/`.

Chạy thử: `python3 -m http.server 8000` rồi mở `http://localhost:8000`. Đường dẫn dạng `#/...`.

## Tìm mã ở đâu

| Việc | Nơi |
|---|---|
| Danh sách trang và đường dẫn | `js/main.js` (các dòng `route(...)`) |
| Một màn hình | `js/pages/<tên>.js`; thành phần dùng chung ở `js/ui/` |
| Dữ liệu | Giao diện chỉ gọi `js/services/marketplace.js`, `social.js`…; các tệp này tự chọn `live/` (Supabase) hoặc `demo/` (Xem thử) |
| Gọi mạng tới Supabase | chỉ `js/services/supabase.js` và `session.js` |
| Quy tắc kiểm tra tin, bài, giới hạn | `js/services/rules.js` |
| Danh mục, trường riêng, bộ lọc | `js/data/categories.js` (form, bộ lọc, trang chi tiết tự cập nhật) |
| Chữ giao diện | `js/i18n/vi.js`, `zh-CN.js`, `en.js` |
| Màu, cỡ chữ | biến đầu `css/base.css` |
| Database | `supabase/schema.sql` → `supabase/migrations/` → `supabase/proposals/` |
| Tài liệu từng tính năng | `docs/` (README có bảng chỉ tới từng tệp); việc vừa làm: `docs/HANDOVER.md` |

## Đọc ít, đúng chỗ

- `js/i18n/*.js` mỗi tệp khoảng 4.000 dòng: **đừng đọc cả tệp**. Dùng Grep tìm khóa rồi đọc vài dòng quanh đó.
- `assets/vendor/` là thư viện bên ngoài, không đọc, không sửa.
- `tests/trinh-duyet/may-chu-gia.mjs` (Supabase giả) dài: Grep tên bảng hoặc hàm cần xem.
- Tìm tính năng theo tên: Grep trong `js/main.js` trước, rồi mới mở tệp trang.
- Cần hiểu một tính năng: đọc đúng một tệp trong `docs/`, không đọc cả thư mục.

## Quy tắc bắt buộc

- Repo công khai: không đưa secret key, `service_role` key, mật khẩu database vào đây. Nguồn cần khóa bí mật phải gọi qua hàm máy chủ.
- Dựng HTML bằng `html` trong `js/core/html.js` (tự escape). Không dùng `raw()` với dữ liệu người dùng.
- Chữ mới: thêm cùng một khóa vào **cả ba** tệp `js/i18n`, gọi `t('khoa.ten')`. Không viết chữ cứng trong trang.
- Lựa chọn cố định của danh mục lưu bằng tiếng Việt, dịch qua bảng `terms` cuối `zh-CN.js` và `en.js`.
- Không dịch nội dung người dùng nhập. Không thêm giỏ hàng, thanh toán, phí giao hàng.
- Giữ dòng ghi nguồn trên thẻ tỷ giá.
- Thay đổi database viết thành tệp trong `supabase/proposals/` kèm rollback và test. **Không tự chạy SQL lên staging hay Production** khi chủ dự án chưa đồng ý.
- Tên tệp, chú thích, tên bài thử viết tiếng Việt như phần còn lại của repo. Chú thích ngắn, nói lý do.

## Kiểm thử

Sửa gì thì chạy đúng phần đó, không chạy cả bộ (bộ trình duyệt mất khoảng 10 phút). Chi tiết ở skill `kiem-thu`.

- Logic: `node --test tests/<tên>.test.mjs`
- Trình duyệt: `node tests/trinh-duyet/chay.mjs . <lọc theo tên bài>`
- Quyền và SQL: `bash supabase/tests/run_local.sh`

## Skill của repo

- `kiem-thu`: chọn và chạy đúng bài thử cho phần vừa sửa.
- `them-trang`: thêm một màn hình mới đủ các bước.
- `de-xuat-sql`: viết thay đổi database theo bộ ba đề xuất, hoàn tác, bài thử.
