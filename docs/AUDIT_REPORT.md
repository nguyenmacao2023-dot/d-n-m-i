# Báo cáo audit (24/12/2026)

Báo cáo này viết **trước khi sửa mã**. Kết quả sửa nằm ở [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md), việc còn lại ở [KNOWN_ISSUES.md](KNOWN_ISSUES.md), bàn giao ở [HANDOVER.md](HANDOVER.md).

## Phiên bản đã kiểm tra

| | |
|---|---|
| Kho mã | `nguyenmacao2023-dot/d-n-m-i`, đọc từ GitHub, không dùng ZIP nào làm nguồn |
| Nhánh | `preview-ui` |
| Commit | `489aefbf766d033844133bd0431fc001207f0377` |
| Cây tệp | `b1d5e291feb6f1bcc7dbd2316f87197e44564fba` |
| So với `main` | Cùng một commit |
| Thay đổi chưa commit | Không có |
| Công cụ | HTML, CSS và JavaScript thuần. Kho mã **không có** lint, type-check hay build |

## Cách làm

Mười agent chạy riêng, chỉ đọc. Kịch bản và bản vá thử nằm ngoài kho mã. Agent điều phối tự kiểm lại các lỗi nặng rồi gộp lại.

| Agent | Phạm vi |
|---|---|
| 1 | Kiến trúc, router, tải trang, bộ nhớ đệm |
| 2 | Trang chủ, điều hướng, trải nghiệm chung |
| 3 | Đăng, sửa, quản lý tin; bài cộng đồng; cửa hàng |
| 4 | Tìm kiếm, bộ lọc, sắp xếp, phân trang |
| 5 | Bản đồ, địa điểm |
| 6 | Tìm trọ, việc làm, đồ miễn phí, quyền riêng tư vị trí |
| 7 | Tiện ích (thời tiết, lịch, tỷ giá, tin tức, pháp luật), màn hình điện thoại |
| 8 | Bảo mật, đăng nhập, phân quyền |
| 9 | Truy vấn Supabase, dữ liệu, tốc độ |
| 10 | Bộ kiểm thử, tiếp cận, hiệu năng, SEO |

Dữ liệu dùng để thử là máy chủ giả của bộ kiểm thử, Postgres 16 tạm và PostgREST 12.2.3 chạy trong máy. **Không đọc, không ghi** Supabase Production hay staging, và không mở được trang Vercel, vì mạng của phiên làm việc chặn các địa chỉ này. Một lần đo hiệu năng của agent 10 bị cấu hình sai nên đã thử nối tới Supabase staging 20 lần, trái quy tắc đã đặt. Mạng của phiên chặn cả 20 lần, không yêu cầu nào tới nơi, và số đo đó đã bỏ.

Mức độ: **P0** mất dữ liệu hoặc lộ dữ liệu hàng loạt. **P1** lộ thông tin riêng, sai về an toàn, hoặc một người phá được cho mọi người. **P2** chức năng chính sai. **P3** hiếm gặp hoặc nhẹ.

## Kết quả kiểm thử trước khi sửa

| Lệnh | Kết quả |
|---|---|
| `node --test tests/*.test.mjs` | 161/161 đạt |
| `node tests/trinh-duyet/chay.mjs` | 156/157. Bài hỏng thuộc `10-ban-do`, chạy lại ba lần đều đạt 21/21: lỗi của bài kiểm thử (xem 5-0) |
| `bash supabase/tests/run_local.sh` | Đạt hết |
| Lint, type-check, build | Không có trong dự án |

## P0

Không tìm thấy.

## P1

| Mã | Lỗi | Bằng chứng | Hướng sửa |
|---|---|---|---|
| 6-1 | Video gửi trong chat giữ nguyên tọa độ GPS nơi quay. `js/pages/chat.js:277`, `js/ui/chat-tools.js`, `js/services/chat.js:77` | Tệp mẫu có thẻ vị trí kiểu iPhone tải lên giống hệt từng byte, còn nguyên `+22.20561+113.54789` | Ghi 0 đè lên tọa độ trước khi giữ tệp, không đổi độ dài tệp |
| 7-1 | Trạm đo thời tiết hỏng thì cảnh báo bão bị bỏ, trang vẫn ghi "Hiện không có cảnh báo nào". `api/weather.mjs:82`, `js/services/weather.js`, `js/pages/weather.js` | Cho trạm đo trả 503 và nguồn bão báo tín hiệu số 8: phản hồi không có `warnings` | Luôn trả cảnh báo; giao diện giữ cảnh báo riêng với số đo |
| 8-1 | Database chỉ đo độ dài **sau khi** bỏ khoảng trắng, nên một tài khoản ghi được 5 triệu dấu cách vào tiêu đề, tên hiển thị, số điện thoại, tên cửa hàng | Danh sách của mọi người nặng 4,9 MB, dòng tin 19 MB. Có ràng buộc mới thì ghi bị từ chối, danh sách còn 409 byte | Bốn ràng buộc độ dài. **Cần duyệt database** |

## P2

| Mã | Lỗi | Tệp | Hướng sửa |
|---|---|---|---|
| 1-1 | Bấm quay lại lúc trang sau còn đang tải thì mất trang vừa xem và vị trí cuộn | `js/main.js` | Khung chờ phải bỏ `shownPath` |
| 1-2 | Tab mở từ trước lần cập nhật: mở trang mới báo lỗi, thử lại vẫn lỗi | `js/main.js` | Tải lại trang một lần |
| 1-3 | Chạm bộ lọc, tab, "Tải thêm" hỏi máy chủ hai lần cùng một câu | `js/main.js` | Dùng kết quả đã tải trước |
| 2-1 | Mất mạng một nhịp khi "Tải thêm", đổi tab, theo dõi, bình luận: cả nội dung đang xem bị thay bằng trang lỗi | `js/main.js` | Giữ nội dung và báo ngắn |
| 2-2 | Số WhatsApp cửa hàng ghi 8 số thì liên kết sai mã nước (`wa.me/63331111`) | `js/pages/store.js` | Thêm 853 cho số di động Macao |
| 2-3 | Phiên bị hủy lúc bảng đang mở: màn hình tối trống; báo cáo mất mà không có lời nhắn | `js/ui/overlay.js`, `js/ui/actions.js` | Không xóa bảng vừa mở lại; mời đăng nhập rồi giữ chữ |
| 2-4 | Ảnh dọc trong tin bị cắt còn 56%, không có cách xem trọn | `js/pages/listing.js` | Chạm để xem lớn. **Cần chủ dự án đồng ý** |
| 2-5 | Ở Cộng đồng, bấm Menu rồi "Tất cả tin rao vặt" thì Menu không đóng | `js/main.js` | Đóng bảng khi địa chỉ đổi |
| 3-1 | Sửa một chữ số trong ô giá đã có dấu phẩy: 1.200 thành 12 | `js/pages/post.js` | Vào ô thì hiện số trơn |
| 3-2 | Bài cộng đồng bị ẩn: chủ bài không được báo, lưu bản sửa luôn lỗi | `js/ui/social.js`, `js/pages/post-view.js` | Ghi rõ đã bị ẩn, bỏ nút Sửa |
| 4-1 | Tìm "phở" ra tin phòng trọ và iPhone trước tin phở | `js/services/live/marketplace.js`, `live/social.js` | Tin có trọn từ lên trước |
| 4-2 | Ô tìm kiếm bỏ qua khu vực, loại hình, loại thiết bị, nghề, hãng | như trên, `js/data/categories.js` | Phần khu vực và ô chọn sửa bằng mã; nghề, hãng, tuyến **cần duyệt database** |
| 4-3 | Mạng chậm: chữ đang gõ trong ô tìm bị xóa | `js/main.js` | Giữ chữ khi vẽ lại |
| 5-1 | Tìm trên bản đồ khớp giữa từ: "quán ăn" ra 37 cơ quan nhà nước | `js/services/vn-map.js` | Khớp từ đầu từ, xét dấu |
| 5-2 | Ghim, cụm và tên khu trên bản đồ không mở được bằng bàn phím | `js/ui/map-view.js` | Nhận Enter và phím cách |
| 5-3 | "Gần tôi" bị từ chối quyền: lời báo nằm ngoài màn hình | `js/pages/vn-map.js`, `css/map.css` | Đưa lời báo vào vùng nhìn thấy |
| 5-4 | Nhiều nơi trong một tòa nhà: ghim chồng khít, có nơi không bấm được | `js/ui/map-view.js` | Xòe các ghim trùng chỗ |
| 6-2 | Địa chỉ nhà lấy từ liên kết Google Maps vẫn được đăng sau khi đổi về "Gần đúng" hoặc "Chỉ khu vực" | `js/pages/post.js` | Xóa tên do liên kết điền |
| 6-3 | Tin tuyển người quá hạn nộp vẫn ghi "Đang tuyển"; đăng mới với hạn đã qua cũng được | `js/services/rules.js`, `js/ui/components.js`, `marketplace.js` | Báo quá hạn, không nhận hạn đã qua |
| 6-4 | Lương và tiền thuê không ghi theo giờ, ngày hay tháng | `js/data/categories.js` | **Cần chủ dự án quyết định** |
| 7-2 | Điện thoại xoay ngang: không bấm được Nghe, Từ chối | `css/call.css:22` | Thêm điều kiện chiều cao |
| 7-3 | Bài pháp luật tự chuyển "Đang áp dụng" nhưng chữ vẫn viết như chưa áp dụng | `js/data/law-vn.js:16`, `js/data/law.js:70,94` | Viết bằng ngày cụ thể |
| 8-2 | Đổi mật khẩu xong, máy cũ vẫn nhận thông báo đẩy | SQL | **Cần duyệt database** |
| 10-1 | Dùng bàn phím bấm một nút thì mất tiêu điểm, phải đi lại từ đầu trang | `js/ui/actions.js` | Chặn bấm đúp bằng cách khác thay cho `disabled` |
| 10-2 | Trang đăng tin tải cả phần bản đồ khi chưa cần | `js/pages/post.js` | Chỉ tải khi bấm chọn trên bản đồ |
| 10-3 | Bộ kiểm thử không phát hiện khi nhiều quy tắc quan trọng bị làm sai | `tests/` | Thêm bài thử logic |
| 10-4 | Nhiều luồng chưa có bài thử giao diện: xóa tài khoản, khôi phục, quản trị, cuộc gọi | `tests/trinh-duyet/` | Bổ sung dần, ghi ở KNOWN_ISSUES |
| 9-1 | `is_hidden=is.false` làm database bỏ qua chỉ mục tin mới | `js/services/live/marketplace.js` | Đổi thành `eq.false` |

## P3

| Mã | Lỗi | Cách xử lý |
|---|---|---|
| 1-4 | Gõ tìm rồi rời trang ngay thì địa chỉ trang mới bị ghi đè | Sửa mã |
| 1-5 | Quay lại Tin nhắn hoặc tin có nhiều ảnh: tab và số ảnh hiện sai chốc lát | Sửa mã |
| 1-6 | Bản xem thử không báo cáo được cửa hàng | Sửa mã |
| 2-6 | Trang lỗi không có nút quay lại, lỗi máy chủ vẫn đổ cho mạng | Sửa mã |
| 2-7 | Phần phụ hỏng (bình luận, "Macao lúc này") làm hỏng cả trang | Sửa mã |
| 2-8 | Khách mở bài chỉ dành cho người theo dõi: không có nút đăng nhập | Sửa mã |
| 2-9 | Máy tính dùng chuột không tới được banner 2 và 3 | Sửa mã |
| 2-10 | "Xóa bộ lọc" không làm gì khi chỉ có khu vực đang chọn | Sửa mã |
| 2-11 | Xóa bình luận không hỏi lại | Sửa mã |
| 2-12 | Theo dõi ở trang chủ làm các dải ngang chạy về đầu | Sửa mã |
| 3-3 | Bài cộng đồng đăng đôi khi mất câu trả lời rồi tải lại trang | Sửa mã |
| 3-4 | Tiêu đề ngắn có emoji: form nhận, database từ chối | Sửa mã |
| 3-5 | Tin bị quản trị viên ẩn vẫn báo "Tin đang hiện trở lại" | Sửa mã |
| 3-6 | "Viết lại từ đầu" không bỏ ảnh | Sửa mã |
| 3-7 | Ảnh thừa trong kho khi câu trả lời tải ảnh bị mất | Để sau: cần biết mã lỗi thật của Storage |
| 3-8 | Lưu form sửa của tin đã xóa ở máy khác làm tin sống lại | Chặn phần lớn bằng mã; chặn hẳn cần SQL |
| 3-9 | Đăng xuất ở tab này, form ở tab kia ghi lại nháp | Sửa mã |
| 3-10 | Tin của cửa hàng bị ẩn, trường hợp hiếm | Cần SQL |
| 4-4 | Gõ từ khóa rồi bấm danh mục ngay thì mất từ khóa | Sửa mã |
| 4-6 | Mở danh sách từ bản đồ: "Đổi khu vực" không có tác dụng | Sửa mã |
| 4-7 | Lọc lúc mạng chậm: không có dấu hiệu đang tải | Sửa mã |
| 4-8 | Trên 500 tin vẫn nói "Bạn đã xem hết" | Sửa mã |
| 4-9 | Phòng trọ, việc làm ghi giá 0 đứng đầu khi xếp giá thấp | Sửa mã |
| 4-10 | Rất nhiều cửa hàng thì địa chỉ truy vấn dài | Nghi vấn, theo dõi |
| 5-0 | Bài kiểm thử tìm trên bản đồ thỉnh thoảng hỏng | Sửa bài kiểm thử |
| 5-5 | Khu gần nhất đo tới góc thay vì tới cạnh | Sửa mã |
| 5-6 | Sự kiện ở cửa khẩu ghi "Toàn Macao" | Sửa mã |
| 5-7 | Đề xuất địa điểm: khu vực chọn khác với ghim | Sửa mã |
| 5-8 | Form đề xuất: nền bản đồ lỗi không có lời báo | Để sau |
| 5-9 | Quản trị viên ẩn địa điểm không hỏi lại | Sửa mã |
| 6-5 | Chat: tọa độ GPS tới OpenStreetMap trước khi bấm gửi | Sửa mã |
| 6-7 | Lọc "Bao ở" hoặc "Bao ăn" bỏ sót tin "Bao ăn ở" | Sửa mã |
| 6-8 | Tin trọ, việc làm có nút "Chat với người bán"; đồ cho tặng đã hết ghi "Đã bán" | Sửa mã |
| 7-4 | Tỷ giá đứng yên nếu đồng hồ máy từng chạy nhanh | Sửa mã |
| 7-5 | Đồng hồ máy chậm trên 15 phút: thời tiết, tin tức báo lỗi | Để sau |
| 7-6 | Một mã ký tự sai trong tiêu đề làm hỏng cả nguồn tin | Sửa mã |
| 7-7 | iPhone xoay ngang: nội dung lấn vùng tai thỏ | Để sau, cần máy thật |
| 7-8 | Vài ô nhập chữ dưới 16px, iPhone có thể tự phóng to | Nghi vấn, cần máy thật |
| 7-9 | Tham số lạ đi vòng qua bộ đệm của `/api/news`, `/api/events` | Nghi vấn, cần đo trên Vercel |
| 8-3 | Đổi tài khoản đúng lúc đang làm mới phiên: phiên người trước quay lại | Sửa mã |
| 8-4 | Khách mở liên kết có sẵn mã đăng nhập thì vào tài khoản của người khác mà không được hỏi | Sửa mã |
| 8-5 | Tạo mã khôi phục lúc máy chủ bận báo "sai mật khẩu" | Cần triển khai lại Edge Function |
| 8-6 | Giới hạn số lần thử theo từng địa chỉ IPv6 | Cần triển khai lại Edge Function |
| 8-7 | Sau khi áp dụng `block_scope.sql`, câu báo lỗi ở bình luận và lượt thích sẽ sai | Sửa mã trước khi chạy SQL |
| 9-2 | Sắp theo giá, theo lượt lưu thiếu chỉ mục | Cần duyệt database, chưa gấp |
| 9-3 | Trang chủ và trang cá nhân tải toàn bộ cửa hàng để dùng vài dòng | Sửa mã |
| 9-4 | Hộp thư: câu trả lời cũ về muộn đè tin mới | Sửa mã |
| 9-5 | Bình luận gốc bị ẩn: số đếm vẫn tính câu trả lời không ai thấy | Sửa phần tiêu đề; số trên thẻ cần SQL |
| 9-6 | Chat chờ chấp nhận vẫn hỏi máy chủ khi tab ẩn | Sửa mã |
| 9-7 | Máy chủ đăng nhập lỗi: thành viên hết phiên không xem được trang công khai | Để sau |
| 10-5 | Trình đọc màn hình không được báo ô nào sai (`aria-invalid=""`) | Sửa mã |
| 10-6 | Nhãn nút ở danh sách bản đồ che mất loại, giờ mở, khu vực | Sửa mã |
| 10-7 | Mô tả riêng của `/tin/<mã>` bị ghi đè khi JavaScript chạy | Sửa mã |
| 10-8 | Supabase lỗi thì sơ đồ trang trống và bị lưu đệm một giờ | Sửa mã |
| 10-9 | Trùng 5-0 | |
| 10-10 | Trang chủ xê dịch lần mở đầu do đổi phông chữ | Nghi vấn, cần máy thật |
| 10-11 | Xoay ngang: ba nút bản đồ nằm dưới thanh điều hướng | Sửa mã |

Mã 4-5 trùng 1-3, 6-6 trùng 4-9.

## Đã kiểm tra và thấy ổn

- Không có khóa bí mật nào trong mã phía trình duyệt; hai khóa có trong `js/core/config.js` là khóa công khai theo thiết kế của Supabase.
- 6 vai trò × 44 phép thử phân quyền trên Postgres thật: đúng hết. Chat, cuộc gọi, ảnh riêng và thông báo đẩy tách biệt giữa các tài khoản.
- Không có chỗ nào chèn dữ liệu người dùng vào trang mà không thoát ký tự.
- 219 yêu cầu, 38 hàm và 15 bảng mà ứng dụng gọi đều có trong database.
- Ba thứ tiếng đủ khóa; quét 48 trang không sót chữ giao diện.
- Ghim "Gần đúng" lệch tối đa 227 m và không gửi điểm thật đi đâu. Ảnh tải lên đã bỏ dữ liệu vị trí.
- Lịch âm 2000–2050, ngày lễ 2026–2027, thời điểm giao năm: đúng.

## Kế hoạch sửa

Một agent điều phối sửa lần lượt trên `preview-ui`, mỗi lỗi có bài kiểm thử hồi quy khi viết được.

1. **P1:** 6-1, 7-1. Với 8-1 chỉ viết đề xuất SQL, bài thử và lệnh hoàn tác, **không chạy**.
2. **Lõi hiển thị trang** (`js/main.js`): 1-1, 1-2, 1-3, 2-1, 2-5, 4-3 sửa cùng lúc vì chung một hàm.
3. **Đăng tin và quyền riêng tư:** 3-1, 3-2, 6-2, 6-3.
4. **Tìm kiếm và tốc độ:** 4-1, 4-2 (phần mã), 9-1, 10-2.
5. **Bản đồ, cửa hàng, cuộc gọi, pháp luật, bàn phím:** 5-1 đến 5-4, 2-2, 2-3, 7-2, 7-3, 10-1.
6. **P3** ghi "Sửa mã", nhóm theo tệp; thêm bài thử logic cho 10-3.
7. Chạy lại toàn bộ kiểm thử, xem ảnh chụp điện thoại và máy tính, đọc lại toàn bộ thay đổi.

Không làm trong lượt này nếu chưa được duyệt riêng: mọi thay đổi database, Edge Function, cấu hình Vercel, và các mục ghi "cần chủ dự án".

## Audit trước đợt "Macao về đêm" (25/12/2026)

- Nền: `preview-ui` tại `b3e9c5d`; trước khi sửa, 243 bài đơn vị và 292 bài trình duyệt đều đạt (đo ở `f0532f5`).
- Đã có và được dùng lại: lịch sự kiện (`api/events.mjs`), 49 địa điểm du lịch, bản đồ Leaflet, chỉ đường, ba ngôn ngữ.
- Chưa có: dữ liệu quán ăn, bar, biểu diễn; giao diện theo giờ.
- Không cần bảng mới: dữ liệu biên tập nằm trong tệp. Không đụng database.
- Bản phác thảo dùng làm chuẩn: các ảnh "Đêm Macao" chủ dự án đã đồng ý trong phiên làm việc (không có tệp nào khác được tải lên).
- Nghiên cứu dữ liệu: [NGUON-DU-LIEU.md](NGUON-DU-LIEU.md).
