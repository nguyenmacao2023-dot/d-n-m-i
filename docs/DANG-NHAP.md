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

### Quên mật khẩu

Lúc đăng ký, người dùng nhận một **mã khôi phục** hiện một lần. Database chỉ giữ dấu băm của mã. Dùng mã để đặt mật khẩu mới thì mã cũ hết hiệu lực, máy khác bị đăng xuất và có mã mới. Mất cả mật khẩu lẫn mã thì chỉ người quản lý dự án Supabase mới giúp được, sau khi tự xác minh chủ tài khoản.

## Google và Facebook

Nút, chuyển hướng và phần quay về đã viết xong. **Chưa hoạt động cho đến khi bạn làm các bước dưới và đăng nhập thử thật.** Khi chưa bật, nút ghi "Chưa hoạt động" và không giả vờ đăng nhập.

| Nhà cung cấp | Trạng thái kiểm tra ngày 22/12/2026 |
|---|---|
| Google | **Chờ cấu hình**: chưa bật trong Supabase, chưa có Client ID/Secret |
| Facebook | **Chờ cấu hình**: chưa bật trong Supabase, chưa có App ID/Secret |
| Địa chỉ quay về | **Chưa đúng**: Site URL đang là `http://localhost:3000`, địa chỉ Preview chưa có trong Redirect URLs |

Mã nguồn mới chỉ được thử với một nhà cung cấp giả trên máy thử: quay về đúng tin đang xem, giữ phiên khi tải lại, đăng xuất, không ghi đè tên đã sửa. Việc đó không chứng minh Google hay Facebook thật đã chạy.

**Chung (làm trước).** Supabase → CHỢ MACAO → Authentication → URL Configuration:

- Site URL: `https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app`
- Redirect URLs: thêm `https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app/**`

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

**Trùng tài khoản.** Ứng dụng không tự gộp tài khoản. Supabase chỉ nối Google và Facebook vào cùng một tài khoản khi hai bên trả về cùng một email đã xác minh. Tài khoản mở bằng tên đăng nhập không có email thật nên luôn là tài khoản riêng.

**Thử sau khi cấu hình** (làm với từng nhà cung cấp):

1. Mở một tin khi chưa đăng nhập → Chat với người bán → Đăng nhập → Google/Facebook. Phải quay về đúng tin đó.
2. Tải lại trang: vẫn đăng nhập.
3. Tài khoản → sửa tên → đăng xuất → đăng nhập lại: tên đã sửa còn nguyên.
4. Bấm Hủy ở trang Google/Facebook: quay về và báo "Bạn đã hủy đăng nhập".

## Vai trò

| Vai trò | Làm được |
|---|---|
| `user` Thành viên | Đăng tin, viết bài, bình luận, báo cáo, sửa nội dung của mình |
| `merchant` Thương gia | Thêm quyền mở cửa hàng (database đã cho phép, màn hình tạo cửa hàng chưa có) |
| `admin` Quản trị viên | Thêm trang Quản trị: xử lý báo cáo, ẩn/hiện nội dung, tìm thành viên, đổi vai trò |

- Vai trò nằm ở `public.user_roles`. Không ai ghi thẳng được qua API; chỉ hàm `set_user_role` ghi, và hàm này tự kiểm tra người gọi là quản trị viên.
- Quản trị viên không tự đổi vai trò của mình. Mỗi lần đổi được ghi vào `private.role_log`.
- Database kiểm tra quyền ở từng lệnh. Sửa dữ liệu trên máy để hiện nút quản trị cũng không đọc hay làm được gì.
- Quản trị viên đầu tiên được thêm trong Supabase Dashboard.

## Triển khai

Đã áp dụng vào CHỢ MACAO ngày 22/12/2026. Chỉ làm lại khi dựng dự án mới.

1. `supabase/migrations/20261222200000_v17_accounts.sql`
2. Edge Function `account` (`supabase/functions/account/index.ts`), tắt "Verify JWT" vì người đăng ký chưa có phiên; hàm tự kiểm tra từng việc. Không cần thêm biến môi trường.
