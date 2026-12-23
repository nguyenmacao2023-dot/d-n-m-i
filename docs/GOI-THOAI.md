# Gọi thoại

Khung chat → nút điện thoại. Chỉ gọi được cho người đã chấp nhận trò chuyện. Mới có trên bản Preview; database CHỢ MACAO (Production) chưa có phần này, nên ở đó nút gọi và mục cài đặt tự ẩn.

## Cách hoạt động

- Tiếng nói đi thẳng giữa hai máy bằng WebRTC, luôn mã hóa. Không ghi âm. Database chỉ giữ trạng thái cuộc gọi và chuyển lời mời kết nối; hai thứ này chứa địa chỉ mạng của hai máy và bị xóa khi cuộc gọi kết thúc.
- Vì nối thẳng, hai máy biết địa chỉ mạng (IP) của nhau.
- Máy chủ STUN của Cloudflare (`ICE_SERVERS` trong `js/core/config.js`) cho mỗi máy biết địa chỉ mạng của chính nó. Không cần tài khoản, không chuyển tiếng nói.
- Reo tối đa 45 giây. Không nối được trong 20 giây thì báo và dừng. Rớt mạng quá 15 giây thì kết thúc.
- Mỗi cuộc gọi để lại một dòng trong khung chat, `media_kind = 'call'`, `media_seconds` là thời lượng, 0 là chưa ai nghe.
- Cài đặt → Nhận cuộc gọi thoại: tắt thì không ai gọi được.
- Giới hạn: 30 cuộc mỗi giờ; 5 cuộc không ai nghe cho cùng một người trong 10 phút. Bị chặn thì không gọi được, đang gọi mà chặn thì dừng ngay.

## Giới hạn của website

- Người nhận phải đang mở trang mới có chuông. Tắt trang thì chỉ có một thông báo, và chỉ khi máy đó đã bật thông báo. iPhone phải thêm trang vào Màn hình chính trước.
- Trình duyệt chỉ cho phát chuông sau khi người dùng đã chạm vào trang.
- Tắt màn hình hoặc chuyển ứng dụng có thể làm mất tiếng, nhất là trên iPhone.
- Chưa có máy chủ trung chuyển (TURN): hai máy ở mạng chặn kết nối trực tiếp thì không gọi được. Cloudflare Realtime TURN miễn phí 1.000 GB đầu mỗi tháng, sau đó 0,05 USD mỗi GB (tra ngày 24/12/2026). Cần tài khoản Cloudflare và một Edge Function cấp mã dùng tạm; không đặt khóa trong `js/`.

## Tệp

| Tệp | Việc |
|---|---|
| `js/ui/call.js`, `css/call.css` | Màn hình cuộc gọi, chuông, kết nối |
| `js/services/calls.js` | Lệnh gửi tới database |
| `supabase/proposals/calls.sql` | Bảng `private.calls`, `private.call_off`, cột `messages.call_id`, bảy hàm. Đã áp dụng ở CHỢ MACAO STAGING ngày 24/12/2026 |
| `supabase/proposals/calls_rollback.sql` | Hoàn tác; xóa lịch sử cuộc gọi |
| `supabase/proposals/run_local.sh` | Thử trên Postgres tạm: cài, hoàn tác, chạy mọi kiểm thử |
| `supabase/functions/push`, `sw.js` | Thông báo cuộc gọi đến và cuộc gọi nhỡ |

## Trước khi lên Production

1. Thử bằng hai điện thoại thật, một máy Wi-Fi và một máy 4G/5G; quyết định có cần TURN không.
2. Thêm vào `quyen-rieng-tu.html` phần gọi thoại: micro, địa chỉ mạng, máy chủ STUN.
3. Chủ dự án duyệt riêng: chạy `calls.sql` trên CHỢ MACAO, triển khai lại Edge Function `push`, rồi gộp nhánh. Theo đúng thứ tự này.
