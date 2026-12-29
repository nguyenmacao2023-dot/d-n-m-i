# Soát lỗi và nâng cấp, 29–30/12/2026

Soát trên bản `main` 3e6bfa2. Bộ thử sẵn có đều đạt trước khi soát (440 logic, 519 trình duyệt, quyền database), nên các lỗi dưới đây nằm ngoài những gì bộ thử từng chạm tới. Mọi bản sửa nằm ở nhánh `claude/eager-cori-98qta7`, **chưa lên web chính**.

## Đã sửa trên nhánh

### Quanh đây ("Đi theo mình"), liên quan riêng tư
- Tắt quyền định vị giữa chừng mà máy vẫn báo lại điểm cũ như đang đứng đó.
- Máy chỉ cho vị trí gần đúng (lệch vài cây số) vẫn đưa điểm đó lên bản đồ.
- Đổi "ai được thấy" trong lúc đang tìm vị trí thì vẫn gửi theo lựa chọn cũ.
- Bấm "+1 giờ" lúc đang tạm ẩn gần nhà thì máy vẫn tự tắt theo giờ cũ.
- Chỉ đường tới người đang đi làm bản đồ giật về khung cũ.

### Trang cửa hàng
- Bản đồ "tất cả các nhóm" ghi mọi chủ trọ đã xác minh là hết chỗ.
- Còn đang nổi qua nửa đêm vẫn mời bấm nổi, mất lượt của ngày mới.
- Lưu lại đúng dòng "hôm nay" không làm mới giờ, một lúc sau là mất.
- Chọn "Dịch vụ tại nhà" rồi đổi nghề khác thì địa chỉ vẫn bị giấu và bị xóa khi lưu.

### Đăng tin, giá, tìm kiếm
- "Đăng bản sao" mở ra biểu mẫu trống khi máy còn nháp rỗng.
- Khi không có AI, giá viết tắt bị đọc sai: "3k5" thành 3000, "3tr5" thành 3 triệu.
- Mở hai tab cùng một nháp thì tin đăng sau đè mất tin trước.
- Hết phiên đăng nhập lúc sửa tin đã ẩn thì báo "tin đã bị xóa".
- Tìm kiếm đã lưu "mọi khu" bị thu hẹp về khu đang chọn.
- Số liệu cửa hàng không đếm lượt bấm sao chép số và liên hệ từ trang tin phòng.

### Các bé AI (cần deploy lại hàm mới có tác dụng)
- Bước soát lại xóa cảnh báo lừa đảo và có thể đổi tin đáng ngờ thành "đăng được".
- GPT treo hoặc hết hạn khóa thì không chuyển sang model dự phòng được.
- Mèo phóng viên tự đăng bài có số điện thoại, link hay Telegram lấy từ tin người dùng.
- Gọi AI hỏng thì cả lô tin không bao giờ được kiểm lại.
- Sen gửi khoảng cách từ chỗ người dùng đứng cho AI.
- Số điện thoại viết cách quãng lọt qua bước che trước khi gửi AI.
- Câu trả lời của Sen bị đứt giữa chừng vẫn hiện như đã xong.
- Trần số tin AI viết mỗi ngày đặt lại được bằng cách xóa tin. Giờ mỗi người 10 tin, chủ chợ không tính, tổng 50.

Deploy lại: `viet-tin`, `viet-giup`, `van-phong`, `sen`.

### Tính năng mới
- **Tem dán cửa có mã QR.** Nút "Tem dán cửa" ở trang cửa hàng (quán đã xác minh, chủ quán hoặc chủ chợ) và ở trang địa điểm trên bản đồ (người thêm hoặc chủ chợ). Mã QR ghi địa chỉ web hiện tại, nên chốt tên miền trước khi in nhiều. Chưa thử trên máy in thật.

## Đã viết, chưa áp dụng: `supabase/proposals/soat_loi_1230.sql`
1. Tách tin không còn được tính lại số lần trả lời và không vượt trần hàng chờ.
2. Ảnh của tin được chủ chợ bàn giao bị xóa cùng tin hoặc tài khoản.
3. Mã băm người xem cửa hàng không giữ quá 2 ngày (đúng như trang quyền riêng tư).
4. Tin nhắn "Quanh đây" được AI kiểm lại nếu lần gọi trước hỏng.
5. Quản trị viên bỏ được lời xin ghé xác minh (hàm mới, chưa có nút trên web).

Áp dụng: chạy ở staging trước, theo thứ tự
1. `select to_regclass('private.handed_images'), to_regclass('private.near_trash'), to_regclass('private.store_hits');` không cột nào được rỗng.
2. Chạy `soat_loi_1230.sql`.
3. Deploy lại ngay hàm `van-phong` (`verify_jwt` tắt).
4. Kiểm `cron.job` có `v17-store-hits` và `v17-near-sweep`.
5. Xóa thử một tin được bàn giao, ảnh phải biến mất sau vài phút.
6. Đạt thì làm lại ở Production.

Hoàn tác: `soat_loi_1230_rollback.sql`.

## Việc chủ chợ tự quyết
- **Trang quyền riêng tư và tên thành viên:** khách chưa đăng nhập đọc được tên hiển thị và vai trò của mọi thành viên, kể cả hồ sơ riêng tư (view `public_authors`). Tên đăng nhập bằng Google/Facebook thường là tên thật.
- **Huy hiệu xác minh:** đổi địa chỉ, ghim, số điện thoại hay nghề vẫn giữ dấu ✔; chỉ đổi tên mới mất.
- **Tỷ giá** đang viết số kiểu Anh (`4,770,000`) trong khi phần còn lại viết kiểu Việt (`3.180đ`).

## Đang làm
Lỗi giao diện trên điện thoại; soát thêm công cụ tính toán, chat và quản trị, mở app khi mạng yếu. Mục này sẽ được cập nhật.

## Bộ thử tự chạy
`.github/workflows/kiem-thu.yml` chạy cả ba bộ thử mỗi lần đẩy mã; sau khi vào `main` thì thêm mỗi ngày 09:00 giờ Macao. Nó chạy trên GitHub nên không phụ thuộc Claude. Bài hỏng thì GitHub gửi thư; nó không tự sửa.
