# Công cụ và phần "tìm lại" (đợt 25/12/2026)

Không phần nào ở đây đổi database. Không phần nào gửi dữ liệu mới lên máy chủ.

## Các trang mới

| Địa chỉ | Mã | Làm gì |
|---|---|---|
| `#/tinh-luong` | `js/pages/pay.js`, `js/core/pay.js` | Đổi lương giờ, ngày, tuần, tháng; đổi ra VND; so với lương tối thiểu. Tin việc làm mở sẵn bằng `?luong=&theo=&tien=` |
| `#/chia-tien` | `js/pages/split.js`, `js/core/pay.js` | Tiền phòng chia đều, điện nước chia theo số ngày ở. Tin tìm trọ mở sẵn bằng `?nha=` |
| `#/cau-noi` | `js/pages/phrases.js`, `js/data/phrases.js`, `js/core/jyutping.js` | 91 câu tiếng Quảng Đông, tám nhóm (`?nhom=`) |
| `#/da-xem` | `js/pages/saved.js`, `js/core/mine.js` | 30 tin vừa xem |
| `#/tim-kiem-da-luu` | `js/pages/saved.js`, `js/core/mine.js` | Tối đa 10 bộ lọc, đếm tin mới từ lần mở trước |

Ngoài ra: mục Tin tương tự ở cuối trang tin (`alike` trong `js/services/ranking.js`) và "Đăng tin mới giống tin này" trong Quản lý tin (`#/dang-tin?tu=<mã tin>`, `copyOf` trong `js/pages/post.js`).

## Quy tắc đừng sửa nhầm

- **Lương tối thiểu** chỉ lấy từ bài `luong-toi-thieu` trong `js/data/law.js`. Đổi luật thì sửa cả bài và `MIN_WAGE`; `tests/cong-cu.test.mjs` so hai nơi. Trang chỉ so mức lương với mức tối thiểu **của đúng cách trả đó**, không tự suy ra từ số giờ.
- **Hệ số làm thêm** do người dùng nhập, mặc định 1. Ứng dụng không ghi hệ số theo luật, vì lúc làm chưa mở được văn bản Luật 7/2008 để kiểm (mạng của máy lập trình chặn `bo.io.gov.mo`, `images.io.gov.mo`, `dsal.gov.mo`). Đọc được nguồn thì mới thêm.
- **Quy đổi lương** là phép chia đều (một tháng = 52/12 tuần), không phải công thức lương ngày trong luật. Câu giải thích dưới trang nói rõ điều này.
- **Chia tiền** tính tới 0,1 MOP, phần lẻ dồn cho người có số dư lớn nhất để tổng luôn khớp.
- **Dữ liệu trên máy** (`js/core/mine.js`) tách theo người đăng nhập, khách là `khach`. Tin đã xem bị xóa khi đăng xuất. Xóa tài khoản thì xóa cả ba loại.
- **Tìm kiếm đã lưu** dùng địa chỉ chuẩn (`searchHash` trong `js/pages/browse.js`): cùng bộ lọc ở danh mục và ở tab Mua bán là một. Chưa có thông báo đẩy khi có tin mới; muốn có thì phải lưu lên database.
- **Chép tin**: ảnh được tải về rồi đăng thành tệp mới, vì xóa tin nào thì tệp ảnh của tin đó bị xóa. Ngày đã qua bị bỏ. Tin trọ từng cho xem địa chỉ chính xác thì bỏ cả tên địa điểm và ghim, người đăng phải chọn lại. Đang có nháp khác thì hỏi trước.

## Câu tiếng Quảng Đông

- Phiên âm Việt bính đối chiếu bằng máy với PyCantonese 5.0.0: 91 câu đúng số âm; 18 câu khác từ điển ở các âm có nhiều cách đọc (呢 ni1/ne1, 平 peng4/ping4, 房 fong2 trong 睇房, 唔見 m4 gin3…), giữ cách nói thường ngày.
- Dòng "đọc gần giống kiểu Việt" do `nearVi` đổi tự động từ Việt bính, chỉ gần đúng.
- **Chưa có người nói tiếng Quảng Đông duyệt câu và nghĩa.** Nên nhờ một người đọc lại, nhất là nhóm Khám bệnh và Khi gặp chuyện.
- Nút nghe dùng giọng có sẵn trên máy (`zh-HK` hoặc `yue`). Máy không có giọng thì nút ẩn và trang nói rõ. Chưa thử trên điện thoại thật.

## Kiểm thử

`tests/cong-cu.test.mjs` (6 bài), `tests/trinh-duyet/kich-ban/19-cong-cu.mjs` (6 bài), `20-tim-lai.mjs` (8 bài). Bài `6-giao-dien.mjs` tự mở mọi địa chỉ trong `js/main.js`, nên năm trang mới cũng được đo tràn ngang, tương phản, cỡ chữ và tên nút.
