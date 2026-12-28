# Đăng nhập, vai trò và quản trị

## Tên đăng nhập và mật khẩu

Đăng ký chỉ có ba ô: tên đăng nhập, mật khẩu, nhập lại mật khẩu. Không hỏi email.

Supabase Auth luôn cần một email. Máy chủ tự tạo cho mỗi tài khoản một địa chỉ nội bộ ngẫu nhiên dạng `u<32 ký tự>@account.invalid`. Đuôi `.invalid` không bao giờ nhận được thư, nên **tài khoản này không khôi phục được qua email**.

| Việc | Chạy ở đâu |
|---|---|
| Đăng ký, khôi phục, tạo mã mới | Edge Function `account` (khóa bí mật chỉ nằm trên máy chủ Supabase) |
| Kiểm tra mật khẩu, giữ phiên | Supabase Auth |
| Tên không trùng | Ràng buộc `unique` trong `private.accounts`, API không đọc được bảng này |

- Tên: 3–20 ký tự, chữ không dấu, số, gạch dưới, không phân biệt hoa thường.
- Mật khẩu: từ 8 ký tự, không quá dễ đoán, không chứa tên đăng nhập. Máy chủ kiểm tra lại.
- Tên không tồn tại và sai mật khẩu báo cùng một câu.
- Tài khoản mở bằng email từ trước vẫn đăng nhập bằng email ở cùng ô đó.
- Mở một liên kết đăng nhập gửi qua email thì ứng dụng hỏi trước khi vào tài khoản đó, kể cả khi đang là khách: liên kết có thể do người khác gửi.

### Quên mật khẩu

Lúc đăng ký, người dùng nhận một **mã khôi phục** hiện một lần. Database chỉ giữ dấu băm của mã. Dùng mã để đặt mật khẩu mới thì mã cũ hết hiệu lực, máy khác bị đăng xuất và có mã mới. Mất cả mật khẩu lẫn mã thì chỉ người quản lý dự án Supabase mới giúp được, sau khi tự xác minh chủ tài khoản.

## Đăng nhập nhanh

Một nút, không hỏi gì. Ứng dụng tự sinh tên đăng nhập (`nhanh_…`) và mật khẩu 32 ký tự rồi gọi đúng việc đăng ký của Edge Function `account`, nên không cần đổi database hay máy chủ. Máy chủ đặt tên hiển thị "Thành viên 1234"; người dùng đổi được.

- Khóa cất ở `localStorage` (`ctm17:device-account`). Đăng xuất vẫn giữ để bấm lại là vào đúng tài khoản cũ. Xóa dữ liệu trình duyệt hoặc "Xóa dữ liệu trên máy này" là mất hẳn, không khôi phục được.
- Ai cầm máy đó đều vào được bằng một chạm, kể cả sau khi đăng xuất.
- Safari trên iPhone có thể tự xóa dữ liệu của trang lâu không mở (trừ khi đã thêm vào màn hình chính). Trình duyệt trong Zalo, WeChat, Facebook có kho dữ liệu riêng.
- Tài khoản nhanh dùng chung giới hạn đăng ký: 20 lượt mỗi giờ cho một địa chỉ mạng, 500 cho cả ứng dụng.
- Chặn một người dùng tài khoản nhanh kém chắc hơn, vì họ xóa dữ liệu là tạo được tài khoản khác.

## Google và Facebook

Cả hai đã bật trên CHỢ MACAO và đã có người đăng nhập thật qua trang Preview. Khi một nhà cung cấp bị tắt, nút của nó ghi "Chưa hoạt động" và không giả vờ đăng nhập.

| Mục | Trạng thái ngày 23/12/2026 (giờ Macao) |
|---|---|
| Google | **Đã đăng nhập thật**: chuyển đi, quay về, mở phiên, đăng xuất. Nếu ứng dụng Google còn ở chế độ Testing thì chỉ người trong Test users vào được |
| Facebook | **Đã đăng nhập thật**: chuyển đi, quay về, mở phiên. Ứng dụng Meta còn "Chưa đăng" nên chỉ người có vai trò trong ứng dụng vào được |
| Site URL | Đã cho phép địa chỉ chính thức (nhật ký 21:16 UTC ngày 23/12/2026). Giữ cả địa chỉ Preview trong Redirect URLs |
| Nút Facebook trên web | **Đã mở ngày 28/12/2026 theo yêu cầu chủ dự án.** Trên điện thoại, người dùng có thể phải gõ lại mật khẩu Facebook vì trang web không tự mở được app Facebook. Người ngoài danh sách của ứng dụng Meta chỉ vào được khi ứng dụng Meta đã bấm Đăng (Live) |

Chưa thấy bằng chứng thử thật: đổi tên rồi đăng nhập lại, bấm Hủy, điện thoại. Các việc này mới thử với nhà cung cấp giả hoặc chưa thử.

### Mở cho mọi người

- Google: Google Auth Platform → Audience → Publish app.
- Facebook: thường cần địa chỉ Chính sách quyền riêng tư và cách xóa dữ liệu mở được công khai, rồi bấm Đăng. Ứng dụng đã có cả hai trong `quyen-rieng-tu.html` (chính sách) và `quyen-rieng-tu.html#xoa-du-lieu` (cách xóa dữ liệu). Còn thiếu hai việc: điền tên người quản lý và địa chỉ liên hệ vào mục cuối của trang (cả ba ngôn ngữ), và đặt trang ở địa chỉ ai cũng mở được, vì Preview đang bị khóa bằng đăng nhập Vercel.

### Cách cấu hình (khi dựng dự án mới)

**Chung (làm trước).** Supabase → CHỢ MACAO → Authentication → URL Configuration:

- Site URL: `https://d-n-m-i-tau.vercel.app`
- Redirect URLs: thêm `https://d-n-m-i-tau.vercel.app/**` và `https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app/**`

**Google**

1. [Google Cloud Console](https://console.cloud.google.com/) → tạo dự án → Google Auth Platform: điền tên ứng dụng, chọn External.
2. Clients → Create client → Web application. Authorized redirect URI: `https://oblkqkabncxrkmldsckv.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Sign In / Providers → Google: dán Client ID và Client Secret, bật, lưu.

**Facebook**

1. [Meta for Developers](https://developers.facebook.com/) → tạo ứng dụng có Facebook Login.
2. Facebook Login → Settings → Valid OAuth Redirect URIs: `https://oblkqkabncxrkmldsckv.supabase.co/auth/v1/callback`
3. Bật quyền `email` và `public_profile`. Ứng dụng còn ở chế độ Development thì chỉ người trong danh sách của ứng dụng đăng nhập được.
4. Supabase → Sign In / Providers → Facebook: dán App ID và App Secret, bật, lưu.

Dán khóa bí mật thẳng vào Supabase. Không gửi vào cuộc trò chuyện và không đưa vào GitHub.

Tên từ Google/Facebook chỉ dùng lúc tạo tài khoản. Người dùng đổi tên rồi thì các lần đăng nhập sau không ghi đè.

**Trùng tài khoản.** Ứng dụng không tự gộp tài khoản. Supabase chỉ nối Google, Facebook và tài khoản email cũ vào cùng một tài khoản khi trùng một email đã xác minh. Tài khoản mở bằng tên đăng nhập không có email thật nên luôn là tài khoản riêng.

**Thử sau khi cấu hình** (làm với từng nhà cung cấp):

1. Mở một tin khi chưa đăng nhập → Chat với người bán → Đăng nhập → Google/Facebook. Phải quay về đúng tin đó.
2. Tải lại trang: vẫn đăng nhập.
3. Tài khoản → sửa tên → đăng xuất → đăng nhập lại: tên đã sửa còn nguyên.
4. Bấm Hủy ở trang Google/Facebook: quay về và báo "Bạn đã hủy đăng nhập".

## Vai trò

| Vai trò | Làm được |
|---|---|
| `user` Thành viên | Đăng tin, viết bài, bình luận, báo cáo, sửa nội dung của mình |
| `merchant` Thương gia | Thêm quyền mở cửa hàng ở Tài khoản → Cửa hàng của tôi, tối đa 3 cửa hàng |
| `admin` Quản trị viên | Thêm trang Quản trị: xử lý báo cáo, ẩn/hiện nội dung, duyệt đơn xin làm thương gia, tìm thành viên, đổi vai trò |

- Vai trò nằm ở `public.user_roles`. Không ai ghi thẳng được qua API; chỉ hàm `set_user_role` ghi, và hàm này tự kiểm tra người gọi là quản trị viên.
- Thành viên gửi đơn ở Tài khoản → Xin làm thương gia; quản trị viên duyệt ở Quản trị → Đơn xin.
- Quản trị viên không tự đổi vai trò của mình. Mỗi lần đổi được ghi vào `private.role_log`.
- Database kiểm tra quyền ở từng lệnh. Sửa dữ liệu trên máy để hiện nút quản trị cũng không đọc hay làm được gì.
- Quản trị viên đầu tiên được thêm trong Supabase Dashboard.

## Triển khai

Đã áp dụng vào CHỢ MACAO ngày 22/12/2026. Chỉ làm lại khi dựng dự án mới.

1. `supabase/migrations/20261222200000_v17_accounts.sql`
2. Edge Function `account` (`supabase/functions/account/index.ts`), tắt "Verify JWT" vì người đăng ký chưa có phiên; hàm tự kiểm tra từng việc. Không cần thêm biến môi trường.
