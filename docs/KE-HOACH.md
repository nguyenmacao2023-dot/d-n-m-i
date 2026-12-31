# Kế hoạch và bàn giao

## Giai đoạn 0: kết quả kiểm tra

- Bản cũ là một file `app.js` với dữ liệu viết cứng; tin đăng mất khi tải lại, ba nút lọc ở trang chủ không có tác dụng.
- Nội dung người dùng nhập được chèn thẳng vào HTML (lỗ hổng XSS).
- Banner đã có sẵn chữ nhưng trang lại chồng thêm một lớp chữ khác.
- `supabase/schema.sql` chưa được kết nối. Lịch sử git có khóa Supabase loại publishable (được phép công khai), không thấy khóa bí mật.
- Quyết định: giữ HTML/CSS/JS thuần, chia module, viết lại giao diện, giữ banner.

## Giai đoạn 1: đã có

Trang chủ, danh mục (16), khám phá, chi tiết tin, cửa hàng, liên hệ, tài khoản, giới thiệu, đăng tin, thông báo. Tìm kiếm không dấu, lọc, sắp xếp, tải thêm, yêu thích, theo dõi, khu vực và giờ mở cửa theo giờ Macao đều hoạt động trên dữ liệu mẫu.

### Giả định

- Chưa có ảnh tham chiếu V17 đầy đủ, chỉ có banner. Bố cục và màu theo đặc tả bằng chữ, chưa đo được độ giống 95%.
- Font Be Vietnam Pro và Baloo 2, logo túi hàng và icon là lựa chọn gần đúng.
- Số `+853 0000 xxxx`, cửa hàng, giá, lượt thích là dữ liệu mẫu. Liên kết mạng xã hội mẫu chỉ mở trang chủ của dịch vụ.
- Ảnh chưa có đúng nội dung thì hiện khung thay thế (bún thịt nướng, cơm tấm, gỏi cuốn, xôi, chuyển nhà).

### Checklist kiểm thử (Chromium)

- [x] Không tràn ngang ở 320, 360, 390, 430, 820, 1280 px trên 19 đường dẫn
- [x] Yêu thích giữ nguyên sau khi tải lại; khách bấm thì được mời đăng nhập
- [x] Lọc loại món, giá, tìm không dấu, tải thêm, kết quả rỗng
- [x] Chuyển ảnh, theo dõi, sao chép, liên kết gọi điện
- [x] Kênh liên hệ không khai báo thì không hiện
- [x] Form báo lỗi theo trường; mã HTML trong tin đăng không chạy
- [x] Quay lại giữ vị trí cuộn; đường dẫn sai có trang báo lỗi
- [ ] So sánh với ảnh tham chiếu gốc
- [ ] Điện thoại Android thật, Safari
- [ ] Nền bản đồ OpenStreetMap (khung và ghim đã tải, ảnh nền bản đồ chưa kiểm tra được)

## Tinh chỉnh UI 01 (nhánh `preview-ui`)

- Bàn phím mở: ẩn thanh điều hướng, cuộn ô đang nhập vào tầm nhìn (`js/ui/keyboard.js`). Mới kiểm tra bằng cách thu nhỏ khung nhìn, chưa thử bàn phím thật.
- Trạng thái tin và cửa hàng tách riêng: "Còn món · Cửa hàng đã đóng cửa". Thiếu dữ liệu thì không hiện.
- Lọc "Còn hàng" bỏ qua danh mục không có khái niệm còn/hết (tin tức, rao vặt).
- Khám phá và danh mục: nút Bộ lọc có chữ, ba lọc nhanh luôn thấy đủ, thêm ô sắp xếp ở trang danh mục.
- Trang chủ: banner và ô danh mục gọn hơn, thấy đủ 16 danh mục ở 360 x 800.

## Khám phá cộng đồng (nhánh `preview-ui`)

- Khám phá là dòng tin: bài cộng đồng xen tin rao vặt, bốn tab Dành cho bạn, Mới nhất, Cộng đồng, Mua bán. Danh sách tin và bộ lọc cũ nằm ở tab Mua bán.
- Tin rao vặt trong dòng tin đọc thẳng từ tin đăng, không có bản sao giá hay trạng thái. Thích tin chính là Yêu thích.
- Bài viết (chữ, tối đa 4 ảnh), sửa, xóa, thích, bình luận hai tầng, theo dõi người, hồ sơ công khai/riêng tư, thông báo đã đọc, báo cáo.
- **Tất cả vẫn là demo:** lưu trong trình duyệt, người khác không thấy, báo cáo chưa tới quản trị viên, thông báo thích/bình luận/theo dõi là dữ liệu mẫu.
- Migration, RLS và Storage đã viết và thử trên Postgres tạm, **chờ duyệt**: [SUPABASE-CONG-DONG.md](SUPABASE-CONG-DONG.md).
- Chưa thử: điện thoại thật, Safari, bàn phím thật, Supabase thật.

## WOW Pass: bảng tin (nhánh `preview-ui`)

- **Hình dáng thay cho nhãn:** bài cộng đồng nằm thẳng trên nền, chữ là chính; câu hỏi hiện chữ lớn kèm câu trả lời đầu tiên; chỉ tin rao vặt mới có khung thẻ, ảnh lớn và giá.
- **Nhịp "Dành cho bạn":** hai bài cộng đồng khác dạng, rồi một tin khác danh mục với tin trước. Tin đứng một mình thì lớn, nhiều tin liền nhau thì gom hai cột (`feedList` trong `js/ui/social.js`).
- **Mua bán:** lưới hai cột, danh mục vuốt ngang. Sắp xếp nằm trong Bộ lọc.
- **Dấu ấn Macao:** sóng gạch lát quảng trường Senado (`assets/brand/song-senado.svg`), giờ Macao và Việt Nam, khu "Macao lúc này".
- "Macao lúc này" chỉ hiện số đếm được từ dữ liệu: câu hỏi ít câu trả lời nhất, cửa hàng đang mở theo giờ Macao, tin trong khu vực đã chọn.
- Trên mỗi bài chỉ còn Thích, Bình luận, Chia sẻ. Báo cáo, sao chép, theo dõi cửa hàng nằm trong nút "…". Trang chi tiết tin có thêm lối hỏi công khai và báo cáo.
- Thanh dưới thấp hơn, nút Đăng tin nằm gọn bên trong nên không che nội dung.
- Còn thiếu: ảnh đời sống Macao thật và ảnh cho các tin đang ghi "Chưa có ảnh".

## Đa ngôn ngữ và tỷ giá (nhánh `preview-ui`)

- Ba ngôn ngữ vi, zh-CN, en. Bộ chọn ở đầu trang chủ, Menu, Cài đặt và màn hình giới thiệu. Đổi ngôn ngữ thì tải lại trang để không còn sót chữ cũ.
- Thẻ tỷ giá MOP, HKD, CNY, USD → VND trên trang chủ, ô quy đổi một chiều sang VND, giờ cập nhật của nguồn, nút làm mới.
- Nguồn: ExchangeRate-API, điểm truy cập mở, không cần khóa. Nguồn cập nhật **mỗi ngày một lần**, nên không làm mới mỗi 60 giây và không ghi LIVE. Cứ 60 giây ứng dụng tự xem đã tới giờ cập nhật chưa, chỉ gọi mạng khi tới giờ.
- Đã gọi API thật ngày 22/12/2026: có đủ 5 loại tiền; bản dữ liệu 08:02 giờ Macao, 1 MOP = 3,231.66 VND. So với một nguồn độc lập cùng ngày lệch 0,15–0,24%.
- Gói miễn phí không cam kết duy trì lâu dài. Muốn cập nhật nhanh hơn thì cần gói trả phí có khóa, gọi qua serverless function với biến môi trường.
- Kiểm thử (Chromium): lỗi mạng, phản hồi sai, bị giới hạn lượt gọi, dữ liệu cũ, mất mạng, đang tải, quy đổi hai chiều cả 4 loại tiền, ba ngôn ngữ ở bề ngang 320px. Chưa thử trên điện thoại thật và Safari.
- Bản dịch tiếng Trung và tiếng Anh chưa được người bản ngữ đọc lại.

## Nối Supabase thật (nhánh `preview-ui`)

- Đăng ký, đăng nhập bằng tên đăng nhập, mã khôi phục, đổi mật khẩu, sửa tên và giới thiệu. Xem [DANG-NHAP.md](DANG-NHAP.md).
- Vai trò thành viên, thương gia, quản trị viên. Trang quản trị: báo cáo, ẩn nội dung, thành viên.
- Google và Facebook: đã đăng nhập thật trên Preview, đang giới hạn cho người thử. Xem [DANG-NHAP.md](DANG-NHAP.md).
- Đăng tin với tối đa 6 ảnh, sửa, đổi còn/hết, đánh dấu đã bán, tạm ẩn, đăng lại, xóa.
- Bài viết, bình luận, thích, theo dõi, thông báo và báo cáo đều lưu trong database, nhiều người cùng thấy.
- Số điện thoại người đăng chỉ hiện với người đã đăng nhập.
- Bản nháp tin và bài giữ trên máy (trừ ảnh), xóa khi đăng xong hoặc đăng xuất.
- Đã chạy thử trên CHỢ MACAO với hai tài khoản tạm rồi xóa hết. Luồng email mới thử trên máy chủ đăng nhập tạm, chưa thử thư thật.
- Chưa thử: điện thoại thật, Safari.

## Gia cố (22/12/2026)

File `supabase/migrations/20261222230000_v17_hardening.sql`, đã áp dụng vào CHỢ MACAO, không xóa dữ liệu.

- Mức tối đa mỗi người mỗi giờ: 20 tin, 20 bài, 100 bình luận, 20 báo cáo, 120 lượt theo dõi, 600 lượt thích, xem 60 số điện thoại, tải 200 ảnh. Mỗi người giữ tối đa 600 ảnh, mỗi ảnh tối đa 2 MB.
- Đổi mật khẩu phải nhập mật khẩu hiện tại, trừ khi vừa bấm liên kết đặt lại trong email.
- Đọc dòng tin nhanh hơn: với 8.000 bài, từ khoảng 877 ms còn 14 ms (đo trên máy thử).
- `vercel.json` chỉ thêm tiêu đề bảo mật, trong đó có chặn trang khác nhúng ứng dụng vào khung.
- Quét bằng axe-core 27 trang, trước và sau khi đăng nhập, ba ngôn ngữ; không còn tràn ngang ở 320, 768 và 1280 px.

## Cửa hàng (22/12/2026)

File `supabase/migrations/20261222235000_v17_stores.sql`, đã áp dụng vào CHỢ MACAO, không xóa dữ liệu.

- Thương gia và quản trị viên vào **Tài khoản → Cửa hàng của tôi** để mở, sửa, xóa. Mỗi tài khoản tối đa 3 cửa hàng. Quản trị viên cấp vai trò ở **Quản trị → Thành viên**.
- Thông tin: tên, loại, khu vực, địa chỉ, vị trí bản đồ, giới thiệu, ảnh đại diện, ảnh bìa, giờ mở cửa từng ngày, điện thoại và các kênh liên hệ. Thông tin liên hệ của cửa hàng là công khai, form có ghi rõ.
- Form đăng tin có thêm ô **Đăng dưới tên**. Tin của cửa hàng dùng số liên hệ của cửa hàng.
- Xóa cửa hàng thì tin vẫn còn và về tên cá nhân. Đổi tên thì mất dấu xác minh.
- Ai cũng báo cáo được cửa hàng; quản trị viên ẩn hoặc hiện lại, tin của cửa hàng ẩn hiện theo.

## Xin làm thương gia (22/12/2026)

File `supabase/migrations/20261222236000_v17_merchant_requests.sql`, đã áp dụng vào CHỢ MACAO, không xóa dữ liệu.

- Thành viên vào **Tài khoản → Xin làm thương gia**, ghi tên cửa hàng và bán gì. Mỗi người một đơn, tối đa 5 lần gửi mỗi ngày, rút được khi đang chờ.
- Quản trị viên được báo trong mục Thông báo, đọc và trả lời ở **Quản trị → Đơn xin**. Không duyệt thì ghi được lý do. Người gửi được báo kết quả và gửi lại được.
- Chỉ người gửi và quản trị viên đọc được đơn. Duyệt đơn đi qua `set_user_role` nên có ghi nhật ký.

## Xóa tài khoản và chính sách quyền riêng tư (23/12/2026)

Không đổi cấu trúc database. Edge Function `account` có thêm thao tác `delete`, đã đưa lên CHỢ MACAO.

- **Tài khoản → Cài đặt tài khoản → Xóa tài khoản** (`#/xoa-tai-khoan`). Phải nhập lại mật khẩu; tài khoản Google/Facebook phải vừa đăng nhập trong 10 phút.
- Xóa ảnh trước, rồi xóa tài khoản; các bảng khác tự xóa theo. Kho ảnh lỗi thì dừng, tài khoản còn nguyên để thử lại.
- Quản trị viên duy nhất không tự xóa được.
- Cuộc trò chuyện mất ở cả hai phía. Báo cáo về người đó vẫn còn nhưng nội dung thì không, nên hãy xử lý báo cáo lừa đảo sớm.
- `quyen-rieng-tu.html` là trang tĩnh ba ngôn ngữ, đọc được khi không có JavaScript. Đổi cách dùng dữ liệu trong ứng dụng thì phải sửa trang này theo.
- `supabase/tests/90_delete_account_test.sql` tự dò mọi bảng, kể cả bảng thêm sau này, xem còn dấu vết của người đã xóa không.

## Ảnh đại diện (23/12/2026)

File `supabase/migrations/20261223000000_v17_avatars.sql`, đã áp dụng vào CHỢ MACAO, không xóa dữ liệu.

- **Tài khoản → bấm vào ảnh** (hoặc Cài đặt tài khoản → Sửa hồ sơ) để chọn, đổi, gỡ. Ảnh cắt vuông ở giữa, thu còn 320 px, xóa thông tin vị trí.
- Hiện cạnh bài viết, bình luận, tin đăng, hộp thư, danh sách theo dõi, hồ sơ. Chưa có ảnh hoặc ảnh hỏng thì hiện chữ cái đầu tên.
- Hồ sơ riêng tư: người khác không thấy ảnh. Database quyết định việc này trong `public_authors`.
- Ảnh nằm trong bucket `listing-images`, thư mục của từng người, nên xóa tài khoản là mất ảnh. Database không nhận đường dẫn ngoài thư mục đó.
- Quản trị viên mở hồ sơ của người khác, bấm **Gỡ ảnh đại diện**. Ảnh không còn hiện trong ứng dụng, nhưng tệp vẫn nằm trong kho tới khi người đó xóa tài khoản.
- Ảnh từ Google/Facebook không tự lấy về.

## Ảnh trong chat (23/12/2026)

File `supabase/migrations/20261223010000_v17_chat_images.sql`, đã áp dụng vào CHỢ MACAO, không xóa dữ liệu. Edge Function `account` đã cập nhật để dọn cả ảnh chat.

- Nút ảnh cạnh ô nhập tin, tối đa 5 ảnh mỗi lần. Mỗi ảnh là một tin, chữ đi cùng ảnh cuối. Ảnh thu còn 1280 px và mất thông tin vị trí.
- Mất mạng thì ảnh chưa gửi được giữ lại trên máy (nếu bộ nhớ trình duyệt còn chỗ), gửi lại không bị lặp. Bấm **Bỏ** thì tệp đã lỡ tải lên cũng được dọn.
- Kho `chat-images` là riêng tư. Chỉ hai người trong cuộc trò chuyện mở được ảnh. Đường dẫn ảnh có hạn 6 giờ.
- Ảnh đã gửi thì người gửi không xóa hay tráo được, để còn làm bằng chứng.
- Quản trị viên chỉ thấy ảnh khi có báo cáo đang mở và đã bấm xem (có ghi nhật ký): báo cáo một tin thì thấy đúng tin đó, báo cáo cuộc trò chuyện thì thấy tối đa 20 tin trước lúc báo cáo.
- Giới hạn 60 ảnh mỗi giờ, 1000 ảnh mỗi người.
- Xóa tài khoản thì ảnh của cả hai phía trong các cuộc trò chuyện của người đó bị xóa. Ai đang giữ đường dẫn cũ còn mở được thêm khoảng một phút, do bộ nhớ đệm của Supabase.

## Thông báo đẩy (23/12/2026)

File `supabase/migrations/20261223020000_v17_push.sql` và Edge Function `push`, đã đưa lên CHỢ MACAO, không xóa dữ liệu. Có bật thêm phần mở rộng `pg_net` có sẵn của Supabase. Không dùng dịch vụ trả phí.

- Bật ở **Cài đặt → Thông báo trên máy này**, hoặc thẻ mời ở mục Thông báo và Tin nhắn. Bật riêng từng máy, tối đa 10 máy mỗi người. Bật rồi thì có nút **Gửi thử một thông báo**.
- Có đẩy: tin nhắn, bình luận, trả lời, theo dõi, tin mới của nơi đang theo dõi, đơn xin làm thương gia và kết quả, tin sắp hết hạn, cửa hàng được xác minh. Lượt thích chỉ hiện trong ứng dụng.
- Đường đi: database báo cho hàm `push` (chỉ gửi mã, không gửi nội dung) → hàm đọc nội dung, mã hóa riêng cho từng máy → dịch vụ của trình duyệt → `sw.js` hiện thông báo.
- Đang mở đúng cuộc trò chuyện thì không hiện thêm. Đọc rồi thì thông báo tự đóng. Tin liền nhau trong một phút chỉ rung một lần.
- Đăng xuất, đổi người, xóa dữ liệu trên máy hoặc xóa tài khoản thì máy đó ngừng nhận, kể cả khi mất mạng.
- Khóa ký do hàm `push` tự tạo ở lần chạy đầu và lưu trong `private.app_secret` (`push_vapid`). Đừng xóa dòng đó, vì mọi người sẽ phải bật lại thông báo.
- iPhone, iPad: phải thêm ứng dụng vào Màn hình chính bằng Safari rồi mới bật được. Vì vậy có thêm `manifest.webmanifest` và các biểu tượng PNG; Android cũng cài được như ứng dụng.
- Thêm loại thông báo mới thì thêm chữ vào `WORDS` trong hàm `push`, nếu không loại đó sẽ không được đẩy.
- Nội dung tin nhắn mặc định không hiện trên thông báo; `sw.js` thay bằng "Bạn có tin nhắn mới" trước khi hiện. Người dùng bật lại trong Cài đặt, riêng từng máy. Đổi câu chung của tin nhắn trong `WORDS` thì đổi cả `PLAIN` trong `sw.js` (có kiểm thử đối chiếu).
- Khi lên Production: đổi `CONTACT` trong `supabase/functions/push/index.ts`. Người dùng phải bật lại ở địa chỉ mới, vì trình duyệt cấp quyền theo từng địa chỉ.
- Chưa kiểm chứng: thông báo hiện trên điện thoại thật. Trên dự án thật mới xác nhận tới máy chủ của Google; Apple, Mozilla và Microsoft chưa thử.

## Tin đăng tự hết hạn (23/12/2026)

File `supabase/migrations/20261223030000_v17_expiry.sql`, đã đưa lên CHỢ MACAO, không xóa dữ liệu. Có bật thêm phần mở rộng `pg_cron` có sẵn của Supabase, không mất phí.

- Tin cá nhân hiện 60 ngày. Tin của cửa hàng và mục Tin tức & Luật không hết hạn.
- Mỗi ngày lúc 10:07 giờ Macao, database chuyển tin quá hạn sang trạng thái `archived` và báo cho chủ tin; tin còn 5 ngày thì nhắc trước một lần. Cả hai có đẩy ra điện thoại nếu đã bật.
- Tin hết hạn không bị xóa: chỉ chủ tin thấy, bấm **Đăng lại** là hiện thêm 60 ngày và tính như tin mới. **Gia hạn** khi còn hạn thì không làm tin nhảy lên đầu.
- Tin tạm ẩn hoặc đã bán không bị nhắc. Xóa cửa hàng thì tin chuyển về cá nhân và có hạn 60 ngày từ lúc đó.
- Đổi số ngày: sửa `60 days` trong `private.stamp_listing` và `public.renew_listing`, rồi sửa chữ "60" trong `js/i18n` và `LISTING_DAYS` ở bản xem thử.
- Xem lịch chạy: Supabase → Integrations → Cron → `v17-expire-listings`.

## Báo tin mới cho người theo dõi, huy hiệu xác minh (23/12/2026)

File `supabase/migrations/20261223040000_v17_follow_notices.sql`, đã đưa lên CHỢ MACAO, chỉ thêm, không xóa dữ liệu. Hàm `push` có thêm chữ cho hai loại thông báo mới.

- Tin của cửa hàng báo cho người theo dõi cửa hàng; tin cá nhân báo cho người theo dõi người đó. Bấm vào là mở đúng tin.
- Chỉ báo khi tin lên chợ lần đầu. Sửa, gia hạn, đăng lại không báo thêm.
- Đăng nhiều tin trong một ngày: người chưa đọc chỉ có một lời báo, chuyển sang tin mới nhất, điện thoại không reo thêm.
- Tin bị ẩn, đã bán hoặc hết hạn thì lời báo tự gỡ. Đã chặn nhau thì không báo.
- Quản trị viên mở trang cửa hàng, bấm **Cấp huy hiệu xác minh** sau khi tự kiểm tra chủ, số điện thoại, địa chỉ; gỡ ở cùng chỗ. Quyền được kiểm tra ở máy chủ, chủ cửa hàng không tự cấp được. Đổi tên cửa hàng thì huy hiệu tự mất.

## Trang quán làm sẵn (30/12/2026)

- **Quán của bạn tuần này** (`#/quan-cua-toi/tuan`, cờ `baoCaoQuan`, đã bật): lượt xem, bấm gọi, hỏi đường của 7 ngày và hơn kém 7 ngày trước, đọc từ bảng `store_stats` đã có. Dưới 5 lượt xem thì không hiện con số, chỉ cách có thêm khách. "Sen gợi ý" là chữ soạn sẵn theo luật trong `js/core/bao-cao-quan.js`, không dùng AI.
- **Khách đọc bằng tiếng gì** (cờ `ngonNguKhach`, còn tắt): cần `supabase/proposals/bao_cao_quan.sql` (thêm cột `store_stats.langs` và hàm `log_store_lang`; chỉ con số gộp theo ngày, không ghi ai đã xem).
- **Nhận quán** (`#/nhan-quan/:id`, cờ `nhanQuan`, còn tắt): cần `supabase/proposals/nhan_quan.sql`. Chủ quán gửi số điện thoại của quán, quản trị viên gọi xác nhận rồi duyệt ở Quản trị → Đơn xin. Không tự gắn. Cùng cờ: **tờ mời quán** (`#/to-roi/moi-quan/:id`) để quản trị viên in mang tới quán.
- **Chủ nhật này làm gì** (`#/cuoi-tuan`, cờ `cuoiTuan`, đã bật): gợi ý cho ngày nghỉ, chỉ gom từ dữ liệu sẵn có (lịch sự kiện 7 ngày tới, ngày lễ, nơi trong `js/data/places.js` có ghi giá hoặc là khu ngoài trời, dự báo thời tiết). Không cần database. Luật chọn và xếp ở `js/core/cuoi-tuan.js`, không dùng AI. Phần "Mình đi", đếm người đi trong bản phác thảo chưa làm vì cần database mới.
- **Nơi nói tiếng của bạn** (`#/noi-tieng-ban`, cờ `noiTiengBan`, đã bật): tiếng Việt suy từ bản đồ người Việt (cửa hàng trên chợ, nơi bà con mách), lãnh sự lấy từ `js/data/lanh-su.js`. Web chưa có trường "tiếng nói được" cho nơi nào: phần đó nằm sau cờ `noiTieng` (còn tắt), cần `supabase/proposals/noi_tieng.sql` (chưa chạy ở đâu). Chạy xong và bật cờ thì chủ cửa hàng tick tiếng trong trang sửa cửa hàng, người mách tick lúc mách nơi (quản trị viên duyệt nơi thì tiếng hiện theo). Còn thiếu dữ liệu: thông tin cơ quan lãnh sự Việt Nam phụ trách Macao.
- **Chưa làm: tự gửi báo cáo mỗi sáng thứ Hai.** Cách nối về sau: (1) một hàm `private.store_week_push()` chạy bằng `pg_cron` như `v17-expire-listings` (`cron.schedule('v17-store-week', '0 1 * * 1', ...)`, tức 9 giờ sáng thứ Hai giờ Macao), với mỗi cửa hàng chưa ẩn có từ 5 lượt xem trong 7 ngày thì thêm một dòng thông báo loại mới (ví dụ `store_week`) cho chủ quán; (2) thêm chữ của loại đó vào `WORDS` trong `supabase/functions/push/index.ts` (không có thì không được đẩy) và trong trang Thông báo, bấm vào thì mở `#/quan-cua-toi/tuan?quan=<id>`; (3) quán dưới ngưỡng thì không gửi, để khỏi báo "tuần này 2 người xem". Cần một đề xuất database riêng có bài thử, chưa viết.
- Chưa có thông báo cho người gửi khi yêu cầu nhận quán được duyệt hay bị từ chối: họ mở lại trang nhận quán để xem.

## Lương thật của nghề mình (30/12/2026)

- **Trang** `#/luong-nghe`, cờ `luongNghe`, còn tắt: cần `supabase/proposals/luong_nghe.sql` (bảng `private.luong_nghe` kín hoàn toàn và bốn hàm `luong_bao`, `luong_xoa`, `luong_cua_toi`, `luong_xem`). Chế độ xem thử chạy bằng số mẫu trong `js/data/luong-mau.js`.
- Bà con báo ẩn danh: nghề (9 nghề cố định trong `js/core/luong-nghe.js`), khu vực, lương tháng 3.000–60.000 MOP, bao ăn, bao ở, tăng ca trả đủ, phí môi giới (không bắt buộc). Không hỏi quốc tịch. Không có ô chữ tự do, không có tên người, tên chủ hay tên công ty ở đâu cả.
- Chỉ hiện số gộp, và chỉ khi nhóm có từ 5 bản báo: khoảng 25–75, mức giữa (bỏ 5% hai đầu, làm tròn 100 MOP), khoảng phí môi giới khi đủ 5 người có ghi. Ba tỷ lệ bao ăn, bao ở, tăng ca chỉ hiện khi nhóm có từ 10 bản báo và làm tròn tới 10%. Khu chưa đủ người thì lùi về cả Macao. Tài khoản tạo chưa đủ 24 giờ thì bản báo chưa được tính.
- Chưa chống được: một người lập nhiều tài khoản rồi chờ qua 24 giờ; báo sai nghề hoặc sai lương trong khoảng cho phép; "cần thêm N người" cho biết số bản báo của nhóm dưới 5 (không lộ lương).
- **Việc sau:** gắn "cao hơn / thấp hơn mức chung" lên tin tuyển dụng (cần tin việc làm chọn nghề từ cùng danh sách, và cờ `luongThang` để quy lương về tháng); quản trị viên xem được số bản báo theo nghề để biết nghề nào cần kêu gọi.

## Việc tiếp theo

1. Điền người quản lý và địa chỉ liên hệ vào trang chính sách, đặt trang ở địa chỉ công khai, rồi mở Google và Facebook cho mọi người
2. Kiểm thử trên điện thoại thật và bàn giao
3. **Dời database từ London sang Singapore** (chủ dự án đã quyết định sẽ làm, hoãn ngày 31/12/2026, nhớ nhắc lại)
   - Lý do: người dùng ở Macao, database ở London nên lần mở đầu tiên của mỗi trang phải chờ lâu. Mã đã sửa để các lần mở sau hiện ngay.
   - Vướng: gói miễn phí chỉ cho hai dự án chạy cùng lúc. Cách đang nghiêng về: sao lưu rồi tạm dừng (không xóa) dự án thử, tạo dự án mới ở Singapore, xong thì dừng bản London và bật lại dự án thử. Cách khác: nâng gói Pro.
   - Trước khi làm: chủ dự án đồng ý tạm dừng dự án thử; phiên làm việc khác đang dùng dự án thử phải nghỉ.
   - Các bước: dựng lại cấu trúc theo migrations, chép dữ liệu, tài khoản và ảnh, đưa lên các hàm máy chủ, tạo lại lịch chạy, đổi địa chỉ trong mã, chủ dự án nhập lại khóa bí mật và cài đặt đăng nhập, khóa đăng bài lúc chuyển hẳn, mọi người đăng nhập lại. Giữ bản London để quay về nếu hỏng.

## Giao diện sáng theo hình mẫu

- Nền sáng, xanh lá và trắng. Mọi màu là biến ở đầu `css/base.css`; phần trang chủ nằm trong `css/home.css`.
- Trang chủ: đầu trang, tìm kiếm, banner, tỷ giá, bốn danh mục chính, **Tất cả chức năng**, 12 danh mục còn lại, tin nổi bật, tin mới nhất, cộng đồng, cửa hàng, tin tức, khám phá, mời đăng tin. Khu vực không có dữ liệu thật thì không hiện.
- Thêm ba địa chỉ: `#/danh-muc` (tất cả chức năng), `#/cua-hang` (danh sách cửa hàng), `#/ty-gia`. Các địa chỉ cũ giữ nguyên.
- Thanh dưới: Trang chủ, Khám phá, Đăng tin, Tin nhắn, Cá nhân. Thông báo mở bằng nút chuông ở Trang chủ, Khám phá và Cá nhân.
- Tỷ giá chỉ đổi từ MOP, HKD, CNY, USD sang VND. Nguồn, công thức, bộ nhớ đệm và cảnh báo trong `js/services/rates.js` không đổi.
- Banner là nội dung cố định trong `js/pages/home.js` (`BANNERS`). Muốn đổi mà không sửa mã thì cần một bảng quản lý banner, hiện chưa có.
- Hình Macao là tranh vẽ dạng SVG trong `assets/brand`, không phải ảnh chụp.

### Mở trang nhanh hơn

- `js/core/fresh.js` giữ tối đa 20 trang vừa xem trong bộ nhớ. Quay lại thì hiện ngay rồi tải bản mới. Có thao tác ghi, đổi tài khoản, đổi khu vực hoặc quá 10 phút thì bỏ.
- Chạm vào liên kết là bắt đầu tải (`loadAhead` trong `js/main.js`), không đợi nhấc tay.
- Trang chi tiết tin tải "tin khác của cửa hàng" sau; hồ sơ và cửa hàng gọi hai lượt cùng lúc thay vì lần lượt.
