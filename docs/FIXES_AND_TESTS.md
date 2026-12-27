# Đã sửa gì và thử ra sao (24/12/2026)

Sửa từ commit `489aefb` trên `preview-ui`. Mã lỗi theo [AUDIT_REPORT.md](AUDIT_REPORT.md); việc còn lại ở [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Mã đã lên `main` (Production) ngày 24/12/2026; Edge Function và cấu hình không đổi; staging và Production đã chạy `security_fixes.sql`.

## Đã sửa

| Nhóm | Mã | Người dùng thấy gì khác | Tệp chính |
| --- | --- | --- | --- |
| Riêng tư | 6-1 | Video gửi trong chat không còn mang tọa độ nơi quay (MP4, MOV) | `js/core/video.js`, `js/pages/chat.js`, `js/ui/chat-tools.js` |
| | 6-2, 6-3, 6-5 | Đổi về "Gần đúng" thì bỏ địa chỉ lấy từ liên kết bản đồ; tin quá hạn nộp ghi rõ; chưa bấm gửi thì vị trí không đi đâu | `js/pages/post.js`, `js/services/rules.js`, `js/ui/chat-tools.js` |
| | 8-3, 8-4 | Phiên cũ không bật lại sau khi đổi tài khoản; khách mở liên kết đăng nhập thì được hỏi trước | `js/services/supabase.js`, `js/main.js` |
| Cảnh báo | 7-1 | Trạm đo hỏng thì cảnh báo bão vẫn hiện; không đọc được thì nói là chưa đọc được | `api/weather.mjs`, `js/services/weather.js`, `js/pages/weather.js` |
| Đăng tin | 3-1 tới 3-6, 3-8, 3-9, 5-7 | Sửa một chữ số trong giá không ra số khác hẳn (12.000 bớt một số 0 là 1.200, không phải 12); bài không đăng đôi; tin đã xóa không sống lại; nháp không lẫn giữa các tab | `js/pages/post.js`, `js/ui/amount-input.js`, `js/core/draft.js`, `js/pages/post-view.js` |
| Tìm kiếm | 4-1, 4-2 (phần mã), 4-3, 4-4, 4-6 tới 4-9, 6-7 | Tin có trọn từ lên trước; gõ khu vực, loại hình cũng ra tin; chữ đang gõ không bị xóa | `js/services/live/marketplace.js`, `js/services/ranking.js`, `js/data/categories.js`, `js/pages/browse.js` |
| Điều hướng | 1-1 tới 1-6, 2-1, 2-3, 2-5 tới 2-12, 9-4 tới 9-6 | Mất mạng không mất nội dung đang xem; quay lại đúng chỗ; cập nhật mới tự tải lại một lần | `js/main.js`, `js/ui/actions.js`, `js/ui/overlay.js` |
| Bản đồ | 5-1 tới 5-6, 10-6, 10-9, 10-11 | Tìm đúng hơn; dùng được bằng bàn phím; ghim cùng tòa nhà tách ra; lời báo nằm trong màn hình | `js/services/vn-map.js`, `js/ui/map-view.js`, `js/pages/vn-map.js`, `css/map.css` |
| Chữ và nút | 2-2, 5-9, 6-8, 7-2, 7-3, 7-4, 7-6, 8-7, 10-1, 10-5, 10-7, 10-8 | WhatsApp đúng mã vùng; nghe được cuộc gọi khi xoay ngang; bài pháp luật ghi ngày cụ thể; bàn phím và trình đọc màn hình dùng được form | `js/core/format.js`, `css/call.css`, `js/data/law*.js`, `js/services/rates.js`, `js/core/html.js`, `api/page.mjs` |
| Tốc độ | 9-1, 9-3, 10-2 | Bảng dưới | `js/services/live/marketplace.js`, `js/pages/post.js` |

8-1 sửa bằng `supabase/proposals/security_fixes.sql`: đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại. Trên staging và Production mới kiểm bằng câu lệnh chỉ đọc (ràng buộc, chính sách, quyền, hàm đều đúng); phần thử hành vi chạy trên Postgres tạm.

## Đo trước và sau

| Việc | Trước | Sau | Cách đo |
| --- | --- | --- | --- |
| Hỏi danh sách tin mới (9-1) | 646 ms | 18 ms | Postgres tạm, 18.000 tin, bật RLS |
| Trang đăng tin hiện nội dung (10-2) | 4,1 giây | 3,1 giây | Chromium, mạng 4G chậm, CPU chậm 4 lần |
| JavaScript của trang đăng tin (10-2) | 318 KB | 195 KB | như trên |
| JavaScript trang chủ tải, gồm phần tải trước (10-2) | 341 KB | 228 KB | như trên |
| Dữ liệu cửa hàng cho trang chủ (9-3) | 133,9 KB | 7,3 KB | 150 cửa hàng |

Số đo trên máy thử, không phải trên Production.

## Kết quả kiểm thử

| Lệnh | Trước khi sửa (`489aefb`) | Sau khi sửa |
| --- | --- | --- |
| `node --test tests/*.test.mjs` | 161/161 | 203/203 |
| `node tests/trinh-duyet/chay.mjs` | 156/157 (một bài lúc đạt lúc hỏng) | 222/222 |
| `bash supabase/tests/run_local.sh` | Đạt hết | Đạt hết, gồm ba đề xuất chưa áp dụng và lệnh hoàn tác của chúng |

Bộ trình duyệt dùng Supabase **giả lập**, bộ SQL dùng Postgres tạm trên máy. Lần chạy cuối chia theo nhóm tệp thành bốn luồng, đủ 222 bài.

Lint, type-check, build: dự án **không có**, nên không chạy.

Bài mới có hỏng khi chưa sửa không: chạy trên mã cũ thì 17 bài đầu của `11-*` chỉ đạt 1, 11 bài `12-*` chỉ đạt 1, còn 16 bài đầu của `13-*`, `14-*` và `15-*` không bài nào đạt. Bảy bài thêm sau lần rà soát lại đều hỏng trên bản trước lần đó.

Câu truy vấn mới của phần tìm kiếm đã chạy trên PostgREST thật nối Postgres tạm: "taipa" ra 7 tin thay vì 1, "phở" vẫn 10 tin nhưng tin phở lên đầu, "điện thoại" ra 2 thay vì 0.

Bộ thử có bắt được khi ai đó làm hỏng quy tắc quan trọng không (10-3): cố ý làm sai lần lượt 61 chỗ (tiền, mật khẩu, phiên, tin ẩn, tọa độ…) rồi chạy bộ Logic, cả 61 đều bị phát hiện. Lúc audit, làm sai 30 chỗ cùng lúc mà bộ thử vẫn đạt hết.

Một agent chưa tham gia sửa đã đọc lại toàn bộ thay đổi và tìm ra 9 lỗi, trong đó 5 lỗi do chính lần sửa này gây ra. Cả 9 đã sửa, mỗi lỗi có bài thử: bài viết mới đè lên bài đã gửi, nháp ngừng ghi khi phiên hết hạn, trang trống sau khi gửi đơn lúc mất mạng, địa chỉ mất từ khóa, bản đồ bỏ sót quán viết tên không dấu, ba đường còn lộ địa chỉ nhà (6-2), tọa độ trong hộp `XMP_` của video.

Ảnh chụp 7 trang ở 390 và 1280 px đã được xem bằng mắt; nhờ vậy sửa thêm lời báo che nút phóng to trên bản đồ.

## Chưa thử được

Preview và Production đang chạy, staging, điện thoại thật, Safari, Firefox. Xem danh sách thử tay ở [HANDOVER.md](HANDOVER.md).

## Thêm ngày 25/12/2026, đưa lên `main` cùng ngày

| Mã | Việc | Tệp chính |
| --- | --- | --- |
| 6-4 | Lương và tiền thuê ghi tính theo giờ, ngày, tuần hay tháng. Đăng việc mới có ghi lương thì phải chọn; tin trọ chọn sẵn "tháng"; tin cũ vẫn hiện như trước. Lọc việc theo đơn vị lương | `js/data/categories.js`, `js/pages/post.js`, `js/services/rules.js`, `api/page.mjs` |
| 2-4 | Chạm ảnh để xem trọn ảnh, dùng chung cho tin đăng, bài cộng đồng và chat | `js/ui/viewer.js`, `js/ui/overlay.js` |

Đơn vị lưu ở `category_data.payPer`, **không cần SQL**: hàm `save_listing` không chuyển cột `price_unit`, nên không dùng cột đó.

Kiểm thử: logic 204/204. Trình duyệt 231 bài: lần chạy đủ đạt 229, hai bài còn lại là bài cũ so khớp dữ liệu tin trọ, đã cập nhật theo trường mới và chạy lại đạt. Ảnh chụp ở 390 và 1280 px đã xem bằng mắt. Chưa thử trên điện thoại thật.

### Đợt hai cùng ngày

| Mã | Việc | Tệp chính |
| --- | --- | --- |
| | Chọn ảnh bìa khi đăng và sửa tin; ảnh bìa là ảnh đầu, lưu bằng thứ tự ảnh sẵn có | `js/ui/photos.js`, `css/social.css` |
| | Lọc nhiều tiện nghi cùng lúc, tin phải có đủ. Địa chỉ có dạng `?amenities=Wifi,Bếp`; liên kết cũ một mục vẫn chạy | `js/pages/browse.js`, `js/data/categories.js`, `js/services/*/marketplace.js` |
| 7-3 phần còn lại | Bài thuế 2026 có ngày hết (`until`): từ 1/1/2027 tự ghi "Số liệu năm cũ", có lời nhắc, xếp cuối | `js/data/law.js`, `js/pages/law.js` |
| 7-7 | Xoay ngang: lề trang, thanh dưới, bản đồ tránh vùng tai thỏ. Đo mọi trang ở 844x390 và 932x430 | `css/base.css` (`--safe-x`), `css/map.css` |
| 7-8 | Mọi ô nhập có chữ từ 16px, để iPhone không tự phóng to | `css/components.css`, `css/map.css`, `css/rates.css` |

Không cần SQL. Kiểm thử: logic 205/205, trình duyệt 238/238. Trong 7 bài trình duyệt mới, 6 bài hỏng khi chạy trên mã trước đợt này; bài còn lại chỉ canh để bài viết và cửa hàng không có nút ảnh bìa. Vùng tai thỏ đo bằng giả lập của Chromium, chưa thử trên iPhone thật.

## Chặn: không bình luận, không theo dõi (25/12/2026)

Chủ dự án quyết định. `supabase/proposals/block_scope.sql` đã thu gọn đúng theo quyết định (bỏ phần chặn lượt thích), chạy trên staging rồi Production cùng ngày (`v17_block_scope`). Lời hỏi trước khi chặn nói rõ hậu quả mới, đã lên `main` (`2d018ca`).

Mới có trên `preview-ui`: nút Chặn ở bình luận và trang cá nhân (`js/ui/social.js`, `js/pages/person.js`); chặn xong thì ứng dụng đọc lại danh sách theo dõi, trước đó nút vẫn ghi "Đang theo dõi" cho tới khi tải lại trang (`setBlocked` trong `js/services/live/social.js`).

Kiểm thử: SQL 14/14, hoàn tác trả lại cấu trúc y như trước; logic 205/205; trình duyệt 241/241 lúc lên `main`; 245/245 sau khi thêm nút chặn và gộp Đăng nhanh, trong đó `18-chan.mjs` 6 bài. Trên staging và Production mới kiểm bằng câu lệnh chỉ đọc: ba trigger đang bật, mã hai hàm khớp với tệp.

## Đợt lớn: tìm lại tin và công cụ (25/12/2026)

Làm trên nhánh `claude/dot-lon`, tách từ `main` (`2d018ca`), không kèm Đăng nhanh. Đã lên `main` ngày 25/12/2026 cùng đợt thứ hai. Không cần SQL. Chi tiết và các quy tắc: [CONG-CU.md](CONG-CU.md).

| Việc | Tệp chính |
| --- | --- |
| Nút Chặn ở bình luận và trang cá nhân (xem mục trên) | `js/ui/social.js`, `js/pages/person.js` |
| Tin tương tự ở cuối trang tin | `js/services/ranking.js`, `js/pages/listing.js` |
| Tin đã xem; lưu tìm kiếm và đếm tin mới | `js/core/mine.js`, `js/pages/saved.js`, `js/pages/browse.js` |
| Đăng tin mới giống tin cũ | `js/pages/post.js`, `js/ui/actions.js` |
| Tính lương, chia tiền phòng, câu tiếng Quảng Đông | `js/pages/pay.js`, `split.js`, `phrases.js` |
| Lỗi cũ: đổi cỡ màn hình rồi rời bản đồ ngay thì báo lỗi `getZoom`. Dựng lại được 3/3 lần, sửa xong đạt 3/3 | `assets/vendor/maplibre/leaflet-maplibre-gl.js` |

Kiểm thử trên nhánh này: logic 211/211, trình duyệt 259/259 (14 bài mới, thêm 1 bài cho lỗi bản đồ). Sau khi gộp vào `preview-ui` cùng Đăng nhanh: logic 211/211, trình duyệt 263/263.

`chay.mjs` tự chạy 3 bài cùng lúc. Máy 4 nhân thì đừng chạy quá hai tiến trình, nếu không các bài đi qua mọi trang sẽ quá 45 giây.

## Đợt lớn thứ hai (25/12/2026)

Làm trên nhánh `claude/dot-lon-2`, tách từ `claude/dot-lon`, không kèm Đăng nhanh. Đã lên `main` ngày 25/12/2026 (`158b451`). Không cần SQL. Quy tắc cần giữ: [CONG-CU.md](CONG-CU.md).

| Việc | Tệp chính |
| --- | --- |
| Đưa từng ảnh lên trước một chỗ khi đăng, sửa tin | `js/ui/photos.js` |
| Đang sửa tin mà thoát thì không mất chữ | `js/pages/post.js`, `js/core/draft.js` |
| Tìm có dấu thì tin đúng dấu lên trước | `js/services/live/marketplace.js`, `js/services/ranking.js` |
| Tin Cần thuê trong Tìm trọ | `js/data/categories.js`, `js/services/rules.js`, `js/ui/components.js` |
| Nhắc hạn giấy tờ | `js/pages/papers.js`, `js/core/papers.js` |
| So chỗ gửi tiền | `js/pages/remit.js`, `js/core/pay.js` |
| Câu hỏi soạn sẵn khi nhắn người bán | `js/data/ask.js`, `js/pages/chat.js` |
| Báo rõ khi nền bản đồ trong form không tải được (5-8) | `js/pages/suggest-place.js`, `js/pages/post.js` |

Lỗi tự gây ra và đã sửa trước khi đẩy: mở tin trọ cũ rồi lưu lại thì dữ liệu bị thêm "Cho thuê" (năm bài thử cũ bắt được).

Kiểm thử trên nhánh này: logic 220/220, trình duyệt 269/269. Gộp vào `preview-ui` cùng Đăng nhanh: logic 220/220, trình duyệt 274/274. Cú pháp tìm đúng dấu đã hỏi thử database staging thật, chỉ đọc. Chưa thử: điện thoại thật, đưa tệp lịch vào lịch của iPhone và Android.

## Sửa gọi thoại (25/12/2026)

Làm trên nhánh `claude/goi-thoai`, tách từ `main` (`158b451`), không kèm Đăng nhanh. Không cần SQL. Chi tiết: [GOI-THOAI.md](GOI-THOAI.md).

**Nguyên nhân.** Nhật ký Production ngày 25/12, 12:03 tới 12:05 giờ quốc tế: bốn cuộc gọi giữa hai điện thoại Android, chuông và nút Nghe đều chạy, nhưng sau khi nghe thì hai máy không nối được với nhau và dừng sau 6 tới 14 giây. Một máy dùng mạng CTM ở Macao, máy kia ra Internet qua một địa chỉ ở Nhật (giống đang bật VPN). Hai mạng như vậy thường không cho nối thẳng, và ứng dụng chưa có máy chủ trung chuyển.

| Việc | Tệp chính |
| --- | --- |
| Dùng được máy chủ trung chuyển (Cloudflare) khi đã đặt khóa; chưa có thì vẫn gọi thẳng như cũ | `supabase/functions/turn`, `js/services/calls.js` |
| Lời mời kết nối không còn bị gửi đi khi chưa tìm ra địa chỉ ngoài Internet (trước đây cắt ở 2,5 giây) | `js/core/call.js`, `js/ui/call.js` |
| Không nối được thì cả hai máy thấy lý do, mã lỗi và nút Gọi lại; trước đây lời báo tự tắt sau 2,8 giây | `js/ui/call.js` |
| Nút Loa ngoài | `js/core/call.js`, `js/ui/call.js`, `css/call.css` |
| Trang Quyền riêng tư nói về máy chủ trung chuyển, ba ngôn ngữ | `quyen-rieng-tu.html` |

Đã gọi thật giữa hai trang Chromium: mạng cho nối thẳng thì có tiếng; bỏ hết đường nối thẳng thì hỏng đúng như trên; thêm máy chủ trung chuyển (coturn chạy trong máy thử) thì nối được sau 0,3 giây.

Kiểm thử trên nhánh này: logic 227/227, trình duyệt 276/276 (7 bài mới). Gộp vào `preview-ui` cùng Đăng nhanh và Đăng nhập nhanh: logic 227/227, trình duyệt 284/284. Bản đã lên `main` (`2eb55d1`, gộp cùng Đăng nhập nhanh): logic 227/227, trình duyệt 279/279. Chưa thử: Cloudflare thật (chưa có khóa), 4G thật, nút Loa ngoài trên điện thoại thật (mới dựa vào mã nguồn Chromium và thiết bị giả).

## Đợt lớn thứ ba (25/12/2026)

Làm trên nhánh `claude/dot-lon-3`, tách từ `main` (`2eb55d1`), không kèm Đăng nhanh. Đã lên web chính ngày 25/12/2026 (`94a09a8`) cùng ba tệp SQL (staging rồi Production) và Edge Function `push` phiên bản 7, xem [HANDOVER.md](HANDOVER.md).

| Việc | Tệp chính |
| --- | --- |
| Tin cơ quan Macao: ghi rõ vì sao không đọc được, có liên kết tới trang chính thức, máy chủ chuyển sang Hồng Kông; tham số lạ không vòng qua bộ đệm (7-9) | `api/_nguon.mjs`, `api/news.mjs`, `api/events.mjs`, `api/weather.mjs`, `vercel.json`, `js/ui/discover.js` |
| Báo khi có tin mới hợp với tìm kiếm đã lưu | `supabase/proposals/saved_searches.sql`, `supabase/functions/push`, `js/services/search-rule.js`, `js/services/searches.js`, `js/pages/saved.js` |
| Tìm được theo nghề, hãng, tuyến, nhà mạng, tên địa điểm (4-2 phần 2) | `supabase/proposals/search_words.sql` |
| So sánh 2 tới 3 tin cùng loại | `js/pages/compare.js`, `js/services/ranking.js` |
| Ghi chú riêng cho từng tin | `js/core/mine.js`, `js/ui/mine.js`, `js/ui/actions.js` |
| Tin trọ cũ có ghim: đổi tên địa điểm cũng hỏi xác nhận, để `room_location.sql` không làm mất ghim | `js/pages/post.js` |
| Trang Quyền riêng tư nói về chuông báo tin và ghi chú, ba ngôn ngữ | `quyen-rieng-tu.html` |

Kiểm thử trên nhánh này: logic 234/234, trình duyệt 286/286 (7 bài mới), SQL đạt hết (báo tin mới 40/40, từ khóa tìm kiếm 7/7, vị trí phòng trọ 14/14, cùng mọi bài cũ khi áp cả ba tệp). Gộp vào `preview-ui` (cùng Đăng nhanh và phần bot dự phòng của phiên làm việc khác): logic 239/239, trình duyệt 291/291.

Bài thử "lọc nhiều tiện nghi" (`9-cho-moi`) thỉnh thoảng hỏng từ trước đợt này (2 trên 8 lần với mã cũ) vì đo trước khi trang vẽ lại; đã sửa bài thử, chạy lại 8/8.

Đo trên Postgres tạm: 10.000 tìm kiếm so với 20 tin mới mất 8,4 giây, nên mỗi lượt chỉ làm tối đa 3.000 tìm kiếm; lượt không có tin mới mất 4 ms.

Chưa thử: thông báo thật trên điện thoại cho loại tin mới này; Sau khi lên web chính: máy chủ Hồng Kông vẫn bị `www.gov.mo` trả `HTTP 405`, xem [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Đợt lớn thứ tư (25/12/2026)

Làm trên nhánh `claude/dot-lon-4`, tách từ `main` (`94a09a8`), không kèm Đăng nhanh. Không đổi database, không đổi Edge Function. Chưa lên web chính, đang chờ chủ dự án duyệt.

| Việc | Tệp chính |
| --- | --- |
| Danh mục trống hoặc tìm không ra tin: một nút bật chuông báo tin mới (khách thì đăng nhập xong là bật luôn), một nút đăng tin cần thuê, tìm việc, cần tìm với ô đã điền sẵn | `js/ui/mine.js`, `js/pages/browse.js`, `js/pages/post.js`, `js/ui/actions.js` |
| Bài rao soạn sẵn để dán vào nhóm Facebook, Zalo; không lấy số điện thoại ở phần liên hệ, tên địa điểm hay ghim | `js/ui/advert.js`, `js/pages/listing.js` |
| Tờ rơi có mã QR cho tin, cửa hàng, ứng dụng; vẽ ngay trên máy, không gửi đi đâu | `js/core/qr.js`, `js/pages/flyer.js` |
| Trang Mời bạn bè, nút cài lên màn hình chính | `js/pages/flyer.js`, `js/services/install.js`, `js/pages/account.js` |
| Địa chỉ thật cho danh mục, bài pháp luật và mười lăm trang công cụ, xem [CHIA-SE.md](CHIA-SE.md) | `api/page.mjs`, `vercel.json`, `js/boot.js`, `tools/chia-se.mjs` |

Lỗi tự tìm ra khi kiểm thử và đã sửa trước khi giao: nút "Tờ rơi có mã QR" tràn khỏi màn hình 320px khi tin có chữ dài; khách mất nút Lưu tìm kiếm khi không có tin; vài mô tả cho Google nói quá thứ trang có.

Mã QR: 216 mã đủ mười cỡ, từ 1 tới 213 byte, có cả tiếng Việt và tiếng Trung, đọc lại đúng hết bằng bộ đọc jsQR; năm ảnh chụp màn hình tờ rơi cũng đọc ra đúng địa chỉ. `tests/dot-bon.test.mjs` giữ dấu vân tay của sáu mã đã đọc được.

Kiểm thử trên nhánh này: logic 240/240, trình duyệt 294/294 (8 bài mới trong `24-rao-tin.mjs`). Sau khi gộp vào `preview-ui` (có Đăng nhanh): logic 249/249, trình duyệt 300/300.

Chưa thử: quét tờ rơi bằng camera điện thoại thật; cài lên màn hình chính trên máy thật; Facebook, Zalo và Google đọc các địa chỉ mới (Preview đòi đăng nhập Vercel nên chỉ thử được khi đã lên web chính).

## Đợt "Macao về đêm" trên `preview-ui` (25/12/2026), chưa lên `main`

- Giao diện theo giờ Macao: sáng từ 5 giờ, chiều 12 giờ, tối 17 giờ, đêm 21 giờ (`PERIODS` trong `js/core/theme.js`). Tự đổi không tải lại. Cài đặt có Tự động, Sáng, Tối.
- Một giao diện duy nhất, trước đây là hai kiểu Cơ bản và Nâng cao (xem [GIAO-DIEN-DEM.md](GIAO-DIEN-DEM.md)).
- Trang `#/macao-ve-dem`, chi tiết, bản đồ riêng; ba gợi ý kéo ngang theo giờ ở trang chủ. Băng chuyền cũ giữ nguyên.
- Thử: số bài và kết quả ghi trong mô tả commit. Chạy lại bằng `node --test tests/*.test.mjs` và `node tests/trinh-duyet/chay.mjs` (database giả).
- Chưa thử: thiết bị thật, nền bản đồ thật (bộ thử chặn mạng), tin nhắn và gọi thoại thật trên staging.
