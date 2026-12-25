# Bàn giao (24/12/2026)

## Đang ở đâu

- Nhánh `preview-ui`, bắt đầu từ `489aefb` (lúc đó `main` cũng ở commit này). Các commit mới nằm nối tiếp, không sửa lịch sử cũ.
- Production: `main` đang ở `2eb55d1` từ ngày 25/12/2026: phần sửa gọi thoại và nút Loa ngoài, gộp trên `3453684` (Đăng nhập nhanh, do phiên làm việc khác đưa lên). Vercel báo dựng xong; các tệp trên web chính giống hệt commit. Quay lại bản ngay trước: chọn bản dựng của `3453684`, không cần đổi database.
- Trước đó `main` ở `158b451`, ngày 25/12/2026: hai đợt lớn (tìm lại tin và công cụ; Cần thuê, nháp khi sửa tin, nhắc hạn giấy tờ…) và phần sửa lỗi bản đồ, xem [FIXES_AND_TESTS.md](FIXES_AND_TESTS.md). Chủ dự án đã duyệt; Vercel báo dựng xong. **Không** gồm Đăng nhanh: phần đó chỉ có trên `preview-ui` và cần `v17_quick_posts` trên database Production. Quay lại bản ngay trước: trong Vercel chọn bản dựng của `2d018ca`. Không cần đổi database khi quay lại, nhưng ở bản cũ các tin Cần thuê đã đăng sẽ hiện lẫn như tin cho thuê.
- Edge Function `push` trên Production: phiên bản 6, ngày 25/12/2026, ghim theo commit `7a831ed` (chỉ đổi tên web trong thông báo thử). Quay lại: triển khai lại với commit `15d5c0a`, giữ `verify_jwt` tắt. Staging chưa cập nhật. Hàm `account` không đổi.
- Edge Function `turn` trên Production: phiên bản 1, ngày 25/12/2026, `verify_jwt` tắt vì hàm tự kiểm tra phiên. Chưa đặt khóa nên trả danh sách rỗng, xem [GOI-THOAI.md](GOI-THOAI.md). Staging chưa có hàm này.
- Đợt lớn thứ ba đang chờ duyệt. Thứ tự: (1) triển khai Edge Function `push` bản mới; (2) chạy `search_words.sql` và `saved_searches.sql` trên staging, thử, rồi trên Production; (3) đưa mã lên `main`, trong đó `vercel.json` chuyển các hàm `api/` sang Hồng Kông; (4) chạy `room_location.sql` sau cùng, khi bản mới đã lên. Bỏ qua (1), (2), (4) thì mã vẫn chạy, chỉ là không có chuông báo tin mới và không tìm được theo nghề, hãng, tuyến.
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
| Lưu một tìm kiếm Tìm trọ, bật chuông (sau khi đã chạy SQL); máy khác đăng tin hợp | Trong vòng 10 phút, từ 8:00 tới 22:50, máy đã bật chuông có thông báo; bấm vào mở đúng tin |
| Mở một tin, bấm "So sánh với tin khác" | Chọn 2 tới 3 tin cùng loại, bảng ghi chỗ khác nhau trước |
| Mở `#/kham-pha`, xem tin cơ quan Macao | Có tin; không có thì hiện liên kết tới trang chính thức |
| Trang Thời tiết | Có cảnh báo thì hiện cảnh báo; không đọc được thì nói là chưa đọc được |

## Khi sửa tiếp

- Không có bước build, lint hay type-check. Trước khi đẩy mã, chạy ba bộ thử trong [KIEM-THU.md](KIEM-THU.md).
- Thêm hoặc bỏ `import` ở đầu tệp trong `js/`: chạy `node tools/tai-truoc.mjs` để cập nhật danh sách tải trước trong `index.html`.
- Chữ giao diện phải có ở cả ba tệp `js/i18n/`.
- Tính năng dùng dữ liệu phải làm ở cả `js/services/live/` và `js/services/demo/`.
