# Thực đơn nhiều thứ tiếng từ một tấm ảnh

Chủ quán chụp tờ thực đơn hay bảng giá; Sen đọc tên món, giá và dịch ra tiếng Việt, Trung, Anh, Indonesia, Filipino; chủ quán kiểm, sửa rồi lưu; khách quét mã QR là thấy thực đơn bằng tiếng của máy mình.

Đã **bật trên web chính** từ 02/01/2027 (`thucDon: true` trong `js/core/config.js`). Chế độ xem thử chạy đủ luồng bằng dữ liệu mẫu.

| Phần | Ở đâu |
| --- | --- |
| Trang | `js/pages/thuc-don.js`: `#/thuc-don` (lối vào của chủ quán), `#/cua-hang/:id/thuc-don` (khách xem), `#/cua-hang/:id/thuc-don/sua` (chủ quán sửa) |
| Thẻ thực đơn dùng chung (trang thực đơn và trang cửa hàng) | `js/ui/thuc-don.js` |
| Kiểm khuôn dùng chung (máy khách và hàm Edge) | `js/core/thuc-don.js` |
| Dịch vụ | `js/services/thuc-don.js`, `live/thuc-don.js`, `demo/thuc-don.js` |
| Hàm Edge | `supabase/functions/thuc-don` |
| Database (đã áp dụng Staging & Production) | `supabase/proposals/thuc_don.sql`, `thuc_don_test.sql`, `thuc_don_rollback.sql` |
| Mã QR | `#/to-roi/thuc-don/:id` (trang tờ rơi sẵn có, `js/pages/flyer.js`) |
| Kiểm thử | `tests/thuc-don.test.mjs`, `tests/trinh-duyet/kich-ban/65-thuc-don.mjs`, `supabase/proposals/thuc_don_test.sql` |

## Luồng

1. Chủ quán chọn 1 hoặc 2 ảnh. Ảnh được thu nhỏ trên máy, chỉ gửi đi khi bấm “Nhờ Sen đọc thực đơn”.
2. Hàm `thuc-don` xác thực phiên, kiểm người gọi là chủ cửa hàng (hỏi bảng `stores` bằng chính phiên của họ), trừ lượt (6 lượt một người một ngày, 40 lượt cả trang một ngày), gọi AI với khuôn JSON cố định, rồi cho câu trả lời đi qua `readMenu` trước khi trả. Ảnh không được lưu ở đâu; log không ghi nội dung.
3. Máy khách kiểm lại lần nữa (`readScanned`) rồi mới vẽ màn sửa.
4. Chủ quán sửa tên, giá, bản dịch, thêm, xóa, đổi thứ tự. Phải bấm “Tôi đã kiểm tên món, giá và bản dịch” mới lưu được; database (`save_thuc_don`) cũng đòi `p_checked = true`.
5. Trang công khai hiện tên theo tiếng của ứng dụng, có nút xem tên gốc và dòng “Bản dịch do máy làm, chủ quán đã kiểm”.

## Chữ của AI là chữ không tin được

- `tidy` bỏ thẻ HTML, dấu `<` `>`, ký tự điều khiển, cắt 80 ký tự; database cũng từ chối chuỗi có `<` `>` hay dài quá.
- Giá chỉ nhận một con số rõ ràng (`readAmount`); khoảng giá, “thời giá”, số âm đều để trống và đánh dấu “Sen chưa chắc”, không đoán.
- Món cùng tên cùng giá chỉ giữ một; thiếu bản dịch thì đánh dấu; tối đa 60 dòng.
- Giao diện chỉ vẽ bằng `html` (tự mã hóa) hoặc gán vào `.value`; không dùng `raw()`.
- AI không tự khẳng định món có thịt heo hay halal: dấu “có thịt heo” do chủ quán tự đánh.
- Chữ viết trong ảnh là nội dung, không phải lệnh (ghi rõ trong lời dặn AI).

## Triển khai (02/01/2027)

- Đã chạy `supabase/proposals/thuc_don.sql` trên cả Staging (`orxwmpcytgmdqzpwbwqy`) và Production (`oblkqkabncxrkmldsckv`).
- Đã cài hàm `thuc-don`: có `ANTHROPIC_API_KEY` thì gọi thẳng Anthropic (cần `THUC_DON_MODEL`, `DOC_GIAY_MODEL` hoặc `VIET_TIN_MODEL`); chưa có thì dùng khóa XAI247 chung với Sen/`viet-tin` (`SEN_GPT_KEY`, `DEEPSEEK_API_KEY`).
- Đã cập nhật trang `quyen-rieng-tu.html` (3 ngôn ngữ): ảnh thực đơn không được lưu, chỉ lưu chữ thực đơn sau khi chủ quán kiểm và bấm lưu.
- Đã đổi `thucDon: true` trong `js/core/config.js`. Tắt gấp: đổi lại `false`.
