# Chợ Tốt Macao — V17 Mobile-first prototype

V17 là bản mẫu giao diện và luồng tương tác ưu tiên điện thoại, dùng phong cách dark navy + teal. Bản mẫu có thể mở trực tiếp bằng trình duyệt, chưa cần build step.

## Chạy thử
1. Giải nén gói ZIP.
2. Mở `index.html` bằng trình duyệt hoặc chạy một static server trong thư mục `cho-tot-macao`.
3. Bấm các thẻ chuyên mục, thẻ tin và gian hàng để xem trang tương ứng.
4. Vào **Tài khoản** để chuyển giữa ba giao diện demo: Người dùng, Thương gia và Admin.
5. Bấm **Quy đổi nhanh** để đổi giữa đúng 5 loại tiền: VND, MOP, HKD, CNY và USD.

## Có trong bản mẫu
- Trang chủ mobile-first với đủ 16 mục cộng đồng.
- Các trang khám phá/chuyên mục, chi tiết tin, chi tiết gian hàng đa ngành.
- Dữ liệu mẫu cho Tìm trọ, Việc làm, Đồ thanh lý, Ẩm thực và cửa hàng đa ngành.
- Giao diện vai trò người dùng, thương gia và admin; chuyển vai trò hiện tại chỉ là chế độ demo.
- Tạo tin mẫu được lưu trong localStorage của trình duyệt hiện tại.
- Bộ quy đổi 5 loại tiền tệ: VND, MOP, HKD, CNY, USD.
- Responsive: lưới 3 cột trên điện thoại hẹp, 4 cột trên điện thoại phổ biến, 8 cột trên màn hình lớn.
- Giữ bản V16 gốc ở `index-v16.html` và giữ trang Ẩm thực Việt tại `food-vietnam.html`.

## Lưu ý quan trọng
- Sản phẩm, giá, tin đăng, số liệu và liên hệ trong giao diện V17 là dữ liệu minh họa. Không dùng làm thông tin giao dịch thật.
- Tỷ giá là **giá trị tham khảo cố định trong bản mẫu**, không phải dữ liệu live và không phải báo giá của ngân hàng/đơn vị đổi tiền. Khi triển khai thật nên kết nối nguồn tỷ giá đáng tin cậy và hiển thị thời điểm cập nhật.
- V17 hiện chưa đọc/ghi dữ liệu vào Supabase. Các thao tác tạo tin và chuyển vai trò là demo phía trình duyệt; không phải xác thực hoặc phân quyền an toàn.
- Các file Supabase, dịch vụ và schema của dự án V16 được giữ lại. Trước khi nối V17 vào database thật, cần rà soát schema, mô hình cửa hàng đa ngành, Supabase Auth, Row Level Security (RLS), quyền admin, kiểm duyệt và chính sách riêng tư. Không dùng nút chuyển vai trò demo làm cơ chế cấp quyền thật.
- Hình ảnh và font từ Internet cần kết nối mạng; nếu ảnh ngoài không tải được, thẻ sản phẩm sẽ hiển thị biểu tượng thay thế.

## Cấu trúc V17
- `index.html`: giao diện chính V17.
- `css/v17.css`: design system và responsive mobile-first.
- `js/v17.js`: điều hướng mẫu, dữ liệu demo, gian hàng đa ngành, vai trò demo và công cụ quy đổi.
- `index-v16.html`: giao diện chính của bản V16 trước đó.
- `food-vietnam.html`, `css/food-vietnam.css`, `js/food-vietnam.js`, `js/food-vietnam-data.js`: trang Ẩm thực Việt V16.
- `supabase/` và các module `js/` cũ: được giữ lại để đối chiếu/tích hợp trong giai đoạn tiếp theo.


## V17 — tinh chỉnh theo mẫu giao diện người dùng cung cấp
- Banner trang chủ dùng ảnh chiến dịch Macao theo mẫu tham chiếu; bố cục ưu tiên điện thoại.
- Giữ nền xanh đen, điểm nhấn xanh ngọc, thẻ bo góc và thanh điều hướng dưới cùng.
- Đây vẫn là bản mẫu giao diện; ảnh và dữ liệu demo không đại diện cho dữ liệu thật.
