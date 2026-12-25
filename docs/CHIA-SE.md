# Chia sẻ và máy tìm kiếm

Ứng dụng dùng địa chỉ có dấu `#` (`/#/tin/<mã>`). Facebook, Zalo và Google không đọc phần sau `#`, nên mọi liên kết đều hiện thành trang chủ. Cách làm ít xâm lấn nhất:

- Tám loại trang có thêm địa chỉ thật: `/tin/<mã>`, `/cua-hang/<mã>`, `/bai/<mã>`, `/dia-diem/<mã>`, `/co-quan/<mã>`, `/su-kien/<mã>`, `/danh-muc/<mã>`, `/phap-luat/<mã>`. `vercel.json` chuyển chúng tới `api/page.mjs`.
- Mười lăm trang không có mã riêng cũng vậy: `/phap-luat`, `/co-quan`, `/dia-diem`, `/su-kien`, `/cua-hang`, `/ban-do`, `/xe-buyt`, `/ty-gia`, `/tinh-luong`, `/chia-tien`, `/giay-to`, `/so-gui-tien`, `/cau-noi`, `/lich`, `/thoi-tiet`. Danh sách nằm ở `KINDS` và `PAGES` trong `api/page.mjs`, lặp lại trong `vercel.json`, `js/boot.js` và `shareUrl`; lệch nhau thì `tests/chia-se.test.mjs` báo lỗi.
- `api/page.mjs` trả về đúng `index.html`, chỉ thay tên, mô tả, ảnh. `js/boot.js` đổi địa chỉ về dạng `#` ngay khi mở. **Mọi liên kết `#` cũ vẫn chạy như trước**, không cần chuyển hướng.
- Chỉ đọc bằng khóa publishable, tức đúng quyền của khách. Tin nháp, đã ẩn, bài chỉ người theo dõi xem: trả 404, không lộ tên. Ảnh trong bài cộng đồng ở kho riêng tư nên bài dùng ảnh bìa chung `assets/brand/chia-se.jpg`.
- `/sitemap.xml` cũng do hàm này tạo: trang chủ, tin đang đăng, cửa hàng, mười lăm trang trên, danh mục, bài pháp luật, địa điểm, cơ quan. Không có hồ sơ cá nhân, tin nhắn, quản trị. `robots.txt` trỏ tới nó.
- Nơi đọc trang mà không chạy JavaScript thấy thêm: tên 30 tin mới nhất ở trang danh mục, nội dung chính của bài pháp luật, liên kết tới từng bài, từng cơ quan, từng địa điểm.
- Danh mục và công cụ đang lọc hoặc đang điền số thì nút Chia sẻ giữ địa chỉ có dấu `#`, để người nhận thấy đúng bộ lọc hay con số đó.
- Tên và ảnh địa điểm, cơ quan, chữ của danh mục, bài pháp luật và các trang công cụ nằm ở `assets/data/chia-se.json`. Sửa `js/data/places.js`, `js/data/gov-places.js`, `js/data/law.js` hoặc hai bảng `CATEGORY`, `PAGE` trong `tools/chia-se.mjs` thì chạy `node tools/chia-se.mjs`; quên thì `tests/chia-se.test.mjs` báo lỗi.

## Giới hạn
- Bản Preview đòi đăng nhập Vercel nên Facebook và Zalo không đọc được liên kết của Preview. Chỉ thử được sau khi lên bản chính thức, bằng https://developers.facebook.com/tools/debug/.
- Đổi tên miền thì sửa `robots.txt`, các thẻ trong `index.html` và điều kiện `.vercel.app` của `shareUrl` trong `js/ui/actions.js`.
- Tên sự kiện trong thẻ là tên tiếng Anh và tiếng Trung của nguồn.
- Có địa chỉ không có nghĩa là Google đã đưa vào kết quả. Chủ dự án nên khai báo trang ở Google Search Console rồi gửi `sitemap.xml`; việc này cần tài khoản Google của chủ dự án.
- Google đọc được tên và mô tả từng trang; phần nội dung còn lại phải chạy JavaScript. Muốn tốt hơn phải dựng sẵn nội dung ở máy chủ: để đợt riêng.
