---
name: kiem-thu
description: Chọn và chạy đúng bài thử cho phần vừa sửa trong Chợ Việt Macao (logic, trình duyệt, quyền SQL). Dùng sau khi sửa mã, khi một bài thử hỏng, hoặc khi cần viết bài thử mới.
---

# Kiểm thử

Ba bộ, không bộ nào gọi staging hay Production. Tài liệu đầy đủ: `docs/KIEM-THU.md` (chỉ đọc khi phần dưới chưa đủ).

| Bộ | Lệnh | Thời gian |
|---|---|---|
| Logic | `node --test tests/<tên>.test.mjs` | dưới 1 giây mỗi tệp |
| Trình duyệt | `node tests/trinh-duyet/chay.mjs . <lọc>` | vài giây mỗi bài, cả bộ khoảng 10 phút |
| Quyền và SQL | `bash supabase/tests/run_local.sh` | cần PostgreSQL 15+, không chạy bằng root |

## Cách làm

1. **Chọn bài theo phần đã sửa**, không chạy cả bộ:
   - Tìm bài liên quan: `ls tests/*.test.mjs tests/trinh-duyet/kich-ban/` rồi Grep tên hàm, tên trang hoặc `#/duong-dan` vừa sửa trong `tests/`.
   - Sửa `js/core`, `js/services/rules.js`, tiền, tỷ giá, phiên đăng nhập: luôn chạy thêm `tests/quy-tac.test.mjs` và `tests/phien-ty-gia.test.mjs`.
   - Sửa chữ giao diện: `tests/ba-ngon-ngu.test.mjs` và `node tests/trinh-duyet/chay.mjs . 55-chu-ba-ngon-ngu`.
   - Sửa CSS hoặc bố cục, thêm trang: `node tests/trinh-duyet/chay.mjs . 6-giao-dien`.
   - Sửa `supabase/`: bộ Quyền và SQL.
2. **Lọc tên khớp một phần**: `1-` chạy cả `11-`, `2-` chạy cả `12-`. Viết đủ tên, ví dụ `19-cong-cu`.
3. Bài trình duyệt hỏng: chạy lại với `--anh=<thư mục>` rồi xem ảnh chụp. Đặt thư mục ảnh ngoài repo. Nhiều bài hỏng cùng lúc với lỗi `ERR_NETWORK_IO_SUSPENDED` / `ERR_NETWORK_CHANGED` hay `page.goto` quá 8000 ms: máy đang quá tải, chạy lại với `--luong=1` (một cửa sổ một lúc) rồi mới kết luận mã sai.
4. Trước khi đẩy mã thay đổi lớn: chạy `node --test tests/*.test.mjs` (nhanh). Cả bộ trình duyệt để GitHub Actions chạy, hoặc chia `--phan=1/3`, `2/3`, `3/3` chạy song song.

Mã thoát của bộ trình duyệt: 0 đạt hết, 1 có bài hỏng, 2 không chạy được.

## Một bài trình duyệt hỏng khi

- điều kiện sai;
- có yêu cầu ra ngoài bộ giả;
- ứng dụng hỏi bảng, cột, bộ lọc hoặc hàm mà `tests/trinh-duyet/may-chu-gia.mjs` chưa có: thêm vào bộ giả, theo đúng migration;
- có lỗi JavaScript hoặc lỗi console chưa khai báo bằng `x.allow(...)`.

## Viết bài mới

- Bài trình duyệt: thêm vào tệp `kich-ban/` gần nhất về chủ đề. Mỗi bài là `['tên tiếng Việt', async (x) => { ... }]`. Mở trang bằng `x.open('#/...')`, kiểm bằng `x.ok(điều kiện, 'thông báo')` và `x.same(a, b, 'thông báo')`.
- Dùng sẵn `thao-tac.mjs`: `put(form, name, giá trị)`, `main(page, sel)`, `has`, `row`, `send()`. Ô nằm trong "Thêm chi tiết" thì gọi `await x.more(form)` trước.
- Dữ liệu mẫu (`TIN`, `WHO`, `POST`, `STORE`) lấy từ `may-chu-gia.mjs`.
- Bài logic: `node:test`, giả lập hàm mạng, không gọi mạng thật.

## Báo kết quả

Ghi rõ đã chạy lệnh nào, bao nhiêu bài đạt và hỏng. Bộ nào chưa chạy thì nói là chưa chạy.
