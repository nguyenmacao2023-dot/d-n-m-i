# Chợ Tốt Macao V17

Nền tảng cộng đồng và chợ cho người Việt tại Macao. Web mobile-first, viết bằng HTML, CSS và JavaScript thuần (ES modules), không cần bước build.

**Trạng thái: giao diện chạy bằng dữ liệu mẫu, lưu trên từng máy.** Chưa nối Supabase. Kế hoạch và checklist nằm ở [docs/KE-HOACH.md](docs/KE-HOACH.md).

## Chạy thử

```bash
python3 -m http.server 8000
```

Mở `http://localhost:8000`. Mở thẳng file `index.html` sẽ không chạy vì trình duyệt chặn ES modules trên `file://`.

## Triển khai GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → chọn nhánh, thư mục `/ (root)`. Đường dẫn dùng `#/...` nên không cần cấu hình rewrite.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `js/core` | Router, template tự escape, cấu hình, giờ mở cửa, định dạng |
| `js/data/categories.js` | 16 danh mục: tên, icon, thứ tự, trường riêng, bộ lọc |
| `js/data/sample.js`, `social-sample.js` | Dữ liệu mẫu, bỏ đi khi nối Supabase |
| `js/services` | Lớp dữ liệu. Giao diện chỉ gọi qua đây |
| `js/ui`, `js/pages` | Thành phần dùng chung và từng màn hình |
| `css` | `base` (màu, cỡ), `components`, `pages`, `social` (Khám phá), `fonts` |
| `supabase/schema.sql` | Schema gốc của phần chợ |
| `supabase/migrations` | Phần cộng đồng, chạy sau `schema.sql`. Chưa áp dụng ở đâu, xem [docs/SUPABASE-CONG-DONG.md](docs/SUPABASE-CONG-DONG.md) |
| `supabase/tests` | Kiểm thử quyền trên Postgres tạm: `bash supabase/tests/run_local.sh` |

Sửa màu: các biến đầu file `css/base.css`. Thêm trường cho danh mục: chỉ sửa `js/data/categories.js`, form đăng tin, bộ lọc và trang chi tiết tự cập nhật.

## Quy ước an toàn

- Mọi thứ trong repo đều công khai: không đưa secret key, `service_role` key hoặc mật khẩu database vào đây.
- Dựng HTML bằng `html` trong `js/core/html.js`. Không dùng `raw()` với dữ liệu người dùng.
- Không có giỏ hàng, thanh toán hay phí giao hàng.
