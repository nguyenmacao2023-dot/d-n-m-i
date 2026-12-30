# Chợ Việt Macao V17

Nền tảng cộng đồng và chợ cho người Việt tại Macao. Web mobile-first, viết bằng HTML, CSS và JavaScript thuần (ES modules), không cần bước build.

**Trạng thái: đã nối Supabase (dự án CHỢ MACAO).** Tin đăng, bài viết, bình luận, thích, theo dõi, thông báo và báo cáo là dữ liệu thật. Dữ liệu mẫu chỉ còn ở chế độ "Xem thử", có thanh báo ở đầu mọi trang. Kế hoạch và checklist nằm ở [docs/KE-HOACH.md](docs/KE-HOACH.md). Lần audit và sửa lỗi gần nhất: [docs/HANDOVER.md](docs/HANDOVER.md).

## Chạy thử

```bash
python3 -m http.server 8000
```

Mở `http://localhost:8000`. Mở thẳng file `index.html` sẽ không chạy vì trình duyệt chặn ES modules trên `file://`.

## Triển khai GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → chọn nhánh, thư mục `/ (root)`. Đường dẫn dùng `#/...` nên không cần cấu hình rewrite.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `js/boot.js` | Điểm khởi động: nạp ngôn ngữ rồi mới nạp ứng dụng |
| `js/core` | Router, template tự escape, cấu hình, giờ mở cửa, định dạng, `i18n` (đa ngôn ngữ), `amount` (đọc số tiền) |
| `js/i18n` | Toàn bộ chữ giao diện: `vi` (gốc), `zh-CN`, `en` |
| `js/data/categories.js` | 16 danh mục: tên, icon, thứ tự, trường riêng, bộ lọc |
| `js/data/sample.js`, `social-sample.js`, `demo-user.js` | Dữ liệu mẫu, chỉ dùng ở chế độ Xem thử |
| `js/services/marketplace.js`, `social.js` | Cửa vào của dữ liệu. Giao diện chỉ gọi qua đây; tự chọn `live/` (Supabase) hoặc `demo/` (Xem thử) |
| `js/services/supabase.js`, `session.js` | Nơi duy nhất gọi mạng tới Supabase, và phiên đăng nhập |
| `js/services/rules.js` | Quy tắc kiểm tra tin, bài và các giới hạn, dùng chung cho cả hai chế độ |
| `js/ui`, `js/pages` | Thành phần dùng chung và từng màn hình |
| `css` | `base` (màu, cỡ), `components`, `pages`, `social` (Khám phá), `rates` (tỷ giá), `home` (trang chủ, Tất cả chức năng, thanh dưới), `discover` (Khám phá Macao), `map` ([Bản đồ Macao](docs/BAN-DO.md)), `fonts` |
| `api`, `tools`, `assets/data` | Hàm đọc thời tiết và tin gov.mo, công cụ tạo dữ liệu xe buýt. Xem [docs/KHAM-PHA-MACAO.md](docs/KHAM-PHA-MACAO.md), [docs/LICH-THOI-TIET.md](docs/LICH-THOI-TIET.md) |
| `supabase/schema.sql` | Schema gốc của phần chợ |
| `js/core/mine.js`, `js/core/pay.js`, `js/data/phrases.js` | Tin đã xem, tìm kiếm đã lưu, ghi chú riêng, tính lương, chia tiền phòng, câu tiếng Quảng Đông. Xem [docs/CONG-CU.md](docs/CONG-CU.md) |
| `supabase/migrations` | Phần cộng đồng và tin đăng, chạy sau `schema.sql`. Đã áp dụng vào dự án CHỢ MACAO, xem [docs/SUPABASE-CONG-DONG.md](docs/SUPABASE-CONG-DONG.md) |
| `supabase/functions/account` | Edge Function tạo tài khoản và khôi phục mật khẩu, xem [docs/DANG-NHAP.md](docs/DANG-NHAP.md) |
| `supabase/functions/push`, `sw.js` | Gửi và nhận thông báo đẩy, xem mục Thông báo đẩy trong [docs/KE-HOACH.md](docs/KE-HOACH.md) |
| `supabase/functions/turn` | Edge Function cấp mã dùng tạm cho máy chủ trung chuyển cuộc gọi, xem [docs/GOI-THOAI.md](docs/GOI-THOAI.md) |
| `supabase/rollback` | Bản hoàn tác của phần đề xuất địa điểm và gọi thoại, xem [docs/BAN-DO.md](docs/BAN-DO.md), [docs/GOI-THOAI.md](docs/GOI-THOAI.md) |
| `supabase/proposals` | `audit_fixes.sql`: chặn việc làm tắc gọi thoại, cửa hàng bị ẩn không nhận thêm tin. ĐÃ áp dụng vào CHỢ MACAO và staging ngày 24/12/2026 (`v17_audit_fixes`), không chạy lại. `security_fixes.sql`: đã chạy trên staging và Production ngày 24/12/2026 (`v17_security_fixes`), không chạy lại. `block_scope.sql`: đã chạy trên staging và Production ngày 25/12/2026 (`v17_block_scope`), không chạy lại. `search_words.sql`, `saved_searches.sql`, `room_location.sql`: đã chạy trên staging và Production ngày 25/12/2026 (`v17_search_words`, `v17_saved_searches`, `v17_room_location`), không chạy lại. `merchant_pages.sql`, `near_say_safe.sql`, `no_cu.sql`: đã chạy trên staging và Production ngày 28/12/2026, không chạy lại. `scam_reports.sql`: Kiểm tra lừa đảo (`#/kiem-tra-lua-dao`), CHƯA chạy ở đâu; chạy xong mới bật cờ `luaDao` trong `js/core/config.js`. Xem [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) và [docs/BAO-MAT.md](docs/BAO-MAT.md) |
| `js/pages/noi-ho.js`, `js/data/noi-ho.js` | Nói hộ (`#/phien-dich`): câu của `js/data/phrases.js` xếp theo tình huống, giơ máy cho người đối diện đọc. Không viết câu tiếng Trung mới ở đây; thêm câu thì thêm vào kho sau khi có người bản xứ duyệt |
| `js/pages/lua-dao.js`, `js/core/so-may.js`, `js/services/lua-dao.js` | Kiểm tra lừa đảo: chuẩn hóa số, tra và báo số. Cảnh báo chỉ hiện khi có từ 3 tài khoản khác nhau báo và đã được duyệt |
| `supabase/tests` | Kiểm thử quyền trên Postgres tạm: `bash supabase/tests/run_local.sh` |

Sửa màu: các biến đầu file `css/base.css`. Thêm trường cho danh mục: chỉ sửa `js/data/categories.js`, form đăng tin, bộ lọc và trang chi tiết tự cập nhật.

## Supabase

Địa chỉ và khóa **publishable** nằm ở `js/core/config.js`. Khóa này được phép công khai; quyền đọc và ghi do RLS trong database quyết định. Cài đặt cần làm trong Dashboard: xem [docs/SUPABASE-CONG-DONG.md](docs/SUPABASE-CONG-DONG.md). Đăng nhập, Google/Facebook và vai trò: [docs/DANG-NHAP.md](docs/DANG-NHAP.md). Chat và chế độ khách: [docs/CHAT.md](docs/CHAT.md).

## Đa ngôn ngữ

Mặc định tiếng Việt. Lựa chọn được lưu trên máy (`ctm17:lang`).

- Thêm chữ mới: thêm cùng một khóa vào cả ba file trong `js/i18n`, rồi gọi `t('khoa.ten')`. Thiếu bản dịch thì hiện tiếng Việt.
- Lựa chọn cố định của danh mục (loại phòng, tình trạng…) được **lưu bằng tiếng Việt** và dịch khi hiển thị, qua bảng `terms` ở cuối file `zh-CN.js` và `en.js`.
- Không dịch bài viết, tên người, tên cửa hàng, tên món và nội dung người dùng nhập.

## Tỷ giá

Nguồn: điểm truy cập mở của [ExchangeRate-API](https://www.exchangerate-api.com/docs/free), không cần khóa nên không cần backend. Mã nằm ở `js/services/rates.js`.

- Tỷ giá **tham khảo**, nguồn cập nhật mỗi ngày một lần. Không phải giá mua bán của ngân hàng hay quầy đổi tiền.
- Mỗi máy lưu bản mới nhất và chỉ gọi lại khi nguồn tới giờ cập nhật. Lỗi thì chờ 10 phút, bị giới hạn lượt gọi thì chờ 20 phút.
- Bản mới lệch quá 5% so với bản gần nhất (nới 1% mỗi ngày cách nhau, tối đa 20%) bị tạm giữ và báo cần xác minh. Bản kế tiếp của nguồn vẫn ở mức đó thì chấp nhận.
- Ô nhập tiền, giá khi đăng tin và bộ lọc giá dùng chung một bộ đọc số (`js/core/amount.js`): dấu chấm và phẩy như nhau. Đúng 3 chữ số phía sau là hàng nghìn, 1–2 chữ số là phần lẻ, cách viết không rõ thì báo lỗi và không tính.
- Nguồn yêu cầu giữ dòng liên kết ghi nguồn trên thẻ tỷ giá. Đừng xóa.
- Đổi nguồn: sửa `ENDPOINT`, `parseRates` và `connect-src` trong `index.html`. Nguồn nào cần khóa bí mật thì phải gọi qua serverless function, không đặt khóa trong `js/`.

## Quy ước an toàn

- Mọi thứ trong repo đều công khai: không đưa secret key, `service_role` key hoặc mật khẩu database vào đây.
- Dựng HTML bằng `html` trong `js/core/html.js`. Không dùng `raw()` với dữ liệu người dùng.
- Không có giỏ hàng, thanh toán hay phí giao hàng.
