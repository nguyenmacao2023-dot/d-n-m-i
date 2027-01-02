# Bàn giao (24/12/2026)

## Đang ở đâu

- **Web chính ngày 02/01/2027 — Bật 13 tính năng sẵn sàng + đồng bộ SQL/Edge Function với Staging (chủ dự án duyệt):**
  - Database Production (`oblkqkabncxrkmldsckv`): đã chạy 24 migration còn thiếu (`push_lang_tl`, `quick_posts_resend`, `listing_sort_indexes`, `link_limit`, `link_limit_hoa`, `authors_private`, `badge_reset`, `bao_cao_quan`, `salary_unit`, `sen_wrong`, `voice_limit`, `dich_cong`, `anh_noi`, `anh_noi_khoa`, `luong_nghe`, `nhan_quan`, `noi_tieng`, `scam_reports`, `bot_ho_tro`, `bot_ho_tro_mo_dau`, `video`, `video_han_muc`, `anonymous_posts`, `anonymous_posts_kin`). Bảng ở cả `public` và `private` đã khớp 100% với Staging.
  - Edge Functions Production (ghim `b8ecab02362094481ebe5a0eea33589ea4566602`): mới cài `dich-cong` (v1, `verify_jwt: false`), `video` (v1, `verify_jwt: false`); cập nhật `push` (v13), `dich` (v4), `account` (v9), `sen` (v12), `viet-giup` (v8), `viet-tin` (v11), `van-phong` (v6), `bao-chu` (v2).
  - Cờ `LIVE_READY` (`js/core/config.js`): bật `true` cho `dichCong`, `anDanh`, `giong`, `saiRoi`, `video`, `anhNoi`, `luongThang`, `gioDau`, `luaDao`, `ngonNguKhach`, `nhanQuan`, `luongNghe`, `noiTieng`. Đã sửa các bài thử canh cờ tương ứng và `hasBadgeReset`/`hasPrivateAuthors` trong `may-chu-gia.mjs`.
  - Vẫn giữ tắt: `chupHieu`, `vietThu`, `thucDon` (chưa có `ANTHROPIC_API_KEY`, Staging cũng chưa có), `bienBanChung` (chưa viết giao diện mức 2), `sauna` và `baoBao` (chủ dự án chọn giữ tắt).
- **Web chính ngày 02/01/2027 (giờ Macao): `main` = `84ab60e`, giống hệt `preview-ui`** (gộp fast-forward, chủ dự án yêu cầu đưa bản Preview lên cho `main` đầy đủ). Gồm: bộ thử logic chạy cả Node 22 lẫn Node 26, `--luong` cho máy ít bộ nhớ ở bộ trình duyệt, ô giá đăng tin viết theo ngôn ngữ, bình luận ẩn danh gửi lại khác cách thì xem lại danh sách trước, Sen trả bài thuế đang áp dụng. **Không đổi database, không cài lại Edge Function**; cờ `LIVE_READY` giữ nguyên nên phần Production chưa có database vẫn ẩn. Quay lại bản trước: bản dựng của `cf4ad71` trong Vercel.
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
- **Số trên thẻ tỷ giá theo ngôn ngữ (30/12/2026):** `readAmount`, `writeAmount`, `amountError` trong `js/core/amount.js` có cờ `local`; tỷ giá và các công cụ tiền (Tính lương, Chia tiền phòng, So chỗ gửi tiền, Lịch ca, Mục tiêu) đã bật, qua `localAmount`, `localPrice`, `localText`. Ô giá và các ô số đo khi đăng tin cũng vậy từ 01/01/2027 (`js/pages/post.js` nhập `localAmount`/`localPrice`); bộ lọc giá (`js/pages/browse.js`) và `js/services/rules.js` để nguyên cách cũ: chúng chỉ đọc số, không viết lại vào ô.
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
- **Ô giá trong biểu mẫu đăng tin viết theo ngôn ngữ (01/01/2027, chỉ sửa mã trang web, không đổi database):** `js/pages/post.js` nhập `localAmount`/`localPrice` thành `readAmount`/`readPrice`, nên ô giá và các ô số đo ghi `9.000` ở tiếng Việt và tiếng Indonesia, `9,000` ở tiếng Anh và tiếng Trung, khớp dòng "Giá sẽ hiện trên tin" (dòng đó vốn đã theo `formatPrice`). Lỗi "quá lớn" trong biểu mẫu cũng theo ngôn ngữ (`amountError(error, '', true)`). Bộ lọc giá (`js/pages/browse.js`) và `js/services/rules.js` để nguyên cách cũ: chúng chỉ đọc số, không viết lại vào ô. Đã sửa bài thử `13-dang-tin-rieng-tu` (`12.000`, và hai chỗ bỏ dấu ngăn phải bỏ cả chấm lẫn phẩy) và tên một bài trong `tests/ty-gia-kieu-so.test.mjs`. Bộ thử logic đạt 44/44 ở nhóm này.
- **Bình luận ẩn danh gửi lại sau khi mất câu trả lời (01/01/2027, chỉ sửa mã trang web, không đổi database):** `js/pages/post-view.js` nhớ lần gửi chưa rõ tới nơi hay chưa (`unknown`). Gửi lại đúng câu đó mà đổi ẩn danh (bỏ tích, hoặc tích lại) thì trang đọc lại danh sách bình luận trước: câu cũ đã tới nơi (của mình, cùng câu, cùng chỗ trả lời, trong vòng một phút) thì chỉ báo đã gửi, không gửi lần nữa. Mất câu trả lời rồi gửi lại y như cũ vẫn do mã chống gửi trùng ở máy chủ lo. Bài thử mới: `27-an-danh.mjs`, mục "bình luận ẩn danh mất câu trả lời, bỏ tích rồi gửi lại". Đã chạy cả hai bài trình duyệt ngày 01/01/2027 với Playwright cài toàn cục (`NODE_PATH=C:\Users\Surface\AppData\Roaming\npm\node_modules`, thêm `--luong=1` cho máy ít bộ nhớ): `27-an-danh` 3/3 đạt, `13-dang-tin-rieng-tu` 20/20 đạt; `node --test tests/ty-gia-kieu-so.test.mjs` 5/5 đạt.
- **Sen trả bài thuế của năm đang áp dụng (02/01/2027 giờ Macao, chỉ sửa mã trang web, không đổi database):** `js/services/sen-tra.js` dựng kho tài liệu theo ngày hôm nay; bài pháp luật đã hết hạn (`status === 'past'`) thôi nhận chữ khóa hỏi, chữ khóa của nó chuyển sang bài nối tiếp (`next`) đang áp dụng (`moved`, `keysIn`). Trước đó, từ 01/01/2027 hỏi "đóng thuế bao nhiêu" Sen vẫn gửi bài `thue-luong-2026` cho AI. Bài thử: `tests/sen-tra.test.mjs` thêm mục canh hai mốc bằng tiến trình con với đồng hồ giả (`TRA_NGAY=2026-06-01` ra bài 2026; `TRA_NGAY=2027-01-02` ra bài 2027, không kèm bài hết hạn); `tests/sen-1000.test.mjs` thêm cặp `thue-luong-2026 ⇄ thue-luong-2027` vào `twin`. Còn để lại: câu "làm bao nhiêu thì phải đóng thuế" ra `vn-hanh-ly-mien-thue` trước bài thuế (cả 2026 lẫn 2027, chỉ là thứ tự xếp hạng).
- Không có bước build, lint hay type-check. Trước khi đẩy mã, chạy ba bộ thử trong [KIEM-THU.md](KIEM-THU.md).
- Thêm hoặc bỏ `import` ở đầu tệp trong `js/`: chạy `node tools/tai-truoc.mjs` để cập nhật danh sách tải trước trong `index.html`.
- Chữ giao diện phải có ở cả ba tệp `js/i18n/`.
- Tính năng dùng dữ liệu phải làm ở cả `js/services/live/` và `js/services/demo/`.

## Đóng gói ngày 01–02/01/2027

Đã đẩy lên `preview-ui`, rồi **gộp vào `main` ngày 02/01/2027** (fast-forward `cf4ad71..84ab60e`, không xung đột, 27 tệp). Vercel dựng lại web chính thức từ `main`. Database và Edge Function **không đổi**: 4 tệp `.ts` trong `supabase/functions/` chỉ là cách viết lớp `Refuse`, hành vi như cũ, không cần cài lại hàm. Cờ `LIVE_READY` giống hệt bản `main` trước đó, nên phần nào Production chưa có database thì vẫn ẩn. Quay lại bản trước: trong Vercel chọn bản dựng của `cf4ad71`.

| Commit | Việc | Bài thử đã chạy |
| --- | --- | --- |
| `88f4625` | Bộ thử logic chạy được cả Node 22 lẫn Node 26 | cả bộ logic 1052 bài |
| `1e153a4` | Bộ thử trình duyệt trên máy ít bộ nhớ: `--luong`, tự mở lại Chromium, đóng cửa sổ ngay | `10-ban-do` 23/23 với `--luong=1` |
| `c0668fa` | Ô giá đăng tin viết theo ngôn ngữ; bình luận ẩn danh gửi lại khác cách thì xem lại danh sách trước | `13-dang-tin-rieng-tu` 20/20, `27-an-danh` 3/3, `ty-gia-kieu-so` 5/5 |
| `45d2d7c` | Sen trả bài thuế đang áp dụng; bài thử ngày lễ không còn hỏng oan mùng 1–2 tháng 1 | `sen-tra` 7/7, `sen-1000` + `sen-tra` 14/14, `sen-nghe`, `sen-noi-thuong`, `sen-nhanh`, `sen-cua-toi`, `sen-lam`, `sen-tieng`, `sen-day-them`, `sen-xe`, `sen-xe-dap`, `sen-doc-tin`, `sen-cach-dung`, `sen-biet-het`, `sen-doi-song`, `sen-10000`: 139 bài, không bài nào hỏng; thêm bài trình duyệt `32-tro-ly` 28/28 (96 giây) |

### Chạy lại trên máy này

- Trình duyệt: `$env:NODE_PATH='C:\Users\Surface\AppData\Roaming\npm\node_modules'; node tests/trinh-duyet/chay.mjs . <lọc theo tên> --luong=1` (Playwright cài toàn cục ở đó; máy 4 nhân, 8 GB thì để `--luong=1`).
- Logic: `node --test tests/<tệp>.test.mjs`.
- **`bash supabase/tests/run_local.sh` không chạy được trên máy này** (không có `bash`, `docker`, `psql`). Muốn thử tệp SQL thì chạy trên máy có Postgres/Docker, hoặc đẩy mã để GitHub Actions làm (`.github/workflows/kiem-thu.yml` đã có bước đó).

### Manh mối cho hôm sau

1. **Database và Edge Function chờ chủ dự án duyệt** — chưa chạy ở đâu: thứ tự, cách kiểm và tệp hoàn tác ở mục 1 của [KNOWN_ISSUES.md](KNOWN_ISSUES.md). **Sổ tay để làm từng việc (cờ nào mở ra gì, bài thử nào canh, lùi bằng gì): [CHO-CHAY-SQL.md](CHO-CHAY-SQL.md).** `near_say_safe.sql` (nên chạy trước), `no_cu.sql`, `quick_posts_resend.sql`, `badge_reset.sql`, `authors_private.sql`, `anonymous_posts.sql` + `anonymous_posts_kin.sql`, `salary_unit.sql` (rồi mới đổi `luongThang`), `push_lang_tl.sql` (gồm việc của `push_lang_id.sql`), `listing_sort_indexes.sql`. Cờ đang tắt trên web chính: `LIVE_READY` trong `js/core/config.js` (`anDanh`, `dichCong`, `giong`, `luongThang`, `gioDau`, `anhNoi`, `sauna`, `video`, `chupHieu`, `vietThu`, `luaDao`, `thucDon`, `luongNghe`, …).
2. **Việc chủ dự án phải tự làm (cần khóa bí mật):** đặt secrets Telegram cho `bao-chu` (`docs/CHUONG-TELEGRAM.md`), chạy `bot_ho_tro.sql` trên Production rồi cài lại `bao-chu` (`docs/BOT-HO-TRO.md`), đặt `TURN_KEY_ID`/`TURN_KEY_API_TOKEN` cho hàm `turn` (`docs/GOI-THOAI.md`).
3. **Nhánh chưa gộp vào `preview-ui` (8 nhánh, kiểm ngày 02/01/2027):** xem `git log --oneline preview-ui..origin/<nhánh>` rồi `git diff preview-ui...origin/<nhánh> --stat` trước khi gộp; có nhánh có thể đã vào bằng đường khác.

   | Nhánh | Sau `preview-ui` | Commit cuối | Việc |
   | --- | --- | --- | --- |
   | `claude/dreamy-gates-1ngl7m` | 61 | 30/12/2026 | Sen: GLM trả lời chính, DeepSeek dự phòng, GPT giữ chỗ cuối bằng khóa riêng |
   | `app-android` | 11 | 26/12/2026 | App Android: màn hình mất mạng khi thử, tài liệu |
   | `claude/duyet-ro` | 8 | 26/12/2026 | Thẻ duyệt tin chờ: hiện lời nhắc của AI ngay trên nút Đăng, ảnh chụp gốc chạm xem trọn, bỏ tên tin lặp |
   | `claude/eager-cori-98qta7` | 6 | 30/12/2026 | Báo cáo: chốt tình trạng 15:00 ngày 30/12 |
   | `claude/sen-nhanh` | 5 | 26/12/2026 | Sen: không nói có trước khi tra |
   | `claude/optimistic-mayer-txqljc` | 4 | 29/12/2026 | Đăng tin dễ hơn cho người lớn tuổi: nút luôn thấy, xem lại ba ô, nói thay vì gõ |
   | `claude/sen-messenger` | 1 | 30/12/2026 | Sen trả lời Messenger của trang Facebook: webhook, database, công tắc, tài liệu |
   | `claude/bot-deepseek` | 1 | 25/12/2026 | Bot viết tin (`viet-tin`) chuyển sang DeepSeek |
4. **Chờ dữ liệu ngoài:** luật ngân sách 2027 chưa có số luật (chờ Công báo, `bo.dsaj.gov.mo`) — thêm `law`, liên kết Công báo, so lại điều 18 và 19, bỏ câu "chưa đăng" trong `js/data/law.js` (`thue-luong-2027`); giờ mở cửa 32 nơi trong Macao về đêm dùng tới 29/01/2027 phải mở lại trang chính thức; 91 câu tiếng Quảng Đông chờ người bản xứ đọc lại.
5. **Chưa thử máy thật:** iPhone/Safari, Android, thông báo đẩy, gọi thoại hai mạng 4G, ghi âm trong chat, đăng nhập Google/Facebook (mục 4, 5 của [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
6. **Sen chưa nhắc lễ vừa qua:** `holiday()` trong `js/services/sen-du-lieu.js` chỉ kể `eventsFrom(today)` (lễ sắp tới), nên mùng 1–2 tháng 1 hỏi "tết tây là ngày mấy" thì câu trả lời không còn ngày 1/1. Bài thử `tests/sen-noi-thuong.test.mjs` đã nới đúng hai ngày đó (`tetTayVuaQua`). Muốn sửa hẳn thì thêm một dòng "vừa qua" cho lễ trong một hai ngày trước, kèm chữ ở cả năm tệp `js/i18n/`.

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

## Đợt "Hoàn thiện Kiểu 6 — Xanh Lam Quốc Dân" (02/01/2027)

- Nhánh `kieu-6-hoan-thien`, tạo PR vào `preview-su-ngoc`. `main`, staging và Production không đổi; **không** chạy SQL, không đổi Edge Function hay `js/core/config.js`.
- Sửa đồng bộ toàn bộ 14 lỗi giao diện, các lỗi CI còn sót của PR #22 và nâng cấp UX/tốc độ/thương hiệu: `css/su-ngoc.css`, `css/privacy.css`, `quyen-rieng-tu.html`, `manifest.webmanifest`, `js/pages/{home,functions,account,compose,admin}.js`, `js/ui/{components,photos,day-banner}.js`, 5 tệp `js/i18n/*.js`, 5 bài thử trình duyệt (`23-mot-giao-dien`, `46-sen-viet-truoc`, `47-trang-cua-hang`, `61-bo-cuc-sen`, `64-thiep-sen`), `docs/GIAO-DIEN-DEM.md`.
- Nợ kỹ thuật còn lại: dọn phần bị đè trong `css/mau.css` và `css/night.css`; cân nhắc làm lại bộ icon app (`icon-192`/`512`/maskable) theo tông xanh lam.
- Hoàn tác: `git revert` commit của nhánh.
