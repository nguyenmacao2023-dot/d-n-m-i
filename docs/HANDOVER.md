# Bàn giao (24/12/2026)

## Đang ở đâu

- **Web chính, đợt lớn ngày 28/12/2026 (giờ Macao), chủ dự án duyệt "làm được cái gì up hết lên web chính thức":** chữ mới (Be Vietnam Pro, Baloo 2), mèo nón lá, Đăng tin hai lối, Báo Mèo, văn phòng mèo, công tắc từng bé, Bản đồ người Việt, Quanh đây và "Đi theo mình", gợi ý tin cho người đang tìm, gắn vị trí và nút "Không cần bổ sung" ở Đăng nhanh.
  - Database: hai migration `v18_ai_help_more_skip_place_offers` và `v18_office_doi_meo_ban_do_quanh_day`, lấy đúng tệp trong `supabase/proposals` ở commit `dbae083`. Cột và hàm mới đã so khớp với staging. Hoàn tác theo thứ tự ngược: `ban_do_dong`, `quanh_day`, `ban_do_viet`, `doi_meo`, `office`, `listing_offers`, `quick_posts_place`, `quick_posts_skip` (`*_rollback.sql`); riêng số lượt Viết hộ thì chạy lại `ai_help.sql`.
  - Edge Function ghim `dbae083`: `push`, `van-phong` (mới), `sen` (`verify_jwt` tắt), `viet-tin`, `viet-giup` (bật). Bản trước: `push` `18aca2d`, `sen` `52dba59`, `viet-tin` `0b6866a`, `viet-giup` `5b23abe`.
  - Tắt gấp: tắt từng bé trong `#/van-phong`, hoặc đổi cờ trong `LIVE_READY` thành `false` rồi đẩy mã. Quay lại bản web trước: bản dựng của `0b6866a` trong Vercel.
  - Vẫn tắt: đăng ẩn danh (`anDanh`), xem `KNOWN_ISSUES.md`.
- Nhánh `preview-ui`, bắt đầu từ `489aefb` (lúc đó `main` cũng ở commit này). Các commit mới nằm nối tiếp, không sửa lịch sử cũ.
- **Trợ lý Sen (26/12/2026):** là chú mèo nổi trên màn hình, kéo đi được (chủ app chọn, thay nút trên thanh đầu trang). Chi tiết ở `docs/TRO-LY.md`. Bài thử: `kich-ban/32-sen.mjs`, `32-tro-ly.mjs`.
- **Production, bật Đăng tin nhanh (sáng 26/12/2026 giờ Macao):** chủ dự án đã đồng ý. Đã chạy migration `v17_quick_posts` trên Production: bảng `quick_posts` và năm hàm, viết gọn từ bảy tệp `supabase/proposals/quick_posts*.sql`; hàm, ràng buộc, cột và quyền đã so khớp với staging. Không sửa bảng hay hàm cũ nào. Staging có thêm `v17_quick_posts_limit` (ngưng nhận khi ảnh chờ duyệt quá 150 MB).
  - **AI viết sẵn tin chờ đã bật trên web chính ngày 26/12/2026** (chủ dự án duyệt): `quick_posts_ai.sql` đã chạy trên Production (migration `quick_posts_ai`), hàm `viet-tin` đã cài, `vietTin: true`. Gọi MiniMax (`minimax-m4`, đọc được ảnh) qua XAI247 bằng khóa chung `DEEPSEEK_API_KEY`; tối đa 50 tin tự viết một ngày. Lịch viết mỗi giờ chỉ có ở staging. Hàm cài bằng một dòng `import` mã trong kho, ghim đúng commit: sửa mã xong phải cài lại với commit mới. Tắt gấp: đổi `vietTin` thành `false` rồi đẩy mã, trang duyệt tự về đoán bằng quy tắc (`js/services/quick-rules.js`).
  - **Báo điện thoại khi có tin chờ, và trần chi phí AI (26/12/2026).** Chủ dự án đã duyệt đưa lên Production. Thứ tự: cài hàm `push` (giữ `verify_jwt` tắt), `viet-giup`, `dich`, rồi chạy `quick_posts_push.sql` (migration `quick_posts_push`), rồi đẩy mã. **Đã làm trên Production 26/12/2026:** `push` v9, `viet-giup` v3, `dich` v2, ghim `5b23abe`; migration `quick_posts_push`. Thông báo chỉ có con số, không có nội dung tin. Trần cả web một ngày: `viet-giup` 200 lần (`VIET_GIUP_DAILY`), `dich` 1000 lần (`DICH_DAILY`), `sen` 500, `viet-tin` 50. Hoàn tác: `quick_posts_push_rollback.sql`; hàm thì cài lại commit cũ.
  - Tắt gấp: đổi `dangNhanh` thành `false` rồi đẩy mã, database để nguyên. Gỡ hẳn: tắt trước, rồi chạy `quick_posts_rollback.sql` (mất các tin đang chờ; tin đã duyệt còn nguyên).
- **Production, đợt lớn thứ năm (đêm 25/12/2026):** chủ dự án yêu cầu "Đẩy hết lên web chính", nên `main` được đưa lên bằng `preview-ui` (nối tiếp `94a09a8`, không sửa lịch sử). Chỉ là mã trang web: **không** chạy SQL, không cài Edge Function trên Production.
  - Phần cần database mà Production chưa có thì ẩn riêng trên web chính bằng `LIVE_READY` trong `js/core/config.js`: `anDanh` (`anonymous_posts.sql`). `vietTin` và `vietGiup` đã bật. Preview vẫn có đủ. Bài thử: `kich-ban/31-web-chinh.mjs`.
  - **AI dùng chung một đường (26/12/2026, nhánh `claude/api-chung`):** `viet-giup` (nút Viết giúp mình) và `dich` (dịch tin nhắn cho máy không tự dịch được) gọi DeepSeek qua XAI247 bằng `DEEPSEEK_API_KEY`, giống `sen`. Đã thử thật trên staging. **Chủ dự án duyệt bật trên web chính ngày 26/12/2026:** `ai_help.sql` đã chạy trên Production (migration `v17_ai_help`), hai hàm đã cài, `vietGiup` và `dich` là `true`. Tắt gấp: đổi cờ thành `false` rồi đẩy mã. Xem [CHAT.md](CHAT.md).
  - Thứ tự khi bật thêm: chủ dự án duyệt, chạy SQL trên Production, kiểm, rồi mới đổi cờ thành `true` và đẩy mã.
  - Quay lại bản trước: trong Vercel chọn bản dựng của `94a09a8`; không phải đổi gì ở database.
- Bản trước đó: `main` ở `94a09a8` từ ngày 25/12/2026: đợt lớn thứ ba, xem [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md). Chủ dự án đã duyệt; Vercel báo dựng xong; các tệp trên web chính giống hệt commit. **Không** gồm Đăng nhanh: phần đó chỉ có trên `preview-ui` và cần `v17_quick_posts` trên database Production. Quay lại bản ngay trước: trong Vercel chọn bản dựng của `2eb55d1`, không cần đổi database (riêng chủ tin trọ cũ có ghim mà đổi tên địa điểm thì sẽ mất ghim).
- Đợt lớn thứ tư đã có trên `preview-ui`, chưa lên `main`: báo khi có tin cho danh mục trống, bài rao soạn sẵn, tờ rơi có mã QR, mời bạn bè, địa chỉ thật cho danh mục, luật, công cụ. Chỉ là mã trang web và `api/page.mjs`: không cần chạy SQL hay triển khai Edge Function. Bản cho `main` là nhánh `claude/dot-lon-4` (không kèm Đăng nhanh).
- Các bản trước trong ngày 25/12/2026: `2eb55d1` (sửa gọi thoại, Loa ngoài, Đăng nhập nhanh), `158b451` (hai đợt lớn đầu).
- Edge Function `push` trên Production: phiên bản 7, ngày 25/12/2026, ghim theo commit `94a09a8` (thêm loại thông báo `listing_match`). Quay lại: triển khai lại với commit `7a831ed`, giữ `verify_jwt` tắt. Staging vẫn là bản cũ. Hàm `account` không đổi.
- Edge Function `turn` trên Production: phiên bản 1, ngày 25/12/2026, `verify_jwt` tắt vì hàm tự kiểm tra phiên. Chưa đặt khóa nên trả danh sách rỗng, xem [GOI-THOAI.md](GOI-THOAI.md). Staging chưa có hàm này.
- Database staging và Production: đã chạy `v17_search_words`, `v17_saved_searches`, `v17_room_location` ngày 25/12/2026, không chạy lại. Đã so từng hàm với tệp trong `supabase/proposals`: giống hệt. Hoàn tác từng phần bằng tệp `*_rollback.sql` cùng tên.
- `vercel.json` đặt các hàm `api/` ở Hồng Kông (`hkg1`); đã kiểm trên web chính.
- Database staging và Production: đã chạy `supabase/proposals/security_fixes.sql` ngày 24/12/2026 (`v17_security_fixes`). Bản Preview dùng database này. Hoàn tác: `security_fixes_rollback.sql`.
- Đọc theo thứ tự: [AUDIT_REPORT.md](AUDIT_REPORT.md) (tìm thấy gì), [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md) (đã sửa gì, thử ra sao), [KNOWN_ISSUES.md](KNOWN_ISSUES.md) (còn gì, cần ai quyết).

## Đưa lên Preview

1. Đẩy nhánh `preview-ui` lên GitHub. Không có quyền `git push` thì kéo thả các tệp đã đổi vào trang *Upload files* của nhánh `preview-ui` (tối đa 100 tệp mỗi lần). Vercel tự dựng bản Preview.
2. Mở Preview, thử theo danh sách dưới đây bằng điện thoại thật.
3. Ổn rồi mới gộp vào `main`. Mã của đợt ba chạy được với database hiện tại. Riêng Đăng nhanh (chỉ có trên `preview-ui`) cần `v17_quick_posts` trên Production trước.

Quay lại bản cũ: trong Vercel, dùng *Instant Rollback* về lần triển khai trước; hoặc `git revert` các commit mới.

## Thử tay trên Preview

| Việc | Đúng là |
| --- | --- |
| Tìm "phở" | Tin phở lên đầu, không phải tin phòng trọ |
| Đăng tin Tìm trọ, dán liên kết Google Maps, để mức "Gần đúng" | Không hiện địa chỉ nhà |
| Sửa giá 12.000, xóa một số 0 | Còn 1.200 |
| Đăng tin Việc làm, ghi lương 45 mà chưa chọn "Lương tính theo" | Báo đúng ô đó; chọn "giờ" thì tin hiện 45 MOP / giờ |
| Đăng tin có ba ảnh, bấm "Làm ảnh bìa" ở ảnh thứ ba | Ảnh đó lên đầu; danh sách và trang tin hiện ảnh đó trước |
| Tìm trọ, Bộ lọc, chọn cả Wifi và Máy giặt | Chỉ ra tin có đủ hai thứ; bỏ riêng từng thứ được |
| iPhone: chạm ô chọn sắp xếp, xoay ngang máy | Trang không tự phóng to; tai thỏ không che nút hay chữ |
| Chạm vào ảnh của tin, của bài cộng đồng, trong chat | Ảnh hiện trọn trên cả màn hình, vuốt sang được, chụm hai ngón để phóng to |
| Gửi một video quay bằng điện thoại trong chat | Video vẫn xem được, có hình và tiếng |
| Tắt mạng rồi bấm Tải thêm | Danh sách còn nguyên, có lời báo |
| Bản đồ, bấm "Gần tôi" rồi từ chối | Lời báo hiện trên bản đồ |
| Gọi thoại, máy kia xoay ngang | Bấm được Nghe và Từ chối |
| Gọi thoại giữa hai máy cùng Wi-Fi, rồi giữa hai mạng 4G | Nghe được nhau; không nối được thì cả hai máy ghi lý do và mã lỗi |
| Đang gọi trên Android, bấm Loa ngoài | Tiếng chuyển sang loa trong, bấm lần nữa thì về loa ngoài |
| Lưu một tìm kiếm Tìm trọ, bật chuông; máy khác đăng tin hợp | Trong vòng 10 phút, từ 8:00 tới 22:50, máy đã bật chuông có thông báo; bấm vào mở đúng tin |
| Mở một tin, bấm "So sánh với tin khác" | Chọn 2 tới 3 tin cùng loại, bảng ghi chỗ khác nhau trước |
| Mở `#/kham-pha`, xem tin cơ quan Macao | Có tin; không có thì hiện liên kết tới trang chính thức |
| Mở một danh mục chưa có tin, bấm "Báo khi có tin mới" | Khách được mời đăng nhập, xong là chuông bật; trang Tìm kiếm đã lưu có mục đó |
| Mở tin của mình, bấm "Chép bài rao" rồi dán vào Facebook | Đủ tên, giá, khu vực, liên kết; không có số điện thoại của phần liên hệ |
| Mở "Tờ rơi có mã QR", quét bằng máy khác | Mở đúng tin; lưu ảnh và gửi qua Zalo được |
| Đầu trang Chợ (điện thoại, máy tính bảng) và Cá nhân, Mời bạn bè | Android hỏi cài, hoặc chỉ ba bước khi Chrome chưa cho hỏi; iPhone chỉ ba bước; trong Facebook, WeChat, Zalo chỉ cách mở ra trình duyệt. Mở từ biểu tượng ngoài màn hình chính thì không mời |
| Trang Thời tiết | Có cảnh báo thì hiện cảnh báo; không đọc được thì nói là chưa đọc được |

## Khi sửa tiếp

- **Giờ chờ AI viết tin đăng nhanh phải khớp hai nơi:** trang duyệt chờ 145 giây (`writePost` trong `js/services/supabase.js`); hàm `viet-tin` tính từ lúc nhận yêu cầu, dừng ở `ADMIN_TOTAL` (120 giây) cộng `SPLIT_WAIT`. Đổi một bên thì đổi bên kia; `tests/viet-tin-cho.test.mjs` canh. Hàm trả `{ writing: true }` khi đang viết ngầm đúng tin đó, chỉ cho bản web gửi `wait: true`.
- **Chữ người dùng gửi cho AI phải qua `js/core/che-so.js`** (`hideNumbers` hoặc `hidePhones`) ngay trong hàm máy chủ, không chỉ ở web. Riêng `viet-tin` cố ý không che vì AI phải đọc số liên hệ. Thêm kiểu ghi số mới thì thêm dòng vào hai bảng trong `tests/che-so.test.mjs`.
- **Lương quy về tháng (`luongThang`, 30/12/2026, chưa lên đâu):** `paysByMonth()` trong `js/core/config.js` quyết định Việc làm có xếp và lọc theo cột `pay_month` không. Hệ số nằm ở ba nơi phải khớp nhau: `supabase/proposals/salary_unit.sql`, `PAY_MONTH` trong `js/core/pay.js`, `payMonth` trong `tests/trinh-duyet/may-chu-gia.mjs`; `tests/luong-thang.test.mjs` so cả ba. Thứ tự đưa lên: dòng 15, mục 1 của [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Bật cờ khi Production chưa có cột thì lần hỏi đầu của mỗi phiên bị từ chối rồi ứng dụng tự dùng cách cũ (`dropPayMonth`), chậm hơn một lượt gọi.
- **Số trên thẻ tỷ giá theo ngôn ngữ (30/12/2026):** `readAmount`, `writeAmount`, `amountError` trong `js/core/amount.js` có cờ `local`; tỷ giá và các công cụ tiền (Tính lương, Chia tiền phòng, So chỗ gửi tiền, Lịch ca, Mục tiêu) đã bật, qua `localAmount`, `localPrice`, `localText`. Ô giá khi đăng tin vẫn viết `9,000` ở mọi ngôn ngữ; muốn đổi nốt thì dùng `localPrice` ở các biểu mẫu đó và sửa bài thử `13-dang-tin-rieng-tu`.
- **Trang để mở qua nửa đêm:** chữ tính theo hôm nay (còn mấy ngày, tháng này) phải gọi `onNewDay` trong `js/ui/qua-ngay.js` để tự sang ngày mới theo giờ Macao.
- **Trang duyệt tải chữ trước, ảnh sau (`loadPhotos` trong `js/pages/quick.js`, `quickPhotos` trong `js/services/quick.js`):** danh sách chỉ lấy chữ, ảnh tải ba tin một lúc và nhớ trong phiên. Đừng đưa `shots`/`images` trở lại `listQuick`: đo giả lập 1,6 Mbps, CPU chậm 4 lần, 30 tin thì yêu cầu cũ quá giờ và trang không mở được; 10 tin mất 11,8 giây, nay 1,7 giây thấy chữ, 3,3 giây đăng được tin đầu. Khung ảnh cao cố định để ảnh về sau không đẩy nút đi.
- **Bot bản mới đã lên Production ngày 27/12/2026 (giờ Macao), chủ dự án duyệt, theo đúng thứ tự:** 1) chạy `quick_posts_answer.sql`; 2) chạy `quick_posts_split_text.sql`; 3) cài hàm `push`; 4) chạy `quick_posts_push_ask.sql`; 5) cài hàm `viet-tin`; 6) đổi `botHoi: true` rồi đẩy `main`. Cài `viet-tin` trước bước 1 thì AI ngừng viết tin, vì hàm hỏi cột `answered_at`. Đã đối chiếu 26/12/2026: `push_job` và `split_quick_post` trong hai tệp SQL giống hệt bản đang chạy trên Production, chỉ thêm nhánh mới. Quay lại: cài lại `viet-tin` từ `5af2aef`, `push` từ `5b23abe`, web về `a8437bf`; cột mới để nguyên cũng không ảnh hưởng.
- **Bot hỏi, người gửi trả lời, thử thật trên staging 26/12/2026:** hỏi sau 6 giây, viết lại sau 4 đến 7 giây. Đã sửa hai lỗi thấy được lúc đó: hỏi lại số điện thoại đã điền, chép nhãn "Người gửi trả lời:" vào mô tả.
- **Đăng nhiều tin một lượt (`pickMany` trong `js/pages/quick.js`):** nút không đăng thẳng mà mở bảng chọn. Tin có lời nhắc (của AI, tin trùng, bài quá cũ) không được chọn sẵn, vì 10 bài thử AI thật bài nào cũng có lời nhắc, kể cả bài đủ điều kiện đăng.
- **Thử AI thật với 10 ảnh gửi liền nhau (staging, 26/12/2026):** hai tài khoản thử, mỗi tài khoản 5 ảnh dựng giả từ `tools/thi-bot/anh.mjs`, gửi như `sendShots`. Gửi hết trong 17 giây, chưa đầy một phút sau AI viết đủ 10/10; 7 tin đăng một chạm được, 2 tin thiếu số điện thoại, 1 tin là câu hỏi. Đã xóa tài khoản và tin thử. Từ đó sửa thẻ duyệt (nhánh `claude/duyet-ro`, chờ duyệt): hiện `warnings` của AI ngay trên nút Đăng luôn, ảnh chụp gốc chạm để xem trọn, bỏ tên tin bị lặp.
- **Web chính (26/12/2026, 20:58 giờ Macao):** `a8437bf`, 193 tệp trang web giống hệt commit. Gồm: mở web nhanh hơn, khối chợ trống, đưa nhiều bài lên một lượt, sửa sự kiện gắn chồng, phần Sen và phần AI đọc ảnh chụp của hai phiên khác. Không đổi database. Quay lại bản trước: bản dựng của `379e663` trong Vercel.
- **Đưa nhiều bài lên một lượt (`#/nhap-tin`, 26/12/2026, chủ dự án duyệt đưa lên web chính):** quản trị viên chọn tối đa 10 ảnh chụp, mỗi ảnh thành một tin chờ (`sendShots` trong `js/services/quick.js`), AI viết sẵn từng tin. Phải đánh dấu xác nhận các bài được phép đưa lên. Danh sách chờ tự hỏi AI viết xong chưa (chỉ lấy chữ, không tải ảnh). Tin mình tự đưa thì đăng xong ở lại danh sách; tin người khác thì sang trang tin để báo người gửi, có nút sang tin kế. Chỉ là mã trang web, dùng các hàm database sẵn có; database giữ tối đa 30 tin không số điện thoại một ngày. Bài thử: `kich-ban/36-nhap-nhieu.mjs`.
- **Gắn sự kiện thẳng vào `root`** (thẻ `main`, dùng chung cho mọi trang) thì phải kèm `{ signal }` mà `mount(root, signal)` nhận được. Thiếu nó thì vào lại trang, một lần bấm chạy hai lượt: đã làm nút lọc ở Macao về đêm bật rồi tắt ngay. `tests/mo-nhanh.test.mjs` canh việc này.
- **Vercel có hạn số lần dựng, và đẩy nhánh nào cũng mất một lượt.** Đo ngày 26/12/2026 từ lịch sử dựng: hết lượt rồi thì khoảng 14 đến 15 phút có lại một lượt, ai đẩy trước thì được; không phải chờ đủ 24 giờ như thông báo ghi. Commit bị chặn không tự dựng lại, phải đẩy commit mới. Hết lượt thì trạng thái commit ghi "Deployment rate limited" và web chính không đổi. Từ 26/12/2026 (chủ dự án duyệt) `vercel.json` có `git.deploymentEnabled` để không dựng các nhánh `claude/*`; `main` và `preview-ui` vẫn dựng. Vercel đọc tệp này ở chính nhánh được đẩy, nên nhánh cũ phải gộp `main` mới có tác dụng. Cần xem thử một nhánh làm việc thì đưa nó vào `preview-ui`.
- **Trang Chợ khi chưa có tin rao nào (26/12/2026, chủ dự án duyệt đưa lên web chính):** `openSoon()` trong `js/pages/home.js` hỏi người xem cần gì (bật báo tin theo danh mục, dùng lại `saved_searches`) và dẫn tới Bản đồ, Xe buýt, Địa điểm, Cơ quan. Có tin đầu tiên là khối này tự mất. Chỉ là mã trang web, không đụng database. Bài thử: `kich-ban/35-cho-trong.mjs`. Lúc làm, database Production có 0 tin rao.
- **Mở web lần đầu nhanh (26/12/2026, chủ dự án duyệt đưa lên web chính; quay lại bản trước: `379e663`, không đụng database).** `index.html` có khung chờ `[data-cho]` nằm trong `#main` và css viết ngay trong trang; các tệp css nằm **sau** khung chờ nên trình duyệt vẽ khung chờ trước. Thêm một tệp css thì phải thêm hai dòng: `preload` ở đầu trang và `stylesheet` ở cuối. Thêm hay bớt `import` thì chạy `node tools/tai-truoc.mjs`. `js/som.js` chọn nền theo giờ trước khi vẽ, phải giống `looks()` trong `js/core/theme.js`. Trang chủ không được gọi `js/data/places.js` (nặng). `tests/mo-nhanh.test.mjs` giữ các điều này.
  - Đo trên máy làm việc, giả lập Pixel 7, 1,6 Mbps, trễ 150 ms, CPU chậm 4 lần, HTTP/2, trang chủ: thấy chữ đầu tiên 2,9 giây còn 0,6 giây; ảnh banner 5,2 giây còn 3,2 giây; trang dùng được 2,9 giây, không đổi; mã js tải lúc mở 357 KB còn khoảng 280 KB. Chưa đo trên điện thoại thật.
- **Dễ dùng cho người lớn tuổi (30/12/2026, chỉ sửa, không thêm tính năng):** mèo Sen tự nép nửa người ra mép khi chỗ nó đứng có chữ, nút hay ảnh (`dodge` trong `js/ui/buddy.js`, lớp `is-aside`), tới chỗ trống thì ra lại; ở trang có nút Đăng mèo ngồi sát mép phải, trên nút. Nút Gọi ở trang tin rộng hơn một phần ba thanh. Danh mục `tim-tro` nay tên là "Phòng trọ" như ô ở trang Chợ (trong database `categories.name_vi` vẫn là "Tìm trọ", không ảnh hưởng: tên hiển thị lấy từ `js/data/categories.js`). Hai hàng lọc của danh mục: nút đầu là "Mọi loại" và "Cả hai", không còn hai nút "Tất cả". Thêm cỡ chữ mới thì giữ từ 14px cho chữ đọc; chỗ còn nhỏ hơn có lý do (thanh dưới 5 mục ở màn 320px, ba ô đầu trang Chợ, nhãn trên bản đồ, ô lịch). Bài thử: `kich-ban/57-de-dung.mjs`, `kich-ban/32-sen.mjs`, `tests/de-dung.test.mjs`. Đổi chữ trong hướng dẫn làm đổi `supabase/functions/sen/kien-thuc.ts` và `van-phong/chuyen.ts` (tệp sinh ra): hai hàm này phải cài lại thì Sen mới nói theo chữ mới.
- **Chuông Telegram của chủ chợ (31/12/2026: bản thử đã cài đủ và đã reo thật; bản chính đã cài hàm và chạy database nhưng CHƯA đặt secrets nên chưa reo):** ai nhắn tin cho tài khoản `admin` thì trigger `messages_bell` gọi hàm `supabase/functions/bao-chu/` (Verify JWT: tắt, tự kiểm `x-bell-key` qua `bell_job`), hàm dịch sang tiếng Việt nếu cần rồi gửi một tin Telegram kèm nút mở `#/tro-chuyen/<mã>`. Chỉ gửi đi, không nhận gì từ Telegram. Database: `supabase/proposals/chuong_telegram.sql`, không thêm bảng. Không sửa tệp nào trong `js/`. Trang Quyền riêng tư có thêm mục Telegram ở cả ba tiếng. Việc chủ dự án phải tự làm (BotFather, secrets), cách tắt và những điều chưa kiểm được với tài liệu Telegram: `docs/CHUONG-TELEGRAM.md`. Bài thử: `tests/chuong-telegram.test.mjs`, mục `chuong_telegram` trong `run_local.sh`.
- **Bot hỗ trợ (31/12/2026):** khách nhắn thẳng tài khoản `admin` thì hàm `bao-chu` soạn câu trả lời bằng AI và gửi thay quản trị viên (`bot_job`, `bot_say` trong `supabase/proposals/bot_ho_tro.sql`), khách cho số liên lạc thì Telegram báo tóm tắt. **Bản thử đã chạy tệp database, đã cài hàm bản có bot và bot đã trả lời thật một tin. Bản chính CHƯA có bot** (hàm vẫn ghim bản chỉ có chuông, chưa chạy `bot_ho_tro.sql`). Không sửa tệp nào trong `js/`; khách không thấy nhãn "bot", nên câu đầu của bot tự nói mình là trợ lý tự động. Chi tiết, cách tắt: `docs/BOT-HO-TRO.md`. Câu mẫu và ảnh QR để mời người vào: `docs/moi-vao-app/`. Bài thử: `tests/bot-ho-tro.test.mjs`, mục `bot_ho_tro` trong `run_local.sh`.
- **Bộ thử logic khi máy chạy Node 26 (01/01/2027, chỉ sửa bài thử):** Node 26 bỏ cờ `--experimental-transform-types`, `stripTypeScriptTypes` chỉ còn chế độ bỏ kiểu, nên tệp `.ts` nào dùng cú pháp phải biên dịch hẳn (parameter property, enum) thì bài thử không nạp được. Đã đổi lớp `Refuse` của `account`, `dich`, `dich-cong`, `turn` sang cách viết sẵn có của `video` (khai báo cột rồi gán trong thân hàm): hành vi không đổi, không cần cài lại bốn hàm. Bài thử nạp `.ts` bằng `registerHooks` + `format: 'module-typescript'`, đừng dùng lại cờ trên. Hai bài `chup-la-hieu`, `thuc-don` bỏ qua lời nhắc `ExperimentalWarning` của Node khi đếm `console.error`. Cả bộ logic: 1052 bài, không bài nào hỏng (máy chạy Node 26.15).
- **Bộ thử trình duyệt trên máy ít bộ nhớ (01/01/2027, chỉ sửa bộ chạy và một bài thử):** `tests/trinh-duyet/chay.mjs` có thêm `--luong=<n>` (mặc định vẫn 3), tự mở lại Chromium khi nó đóng giữa chừng và in lời nhắc khi thấy `ERR_NETWORK_IO_SUSPENDED`, `ERR_NETWORK_CHANGED`. Bài `10-ban-do` mục "giao diện bản đồ và form tin trọ" đóng từng cửa sổ ngay sau khi đo (trước để 30 cửa sổ mở tới cuối bài). Máy làm việc 4 nhân, 8 GB, còn trống 1,3 GB: `node tests/trinh-duyet/chay.mjs . 10-ban-do` ba luồng 13/23 đạt; thêm `--luong=1` thì 23/23 đạt trong 129 giây. Không đổi mã trang web, không đổi database. Chạy bộ trình duyệt trên máy cần `NODE_PATH` trỏ tới Playwright cài toàn cục.
- Không có bước build, lint hay type-check. Trước khi đẩy mã, chạy ba bộ thử trong [KIEM-THU.md](KIEM-THU.md).
- Thêm hoặc bỏ `import` ở đầu tệp trong `js/`: chạy `node tools/tai-truoc.mjs` để cập nhật danh sách tải trước trong `index.html`.
- Chữ giao diện phải có ở cả ba tệp `js/i18n/`.
- Tính năng dùng dữ liệu phải làm ở cả `js/services/live/` và `js/services/demo/`.

## Đợt "Macao về đêm" (25/12/2026)

- Chỉ trên `preview-ui`. `main` và Production không đổi. Không có SQL, không đổi database hay cấu hình.
- Tệp chính: `js/core/theme.js`, `css/modes.css`, `css/night.css`, `js/data/night-places.js`, `js/services/night.js`, `js/pages/night.js`, `css/night-section.css`.
- Hoàn tác: `git revert` các commit sau `b3e9c5d` (commit gộp dùng `-m 1`).
- Cần chủ dự án quyết: xem mục "Macao về đêm" trong [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Đợt "Bám sát phác thảo" (25/12/2026)

- Chỉ trên `preview-ui`. `main` và Production không đổi. Không có SQL, không đổi database hay cấu hình.
- Dựng lại trang Chợ, trang tin, Sống ở Macao, Cộng đồng, Tôi, Hộp thư, trò chuyện, cuộc gọi: `css/mau.css`, `js/ui/sketch.js`, `js/ui/day-banner.js`, `js/ui/today-line.js`. Xem [GIAO-DIEN-DEM.md](GIAO-DIEN-DEM.md).
- Đăng tin: khách viết trước, đăng nhập sau (`js/pages/post.js`, `js/ui/post-types.js`, `js/core/draft.js`).
- Bản đồ và danh mục 646 nơi: [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md), [BAN-DO.md](BAN-DO.md).
- Hoàn tác: `git revert` các commit sau `eec84c4`.

## Đợt "Tiếng Indonesia và ngôn ngữ theo máy" (30/12/2026)

- Chỉ trên nhánh `claude/ngon-ngu-id`. `preview-ui`, `main`, staging và Production không đổi. Chưa chạy SQL, chưa cài lại Edge Function nào.
- Ngôn ngữ thứ tư `id` (`js/i18n/id.js`, máy dịch, chưa rà soát). Lần đầu mở app theo ngôn ngữ của máy; bảng chọn ngôn ngữ có mục "Theo ngôn ngữ của máy". Luật chọn: `js/core/i18n.js` và `js/som.js`. Xem mục Đa ngôn ngữ trong [README.md](../README.md).
- Khi đưa lên: (1) đẩy mã web; (2) cài lại ba Edge Function `dich`, `sen`, `push`; (3) chạy `supabase/proposals/push_lang_id.sql` (staging trước) để máy tiếng Indonesia nhận thông báo đẩy bằng tiếng Indonesia. Bỏ bước 3 thì mọi thứ vẫn chạy, thông báo đẩy của họ là tiếng Anh.
- Việc còn lại và phần chưa có tiếng Indonesia: mục "Tiếng Indonesia và ngôn ngữ theo máy" trong [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
- Bài thử: `tests/ngon-ngu-may.test.mjs`, `tests/ba-ngon-ngu.test.mjs`, `tests/thong-bao.test.mjs`, `tests/trinh-duyet/kich-ban/61-ngon-ngu-may.mjs`.
- Hoàn tác: `git revert` các commit của nhánh; nếu đã chạy SQL thì chạy `push_lang_id_rollback.sql`.

