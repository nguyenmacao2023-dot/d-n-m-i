# Việc chờ chạy SQL (ghi ngày 02/01/2027)

Sổ tay để làm: mỗi dòng một việc, làm xong gạch đi. Bảng gốc (thứ tự, tác động, vì sao) là mục 1 của [KNOWN_ISSUES.md](KNOWN_ISSUES.md); tệp này chỉ ghi cách làm, cờ nào mở ra tính năng gì, bài thử nào canh và lùi bằng gì.

**Đang ở đâu (cập nhật 02/01/2027):** đã chạy xong toàn bộ SQL có sẵn trên bản thử và `thuc_don.sql` lên cả Staging (`orxwmpcytgmdqzpwbwqy`) và Production (`oblkqkabncxrkmldsckv`), cài đủ 14 Edge Functions (gồm `doc-giay`, `viet-thu`, `thuc-don` dùng khóa XAI247 `SEN_GPT_KEY`/`DEEPSEEK_API_KEY` khi chưa có `ANTHROPIC_API_KEY`), và bật `chupHieu`, `vietThu`, `thucDon`, `sauna` trong `LIVE_READY` (`js/core/config.js`). Chi tiết ở [HANDOVER.md](HANDOVER.md). Chỉ còn lại `bienBanChung` (giao diện mức 2 chưa viết), `baoBao` (cần người thật soát lời dặn bão số 8+), secrets Telegram cho `bao-chu`, và khóa TURN cho `turn`.

**Máy làm việc không tự chạy được:**
- Không có `bash`, `docker`, `psql` → `bash supabase/tests/run_local.sh` phải chạy trên máy khác, hoặc để GitHub Actions làm (`.github/workflows/kiem-thu.yml` có sẵn bước đó).
- Kho công khai, không có chuỗi kết nối hay khóa `service_role` → SQL phải dán tay vào Supabase SQL Editor (hoặc `psql` bằng tay).

## Cách làm một việc (lặp lại y nhau cho từng dòng bảng dưới)

1. Mở SQL Editor của dự án **staging**, dán nội dung tệp. Mỗi tệp tự mở `begin; … commit;`; riêng `anonymous_posts.sql` **không** tự bọc, phải bọc `begin; … commit;` bằng tay.
2. Dựng trước thì chạy tệp thử `*_test.sql` cùng tên (cần Postgres: máy có Docker hoặc GitHub Actions), hoặc làm theo câu kiểm ghi ở đầu tệp.
3. Mở bản Preview, thử tay việc ở cột "Thử gì".
4. Chạy lại **đúng tệp đó** trên **Production**.
5. Cài lại Edge Function ở cột "Hàm" (nếu có), ghim đúng commit đang là `main`.
6. Đổi cờ ở cột "Cờ" trong `LIVE_READY` (`js/core/config.js`) thành `true`; trước khi đẩy, rà bài thử canh cờ: `Select-String -Path tests/*.test.mjs -Pattern "hasFeature\\("` (bài nào khẳng định cờ đang `false` thì sửa theo).
7. Đẩy `preview-ui`, xem Preview, rồi gộp `main` (xem [HANDOVER.md](HANDOVER.md) mục "Đưa lên Preview").
8. Ghi vào [HANDOVER.md](HANDOVER.md): ngày chạy, tên migration, mã commit.

**Hỏng thì lùi:** đổi cờ về `false` rồi đẩy mã trước, sau đó chạy tệp hoàn tác. Nhiều tệp thì chạy theo thứ tự ngược ghi ở cột "Hoàn tác".

## Bảng tra: tệp SQL → cờ → hàm → thử gì → lùi

| Việc (tệp trong `supabase/proposals`) | Cờ `LIVE_READY` mở ra | Hàm / khóa phải có | Thử gì trên Preview | Hoàn tác |
| --- | --- | --- | --- | --- |
| `near_say_safe.sql` (**nên chạy trước tiên**, sửa lỗi an ninh của `near_say`) | không có cờ | không | Quanh đây: người khác không làm ẩn được lượt chia sẻ của mình | `near_say_safe_rollback.sql` |
| `no_cu.sql` | không có cờ | triển khai lại `account` (8-5, 8-6) | Đổi mật khẩu xong máy cũ thôi nhận thông báo; tin đã xóa không sống lại | `no_cu_rollback.sql` |
| `quick_posts_resend.sql` | không có cờ | không | Gửi lại Đăng nhanh sau khi mất câu trả lời: chỉ một tin chờ | `quick_posts_resend_rollback.sql` |
| `authors_private.sql` | không có cờ (đổi view `public_authors`) | không | Khách thấy "Thành viên" ở tin của hồ sơ riêng tư (`58-ten-thanh-vien.mjs`) | `authors_private_rollback.sql` |
| `listing_sort_indexes.sql` | không có cờ | không | Không thấy khác; kiểm bằng `explain analyze` ba câu ở đầu tệp | `listing_sort_indexes_rollback.sql` |
| `link_limit_hoa.sql` (sau `link_limit.sql`) | không có cờ | không | Gắn liên kết quá ba lần bằng đường dẫn viết hoa vẫn bị chặn | `link_limit_hoa_rollback.sql` |
| `badge_reset.sql` | `gioDau` | không | Quán đã xác minh đổi số điện thoại/địa chỉ/nghề thì mất dấu ✔ (`57-dau-xac-minh.mjs`) | `badge_reset_rollback.sql` (quán đã mất dấu không tự có lại) |
| `anonymous_posts.sql` rồi `anonymous_posts_kin.sql` | `anDanh` | không | Một bài, một bình luận, một tin ẩn danh thật (`27-an-danh.mjs`, `31-web-chinh.mjs`) | `anonymous_posts_kin_rollback.sql` rồi `anonymous_posts_rollback.sql`; **tắt cờ trước** |
| `salary_unit.sql` | `luongThang` | không | Việc làm: xếp/lọc lương có tính đơn vị (`9-viec-lam.mjs`); sửa dòng kiểm cờ ở `tests/luong-thang.test.mjs` | tắt cờ trước, rồi `salary_unit_rollback.sql` |
| `push_lang_tl.sql` | không có cờ | triển khai lại `push` | Máy tiếng Indonesia/Filipino nhận thông báo đẩy bằng tiếng đó | `push_lang_tl_rollback.sql` |
| `dich_cong.sql` | `dichCong` | cài `dich-cong`, đổi cờ; sửa bài canh cờ `tests/dich-cong.test.mjs` | Tin/bài/bình luận tự dịch, có dòng "Máy dịch · Xem bản gốc" (`63-dich-cong.mjs`) | `dich_cong_rollback.sql` |
| `video.sql` rồi `video_han_muc.sql` | `video` | cài `video` | Gửi video trong tin/bài/chat, hạn mức mỗi ngày (`49-video.mjs`) | `video_han_muc_rollback.sql` rồi `video_rollback.sql` |
| `anh_noi.sql` rồi `anh_noi_khoa.sql` | `anhNoi` | không | Gửi ảnh cho một nơi, quản trị viên duyệt, ảnh đã duyệt không tráo được (`58-anh-ba-con.mjs`) | `anh_noi_khoa_rollback.sql` rồi `anh_noi_rollback.sql` |
| `luong_nghe.sql` | `luongNghe` | không | Báo lương ẩn danh, xem khoảng lương khi đủ 5 người (`65-luong-nghe.mjs`) | `luong_nghe_rollback.sql` |
| `nhan_quan.sql` | `nhanQuan` | không | Chủ quán bấm "Đây là quán của tôi", quản trị viên duyệt (`64-trang-quan.mjs`) | `nhan_quan_rollback.sql` |
| `noi_tieng.sql` | `noiTieng` | không | Chủ cửa hàng tick tiếng nói được; trang `#/noi-tieng-ban` (`65-cuoi-tuan-noi-tieng.mjs`) | `noi_tieng_rollback.sql` |
| `bao_cao_quan.sql` | `ngonNguKhach` | không | Báo cáo tuần hiện "khách đọc bằng tiếng gì" (`64-trang-quan.mjs`) | `bao_cao_quan_rollback.sql` |
| `scam_reports.sql` | `luaDao` | không | Báo số lừa đảo, cảnh báo chỉ hiện khi 3 tài khoản khác nhau (`61-noi-ho-lua-dao.mjs`) | `scam_reports_rollback.sql` |
| `thuc_don.sql` | `thucDon` | cài `thuc-don` + secret `ANTHROPIC_API_KEY` | Chủ quán chụp thực đơn, sửa rồi lưu (`65-thuc-don.mjs`) | `thuc_don_rollback.sql` |
| `sen_wrong.sql` | `saiRoi` | không | Nút "Sen nói sai rồi", mục Sen nói sai trong Quản trị | `sen_wrong_rollback.sql` |
| `voice_limit.sql` | `giong` | `api/giong` đã có trong kho (Vercel tự dựng) | Sen đọc bằng giọng riêng, hết lượt thì về giọng điện thoại (`53-giong-sen.mjs`) | `voice_limit_rollback.sql` |
| `chuong_telegram.sql` (+ `bot_ho_tro.sql`) | không có cờ | secrets Telegram của `bao-chu`, cài lại `bao-chu` | Xem [CHUONG-TELEGRAM.md](CHUONG-TELEGRAM.md), [BOT-HO-TRO.md](BOT-HO-TRO.md) | `bot_ho_tro_rollback.sql`, `chuong_telegram_rollback.sql` |

## Sau khi chạy: sửa mặc định trong bộ giả và bài canh cờ

- `authors_private.sql` xong: đổi `hasPrivateAuthors` trong `tests/trinh-duyet/may-chu-gia.mjs` thành `true`, sửa bài "hồ sơ công khai và riêng tư" (`2-tai-khoan.mjs`), mục ảnh hồ sơ công khai (`95_avatars_test.sql`) và danh sách hàm (`99g_ma_tran_quyen_test.sql`, thêm `guest_sees_author`).
- `badge_reset.sql` xong: đổi `hasBadgeReset` trong `may-chu-gia.mjs` thành `true`.
- `salary_unit.sql` xong: đổi `payMonth` trong `may-chu-gia.mjs` thành `true` và dòng kiểm cờ ở `tests/luong-thang.test.mjs`.
- Cờ nào vừa đổi `true` thì chạy lại bài canh cờ đó (`tests/*.test.mjs` có `hasFeature('...', 'live')`) và bài trình duyệt tương ứng ở cột "Thử gì".

## Không cần SQL, chỉ cần khóa bí mật và cài hàm

| Việc | Cần gì | Cờ | Ghi chú |
| --- | --- | --- | --- |
| Chụp là hiểu (`#/chup-la-hieu`) | cài `doc-giay` + `ANTHROPIC_API_KEY` | `chupHieu` | Không có tệp SQL nào trong `supabase/proposals`; xem [CHUP-LA-HIEU.md](CHUP-LA-HIEU.md) |
| Viết giúp thư (`#/viet-thu`) | cài `viet-thu` + `ANTHROPIC_API_KEY` | `vietThu` | Như trên |
| Gọi thoại qua mạng chặn (4G, VPN) | `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` cho hàm `turn` (đã cài) | không | Xem [GOI-THOAI.md](GOI-THOAI.md) |
| Chuông Telegram + bot hỗ trợ | secrets Telegram cho `bao-chu`; `bot_ho_tro.sql` trên Production rồi cài lại `bao-chu` | không | Bản chính đã có chuông nhưng **chưa đặt secrets** nên chưa reo; bot mới chỉ có trên bản thử |

## Chưa nên chạy

`bien_ban_phong.sql` — cờ `bienBanChung`; tệp tự ghi "giao diện mức 2 chưa viết" (tầng dữ liệu `js/services/bien-ban-chung.js` đã sẵn sàng kèm bản giả lập trên máy, cờ vẫn `false`). Mức 1 (`bienBanPhong`) chạy trên máy người dùng, không cần SQL.

## Đợt mới (đã chạy trên cả Staging lẫn Production ngày 02/01/2027, bật cờ trên `preview-ui`, chưa gộp `main`)

| Việc (tệp trong `supabase/proposals`) | Cờ `LIVE_READY` mở ra | Hàm / khóa phải có | Thử gì trên Preview | Hoàn tác |
| --- | --- | --- | --- | --- |
| `personal_pins.sql` | `banDoCaNhan`, `banDoDongBo` (đồng bộ cloud + bucket `personal-pins`) | `account` (`v10` Prod / `v12` Staging) | Tạo/sửa/xóa ghim có ảnh trên 2 thiết bị, gộp ghim từ máy (`67-ban-do-ca-nhan.mjs`) | `personal_pins_rollback.sql` |
| `groups.sql` | `nhom` | không | Tạo nhóm mở/cần duyệt, duyệt thành viên, bài viết, kèo hẹn, ghim bản đồ nhóm (`68-nhom.mjs`) | `groups_rollback.sql` |
| `groups_push.sql` (sau `groups.sql`) | không có cờ | `push` (`v15` Prod / `v18` Staging); `pg_cron` (`v17-group-meetup-remind`) | Thông báo đẩy khi có đơn xin vào nhóm, được duyệt, và nhắc kèo sắp diễn ra trong 2 giờ | `groups_push_rollback.sql` |
| `saved_searches_smart.sql` (sau `salary_unit.sql`) | không có cờ | không | Tìm kiếm đã lưu `"waiter"` / `"服務員"` khớp `"Tuyển phục vụ"`, `"pho"` không khớp `"Phòng"` | `saved_searches_smart_rollback.sql` |
| `personal_alerts_push.sql` | `nhacNen` | `push` + `van-phong` (`v7` Prod / `v11` Staging); `pg_cron` (`v17-paper-reminders-sweep`, `v17-rate-alerts-check`) | Nhắc giấy tờ sắp tới hạn (30/7/1/0 ngày) và mốc tỷ giá chạm ngưỡng gửi thông báo đẩy đúng 1 lần | `personal_alerts_push_rollback.sql` |
| `db_optimize.sql` | không có cờ | `pg_cron` (`v17-db-housekeeping`) | Sạch 0 `multiple_permissive_policies`, 0 bảng `private.*` thiếu RLS, khóa `rls_auto_enable` | `db_optimize_rollback.sql` |

Thứ tự chi tiết từ Staging → Preview → Production → Hoàn tác: xem [TRIEN-KHAI-DOT-MOI.md](TRIEN-KHAI-DOT-MOI.md).

## Việc còn lại của mã (không phải SQL)

- 8 nhánh `claude/*` chưa gộp vào `preview-ui`: bảng kê ở [HANDOVER.md](HANDOVER.md) mục "Manh mối cho hôm sau".
- Việc cần chủ dự án quyết (đổi lời nhắn, xóa tài khoản, `badge_reset`…): mục "Cần chủ dự án quyết định" của [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
