# Kiểm thử

| Bộ | Lệnh | Database |
| --- | --- | --- |
| Logic | `node --test tests/*.test.mjs` | Không dùng; hàm mạng được giả lập |
| Trình duyệt | `node tests/trinh-duyet/chay.mjs` | Supabase **giả lập** trong bộ nhớ, không cần mạng |
| Quyền và SQL | `supabase/tests/run_local.sh` | Postgres **thật**, bản tạm trên máy |

Không bộ nào gọi dự án staging hay Production.

## Bộ trình duyệt

```
node tests/trinh-duyet/chay.mjs [thư mục gốc cần thử] [lọc theo tên] [--anh=<thư mục lưu ảnh bài hỏng>]
```

Ví dụ: `node tests/trinh-duyet/chay.mjs . 5-tro-chuyen`. Thư mục gốc bỏ trống là kho đang chứa bộ thử. Mã thoát: 0 đạt hết, 1 có bài hỏng, 2 không chạy được. Cần Playwright cài sẵn trên máy; kho không có `package.json` và không cần thêm.

- `may-chu-gia.mjs`: Supabase giả có trạng thái (đăng nhập, bảng, hàm, ảnh, kênh báo tức thì) và dữ liệu ban đầu.
- `khung.mjs`: mở trang và các chốt chặn áp dụng cho mọi bài. `do-trang.mjs`: đo tràn ngang, tên nút, tương phản.
- `kich-ban/*.mjs`: các bài thử.

Một bài hỏng khi: điều kiện sai; có yêu cầu ra ngoài bộ giả (kể cả tới Production); ứng dụng hỏi bảng, cột, bộ lọc hay hàm mà bộ giả chưa có; có lỗi JavaScript hoặc lỗi console chưa khai báo bằng `x.allow(...)`; thiếu tệp. Trình duyệt cũng được mở với DNS bị cắt, nên không có đường nào ra mạng.

Thêm trang mới trong `js/main.js` có tham số thì thêm mẫu vào `SAMPLES` ở `kich-ban/6-giao-dien.mjs`. Ứng dụng dùng cột hoặc hàm mới thì thêm vào `may-chu-gia.mjs`, theo đúng migration.

## Bộ này không chứng minh được

- RLS và trigger thật đúng: bộ giả chỉ làm lại các quy tắc mà giao diện dựa vào. Xem `supabase/tests`.
- Địa chỉ Preview thật nối đúng staging: bài `0-moi-truong` thử mã với tên máy giả lập. Bản đã triển khai phải xem ở tab Network.
- Gọi thoại, gửi video, ghi âm, thông báo đẩy, đăng nhập Google, Safari và Firefox.
