# Gọi thoại

Khung chat → nút điện thoại. Chỉ gọi được cho người đã chấp nhận trò chuyện. Database chưa có phần này thì nút gọi và mục cài đặt tự ẩn.

## Cách hoạt động

- Tiếng nói đi thẳng giữa hai máy bằng WebRTC khi mạng cho phép, luôn mã hóa. Không ghi âm. Database chỉ giữ trạng thái cuộc gọi và chuyển lời mời kết nối; hai thứ này chứa địa chỉ mạng của hai máy và bị xóa khi cuộc gọi kết thúc.
- Vì nối thẳng, hai máy biết địa chỉ mạng (IP) của nhau.
- Máy chủ STUN của Cloudflare (`ICE_SERVERS` trong `js/core/config.js`) cho mỗi máy biết địa chỉ mạng của chính nó. Không cần tài khoản, không chuyển tiếng nói.
- Máy chủ trung chuyển (TURN) dùng khi hai mạng không cho nối thẳng: 4G của một số nhà mạng, VPN, Wi-Fi công ty. Ứng dụng xin mã dùng tạm ở Edge Function `turn`; hàm chưa có, chưa đặt khóa hoặc bị lỗi thì vẫn gọi, chỉ nối thẳng. Nối thẳng được thì trình duyệt luôn chọn nối thẳng. Tiếng nói vẫn mã hóa giữa hai máy, máy trung chuyển không nghe được.
- Lời mời kết nối chỉ gửi một lần. Máy chờ tìm được địa chỉ ngoài Internet (hoặc máy trung chuyển) rồi mới gửi, lâu nhất 5 giây (`isReadyToSend`, `js/core/call.js`).
- Nút Loa ngoài: Chrome, Cốc Cốc, Samsung Internet và trình duyệt trong Facebook trên Android không cho trang web chọn loa, nhưng đường tiếng đi theo micro được chọn. Nút này chọn micro "Speakerphone", "Headset earpiece" hoặc tai nghe (tên do Chromium đặt, xem `CommunicationDeviceSelector.java`). Lúc bắt đầu gọi, Android và iPhone đều tự mở loa ngoài nếu không có tai nghe. iPhone và Firefox không cho đổi: bấm vào thì ứng dụng nói rõ. Máy tính không có nút này.
- Không nối được thì màn hình ghi mã lỗi, ví dụ `HS-H`: trước dấu gạch là máy này, sau là máy kia. H có địa chỉ trong mạng nhà, S có địa chỉ ngoài Internet, R có máy trung chuyển, 0 không có gì.
- Reo tối đa 45 giây. Không nối được trong 20 giây (10 giây nếu trình duyệt báo hết đường) thì báo lý do ở cả hai máy, có nút Gọi lại. Rớt mạng quá 15 giây thì kết thúc.
- Mỗi cuộc gọi để lại một dòng trong khung chat, `media_kind = 'call'`, `media_seconds` là thời lượng, 0 là chưa ai nghe.
- Cài đặt → Nhận cuộc gọi thoại: tắt thì không ai gọi được.
- Giới hạn: 30 cuộc mỗi giờ; 5 cuộc không ai nghe cho cùng một người trong 10 phút. Bị chặn thì không gọi được, đang gọi mà chặn thì dừng ngay.

## Giới hạn của website

- Người nhận phải đang mở trang mới có chuông. Tắt trang thì chỉ có một thông báo, và chỉ khi máy đó đã bật thông báo. iPhone phải thêm trang vào Màn hình chính trước.
- Trình duyệt chỉ cho phát chuông sau khi người dùng đã chạm vào trang.
- Tắt màn hình hoặc chuyển ứng dụng có thể làm mất tiếng, nhất là trên iPhone.
- Máy chủ trung chuyển chỉ chạy khi đã đặt khóa (mục dưới). Chưa đặt thì hai máy ở mạng chặn nối thẳng không gọi được.

## Bật máy chủ trung chuyển

Cloudflare Realtime TURN miễn phí 1.000 GB đầu mỗi tháng, sau đó 0,05 USD mỗi GB (tra ngày 25/12/2026). Cloudflare không nói rõ có phải thêm thẻ thanh toán hay không.

1. Đăng nhập dash.cloudflare.com → Realtime → TURN Server → tạo một khóa. Chép Key ID và Secret; Secret chỉ hiện một lần.
2. Supabase, dự án CHỢ MACAO → Edge Functions → Secrets: thêm `TURN_KEY_ID` và `TURN_KEY_API_TOKEN`. Không gửi hai giá trị này qua chat, không ghi vào mã nguồn.
3. Hàm `supabase/functions/turn` đã cài trên CHỢ MACAO ngày 25/12/2026, staging chưa có. Cài lại thì giữ `verify_jwt = false` (hàm tự kiểm tra phiên đăng nhập). Không cần đổi database.
4. Kiểm tra: gọi giữa hai máy dùng 4G khác nhau hoặc một máy bật VPN.

Giới hạn trong hàm: 20 lần xin mã mỗi người mỗi giờ, 1.000 lần mỗi ngày cho cả chợ, mã sống 4 giờ. Muốn tắt: xóa một trong hai bí mật, ứng dụng quay về nối thẳng.

## Tệp

| Tệp | Việc |
|---|---|
| `js/ui/call.js`, `css/call.css` | Màn hình cuộc gọi, chuông, kết nối |
| `js/core/call.js` | Khi nào đủ đường để gửi lời mời, đường tiếng nào là loa ngoài |
| `js/services/calls.js` | Lệnh gửi tới database, xin mã máy chủ trung chuyển |
| `supabase/functions/turn` | Cấp mã dùng tạm của máy chủ trung chuyển |
| `tests/goi-thoai.test.mjs`, `tests/trinh-duyet/kich-ban/22-goi-thoai.mjs` | Kiểm thử, gồm gọi thật giữa hai trang |
| `supabase/migrations/20261224040000_v17_calls.sql` | Bảng `private.calls`, `private.call_off`, cột `messages.call_id`, bảy hàm. Đã áp dụng vào CHỢ MACAO và staging ngày 24/12/2026 |
| `supabase/rollback/20261224040000_v17_calls.sql` | Hoàn tác; xóa lịch sử cuộc gọi |
| `supabase/tests/99f_calls_test.sql` | Kiểm thử quyền, chạy bằng `bash supabase/tests/run_local.sh` |
| `supabase/functions/push`, `sw.js` | Thông báo cuộc gọi đến và cuộc gọi nhỡ |
