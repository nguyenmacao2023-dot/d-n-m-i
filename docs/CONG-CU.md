# Công cụ và phần "tìm lại" (đợt 25/12/2026)

Không phần nào ở đây đổi database và không phần nào gửi dữ liệu mới lên máy chủ, trừ chuông báo tin mới (mục cuối "Đợt 3").

## Các trang mới

| Địa chỉ | Mã | Làm gì |
|---|---|---|
| `#/tinh-luong` | `js/pages/pay.js`, `js/core/pay.js` | Đổi lương giờ, ngày, tuần, tháng; đổi ra VND; so với lương tối thiểu. Tin việc làm mở sẵn bằng `?luong=&theo=&tien=` |
| `#/chia-tien` | `js/pages/split.js`, `js/core/pay.js` | Tiền phòng chia đều, điện nước chia theo số ngày ở. Tin tìm trọ mở sẵn bằng `?nha=` |
| `#/cau-noi` | `js/pages/phrases.js`, `js/data/phrases.js`, `js/core/jyutping.js` | 91 câu tiếng Quảng Đông, tám nhóm (`?nhom=`) |
| `#/giay-to` | `js/pages/papers.js`, `js/ui/papers.js`, `js/core/papers.js` | Hạn giấy tờ (tối đa 20), nhắc ở trang chủ, tạo tệp lịch `.ics` |
| `#/so-gui-tien` | `js/pages/remit.js`, `js/core/pay.js` | So tối đa 6 nơi gửi tiền theo tỷ giá và phí người dùng nhập |
| `#/da-xem` | `js/pages/saved.js`, `js/core/mine.js` | 30 tin vừa xem |
| `#/tim-kiem-da-luu` | `js/pages/saved.js`, `js/core/mine.js` | Tối đa 10 bộ lọc, đếm tin mới từ lần mở trước |

Ngoài ra: mục Tin tương tự ở cuối trang tin (`alike` trong `js/services/ranking.js`) và "Đăng tin mới giống tin này" trong Quản lý tin (`#/dang-tin?tu=<mã tin>`, `copyOf` trong `js/pages/post.js`).

## Quy tắc đừng sửa nhầm

- **Lương tối thiểu** chỉ lấy từ bài `luong-toi-thieu` trong `js/data/law.js`. Đổi luật thì sửa cả bài và `MIN_WAGE`; `tests/cong-cu.test.mjs` so hai nơi. Trang chỉ so mức lương với mức tối thiểu **của đúng cách trả đó**, không tự suy ra từ số giờ.
- **Hệ số làm thêm** do người dùng nhập, mặc định 1. Ứng dụng không ghi hệ số theo luật, vì lúc làm chưa mở được văn bản Luật 7/2008 để kiểm (mạng của máy lập trình chặn `bo.io.gov.mo`, `images.io.gov.mo`, `dsal.gov.mo`). Đọc được nguồn thì mới thêm.
- **Quy đổi lương** là phép chia đều (một tháng = 52/12 tuần), không phải công thức lương ngày trong luật. Câu giải thích dưới trang nói rõ điều này.
- **Chia tiền** tính tới 0,1 MOP, phần lẻ dồn cho người có số dư lớn nhất để tổng luôn khớp.
- **Dữ liệu trên máy** (`js/core/mine.js`) tách theo người đăng nhập, khách là `khach`. Tin đã xem bị xóa khi đăng xuất. Xóa tài khoản thì xóa hết.
- **Tìm kiếm đã lưu** dùng địa chỉ chuẩn (`searchHash` trong `js/pages/browse.js`): cùng bộ lọc ở danh mục và ở tab Mua bán là một. Báo khi có tin mới: xem Đợt 3.
- **Chép tin**: ảnh được tải về rồi đăng thành tệp mới, vì xóa tin nào thì tệp ảnh của tin đó bị xóa. Ngày đã qua bị bỏ. Tin trọ từng cho xem địa chỉ chính xác thì bỏ cả tên địa điểm và ghim, người đăng phải chọn lại. Đang có nháp khác thì hỏi trước.

- **Hạn giấy tờ**: chỉ mốc 60 ngày của thẻ lao động có nguồn (việc `the-xanh-gia-han` trong `js/data/gov-tasks.js`, bài thử so lại). Các mốc khác chỉ là khoảng thời gian để kịp chuẩn bị, trang không nói đó là quy định. Không hỏi và không giữ số giấy tờ. Ứng dụng chỉ nhắc khi mở trang chủ; muốn điện thoại tự báo thì người dùng đưa vào lịch của máy.
- **So chỗ gửi tiền**: phí trừ trước khi đổi. Không gợi ý và không xếp hạng nơi nào ngoài số người dùng nhập. Tỷ giá lệch quá 10% so với tham khảo thì nhắc kiểm lại, vẫn tính.

## Đăng tin và nhắn tin (đợt 2)

- **Cần thuê** là giá trị của trường `roomKind` trong danh mục `tim-tro`. "Cho thuê" là giá trị ngầm: không ghi vào dữ liệu, nên tin cũ mở ra lưu lại không bị đổi. Các ô chỉ dành cho một chiều dùng `when` (phần tử thứ ba là giá trị ngầm). Nơi nào cần phân biệt thì dùng `isWanted`.
- **Đúng dấu lên trước** (`selectWholeFirst` trong `js/services/live/marketplace.js`): gõ có dấu thì hỏi ba nhóm không trùng nhau (đúng dấu trong tiêu đề, trọn từ, còn lại); gõ không dấu thì hai nhóm như trước. Cột giữ dấu phải là cột không bao giờ trống, nếu không `not.and` sẽ làm mất dòng.
- **Nháp khi sửa tin** (khóa `listing-edit`): chỉ giữ khi đã đổi gì đó, kèm nội dung tin lúc bắt đầu sửa. Tin đã đổi ở nơi khác thì không mở nháp. Ảnh không nằm trong nháp. Ghim chính xác của tin trọ mà chưa đồng ý thì không mở lại từ nháp.
- **Câu hỏi soạn sẵn** (`js/data/ask.js`): chỉ người mua thấy, và chỉ khi chưa nhắn gì. Bấm vào thì câu nằm trong ô nhập, không tự gửi.

## Đợt 3: báo tin mới, so sánh, ghi chú

- **Chuông báo tin mới** (`js/services/searches.js`, `supabase/proposals/saved_searches.sql`): bật ở `#/tim-kiem-da-luu` hoặc ngay sau khi lưu. Chỉ tìm kiếm bật chuông mới nằm trong tài khoản; tắt chuông hay bỏ tìm kiếm thì xóa. Không xóa được ở máy chủ thì tìm kiếm vẫn còn trong danh sách, để không có chuông nào reo mà không thấy chỗ tắt. Bật chuông ở máy khác thì tìm kiếm tự có trong danh sách máy này.
- `ruleOf` (`js/services/search-rule.js`) đổi bộ lọc thành điều kiện cho database. Thêm trường lọc mới trong `js/data/categories.js` thì không phải sửa SQL; thêm **kiểu** lọc mới thì phải sửa cả `ruleOf` lẫn `private.fits_search`. `tests/dot-ba.test.mjs` canh hai bên dùng cùng một điều kiện. So theo trọn từ: "phở" không reo vì "phòng".
- Database chưa có bảng này (chưa chạy SQL) thì máy chủ trả 404 và chuông không hiện.
- **So sánh tin** (`#/so-sanh?tin=a,b,c`, `js/pages/compare.js`): 2 tới 3 tin cùng danh mục, chỗ khác nhau lên trước. "Giá thấp nhất" (việc làm: "Lương cao nhất") chỉ hiện khi cùng loại tiền, cùng cách tính, tin nào cũng ghi giá và không hòa (`best` trong `js/services/ranking.js`).
- **Ghi chú riêng**: tối đa 500 chữ mỗi tin, 200 ghi chú mới nhất, chỉ nằm trên máy, tách theo người đăng nhập. Không có trong tin của mình.
- **Tin trọ cũ có ghim chính xác**: đổi tên địa điểm cũng phải xác nhận, vì `room_location.sql` chỉ giữ ghim khi chủ tin đã đồng ý.

## Câu tiếng Quảng Đông

- Phiên âm Việt bính đối chiếu bằng máy với PyCantonese 5.0.0: 91 câu đúng số âm; 18 câu khác từ điển ở các âm có nhiều cách đọc (呢 ni1/ne1, 平 peng4/ping4, 房 fong2 trong 睇房, 唔見 m4 gin3…), giữ cách nói thường ngày.
- Dòng "đọc gần giống kiểu Việt" do `nearVi` đổi tự động từ Việt bính, chỉ gần đúng.
- **Chưa có người nói tiếng Quảng Đông duyệt câu và nghĩa.** Nên nhờ một người đọc lại, nhất là nhóm Khám bệnh và Khi gặp chuyện.
- Nút nghe dùng giọng có sẵn trên máy (`zh-HK` hoặc `yue`). Máy không có giọng thì nút ẩn và trang nói rõ. Chưa thử trên điện thoại thật.

## Kiểm thử

`tests/cong-cu.test.mjs` (6 bài), `tests/trinh-duyet/kich-ban/19-cong-cu.mjs` (6 bài), `20-tim-lai.mjs` (8 bài). Đợt 2: `tests/dot-hai.test.mjs` (9 bài), `21-dot-hai.mjs` (10 bài). Đợt 3: `tests/dot-ba.test.mjs` (7 bài), `20-tim-lai.mjs` thêm 3 bài, `23-so-sanh.mjs` (3 bài), `supabase/proposals/*_test.sql`. Bài `6-giao-dien.mjs` tự mở mọi địa chỉ trong `js/main.js`, nên các trang mới cũng được đo tràn ngang, tương phản, cỡ chữ và tên nút.
