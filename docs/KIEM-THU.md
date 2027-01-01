# Kiểm thử

| Bộ | Lệnh | Database |
| --- | --- | --- |
| Logic | `node --test tests/*.test.mjs` | Không dùng; hàm mạng được giả lập |
| Trình duyệt | `node tests/trinh-duyet/chay.mjs` | Supabase **giả lập** trong bộ nhớ, không cần mạng |
| Quyền và SQL | `supabase/tests/run_local.sh` | Postgres **thật**, bản tạm trên máy |

Không bộ nào gọi dự án staging hay Production.

## Bộ trình duyệt

```
node tests/trinh-duyet/chay.mjs [thư mục gốc cần thử] [lọc theo tên] [--anh=<thư mục lưu ảnh bài hỏng>] [--phan=1/3] [--luong=1]
```

`--thu-lai` chạy lại từng bài hỏng một lần (GitHub dùng cờ này); đạt ở lần hai thì ghi là chập chờn. Cả bộ mất khoảng 10 phút. `--phan=1/3` chỉ chạy một phần ba số bài; mở ba cửa sổ chạy `1/3`, `2/3`, `3/3` cùng lúc thì còn khoảng 4 phút. Máy 4 nhân không nên chia quá 3 phần, bài đo giao diện sẽ quá giờ.

`--luong=<n>` là số cửa sổ Chromium chạy cùng lúc, mặc định 3. Máy chậm hay ít bộ nhớ để `--luong=1`: ba cửa sổ cùng lúc thì Chromium tự treo mạng (`net::ERR_NETWORK_IO_SUSPENDED`, `net::ERR_NETWORK_CHANGED`) hay tự đóng vì hết bộ nhớ, `page.goto` quá 8000 ms và bài hỏng oan, dù chạy riêng từng bài thì đạt. Chromium đóng giữa chừng thì bộ chạy tự mở lại (thử ba lần) rồi chạy tiếp, bài đang chạy lúc đó vẫn ghi hỏng; cuối bộ có dòng nhắc khi thấy các mã lỗi đó. Đo trên máy làm việc ngày 01/01/2027 (4 nhân, 8 GB, còn trống 1,3 GB): `10-ban-do` ba luồng 13/23 đạt, một luồng **23/23 đạt trong 129 giây**.

Bài mở nhiều cửa sổ trong một vòng lặp (`10-ban-do`, mục "giao diện bản đồ và form tin trọ") phải đóng từng cửa sổ ngay sau khi đo xong: để cả 30 cửa sổ mở tới cuối bài thì máy 8 GB hết bộ nhớ, Chromium tự đóng rồi mọi bài sau hỏng theo.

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
| `61-ngon-ngu-may` | Máy `id-ID`, `zh-HK`, `fil-PH`, `vi-VN` mở lần đầu ra đúng ngôn ngữ; người đã tự chọn và máy cũ giữ tiếng Việt; mục "Theo ngôn ngữ của máy"; tiếng Indonesia không lọt khóa từ điển ở 7 trang; màn 360 và 320 px không tràn thanh dưới, nút chính, không bẻ đôi từ |

`x.open()` nhận thêm `locale` (ngôn ngữ của máy, mặc định `vi-VN`) và `mayMoi: true` (kho lưu trống, chỉ ghi những gì có trong `store`) để thử việc tự chọn ngôn ngữ.
| `65-cua-toi` | Mục tiêu của tôi và Macao của tôi: người mới, người đủ dữ liệu, thiếu từng phần; đặt, sửa, xóa mục tiêu; ghi và xóa lần gửi; số âm, số quá lớn, ngày tương lai; tới đích; năm ngôn ngữ ở 360px chữ Rất to; lối vào ở Tôi, Đời sống, Tất cả chức năng và web chính |
| `61-noi-ho-lua-dao` | Nói hộ: chữ tự co không tràn, xoay 180°, hết màn hình, phần chỉ tay, Câu của tôi, Wake Lock, giọng đọc. Kiểm tra lừa đảo: dưới ngưỡng 3 tài khoản không cảnh báo, khách không báo được, hàng chờ duyệt, khiếu nại báo sai, web chính chưa bật, Xem thử |
| `64-thiep-sen` | Thiệp của Sen: sáu dịp, năm thứ tiếng, lời nhắn dài và mã HTML không tràn, không thành thẻ; ảnh xuất 1080×1350 không trống; nút Gửi đưa tệp ảnh (máy không gửi được tệp thì gửi đường dẫn, không có gì thì ẩn); đường dẫn chia sẻ không chứa lời nhắn; bản người nhận mở; nền tối, chữ Rất to, năm ngôn ngữ ở 360 px. Lời chúc và cách xếp chữ kiểm ở `tests/thiep-sen.test.mjs` |
| `64-trang-quan` | Quán của bạn tuần này: số 7 ngày và hơn kém 7 ngày trước, dưới 5 lượt xem thì không hiện con số, người không phải chủ và khách không xem được, khách đọc bằng tiếng gì (database chưa có cột thì bỏ phần đó), Sen gợi ý theo luật. Nhận quán: khách không gửi được, gửi rồi chưa gắn gì, chỉ quản trị viên duyệt, từ chối có lý do, web chính còn tắt. Tờ mời quán: chỉ quản trị viên, chỉ nơi chưa có chủ, mã QR đúng trang, bản in. 360px, nền sáng/tối, cỡ chữ Rất to |
| `65-sang-nay` | Sáng nay ở Macao: người mới chỉ thấy thời tiết, tỷ giá hôm nay (không so sánh), tin mới; người có đủ dữ liệu thấy 5 thẻ đúng thứ tự; thẻ dẫn đúng trang gốc; thẻ lối vào ở Đời sống đếm đúng và ẩn khi không có gì; hôm không có gì thì chỉ có câu chào; hạn giấy tờ, lịch ca không nằm trong yêu cầu nào; năm ngôn ngữ ở 360 px, nền tối, chữ Rất to. Luật chọn thẻ và soạn câu kiểm ở `tests/sang-nay.test.mjs` |
| `65-thuc-don` | Thực đơn nhiều thứ tiếng: chủ quán chụp, Sen đọc (hàm `thuc-don` giả), chưa bấm “Tôi đã kiểm” thì không lưu, giá sai thì không lưu; sửa, thêm, xóa, đổi thứ tự; mã HTML trong tên món không thành thẻ; khách xem theo tiếng của mình, bật tắt tên gốc; người không phải chủ không sửa được (giao diện và máy chủ giả đều chặn); Sen không đọc được, hết lượt, chưa cài hàm; tự nhập tay; xóa; chế độ xem thử chạy đủ luồng không gọi máy chủ; web chính chưa bật cờ thì không có trang |
| `65-luong-nghe` | Lương thật của nghề mình: khách xem; nhóm dưới 5 người không hiện con số nào; đủ người thì khoảng 25–75 làm tròn 100, mức giữa, ba tỷ lệ, phí môi giới; khu chưa đủ thì lùi về cả Macao; báo, sửa, xóa bản của mình; biểu mẫu không có ô chữ tự do; tài khoản mới chưa được tính; web chính còn tắt; Xem thử; năm ngôn ngữ ở 360px cỡ chữ Rất to. Phép tính kiểm ở `tests/luong-nghe.test.mjs`, quyền kiểm ở `supabase/proposals/luong_nghe_test.sql` |
| `65-bien-ban-phong` | Biên bản nhận phòng bằng ảnh (mức 1, chạy trên máy): lập biên bản với ảnh giả, ảnh thu về cạnh dài 1280 và có dải dấu ngày giờ, tải lại trang vẫn còn; xuất tờ ảnh 1080px không trống, 13 hạng mục ra hai tờ, Gửi đưa tệp; trả phòng và so cạnh nhau; xóa biên bản thì xóa cả ảnh trong IndexedDB; máy hết chỗ (`QuotaExceededError`) không mất gì đã lưu; tối đa 10 biên bản; lối vào ở Đời sống, Tất cả chức năng, tin phòng trọ; kho xem thử riêng; năm ngôn ngữ ở 360px, nền tối, chữ Rất to. Dữ liệu, nhãn song ngữ và cách xếp tờ ảnh kiểm ở `tests/bien-ban-phong.test.mjs`; database mức 2 ở `supabase/proposals/bien_ban_phong_test.sql` |
| `66-soat-cho` | Khu Chợ ở chữ Rất to, 360px, năm thứ tiếng: không nút hay ô nhập nào thò ra ngoài màn hình; Cửa hàng của tôi đủ bốn nút xếp hai cột; thanh nút ở chi tiết tin không cắt chữ; bảng Bộ lọc luôn thấy nút đóng và Xem kết quả; địa chỉ ở trang Liên hệ đọc được; xem trước tin chưa có tiêu đề; tìm không ra thì có lối đi tiếp; Thực đơn khi chưa có cửa hàng |

### Tài khoản, quản trị, cửa hàng, ảnh trong chat (tệp `57-*` tới `59-*`)

Các luồng trước đây chỉ thử tay (mục 10-4 của đợt audit).

| Tệp | Kiểm |
| --- | --- |
| `57-xoa-tai-khoan` | Đi từ Cài đặt: bỏ trống và sai mật khẩu, xóa xong không đăng nhập lại được, quản trị viên duy nhất không tự xóa được, kho ảnh hỏng thì dừng và thử lại được, người từng chat hay theo dõi mở lại không lỗi |
| `57-khoi-phuc-mat-khau` | Quên mật khẩu: sai mã, sai tên, đúng mã, mã chỉ dùng một lần, máy cũ bị đăng xuất. Tạo mã mới. Đổi mật khẩu: phải có mật khẩu hiện tại, không trùng mật khẩu cũ, máy khác bị đăng xuất |
| `58-quan-tri` | Báo cáo tin, bài, bình luận, cửa hàng, tin nhắn có ảnh: ẩn, hiện lại, xử lý xong, mở lại, nội dung đã xóa. Đổi vai trò thành viên. Đơn xin làm thương gia: duyệt, không duyệt kèm lý do, đơn vừa bị rút |
| `58-huy-hieu-va-xoa-cua-hang` | Gỡ và cấp lại huy hiệu xác minh, cửa hàng đang ẩn không được cấp, xóa cửa hàng thì tin về tên người bán |
| `59-anh-trong-chat` | Tối đa 5 ảnh một lượt, mất mạng thì ảnh nằm lại và gửi đúng một lần, "Bỏ" và "Hủy gửi" không để tệp trong kho, hết lượt gửi ảnh |

Bộ giả có sẵn cho các bài này: mã khôi phục của tài khoản mẫu là `CODE`, mã máy chủ phát ra là `NEW_CODE` (cả hai xuất từ `may-chu-gia.mjs`); `x.s.state.storageDown = true` làm hàm `account` hỏng ở bước xóa ảnh. Muốn giả mất mạng thì dùng `x.s.fail(..., 'cut-before')`: `context.setOffline()` không có tác dụng vì yêu cầu bị chặn lại vẫn được bộ giả trả lời.

Ô không bắt buộc nằm trong "Thêm chi tiết": gọi `await x.more(form)` trước khi điền.

Bộ lọc tên khớp một phần: `1-` chạy cả `11-`, còn `2-` chạy cả `12-`. Bài cần cuộc gọi đến thì thêm vào `x.s.rings` của bộ giả.

Bộ Logic có hai tệp canh các quy tắc dễ bị sửa nhầm: `quy-tac.test.mjs` (tiền, mật khẩu, liên kết, vị trí, giờ mở cửa, tin ẩn) và `phien-ty-gia.test.mjs` (phiên đăng nhập, tỷ giá).

## Bộ này không chứng minh được

- RLS và trigger thật đúng: bộ giả chỉ làm lại các quy tắc mà giao diện dựa vào. Xem `supabase/tests`.
- Địa chỉ Preview thật nối đúng staging: bài `0-moi-truong` thử mã với tên máy giả lập. Bản đã triển khai phải xem ở tab Network.
- Gọi thoại, gửi video, ghi âm, thông báo đẩy, đăng nhập Google và Facebook, Safari và Firefox.
- Hàm `account` thật (xóa tệp trong kho, giới hạn số lần thử, xóa tài khoản Google/Facebook phải vừa đăng nhập lại) và việc Supabase Auth hủy các phiên khác khi đổi mật khẩu: bộ giả chỉ làm lại kết quả mà giao diện nhìn thấy.
