# Giao diện Macao đêm

Chỉ có trên `preview-ui`, chưa lên `main`. Dựng lại ngày 25/12/2026 theo 10 ảnh phác thảo của chủ dự án (5 màn, mỗi màn hai kiểu).

## Kiểu 6 — Xanh Lam Quốc Dân (02/01/2027)

- Trên nhánh `preview-su-ngoc` / `kieu-6-hoan-thien`, giao diện chính đã chuyển sang **Kiểu 6 — Xanh Lam Quốc Dân**, đặt trong `css/su-ngoc.css` (nạp sau cùng, đè lên `css/mau.css` và `css/night.css`).
- Mục `11. Hoàn thiện đồng bộ Kiểu 6` cuối `css/su-ngoc.css` chứa các luật vá màu cũ lọt ra ở nền sáng/tối (nhãn `.pill`, viền thẻ nền tối vượt độ ưu tiên `night.css:90`, chip Bản đồ, dải đầu trang xanh đồng bộ cho Đời sống và Tôi, bố cục `Rất to` ở 360px, ảnh thay thế khi tin không có ảnh).
- `css/mau.css` và `css/night.css` vẫn giữ phần bố cục nền nên chưa xóa — ghi nhận là nợ kỹ thuật cần dọn sau khi Kiểu 6 gộp ổn định lên `main`.

## Bố cục

- Chỉ còn **một giao diện** (27/12/2026, theo ý chủ chợ). Công tắc Cơ bản / Nâng cao đã bỏ; máy từng chọn Cơ bản tự sang giao diện này. Nhãn `data-mode="advanced"` trên thẻ `html` vẫn giữ vì css bám vào đó.
- Trang Chợ từ trên xuống: ảnh và lời chào, ô tìm, ba ô lớn (Phòng trọ, Việc làm, Mua bán, kèm số tin thật, không ghi số 0), ô Bản đồ người Việt, năm mục nhỏ, khung Đăng tin cùng Sen, tin mới, rồi các phần còn lại. Hình ở ô bản đồ vẽ sẵn bằng `node tools/ban-do-nho.mjs`.
- **`css/mau.css`** là nơi duy nhất ghi kích thước, khoảng cách và kiểu thẻ theo ảnh phác thảo. Tệp này nạp sau cùng. Muốn chỉnh cho giống ảnh hơn thì sửa ở đây.
- `js/ui/sketch.js`: ô danh mục, hàng tin, thẻ ảnh, thẻ lớn dùng chung cho các trang.
- `js/ui/day-banner.js`: banner lớn ở trang Chợ. Ba thẻ sáng, chiều, đêm; thẻ hợp giờ Macao đứng giữa, thò mép hai thẻ bên. Nút mở trang và ba nút Sáng, Chiều, Đêm nằm chung một hàng dưới banner nên không đè nhau; vuốt hoặc kéo chuột cũng được; không tự chạy. Qua mốc giờ thì đổi tại chỗ.
- `js/ui/post-types.js`: khối "Bạn muốn đăng gì hôm nay?" ở trang Chợ và hàng chọn loại ở trang Đăng tin.
- `js/ui/icons.js`: nét vẽ biểu tượng theo ảnh phác thảo có tiền tố `m-`.
- Thanh dưới: Chợ, Đời sống (trang Sống ở Macao), Cộng đồng, Tin nhắn, Tôi. Chữ hai mục cạnh nhau phải hở ít nhất 5px. "Đăng tin" là nút nổi.

## Màu theo giờ

`js/core/theme.js`: sáng từ 5:00, chiều từ 12:00, tối từ 17:00, đêm từ 21:00, theo giờ Macao. Tối và đêm dùng bảng màu `css/night.css`; sáng và chiều dùng nền sáng. Người dùng khóa được Sáng hoặc Tối (`ctm17:theme`).

## Macao theo buổi

- `#/macao-theo-gio/sang` và `#/macao-theo-gio/chieu` (`js/pages/buoi.js`): nơi hợp với buổi đó, có tìm, lọc nhóm và khu, mở sang bản đồ.
- `#/macao-ve-dem` (`js/pages/night.js`): tách riêng, có bản đồ riêng.
- Cả ba đọc chung danh mục, xem [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md).

## Đăng tin

- **Đăng tin nhanh** (`quickCard()` trong `js/ui/post-types.js`): gửi ảnh chụp hoặc dán bài Facebook, WeChat, không cần tài khoản, duyệt rồi mới hiện. Thẻ này nằm ngay màn đầu trang Chợ và ở đầu mọi trang đăng. Thêm loại đăng mới vào `TYPES` thì trang của loại đó cũng phải mở đầu bằng thẻ này; `kich-ban/28-mo-ung-dung.mjs` kiểm từng trang trong danh sách.
- Ô bắt buộc đứng trước, phần còn lại nằm trong "Thêm chi tiết". Mục này tự mở khi có ô bên trong bị lỗi hoặc đã điền sẵn, và luôn mở ở Tìm trọ vì có ô vị trí.
- Khách chưa đăng nhập vẫn viết được. Bấm Đăng thì mở khung đăng nhập; xong là tin gửi đi luôn, chữ và ảnh còn nguyên. Bản nháp của khách nằm trong `sessionStorage`, đóng tab là mất (`js/core/draft.js`). Đăng nhập Google hoặc Facebook phải rời trang: chữ còn, ảnh phải chọn lại.
- Đăng xong thì mở thẳng tin, có khung báo thành công kèm nút chia sẻ và đăng tin khác.

## Chỗ khác ảnh phác thảo

| Chỗ | Vì sao |
| --- | --- |
| Banner có thêm dòng mô tả và nút, cao hơn ảnh khoảng 44px; kiểu Cơ bản cũng có banner | Yêu cầu về banner theo buổi viết sau ảnh |
| Khối đăng tin nhanh dưới lưới danh mục | Yêu cầu viết sau, ảnh chưa có |
| Nút chia sẻ, số ảnh, thông tin phòng, tin tương tự ở trang tin | Chức năng cũ, xếp dưới phần giống ảnh |
| Menu ⋯ và thêm hai nhãn ở Cộng đồng; thống kê ở trang Tôi; thêm lối vào ở Sống ở Macao | Chức năng cũ |
| Ô nhập chữ từ 16px | Nhỏ hơn thì iPhone tự phóng to trang |

Chế độ Xem thử có tin nhắn và màn hình gọi mẫu (`js/pages/chat-demo.js`), không gửi gì đi. `manifest.webmanifest`, `quyen-rieng-tu.html` và `css/privacy.css` đã đổi sang bảng màu xanh lam `#0e56d0` của Kiểu 6.
