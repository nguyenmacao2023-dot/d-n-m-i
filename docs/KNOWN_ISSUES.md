# Việc còn lại (24/12/2026)

Các lỗi trong [AUDIT_REPORT.md](AUDIT_REPORT.md) chưa sửa, và lý do. Phần đã sửa ở [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md).

## 1. Cần duyệt riêng vì đụng tới database hoặc Edge Function

Bước 1 đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại. Các bước 3, 5, 6 và 6b đã chạy trên staging và Production ngày 25/12/2026. Các bước còn lại chưa chạy ở đâu. Làm lần lượt, mỗi bước: chạy trên staging, thử tay, rồi mới tới Production.

| Thứ tự | Việc | Tác động | Kiểm thử | Hoàn tác |
| --- | --- | --- | --- | --- |
| 1 | `supabase/proposals/security_fixes.sql`: giới hạn độ dài thật cho tiêu đề, tên, số điện thoại, đường dẫn ảnh (**8-1**); chặn bơm số lượt lưu và theo dõi; chặn theo dõi rồi bỏ liên tục | Người dùng bình thường không thấy gì khác. Đếm dòng cũ vượt mức trước khi chạy, câu lệnh đếm nằm ở mục 3 của tệp | `security_fixes_test.sql`: 14 câu hỏng khi chưa vá, 21/21 đạt khi đã vá | `security_fixes_rollback.sql` |
| 2 | Triển khai lại Edge Function `account` trên Production: xóa tài khoản dọn cả thư mục con, 8-5 (máy chủ bận không còn báo "sai mật khẩu"), 8-6 (đếm theo dải IPv6). Mã đã sửa ngày 28/12/2026, đã lên staging | Ba lỗi đều nhỏ | `tests/tai-khoan-may-chu.test.mjs`, `tests/bao-mat.test.mjs` | Triển khai lại bản cũ |
| 3 | `supabase/proposals/room_location.sql`: máy chủ tự làm tròn ghim "Gần đúng" của tin trọ. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_room_location`), không chạy lại | Đổi tên địa điểm của tin cũ có ghim chính xác thì ứng dụng hỏi xác nhận. Người còn mở bản cũ của ứng dụng mà đổi tên thì mất ghim, tên vẫn còn | `room_location_test.sql`: 14/14 | `room_location_rollback.sql` |
| 4 | `supabase/proposals/no_cu.sql`: 8-2 (đổi mật khẩu xong máy cũ thôi nhận thông báo đẩy), 3-8 (tin đã xóa không sống lại), số bình luận trên thẻ không tính câu trả lời bị ẩn. **Đã chạy trên staging** ngày 28/12/2026, chờ duyệt Production | Một bảng nhớ mã tin đã xóa, một hàm, ba trigger | `no_cu_test.sql`: 10/10 | `no_cu_rollback.sql` |
| 5 | `supabase/proposals/block_scope.sql`: hai người đã chặn nhau thì không theo dõi, không bình luận bài của nhau; chặn là tự bỏ theo dõi. Chủ dự án quyết định ngày 25/12/2026. **Đã chạy trên staging và Production** cùng ngày (`v17_block_scope`), không chạy lại | Lượt thích, theo dõi cửa hàng và bình luận cũ không đổi. | `block_scope_test.sql`: 14/14; `18-chan.mjs`: 6/6 | `block_scope_rollback.sql`, không trả lại lượt theo dõi đã bỏ |
| 6 | `supabase/proposals/search_words.sql` (4-2 phần 2): tìm được theo nghề, hãng, tuyến gửi hàng, nhà mạng, tên địa điểm. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_search_words`), không chạy lại | Không cần đổi mã ứng dụng | `search_words_test.sql`: 7/7 | `search_words_rollback.sql` |
| 6b | `supabase/proposals/saved_searches.sql`: báo khi có tin mới hợp với tìm kiếm đã lưu. **Đã chạy trên staging và Production** ngày 25/12/2026 (`v17_saved_searches`), không chạy lại | Một bảng, một loại thông báo và một việc chạy mỗi 10 phút từ 8:00 tới 22:50 | `saved_searches_test.sql`: 40/40; 3.000 tìm kiếm mỗi lượt là mức trên | `saved_searches_rollback.sql` (loại thông báo mới còn lại trong kiểu dữ liệu, không ảnh hưởng gì) |
| 7 | 9-2: chỉ mục cho sắp theo giá và theo lượt lưu | Chưa gấp: chỉ thấy chậm khi có nhiều nghìn tin | `explain analyze` trên staging | `drop index` |
| 8 | `supabase/proposals/near_say_safe.sql`: chặn làm ẩn lượt chia sẻ Quanh đây của người khác. **Đã chạy trên staging** ngày 28/12/2026, chờ duyệt Production. **Nên chạy trước tiên** | Chỉ thay hàm `near_say` | `near_say_safe_test.sql`: 7/7 | `near_say_safe_rollback.sql` |
| 9 | Gọi thoại: đặt khóa cho Edge Function `turn` (hàm đã cài trên Production ngày 25/12/2026): `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | Chưa có thì hai máy ở mạng chặn nối thẳng (4G, VPN) không gọi được. Chủ dự án phải có tài khoản Cloudflare | Gọi giữa hai mạng 4G khác nhau | Xóa khóa hoặc xóa hàm, ứng dụng quay về nối thẳng |
| 10 | `supabase/proposals/salary_unit.sql`: cột `pay_month`, lương tin việc làm quy về một tháng, để xếp và lọc lương có tính đơn vị. **Chưa chạy ở đâu.** Thứ tự: chạy trên staging, thử trang Việc làm trên bản Preview, chạy trên Production, rồi mới đổi `luongThang: true` trong `LIVE_READY` (`js/core/config.js`) và sửa dòng kiểm cờ trong `tests/luong-thang.test.mjs`. **Chủ dự án quyết cách quy đổi** (đang lấy số mặc định của trang Tính lương): 1 giờ × 208, 1 ngày × 26, 1 tuần × 52/12, tin cũ không ghi đơn vị coi là lương tháng | Việc làm, khi xếp theo lương hoặc lọc khoảng lương mà chưa chọn "Lương tính theo": so theo tháng, có dòng giải thích. Chuông báo tin của tìm kiếm lưu sau đó cũng so theo tháng; tìm kiếm lưu từ trước giữ cách cũ. Thêm cột phải viết lại bảng `listings`, nên chạy lúc vắng. Bản Preview chưa có cột thì tự dùng cách cũ, không báo lỗi | `salary_unit_test.sql`: 13/13; `tests/luong-thang.test.mjs`; `9-viec-lam.mjs` | Tắt `luongThang` trước, rồi `salary_unit_rollback.sql` |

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
- `anonymous_posts.sql` sửa các hàm và chính sách đang dùng (bình luận, lượt thích, báo cáo, tin đăng) và chưa có tệp hoàn tác: phải viết tệp hoàn tác và thử trên staging trước.
- Bảng `private.anon_authors` (giữ người đăng thật) chưa bật RLS. Quyền của `anon` và `authenticated` đã bị thu hồi và lược đồ `private` không mở ra API, nhưng nên bật thêm: `alter table private.anon_authors enable row level security;`
