# Kiểm thử

| Bộ | Lệnh | Database |
| --- | --- | --- |
| Logic | `node --test tests/*.test.mjs` | Không dùng; hàm mạng được giả lập |
| Trình duyệt | `node tests/trinh-duyet/chay.mjs` | Supabase **giả lập** trong bộ nhớ, không cần mạng |
| Quyền và SQL | `supabase/tests/run_local.sh` | Postgres **thật**, bản tạm trên máy |

Không bộ nào gọi dự án staging hay Production.

## Bộ trình duyệt

```
node tests/trinh-duyet/chay.mjs [thư mục gốc cần thử] [lọc theo tên] [--anh=<thư mục lưu ảnh bài hỏng>] [--phan=1/3]
```

`--thu-lai` chạy lại từng bài hỏng một lần (GitHub dùng cờ này); đạt ở lần hai thì ghi là chập chờn. Cả bộ mất khoảng 10 phút. `--phan=1/3` chỉ chạy một phần ba số bài; mở ba cửa sổ chạy `1/3`, `2/3`, `3/3` cùng lúc thì còn khoảng 4 phút. Máy 4 nhân không nên chia quá 3 phần, bài đo giao diện sẽ quá giờ.

Ví dụ: `node tests/trinh-duyet/chay.mjs . 5-tro-chuyen`. Thư mục gốc bỏ trống là kho đang chứa bộ thử. Mã thoát: 0 đạt hết, 1 có bài hỏng, 2 không chạy được. Cần Playwright cài sẵn trên máy; kho không có `package.json` và không cần thêm.

- `may-chu-gia.mjs`: Supabase giả có trạng thái (đăng nhập, bảng, hàm, ảnh, kênh báo tức thì) và dữ liệu ban đầu.
- `khung.mjs`: mở trang và các chốt chặn áp dụng cho mọi bài. `do-trang.mjs`: đo tràn ngang, tên nút, tương phản.
- `kich-ban/*.mjs`: các bài thử.
- `bo-loc.mjs`: đọc bộ lọc PostgREST (`or`, `and` lồng nhau, `not.`, `is.null`, `in` có ngoặc kép, `->` và `->>`, `cs`, `lte`…). Kiểm riêng bằng `tests/bo-loc-gia.test.mjs`, chạy cùng bộ Logic. So sánh với giá trị trống không khớp dòng nào, như SQL; cú pháp chưa hiểu thì bài thử hỏng.
- `thao-tac.mjs`: điền form theo `name`, gửi, lọc, đọc thẻ tin. `send()` trả về đúng dữ liệu `save_listing` nhận được.

Một bài hỏng khi: điều kiện sai; có yêu cầu ra ngoài bộ giả (kể cả tới Production); ứng dụng hỏi bảng, cột, bộ lọc hay hàm mà bộ giả chưa có; có lỗi JavaScript hoặc lỗi console chưa khai báo bằng `x.allow(...)`; thiếu tệp. Trình duyệt cũng được mở với DNS bị cắt, nên không có đường nào ra mạng.

Thêm trang mới trong `js/main.js` có tham số thì thêm mẫu vào `SAMPLES` ở `kich-ban/6-giao-dien.mjs`. Ứng dụng dùng cột hoặc hàm mới thì thêm vào `may-chu-gia.mjs`, theo đúng migration.

### Tìm trọ, Việc làm, đồ miễn phí (tệp `9-*.mjs`)

| Tệp | Kiểm |
| --- | --- |
| `9-cho-moi` | Đăng giường tầng, ô bắt buộc, từng bộ lọc và lọc kết hợp, gõ tìm loại giường, ngày vào ở, tin cũ thiếu trường, dữ liệu hỏng, chế độ Xem thử |
| `9-viec-lam` | Tuyển người và Tìm việc, ô chỉ dành cho Tuyển người, lọc gồm tin cũ, nhãn tình trạng, sửa tin |
| `9-mien-phi` | Ô miễn phí, đổi danh mục, giá 0, lọc `free=1`, xin nhận qua chat (không tự gửi), đánh dấu đã tặng, báo cáo |
| `9-nhap-ngon-ngu` | Nháp có ô chọn nhiều, đổi danh mục qua lại, không sót tiếng Việt ở hai ngôn ngữ kia, lọc chéo ngôn ngữ, bố cục 320 tới 1280 |

Ví dụ: `node tests/trinh-duyet/chay.mjs . 9-mien-phi`. Thêm trường hay lựa chọn vào `js/data/categories.js` thì thêm giá trị vào bài đăng tin tương ứng.

### Lỗi tìm thấy khi audit 24/12/2026 (tệp `11-*` tới `15-*`)

Mỗi bài ghi mã lỗi ở cuối tên, ví dụ `(2-1)`, theo [AUDIT_REPORT.md](AUDIT_REPORT.md).

| Tệp | Kiểm |
| --- | --- |
| `11-dieu-huong` | Quay lại, tải thêm, mất mạng, phiên bị hủy, bản cập nhật mới, bấm bằng bàn phím |
| `12-trang-le` | Hộp thư, trang chủ, bài viết, phần phụ hỏng |
| `13-dang-tin-rieng-tu` | Ô giá, vị trí từ liên kết, hạn nộp, đăng lại không bị đôi, nháp giữa các tab |
| `14-tim-kiem` | Khớp trọn từ lên trước, phân trang, tìm theo khu vực và loại hình |
| `15-ban-do-goi` | Tìm và bàn phím trên bản đồ, ghim trùng tòa nhà, màn hình ngang, cuộc gọi đến, liên kết đăng nhập, ô nhập sai |

| `23-mot-giao-dien`, `24-macao-ve-dem` | Một giao diện, thứ tự trang Chợ, banner theo buổi, Macao theo buổi và về đêm |
| `25-dang-tin-nhanh` | Khách viết tin rồi mới đăng nhập, ảnh còn nguyên, ô nâng cao, khung báo đăng xong |
| `57-de-dung` | Màn 320 và 360 px, ba ngôn ngữ: nút Gọi đủ rộng, phòng trọ một tên, hai hàng lọc không trùng tên nút, viền ô ở bước xem lại, hướng dẫn khớp chữ trên nút, chữ từ 14 px |

Ô không bắt buộc nằm trong "Thêm chi tiết": gọi `await x.more(form)` trước khi điền.

Bộ lọc tên khớp một phần: `1-` chạy cả `11-`, còn `2-` chạy cả `12-`. Bài cần cuộc gọi đến thì thêm vào `x.s.rings` của bộ giả.

Bộ Logic có hai tệp canh các quy tắc dễ bị sửa nhầm: `quy-tac.test.mjs` (tiền, mật khẩu, liên kết, vị trí, giờ mở cửa, tin ẩn) và `phien-ty-gia.test.mjs` (phiên đăng nhập, tỷ giá).

## Bộ này không chứng minh được

- RLS và trigger thật đúng: bộ giả chỉ làm lại các quy tắc mà giao diện dựa vào. Xem `supabase/tests`.
- Địa chỉ Preview thật nối đúng staging: bài `0-moi-truong` thử mã với tên máy giả lập. Bản đã triển khai phải xem ở tab Network.
- Gọi thoại, gửi video, ghi âm, thông báo đẩy, đăng nhập Google, Safari và Firefox.
