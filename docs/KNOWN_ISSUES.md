# Việc còn lại (24/12/2026)

Các lỗi trong [AUDIT_REPORT.md](AUDIT_REPORT.md) chưa sửa, và lý do. Phần đã sửa ở [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md).

## 1. Cần duyệt riêng vì đụng tới database hoặc Edge Function

Bước 1 đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại. Các bước 3, 5, 6 và 6b đã chạy trên staging và Production ngày 25/12/2026. Các bước còn lại chưa chạy ở đâu. Làm lần lượt, mỗi bước: chạy trên staging, thử tay, rồi mới tới Production. **Cách làm từng việc, cờ nào mở ra tính năng gì và lùi bằng gì: [CHO-CHAY-SQL.md](CHO-CHAY-SQL.md).**

| Thứ tự | Việc | Tác động | Kiểm thử | Hoàn tác |
| --- | --- | --- | --- | --- |
| 1 | `supabase/proposals/security_fixes.sql`: giới hạn độ dài thật cho tiêu đề, tên, số điện thoại, đường dẫn ảnh (**8-1**); chặn bơm số lượt lưu và theo dõi; chặn theo dõi rồi bỏ liên tục | Người dùng bình thường không thấy gì khác. Đếm dòng cũ vượt mức trước khi chạy, câu lệnh đếm nằm ở mục 3 của tệp | `security_fixes_test.sql`: 14 câu hỏng khi chưa vá, 21/21 đạt khi đã vá | `security_fixes_rollback.sql` |
| 2 | Triển khai lại Edge Function `account` trên Production: xóa tài khoản dọn cả thư mục con, 8-5 (máy chủ bận không còn báo "sai mật khẩu"), 8-6 (đếm theo dải IPv6). Mã đã sửa ngày 28/12/2026, đã lên staging | Ba lỗi đều nhỏ | `tests/tai-khoan-may-chu.test.mjs`, `tests/bao-mat.test.mjs` | Triển khai lại bản cũ |
| 3 | `supabase/proposals/room_location.sql`: máy chủ tự làm tròn ghim "Gần đúng" của tin trọ. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_room_location`), không chạy lại | Đổi tên địa điểm của tin cũ có ghim chính xác thì ứng dụng hỏi xác nhận. Người còn mở bản cũ của ứng dụng mà đổi tên thì mất ghim, tên vẫn còn | `room_location_test.sql`: 14/14 | `room_location_rollback.sql` |
| 4 | `supabase/proposals/no_cu.sql`: 8-2 (đổi mật khẩu xong máy cũ thôi nhận thông báo đẩy), 3-8 (tin đã xóa không sống lại), số bình luận trên thẻ không tính câu trả lời bị ẩn. **Đã chạy trên staging** ngày 28/12/2026, chờ duyệt Production | Một bảng nhớ mã tin đã xóa, một hàm, ba trigger | `no_cu_test.sql`: 10/10 | `no_cu_rollback.sql` |
| 5 | `supabase/proposals/block_scope.sql`: hai người đã chặn nhau thì không theo dõi, không bình luận bài của nhau; chặn là tự bỏ theo dõi. Chủ dự án quyết định ngày 25/12/2026. **Đã chạy trên staging và Production** cùng ngày (`v17_block_scope`), không chạy lại | Lượt thích, theo dõi cửa hàng và bình luận cũ không đổi. | `block_scope_test.sql`: 14/14; `18-chan.mjs`: 6/6 | `block_scope_rollback.sql`, không trả lại lượt theo dõi đã bỏ |
| 6 | `supabase/proposals/search_words.sql` (4-2 phần 2): tìm được theo nghề, hãng, tuyến gửi hàng, nhà mạng, tên địa điểm. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_search_words`), không chạy lại | Không cần đổi mã ứng dụng | `search_words_test.sql`: 7/7 | `search_words_rollback.sql` |
| 6b | `supabase/proposals/saved_searches.sql`: báo khi có tin mới hợp với tìm kiếm đã lưu. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_saved_searches`), không chạy lại | Một bảng, một loại thông báo và một việc chạy mỗi 10 phút từ 8:00 tới 22:50 | `saved_searches_test.sql`: 40/40; 3.000 tìm kiếm mỗi lượt là mức trên | `saved_searches_rollback.sql` (loại thông báo mới còn lại trong kiểu dữ liệu, không ảnh hưởng gì) |
| 7 | `supabase/proposals/listing_sort_indexes.sql` (9-2): ba chỉ mục đúng theo ba kiểu sắp xếp của `js/services/live/marketplace.js` (giá tăng, giá giảm, nhiều lượt lưu). **Chưa chạy ở đâu** | Người dùng không thấy gì khác; chưa gấp, chỉ thấy chậm khi có nhiều nghìn tin. Khóa ghi bảng tin trong lúc tạo (dưới một giây với vài nghìn tin). Phần đếm tổng số tin vẫn đọc hết các tin khớp | `listing_sort_indexes_test.sql`: 6 câu hỏng khi chưa vá, 7/7 khi đã vá (gieo 6.000 tin, kế hoạch chạy đi theo chỉ mục, không còn bước xếp). Trên staging chạy lại `explain analyze` | `listing_sort_indexes_rollback.sql` |
| 8 | `supabase/proposals/near_say_safe.sql`: chặn làm ẩn lượt chia sẻ Quanh đây của người khác. **Đã chạy trên staging** ngày 28/12/2026, chờ duyệt Production. **Nên chạy trước tiên** | Chỉ thay hàm `near_say` | `near_say_safe_test.sql`: 7/7 | `near_say_safe_rollback.sql` |
| 9 | Gọi thoại: đặt khóa cho Edge Function `turn` (hàm đã cài trên Production ngày 25/12/2026): `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | Chưa có thì hai máy ở mạng chặn nối thẳng (4G, VPN) không gọi được. Chủ dự án phải có tài khoản Cloudflare | Gọi giữa hai mạng 4G khác nhau | Xóa khóa hoặc xóa hàm, ứng dụng quay về nối thẳng |
| 10 | `supabase/proposals/badge_reset.sql`: quán đã xác minh đổi số điện thoại, số WhatsApp, địa chỉ, khu, nghề, hoặc dời hay bỏ ghim đang có thì mất dấu ✔, như đổi tên vẫn làm. Ghim lần đầu, sửa mô tả, giờ, ảnh, bảng giá, viết lại số khác kiểu thì giữ. Quản trị viên sửa thì giữ. **Chưa chạy ở đâu.** Chạy sau `merchant_pages.sql` | Chủ quán đổi các ô trên sẽ phải xin xác minh lại; không có thông báo riêng (đổi tên cũng không có), biểu mẫu báo trước dưới ô tên khi bật cờ `gioDau`. Dấu đang có giữ nguyên tới lần sửa kế tiếp. Lượt nổi trên bản đồ tắt theo | `badge_reset_test.sql`: 12 câu hỏng khi chưa vá, 24/24 khi đã vá; `57-dau-xac-minh.mjs`: 6/6 | `badge_reset_rollback.sql`; quán đã mất dấu không tự có lại |
| 11 | `supabase/proposals/authors_private.sql`: khách chưa đăng nhập chỉ đọc được tên, ảnh, vai trò của người có hồ sơ công khai VÀ đang có tin, bài, bình luận công khai hoặc cửa hàng; trước là tên và vai trò của mọi tài khoản. **Chưa chạy ở đâu.** Bản web có sẵn chữ thay thế phải lên trước | Người đã đăng nhập không thấy gì khác. Khách thấy tin của hồ sơ riêng tư dưới tên "Thành viên"; trang hồ sơ của người riêng tư hoặc chưa đăng gì mời đăng nhập. Mỗi tin trong danh sách của khách thêm vài câu hỏi có chỉ mục | `authors_private_test.sql`: 11 câu hỏng khi chưa vá, 24/24 khi đã vá; 17 tệp thử gốc chạy lại đạt; `58-ten-thanh-vien.mjs`: 5/5 | `authors_private_rollback.sql` |
| 12 | `supabase/proposals/anonymous_posts.sql` (đăng ẩn danh; staging đã có, **Production chưa**). Giờ đã có bài thử và tệp hoàn tác | Như mô tả ở mục "Ẩn danh và AI" bên dưới | `anonymous_posts_test.sql`: 61/61, gồm soát mọi cột trong `public` xem có lộ mã người viết | `anonymous_posts_rollback.sql`: mất bảng ghi người viết thật; nội dung ẩn danh giữ lại dưới tên chung. Tắt cờ `anDanh` trước |
| 13 | `supabase/proposals/anonymous_posts_kin.sql`: bật RLS cho `private.anon_authors`; cất mã chống gửi trùng của bình luận ẩn danh khỏi cột ai cũng đọc được (chỗ lộ thật); hạn mức ảnh cho thư mục chung. **Chưa chạy ở đâu.** Chạy ngay sau dòng 12 | Người dùng không thấy gì khác. Mỗi người tối đa 120 ảnh trong các tin ẩn danh, 40 ảnh mỗi giờ | `anonymous_posts_kin_test.sql`: 10 câu hỏng khi chưa vá, 17/17 khi đã vá | `anonymous_posts_kin_rollback.sql`, chạy trước tệp hoàn tác của dòng 12 |
| 14 | `supabase/proposals/quick_posts_resend.sql`: gửi lại Đăng nhanh sau khi mất câu trả lời không tạo tin chờ trùng. **Chưa chạy ở đâu.** Chạy sau `quick_posts_account.sql` | Cùng người, nội dung và ảnh y hệt trong 10 phút thì bỏ lần sau, vẫn báo đã nhận | `quick_posts_resend_test.sql`: 2 câu hỏng khi chưa vá, 8/8 khi đã vá | `quick_posts_resend_rollback.sql` |
| 15 | `supabase/proposals/salary_unit.sql`: cột `pay_month`, lương tin việc làm quy về một tháng, để xếp và lọc lương có tính đơn vị. **Chưa chạy ở đâu.** Thứ tự: chạy trên staging, thử trang Việc làm trên bản Preview, chạy trên Production, rồi mới đổi `luongThang: true` trong `LIVE_READY` (`js/core/config.js`) và sửa dòng kiểm cờ trong `tests/luong-thang.test.mjs`. **Chủ dự án quyết cách quy đổi** (đang lấy số mặc định của trang Tính lương): 1 giờ × 208, 1 ngày × 26, 1 tuần × 52/12, tin cũ không ghi đơn vị coi là lương tháng | Việc làm, khi xếp theo lương hoặc lọc khoảng lương mà chưa chọn "Lương tính theo": so theo tháng, có dòng giải thích. Chuông báo tin của tìm kiếm lưu sau đó cũng so theo tháng; tìm kiếm lưu từ trước giữ cách cũ. Thêm cột phải viết lại bảng `listings`, nên chạy lúc vắng. Bản Preview chưa có cột thì tự dùng cách cũ, không báo lỗi | `salary_unit_test.sql`: 13/13; `tests/luong-thang.test.mjs`; `9-viec-lam.mjs` | Tắt `luongThang` trước, rồi `salary_unit_rollback.sql` |
| 16 | `supabase/proposals/push_lang_id.sql`: bảng máy nhận thông báo đẩy nhận thêm ngôn ngữ `id`. **Chưa chạy ở đâu.** Cài lại Edge Function `push`, `dich`, `sen` cùng đợt (bộ chữ và bảng ngôn ngữ đã có `id`) | Máy tiếng Indonesia nhận thông báo đẩy bằng tiếng Indonesia thay vì tiếng Anh. Không sửa, không xóa dòng nào | `push_lang_id_test.sql` trong `run_local.sh` | `push_lang_id_rollback.sql` (máy `id` chuyển về `en`) |

## 2. Cần chủ dự án quyết định

| Mã | Câu hỏi | Gợi ý |
| --- | --- | --- |
| | Tin tuyển người quá hạn nộp: chỉ ghi "Quá hạn nộp" (đang làm) hay ẩn luôn? | Giữ như đang làm |
| | Người bị chặn có còn thích bài được không? Thích bài không làm điện thoại reo | Hiện vẫn được |
| | Cho chủ bài sửa bài cộng đồng bị ẩn không? Hiện không, vì database từ chối | Tùy bạn |
| | Chủ bài có được xóa bình luận của người khác dưới bài mình không? | Tùy bạn |
| | Tìm chéo ngôn ngữ | Tính năng mới, xếp sau |
| | Chạy bộ thử tự động mỗi lần đẩy mã (GitHub Actions) | Nên có |
| | Đổi địa chỉ `#/…` thành địa chỉ thường để Google đọc được mọi trang | Thay đổi lớn, cần kế hoạch riêng |

## 3. Để sau

| Mã | Vấn đề | Vì sao để lại |
| --- | --- | --- |
| 4-10 | Rất nhiều cửa hàng thì địa chỉ truy vấn dài | Nghi vấn, chưa gặp |
| 6-1 | Bỏ tọa độ khỏi video chỉ làm với MP4 và MOV, ở phần mô tả của tệp. Máy quay hành động và flycam ghi đường đi vào một rãnh dữ liệu riêng thì chưa bỏ | Hiếm khi gửi trong chat; muốn bỏ phải ghép lại tệp |
| 7-7, 7-8 | Tai thỏ khi xoay ngang và ô nhập dưới 16px đã sửa ngày 25/12/2026, mới đo trên Chromium giả lập | Cần xem lại trên iPhone thật |
| | Bài `thue-luong-2027` (viết ngày 30/12/2026) chưa có số luật: Hội Lập pháp thông qua ngân sách 2027 ngày 17/12/2026, nhưng tới Công báo số 52 (28/12/2026) luật chưa đăng, và trang DSF còn ghi mức 2026 | Khi luật đăng Công báo (bo.dsaj.gov.mo): thêm `law`, thêm liên kết Công báo vào `sources`, so lại điều 18 và 19, bỏ câu "chưa đăng" trong bài. Bài `thue-luong-2026` từ 1/1/2027 tự ghi "Số liệu năm cũ" và dẫn sang bài 2027 |
| | Tin của các cơ quan trên `www.gov.mo` không đọc được: cả năm trang (CPSP, DSAL, DSI, PJ, DSAT) trả `HTTP 405` cho máy chủ Vercel, dù đã chuyển sang Hồng Kông (đo ngày 25/12/2026, trường `why` của `/api/news?topic=law`). `/api/events` cũng thiếu phần gov.mo | Trang mở được bằng trình duyệt thường mà từ chối máy chủ thì nhiều khả năng là lớp chặn máy tự động. Không tìm cách lách. Hướng đúng: dùng nguồn cấp tin chính thức (RSS của Cục Thông tin, GCS) hoặc xin phép; chưa kiểm được địa chỉ RSS vì mạng của phiên làm việc không tới được. Trong lúc đó khung tin hiện liên kết tới trang chính thức |
| | Sắp xếp và lọc theo lương chưa quy đổi đơn vị trên web chính: 45 MOP mỗi giờ đứng dưới 9.000 MOP mỗi tháng. Lọc "Lương tính theo" trước thì so sánh đúng | Đã viết xong ngày 30/12/2026, chờ duyệt: bước 10 ở mục 1 |
| | Báo tin mới theo tìm kiếm: chưa thử thông báo thật trên điện thoại; so theo trọn từ, nên gõ thiếu dấu hay thiếu chữ có thể không reo dù danh sách vẫn có tin | Cần hai tài khoản và một tin thật để thử |
| | Tờ rơi ghi giá, ảnh lúc làm; sửa tin sau đó thì phải làm lại. Mã QR vẫn mở đúng tin | Trang tin luôn hiện giá mới |
| | Bài rao và tờ rơi chép nguyên phần mô tả: người bán tự gõ số điện thoại vào đó thì số vẫn hiện | Trang ghi rõ điều này ngay dưới bài và ảnh |
| | Bài rao dán ở nơi khác không tự đổi khi tin đã bán | Người bấm liên kết thấy lời báo tin có thể đã hết hạn hoặc bị ẩn, kèm nút Xem tin khác |
| | Ghi chú riêng của tin chỉ nằm trên máy, đổi máy thì không theo sang | Muốn theo sang thì phải lưu lên database, cần duyệt riêng |
| | 91 câu tiếng Quảng Đông mới đối chiếu phiên âm bằng máy, chưa có người nói tiếng Quảng Đông duyệt; nút nghe chưa thử trên điện thoại thật | Nên nhờ một người đọc lại, trước hết là nhóm Khám bệnh và Khi gặp chuyện |
| | Nhắc hạn giấy tờ chỉ hiện khi mở ứng dụng; đổi máy thì không theo sang | Có nút đưa vào lịch của máy. Muốn tự gửi thông báo thì phải lưu lên database, cần duyệt riêng. Tệp lịch chưa thử trên iPhone và Android thật |
| | Số tin trọ trên bản đồ gộp cả tin cho thuê và tin cần thuê | Giống tin việc làm (gộp tuyển người và tìm việc); trong danh sách có nhãn và bộ lọc |
| | Nháp khi sửa tin không giữ ảnh vừa thêm. Thứ tự ảnh và ảnh đã bỏ thì giữ được từ 30/12/2026 (`photoDraft` trong `js/core/draft.js`) | Nháp nằm trong bộ nhớ vài MB của trình duyệt và ở lại trên máy, nên không chứa ảnh. Muốn giữ ảnh mới phải tải ảnh lên máy chủ ngay lúc chọn và có việc dọn ảnh bỏ dở, cần duyệt riêng. Trang nói rõ ảnh mới cần chọn lại |
| | Trang Tính lương không ghi hệ số làm thêm theo luật, người dùng tự nhập theo hợp đồng | Chưa mở được văn bản Luật 7/2008 để kiểm. Xem [CONG-CU.md](CONG-CU.md) |
| | Đang gọi mà đổi từ Wi-Fi sang 4G thì cuộc gọi dừng sau 15 giây, phải gọi lại | Muốn tự nối tiếp phải gửi lời mời lần hai, cần đổi database |
| 10-10 | Trang chủ xê dịch lần mở đầu do đổi phông chữ | Nghi vấn, cần máy thật |

## 4. Luồng chưa có bài thử giao diện (10-4)

Còn phải thử tay: đăng nhập Google và Facebook (kể cả xóa tài khoản loại này), thông báo đẩy tới máy thật, ghi âm trong chat. Bộ thử chạy trong trình duyệt bị cắt mạng nên không giả được ba việc đó.

Đã có bài thử từ 30/12/2026 (tệp `57-*` tới `59-*`, xem [KIEM-THU.md](KIEM-THU.md)): xóa tài khoản, mã khôi phục, đổi mật khẩu, thao tác quản trị (báo cáo, vai trò, đơn xin làm thương gia), gỡ và cấp huy hiệu xác minh, xóa cửa hàng, ảnh trong chat. Các bài này chạy với Supabase giả; phần quyền thật vẫn do bài thử SQL kiểm.

## 5. Chưa kiểm tra được

- **Production với dữ liệu thật.** Máy làm việc mở được trang (đã so 50 tệp với `158b451`, khớp hết) nhưng không nối tới database Production. Bản Preview đòi đăng nhập Vercel.
- **Máy thật**: iPhone, Android, Safari, Firefox. Bộ thử chỉ chạy Chromium trên máy tính, với cỡ màn hình điện thoại.
- **Cấu hình Supabase và Vercel**: khóa, nhà cung cấp đăng nhập, sao lưu, giới hạn.

## Macao về đêm (25/12/2026)

- Ngày 30/12/2026 đã mở trang chính thức và đối chiếu 32 trong 43 địa điểm; 11 nơi còn **chưa xác minh**. Bảng nguồn và lý do: [NGUON-DU-LIEU.md](NGUON-DU-LIEU.md).
- Đã soát: Vida Rica Bar (trang khách sạn vẫn dùng tên này, đã thêm giờ), A Lorcha (trang quán ghi nghỉ thứ Ba). Còn phải soát: PREM1ER (trang liên hệ còn mở nhưng ghi năm 2020, không có giờ), Changing of the Guard và The St. Regis Bar (trang Londoner từ chối máy tự động).
- Giờ của 32 nơi đã đối chiếu dùng tới hết 29/01/2027; sau đó phải mở lại trang chính thức.
- 4 nơi chưa có tọa độ nên không ghim; một số ghim chỉ tới tòa nhà.
- Chưa có ảnh, đánh giá, lọc theo giá và theo đánh giá: không có nguồn được phép dùng. Lọc theo ngày sự kiện nằm ở trang Sự kiện.
- "Đang mở" chỉ là theo lịch công bố, không phải trạng thái thực; giờ ngày lễ chưa kiểm.
- Gợi ý theo giờ chưa xét mùa du lịch.

## Danh mục địa điểm và giao diện theo phác thảo (25/12/2026)

- Trong 646 nơi mới, 552 nơi cần xác minh thêm, 3 nơi chưa có tọa độ và 13 nơi mới biết tới con phố hoặc khu. Danh sách, mức ưu tiên và nguồn cần: [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md).
- Không nơi nào trong danh mục có giờ mở cửa, giá, điện thoại hay ảnh, vì chưa có nguồn được phép dùng.
- Khách đăng nhập bằng Google hoặc Facebook giữa lúc đăng tin thì phải chọn lại ảnh.
- `#/de-xuat-dia-diem` vẫn đòi đăng nhập trước khi điền.
- Trên máy yếu, giao diện dùng nhiều lớp mờ nên có thể cuộn chậm. Chưa đo trên điện thoại thật.

## Chỉ đường trong ứng dụng (25/12/2026)

- Chưa đi thử ngoài phố. Đường lấy từ OpenStreetMap nên có thể thiếu lối mới mở hoặc đường tạm đóng.
- Không dùng được khi mất mạng nếu máy chưa từng mở bảng Chỉ đường.
- Người dùng báo nút Google Maps "không hoạt động" trên điện thoại. Liên kết đúng và mở được trên Chromium; chưa tái hiện được lỗi trên máy thật nên chưa rõ nguyên nhân.

## Mời cài ứng dụng (25/12/2026)

Mã: `js/services/install.js`, `js/ui/install-bar.js`, `js/core/device.js`. Bài thử: `tests/trinh-duyet/kich-ban/30-moi-cai.mjs`.

- Dải mời chỉ ở đầu trang Chợ, trên điện thoại và máy tính bảng. Người vào thẳng một tin từ liên kết chia sẻ chưa thấy cho tới khi sang trang Chợ.
- Mở từ biểu tượng ngoài màn hình chính (`navigator.standalone` trên iPhone, `display-mode: standalone` trên máy khác) thì không mời.
- iPhone tách bộ nhớ của Safari và của ứng dụng đã cài: đã cài mà vẫn vào bằng Safari thì còn thấy dải mời, trừ khi đã bấm "Mình đã cài xong" (thôi hẳn) hoặc ✕ (nghỉ 7 ngày). Trang web không có cách nào hỏi iPhone xem đã cài chưa.
- Chrome trên Android chỉ cho trang hỏi cài sau khi người dùng đã chạm vào trang và xem khoảng 30 giây. Bấm "Cài" sớm hơn thì hiện ba bước làm tay; đang đọc mà Chrome cho phép thì nút "Cài ngay" hiện thêm.
- Cài từ bản Preview thì biểu tượng mở bản Preview, không phải bản chính thức.
- Chưa thử trên iPhone và Android thật; bài thử giả lập hai cách nhận biết và lời mời của Chrome.

## Ẩn danh và AI trên web chính (26/12/2026)

- Đăng tin nhanh đã bật trên web chính. Quản trị viên phải tự mở `#/duyet-tin` để xem: có số đỏ ở trang Tôi và trang Quản trị. Thông báo đẩy khi có tin chờ mới đã viết (`quick_posts_push.sql`, hàm `push`), chỉ có tác dụng trên database đã chạy tệp đó và trên máy quản trị viên đã bật thông báo; không chạy trong bản app Android thử nghiệm. Hàng chờ nhận tối đa 100 tin hoặc 150 MB ảnh, một số điện thoại 5 tin một ngày, tin không ghi số tổng cộng 30 tin một ngày; ai đó cố tình gửi rác vẫn có thể làm đầy hàng chờ, khi đó khách khác thấy báo gửi quá nhiều cho tới lúc dọn.
- Đăng ẩn danh đang ẩn trên web chính vì Production chưa có bảng và hàm; xem `LIVE_READY` trong `js/core/config.js` và mục Production trong [HANDOVER.md](HANDOVER.md). Cần chủ dự án duyệt riêng việc chạy SQL.
- `anonymous_posts.sql` sửa các hàm và chính sách đang dùng (bình luận, lượt thích, báo cáo, tin đăng). Từ 30/12/2026 đã có `anonymous_posts_test.sql` và `anonymous_posts_rollback.sql`, chạy trong `run_local.sh`; chưa thử tệp hoàn tác trên staging.
- Bảng `private.anon_authors` (giữ người đăng thật) chưa bật RLS trên staging. `anonymous_posts_kin.sql` bật, cùng hai chỗ bịt khác; xem mục "Đợt chuẩn bị database 30/12/2026" ở cuối tệp.

## Đợt chuẩn bị database 30/12/2026 (chưa chạy ở đâu)

Sáu tệp trong `supabase/proposals`, mỗi tệp có bài thử và tệp hoàn tác, chạy trong `supabase/tests/run_local.sh`: dòng 7 và 10 tới 14 của bảng ở mục 1. Không tệp nào cần cài lại Edge Function.

### Thứ tự nên làm

Staging trước, thử tay, rồi Production. Mỗi tệp chạy trong một giao dịch (`anonymous_posts.sql` không tự mở giao dịch: bọc `begin; … commit;`).

1. `listing_sort_indexes.sql`. Kiểm: `explain analyze` ba câu ghi ở đầu tệp.
2. `quick_posts_resend.sql`.
3. Đưa bản web của nhánh này lên trước các bước sau (chữ thay thế "Thành viên" và trang mời đăng nhập phải có sẵn khi database bắt đầu giấu tên).
4. `badge_reset.sql`. Trên Production: chạy xong thì đổi `gioDau` thành `true` trong `LIVE_READY` rồi đẩy mã. Bản Preview hiện lời báo mới ngay cả khi staging chưa chạy tệp.
5. `authors_private.sql`. Kiểm ngay bằng khóa công khai, không đăng nhập: `/rest/v1/public_authors?select=display_name,role&display_name=not.is.null` chỉ còn người có nội dung công khai; `/rest/v1/listings?select=id,owner:public_authors!listings_owner_profile_fkey(display_name)&limit=3` vẫn trả về (PostgREST phải còn nhận ra quan hệ của view sau khi đổi; **chưa thử được ở máy làm việc**, Postgres tạm không có PostgREST). Hỏng thì chạy tệp hoàn tác.
6. Đăng ẩn danh. Staging: kiểm `select to_regclass('private.anon_authors')` khác trống rồi chỉ chạy `anonymous_posts_kin.sql`. Production: `anonymous_posts.sql` rồi `anonymous_posts_kin.sql` liền nhau, rồi đổi `anDanh` thành `true`, đẩy mã và thử ngay một bài, một bình luận, một tin ẩn danh (bản Preview dùng staging nên không thử trước được trên Production; hỏng thì tắt cờ lại).

Sau khi một tệp đã chạy trên cả hai nơi: đổi mặc định `hasBadgeReset`, `hasPrivateAuthors` trong `tests/trinh-duyet/may-chu-gia.mjs` thành `true`; với `authors_private` sửa thêm bài "hồ sơ công khai và riêng tư: người lạ thấy gì" (`2-tai-khoan.mjs`, khách sẽ thấy lời mời đăng nhập), mục "khách thấy ảnh của hồ sơ công khai" (`95_avatars_test.sql`) và danh sách hàm ở `99g_ma_tran_quyen_test.sql` (thêm `guest_sees_author`).

### Đăng ẩn danh: đã soát những đường nào có thể lộ người viết

| Đường | Kết quả |
| --- | --- |
| Bảng và view trong `public` (bài, bình luận, tin, thông báo, `public_authors`, `feed_items`…) | Không cột nào người khác đọc được chứa mã người viết; bài thử quét mọi cột bằng tài khoản thường và khách |
| Thông báo và lời đẩy tới điện thoại | Gửi tới người viết thật, người làm nên tin ghi là tài khoản chung; `push_job` không mang mã hay tên thật |
| Báo cáo | Chỉ quản trị viên thấy người viết thật, có ghi "(đăng ẩn danh)" |
| Chặn | Chỉ xét với người đứng tên, nên không dò được bằng cách chặn thử rồi bình luận |
| Mã bài, mã bình luận, tên tệp ảnh | Ngẫu nhiên, không mang giờ hay mã tài khoản. Ảnh buộc nằm trong thư mục chung; người khác không liệt kê được tệp |
| **Mã chống gửi trùng của bình luận** (`client_id`) | **Lộ thật**, xem đầu tệp `anonymous_posts_kin.sql`. Đã bịt ở tệp đó. Chiều ngược lại (gửi ẩn danh, mất câu trả lời, bỏ tích rồi gửi lại) còn sinh hai câu giống hệt, một ẩn danh một đứng tên: **đã sửa 01/01/2027 ở `js/pages/post-view.js`** — gửi lại theo cách khác thì trang đọc lại danh sách bình luận trước, câu cũ đã tới nơi thì thôi (`27-an-danh.mjs`, mục "bình luận ẩn danh mất câu trả lời…"). Không đổi database |
| `private.anon_authors` chưa bật RLS | Bịt ở `anonymous_posts_kin.sql` |
| Xóa tài khoản | Bài và tin ẩn danh của người đó biến mất, bình luận thành "đã xóa" đúng lúc tài khoản mất: ai để ý cả hai việc thì đoán được. **Chưa sửa**, cần chủ dự án chọn (xem dưới) |
| Số điện thoại trên tin ẩn danh | Ai gọi cũng biết số; trùng với số ở tin đứng tên thì nối được. Ứng dụng đã ghi rõ điều này ở biểu mẫu |
| Giờ đăng | Bài ẩn danh và bài đứng tên của một người đăng sát giờ nhau thì đoán được; không tránh được bằng database |

Chưa sửa, không phải lộ người viết:
- Xóa tài khoản không xóa ảnh của các tin ẩn danh người đó đã đăng (tệp nằm trong thư mục chung, hàm `account` chỉ dọn thư mục riêng). Tin thì mất, tệp còn và ai có địa chỉ vẫn mở được. Cần sửa hàm `account` (xóa tệp có `owner_id` là người đó trong thư mục chung) và cài lại.
- Tin "Cần tìm" đăng ẩn danh không nhận được gợi ý tin (`listing_offers.sql`): lời báo gửi tới tài khoản chung, người đăng thật không xem được danh sách gợi ý.
- Người viết không sửa được bình luận ẩn danh, không xem lại được bài ẩn danh của mình khi bài bị ẩn.
- Chủ tin ẩn danh tự xem số điện thoại của tin mình thì bị tính vào mức 60 lượt xem số mỗi giờ.

### Cần chủ dự án quyết định

| Câu hỏi | Gợi ý |
| --- | --- |
| Quản trị viên xem được người viết thật của **mọi** bài và tin ẩn danh ngay trên trang (`admin_anon_author`), không cần có báo cáo và không ghi lại ai đã xem. Lời nhắn ở biểu mẫu bài viết lại ghi "quản trị viên vẫn biết khi có báo cáo" | Hoặc sửa lời nhắn cho đúng, hoặc chỉ cho tra khi nội dung đang bị báo cáo |
| Xóa tài khoản: xóa luôn nội dung ẩn danh (đang làm, có thể bị đoán ra) hay để lại dưới tên chung (không ai xóa được nữa)? | Giữ như đang làm; người xóa tài khoản muốn nội dung của mình mất |
| `badge_reset`: ghim vị trí **lần đầu** không làm mất dấu, để quán đã xác minh ghim rồi cho nổi được ngay. Đổi khu và số WhatsApp cũng tính là thay đổi rủi ro | Giữ như đã viết |
| `authors_private`: người để hồ sơ riêng tư mà đăng tin rao thì khách thấy "Thành viên" thay cho tên | Giữ; muốn hiện tên thì để hồ sơ công khai |
| `listing_sort_indexes`: sắp "mới nhất" hỏi `published_at.desc,id` trong khi chỉ mục sẵn có `listings_new_idx` xếp `id desc`, nên Postgres vẫn phải xếp thêm một bước nhỏ | Chưa đụng tới; nếu cần thì đổi chỉ mục, không đổi câu hỏi |

## Tiền quê nhà: tiền Việt, peso, rupiah (30/12/2026)

Tính lương và So chỗ gửi tiền có ô chọn tiền nhận ở quê nhà. Lựa chọn nhớ chung với Tỷ giá và Sáng nay (`homeCode`, `saveHome` trong `js/services/rates.js`); chưa chọn thì giao diện Filipino ra peso, Indonesia ra rupiah, còn lại tiền Việt.

- Tỷ giá peso gõ ba, bốn số lẻ (7.135) được đọc là số lẻ (`readRate`); tiền Việt, rupiah vẫn đọc 3.180 là ba nghìn.
- Chưa có nhân dân tệ trong danh sách tiền quê nhà. Ô tỷ giá nhỏ trên trang Đời sống vẫn chỉ ghi MOP → VND.

## Tự dịch nội dung công khai (30/12/2026, nhánh `claude/sen-het-doan`)

Tin rao, bài viết cộng đồng và bình luận tự hiện bằng ngôn ngữ giao diện của người đọc; dưới nội dung có dòng "Máy dịch · Xem bản gốc". Công tắc `dichCong`, **đang tắt trên web chính**.

- Mã: `supabase/functions/dich-cong/index.ts` (máy chủ), `js/services/dich-cong.js` (khi nào dịch, bộ nhớ trên máy), `js/ui/dich-cong.js` (đổi chữ, nút). Chỗ vẽ gắn `data-dich` bằng `autoText()`.
- Riêng tư: hàm chỉ nhận loại và mã, tự đọc bằng quyền của khách, nên chỉ dịch được thứ đang công khai. Tin nhắn riêng không đi đường này (vẫn là hàm `dich`, phải đăng nhập và đồng ý). Số điện thoại, số tài khoản được cất trước khi gửi cho AI.
- Giao diện tiếng Việt chỉ dịch khi chắc bài viết bằng tiếng khác; bài không dấu của bà con để nguyên.
- **Để bật trên web chính**: cài hàm `dich-cong` (verify_jwt tắt, khách cũng đọc), rồi đổi `dichCong: true` trong `js/core/config.js`.
- **Nên chạy `supabase/proposals/dich_cong.sql`** (đã chạy trên staging 30/12/2026, chưa chạy trên Production): kho bản dịch dùng chung. Chưa có thì mỗi máy gọi AI một lần cho mỗi nội dung; có rồi thì mỗi nội dung chỉ dịch một lần cho mỗi ngôn ngữ.
- Giới hạn: 120 lượt một giờ cho mỗi địa chỉ mạng, 3.000 lượt một ngày cả web (`DICH_CONG_DAILY`). Hết lượt thì nội dung hiện bản gốc.
- Lời giới thiệu cửa hàng cũng tự dịch (loại `store`); tên cửa hàng là tên riêng nên để nguyên. Kho dùng chung trên staging đã nới để nhận loại `store` (30/12/2026).
- Chưa dịch: ghi chú địa điểm, bình luận có gắn thẻ liên kết, bài chỉ bạn bè xem, tin đã ẩn. Thẻ tin trong danh sách đổi tiêu đề nhưng không có nút; mở tin ra mới có nút xem bản gốc.

## Tiếng Filipino (30/12/2026, nhánh `claude/sen-het-doan`)

Ngôn ngữ thứ năm `tl`, làm theo đúng cách của tiếng Indonesia ở mục dưới.

- **Bản tiếng Filipino (`js/i18n/tl.js`) là máy dịch từ bản tiếng Anh, chưa có người bản xứ rà soát.** Viết kiểu Taglish đời thường (post, chat, save giữ tiếng Anh).
- Máy để `fil` hoặc `tl` thì lần đầu mở ra tiếng Filipino (trước đây ra tiếng Anh).
- Dữ liệu dài (luật, địa điểm, cơ quan, xe buýt, sự kiện) và trang Quyền riêng tư: xem bản tiếng Anh, như tiếng Indonesia.
- **Thông báo đẩy tiếng Filipino và Indonesia cần database**: bộ chữ `tl`, `id` đã có trong `supabase/functions/push/index.ts` và `sw.js`. Bảng máy nhận thông báo phải mở cho hai mã này bằng `supabase/proposals/push_lang_tl.sql` (gồm luôn việc của `push_lang_id.sql`); đã chạy trên staging 30/12/2026, **chưa chạy trên Production**. Chưa chạy thì máy hai tiếng này đăng ký là `en` và nhận thông báo tiếng Anh.
- Edge Function `dich` và `sen` phải cài lại để nhận `tl` (staging đã cài; web chính chưa).
- Giọng đọc và nghe của Sen dùng mã `fil-PH`: máy nào không có giọng này thì trình duyệt tự chọn giọng khác hoặc không đọc.

## Tiếng Indonesia và ngôn ngữ theo máy (30/12/2026, nhánh `claude/ngon-ngu-id`)

- **Bản tiếng Indonesia là máy dịch, chưa có người bản xứ rà soát** (`js/i18n/id.js`, 4.158 khóa và 214 từ cố định; chữ của thông báo đẩy trong `supabase/functions/push/index.ts` và `sw.js`). Xưng hô "kamu", câu ngắn. Cần một người Indonesia đọc lại trước khi quảng bá, nhất là phần pháp luật, giấy tờ, chuyển tiền và lời cảnh báo an toàn.
- **Chưa có tiếng Indonesia, người đọc tiếng Indonesia thấy tiếng Anh** (qua `dataLang`): bài pháp luật và tin cơ quan (`js/data/law.js`), cơ quan và thủ tục (`gov-places.js`, `gov-tasks.js`), địa điểm du lịch và 646 nơi (`places.js`, `js/services/noi.js`), Macao về đêm (`js/services/night.js`), tên khu trên bản đồ (`js/services/vn-map.js`, dùng tên tiếng Bồ), xe buýt (`js/services/bus.js`), ngày lễ (`holidays.js`), sự kiện (`js/pages/events.js`), nghĩa của câu tiếng Quảng (`js/pages/phrases.js`), trò học chữ của Sen (`js/ui/sen-play.js`), lời dự báo thời tiết.
- **Vẫn là tiếng Việt với mọi ngôn ngữ khác tiếng Việt** (không đổi trong đợt này): phần Sen trả lời nhanh từ dữ liệu trong máy và giọng đọc của Sen (`js/ui/sen-chat.js`, `js/ui/giong-sen.js` chỉ chạy khi giao diện là tiếng Việt), bài của Báo Mèo và bài cộng đồng, hướng dẫn trong `js/data/cach-dung.js`.
- **Trang Quyền riêng tư (`quyen-rieng-tu.html`) chưa có phần tiếng Indonesia**: giao diện tiếng Indonesia mở phần tiếng Anh. Đây là văn bản có tính pháp lý, nên để người dịch thật làm.
- **Thông báo đẩy tiếng Indonesia cần database**: bảng `private.push_devices` chỉ nhận `vi`, `zh-CN`, `en`. Trước khi chạy `supabase/proposals/push_lang_id.sql`, máy dùng tiếng Indonesia tự đăng ký là `en` (`js/services/push.js`) và nhận thông báo tiếng Anh. Tệp có bài thử và tệp hoàn tác, đã thêm vào `supabase/tests/run_local.sh`; chưa chạy ở staging hay Production.
- **Edge Function cần cài lại** để có tiếng Indonesia: `dich` (dịch tin nhắn sang tiếng Indonesia; chưa cài lại thì yêu cầu `to: "id"` bị từ chối và nút Dịch báo lỗi trên máy không tự dịch được), `sen` (Sen trả lời bằng tiếng Indonesia), `push` (chữ thông báo). Không hàm nào đổi cách gọi hay khóa bí mật.
- **Máy cũ chưa từng mở app nhưng cũng không còn khóa `ctm17:` nào** (đã xóa dữ liệu trình duyệt) được coi là máy mới và theo ngôn ngữ của máy. Người Việt để máy tiếng Anh sẽ thấy tiếng Anh ở lần mở đó; đổi lại ở Tôi > Ngôn ngữ hoặc màn giới thiệu.
- Tiếng Philippines chưa có bản dịch: máy `fil`/`tl` dùng tiếng Anh.

