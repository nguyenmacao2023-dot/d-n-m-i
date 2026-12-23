# Chia sẻ và máy tìm kiếm

Ứng dụng dùng địa chỉ có dấu `#` (`/#/tin/<mã>`). Facebook, Zalo và Google không đọc phần sau `#`, nên mọi liên kết đều hiện thành trang chủ. Cách làm ít xâm lấn nhất:

- Sáu loại trang có thêm địa chỉ thật: `/tin/<mã>`, `/cua-hang/<mã>`, `/bai/<mã>`, `/dia-diem/<mã>`, `/co-quan/<mã>`, `/su-kien/<mã>`. `vercel.json` chuyển chúng tới `api/page.mjs`.
- `api/page.mjs` trả về đúng `index.html`, chỉ thay tên, mô tả, ảnh. `js/boot.js` đổi địa chỉ về dạng `#` ngay khi mở. **Mọi liên kết `#` cũ vẫn chạy như trước**, không cần chuyển hướng.
- Chỉ đọc bằng khóa publishable, tức đúng quyền của khách. Tin nháp, đã ẩn, bài chỉ người theo dõi xem: trả 404, không lộ tên. Ảnh trong bài cộng đồng ở kho riêng tư nên bài dùng ảnh bìa chung `assets/brand/chia-se.jpg`.
- `/sitemap.xml` cũng do hàm này tạo: trang chủ, tin đang đăng, cửa hàng, địa điểm, cơ quan. Không có hồ sơ cá nhân, tin nhắn, quản trị. `robots.txt` trỏ tới nó.
- Tên và ảnh địa điểm, cơ quan nằm ở `assets/data/chia-se.json`. Sửa `js/data/places.js` hoặc `js/data/gov-places.js` thì chạy `node tools/chia-se.mjs`; quên thì `tests/chia-se.test.mjs` báo lỗi.

## Giới hạn
- Bản Preview đòi đăng nhập Vercel nên Facebook và Zalo không đọc được liên kết của Preview. Chỉ thử được sau khi lên bản chính thức, bằng https://developers.facebook.com/tools/debug/.
- Đổi tên miền thì sửa `robots.txt`, các thẻ trong `index.html` và điều kiện `.vercel.app` của `shareUrl` trong `js/ui/actions.js`.
- Tên sự kiện trong thẻ là tên tiếng Anh và tiếng Trung của nguồn.
- Google đọc được tên và mô tả từng trang; phần nội dung còn lại phải chạy JavaScript. Muốn tốt hơn phải dựng sẵn nội dung ở máy chủ: để đợt riêng.
