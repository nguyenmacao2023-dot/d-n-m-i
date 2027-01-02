# Sổ tay triển khai đợt mới (Staging → Preview → Production)

Tài liệu này hướng dẫn thứ tự chạy tay các đề xuất SQL và cài lại Edge Function cho nhánh `preview-ui`. **Cập nhật 02/01/2027:** đã chạy xong 5 tệp SQL mục 1 (`personal_pins`, `groups`, `groups_push`, `saved_searches_smart`, `personal_alerts_push`), `db_optimize.sql` và triển khai lại 4 Edge Functions (`account`, `push`, `viet-tin`, `van-phong`) lên cả **staging** (`orxwmpcytgmdqzpwbwqy`, ghim `e3851ea`) lẫn **Production** (`oblkqkabncxrkmldsckv`, `account` v10, `push` v15, `viet-tin` v12, `van-phong` v7, ghim `470cbd8`), đã bật 4 cờ `LIVE_READY` (`banDoCaNhan`, `banDoDongBo`, `nhom`, `nhacNen`) trên `preview-ui` (chưa gộp `main`). **Riêng `bien_ban_phong.sql` (`bienBanChung: false`) vẫn chưa chạy** do chờ giao diện mức 2.

## 1. Thứ tự chạy SQL trên Staging (trước tiên)

Mở Supabase SQL Editor của dự án **staging** (`orxwmpcytgmdqzpwbwqy`), dán và chạy từng tệp theo đúng thứ tự:

1. **`supabase/proposals/personal_pins.sql`** — bảng ghim cá nhân + bucket riêng tư `personal-pins` + 4 hàm RPC.
2. **`supabase/proposals/groups.sql`** — 7 bảng nhóm tương trợ + 16 hàm RPC.
3. **`supabase/proposals/groups_push.sql`** *(sau `groups.sql`)* — trigger thông báo đẩy xin vào nhóm, duyệt thành viên, nhắc kèo sắp diễn ra trong 2 giờ (tự đăng ký `pg_cron` nếu có).
4. **`supabase/proposals/saved_searches_smart.sql`** *(sau `salary_unit.sql`)* — mở rộng `private.fits_search` hiểu từ đồng nghĩa Việt–Anh–Trung an toàn (`'pho'` ≠ `'phong'`).
5. **`supabase/proposals/personal_alerts_push.sql`** — nhắc hạn giấy tờ và mốc tỷ giá nền (opt-in qua thông báo đẩy, 3 bảng riêng tư + 6 hàm RPC + `rate_alerts_trigger` + `private.rate_alerts_wake`, mã lỗi giới hạn `CB047`, tự đăng ký `pg_cron` `v17-paper-reminders-sweep` và `v17-rate-alerts-check` nếu có).
6. *(Chờ giao diện mức 2 hoàn tất mới chạy)* **`supabase/proposals/bien_ban_phong.sql`** — biên bản nhận phòng chung 2 bên (`bienBanChung`), kèm hàm nội bộ `room_records_of_owner` cho `account` dọn kho ảnh `room-records`.

## 2. Triển khai lại Edge Functions trên Staging

Cài lại đúng 4 hàm sau khi chạy xong SQL:
- **`account`** — dọn thêm thư mục `personal-pins/<user_id>` và `room-records/<record_id>` (qua `room_records_of_owner`) khi xóa tài khoản (tự bỏ qua 404/PGRST202 nếu chưa chạy SQL).
- **`push`** — thông báo đẩy nhóm (`group_join_request`, `group_approved`, `group_meetup_soon`) và nhắc hạn/tỷ giá nền (`paper_due_soon`, `rate_target_hit`) đủ 5 ngôn ngữ.
- **`viet-tin`** — tích hợp chấm điểm rủi ro (`assessListingRisk`) ép `verdict: 'reject'` với tin rủi ro cao.
- **`van-phong`** — lọc trước tin rủi ro cao ở `guard` bằng luật cứng để tiết kiệm lượt AI; thêm việc `rates` lấy tỷ giá `MOP` và gọi `rate_alerts_trigger`.

## 3. Thử nghiệm trên Vercel Preview

Mở `https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app` và kiểm tra:
- **Bản đồ cá nhân (`#/ban-do-cua-toi`):** tạo/sửa/xóa ghim có ảnh trên 2 thiết bị, gộp ghim từ máy, xóa tài khoản thử dọn sạch ảnh.
- **Nhóm tương trợ (`#/nhom`):** tạo nhóm mở & cần duyệt, xin vào nhóm nhận thông báo đẩy `group_join_request`, duyệt xong nhận `group_approved`, tạo kèo trong 2 giờ tới nhận `group_meetup_soon`.
- **Tìm kiếm đã lưu:** lưu tìm kiếm `"waiter"` hoặc `"服務員"` và đăng thử tin `"Tuyển phục vụ ở Taipa"` → chuông reo; kiểm tra `"phở"` không reo với `"Phòng trọ"`.
- **Nhắc hạn giấy tờ & tỷ giá nền:** bật nhắc cho giấy tờ còn 7 ngày / mốc tỷ giá chạm ngưỡng → chạy `private.paper_reminders_sweep()` hoặc `public.rate_alerts_trigger(push_key, ...)` → nhận thông báo đẩy đúng 1 lần.
- **Đăng nhanh / Bảo vệ:** gửi tin thử có `"giữ hộ chiếu"` hoặc `"thu phí hồ sơ"` → bị đánh cờ rủi ro cao ngay.

## 4. Đưa lên Production (`oblkqkabncxrkmldsckv`)

1. Chạy lại đúng thứ tự 5 tệp SQL mục 1 (vẫn giữ `bien_ban_phong.sql` lại cho tới khi xong UI mức 2).
2. Cài lại 4 Edge Function ở mục 2 (ghim đúng commit sắp gộp vào `main`).
3. Chỉ sau khi thử xong mới đổi cờ tương ứng trong `LIVE_READY` (`js/core/config.js`) sang `true`:
   - `banDoCaNhan: true`
   - `banDoDongBo: true`
   - `nhom: true`
   - `nhacNen: true`
   - *(giữ `bienBanChung: false` cho tới khi xong giao diện mức 2 và chạy `bien_ban_phong.sql`)*
4. Đẩy `preview-ui`, kiểm tra CI `Kiểm thử` đạt 4/4 job rồi mới gộp `main`.

## 5. Thứ tự hoàn tác khi có sự cố

Luôn **tắt cờ trong `LIVE_READY` trước**, đẩy bản web đó lên, rồi mới chạy SQL hoàn tác theo thứ tự ngược:
1. `personal_alerts_push_rollback.sql`
2. `saved_searches_smart_rollback.sql`
3. `groups_push_rollback.sql`
4. `groups_rollback.sql`
5. `personal_pins_rollback.sql`
6. *(nếu đã chạy)* `bien_ban_phong_rollback.sql`
