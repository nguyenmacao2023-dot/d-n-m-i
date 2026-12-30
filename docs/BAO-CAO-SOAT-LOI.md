# Soát lỗi và nâng cấp, 29–30/12/2026

Soát trên bản `main` 3e6bfa2. Bộ thử sẵn có đều đạt trước khi soát (440 logic, 519 trình duyệt, quyền database), nên các lỗi dưới đây nằm ngoài những gì bộ thử từng chạm tới. **Đã lên web thật** tối 29/12 (giờ Macao): `main` ở commit `a107489`, bốn hàm AI đã deploy lại. Riêng `soat_loi_1230.sql` **chưa áp dụng**.

## Đã sửa

### Quanh đây ("Đi theo mình"), liên quan riêng tư
- Tắt quyền định vị giữa chừng mà máy vẫn báo lại điểm cũ như đang đứng đó.
- Máy chỉ cho vị trí gần đúng (lệch vài cây số) vẫn đưa điểm đó lên bản đồ.
- Đổi "ai được thấy" trong lúc đang tìm vị trí thì vẫn gửi theo lựa chọn cũ.
- Bấm "+1 giờ" lúc đang tạm ẩn gần nhà thì máy vẫn tự tắt theo giờ cũ.
- Chỉ đường tới người đang đi làm bản đồ giật về khung cũ.

### Trang cửa hàng
- Bản đồ "tất cả các nhóm" ghi mọi chủ trọ đã xác minh là hết chỗ.
- Còn đang nổi qua nửa đêm vẫn mời bấm nổi, mất lượt của ngày mới.
- Lưu lại đúng dòng "hôm nay" không làm mới giờ, một lúc sau là mất.
- Chọn "Dịch vụ tại nhà" rồi đổi nghề khác thì địa chỉ vẫn bị giấu và bị xóa khi lưu.

### Đăng tin, giá, tìm kiếm
- "Đăng bản sao" mở ra biểu mẫu trống khi máy còn nháp rỗng.
- Khi không có AI, giá viết tắt bị đọc sai: "3k5" thành 3000, "3tr5" thành 3 triệu.
- Mở hai tab cùng một nháp thì tin đăng sau đè mất tin trước.
- Hết phiên đăng nhập lúc sửa tin đã ẩn thì báo "tin đã bị xóa".
- Tìm kiếm đã lưu "mọi khu" bị thu hẹp về khu đang chọn.
- Số liệu cửa hàng không đếm lượt bấm sao chép số và liên hệ từ trang tin phòng.

### Các bé AI (cần deploy lại hàm mới có tác dụng)
- Bước soát lại xóa cảnh báo lừa đảo và có thể đổi tin đáng ngờ thành "đăng được".
- GPT treo hoặc hết hạn khóa thì không chuyển sang model dự phòng được.
- Mèo phóng viên tự đăng bài có số điện thoại, link hay Telegram lấy từ tin người dùng.
- Gọi AI hỏng thì cả lô tin không bao giờ được kiểm lại.
- Sen gửi khoảng cách từ chỗ người dùng đứng cho AI.
- Số điện thoại viết cách quãng lọt qua bước che trước khi gửi AI.
- Câu trả lời của Sen bị đứt giữa chừng vẫn hiện như đã xong.
- Trần số tin AI viết mỗi ngày đặt lại được bằng cách xóa tin. Giờ mỗi người 10 tin, chủ chợ không tính, tổng 50.

Deploy lại: `viet-tin`, `viet-giup`, `van-phong`, `sen`.

### Tính năng mới
- **Tem dán cửa có mã QR.** Nút "Tem dán cửa" ở trang cửa hàng (quán đã xác minh, chủ quán hoặc chủ chợ) và ở trang địa điểm trên bản đồ (người thêm hoặc chủ chợ). Mã QR ghi địa chỉ web hiện tại, nên chốt tên miền trước khi in nhiều. Chưa thử trên máy in thật.

### Chat, cuộc gọi, bài viết, quản trị
- Mạng chậm: một tin nhắn đầu tiên tính thành hai, ô nhập biến mất.
- Chặn nhau lúc đang hỏi quyền micro thì micro vẫn mở.
- Bấm "Nhắn tin" hoặc "Đồng ý" rồi rời trang thì bị kéo ngược vào chat.
- Cuộc gọi đã từ chối lúc mất mạng reo lại.
- Hết phiên đăng nhập lúc bình luận, sửa bài, xóa bài, xóa tin rao thì không được mời đăng nhập.
- Sửa bài đã bị xóa, hoặc xóa bài/bình luận mà mất câu trả lời, thì báo sai.
- Chữ gõ trong lúc bình luận đang gửi bị xóa mất.
- Thêm nút "Bỏ lời hẹn" cho quản trị viên (chạy được sau khi áp `soat_loi_1230.sql`).

### Công cụ
- "Macao về đêm" ghi sai giờ đóng cửa khi quán nghỉ trưa hoặc mở qua nửa đêm.
- Sen đổi tiền đọc "500k" tiền Việt thành 500.000 MOP, đọc "2tr5", "3k5" thành 5.
- Tin chờ duyệt: đầu tháng 1 không nhận ra ngày "28/12" đã qua.
- Máy tính lương ghi "thiếu 0 MOP" khi thiếu vài xu.

### Giao diện trên điện thoại
- Hàng liên lạc trong Tin nhắn vỡ hình.
- Nút "Chỉ đường" tiếng Anh tràn màn 360px.
- Nút Đăng nổi và mèo Sen che nút Lưu trên các biểu mẫu; nút viết ở trang Đăng tin bị khuất.
- Tên phòng ở Văn phòng chữ trắng trên nền nhạt, không đọc được.
- Tiếng Anh ghi "1 rooms"; quán không có phòng mở ra trang trống; vài chỗ tràn ở màn 320px.

### Mạng yếu và máy yếu
- Rơi mất một tệp lúc mở app thì khung chờ đứng mãi, giờ có nút tải lại.
- Rò bộ nhớ: mỗi lần vào ra trang Chợ giữ lại cả trang cũ.
- Đo trang chủ lần đầu (khách): khoảng 112 yêu cầu, 790 KB. App chưa mở được khi không có mạng.

## Đã viết, chưa áp dụng: `supabase/proposals/soat_loi_1230.sql`
1. Tách tin không còn được tính lại số lần trả lời và không vượt trần hàng chờ.
2. Ảnh của tin được chủ chợ bàn giao bị xóa cùng tin hoặc tài khoản.
3. Mã băm người xem cửa hàng không giữ quá 2 ngày (đúng như trang quyền riêng tư).
4. Tin nhắn "Quanh đây" được AI kiểm lại nếu lần gọi trước hỏng.
5. Quản trị viên bỏ được lời xin ghé xác minh.
6. **Ảnh địa điểm đã duyệt** (đang có trên web thật): người gửi xóa tệp rồi tải ảnh khác đúng tên đó, ảnh đã duyệt đổi thành ảnh khác.

Áp dụng: chạy ở staging trước, theo thứ tự
1. `select to_regclass('private.handed_images'), to_regclass('private.near_trash'), to_regclass('private.store_hits');` không cột nào được rỗng.
2. Chạy `soat_loi_1230.sql`.
3. Deploy lại ngay hàm `van-phong` (`verify_jwt` tắt).
4. Kiểm `cron.job` có `v17-store-hits` và `v17-near-sweep`.
5. Xóa thử một tin được bàn giao, ảnh phải biến mất sau vài phút.
6. Đạt thì làm lại ở Production.

Hoàn tác: `soat_loi_1230_rollback.sql`.

## Đợt soát thứ ba (tối 29/12), đã sửa trên nhánh, CHƯA lên web thật
- **Tài khoản:** phiên hỏng hay giờ máy sai từng làm app báo "đã xóa tài khoản" khi chưa xóa. Đổi tài khoản ở tab khác thì biểu mẫu cũ xóa hay sửa nhầm người mới. "Xóa dữ liệu trên máy" để nguyên chia sẻ vị trí và không đăng xuất thật.
- **Hàm `account`:** đứt mạng lúc khôi phục làm mất mã khôi phục (cần deploy lại).
- **Số điện thoại đọc bằng chữ** giờ bị che trước khi gửi cho AI (chữ không dấu và "mươi": xem đợt 30/12 bên dưới).
- **Mạng chập chờn:** xóa bài, xóa tài khoản không còn để sót ảnh, bản nháp; trang tải hỏng trên Safari có đường tải lại (mới mô phỏng, chưa thử máy thật).
- **AI viết tin** dùng Claude tự dừng ở 130 giây.
- **Tiếng Trung, tiếng Anh:** tỷ giá "3.180đ" đọc thành số lẻ; vài câu lệch nghĩa.
- **Dịch tin nhắn** hết lượt thì nói phải đợi.
- **Đăng nhanh gửi lại** tạo tin trùng: bản sửa viết sẵn ở `supabase/proposals/quick_posts_resend.sql`, chưa áp dụng.

Để lên web: gộp vào `main`, deploy lại `viet-tin`, `van-phong`, `account`.

## Nhánh `preview-ui`: soát chỉ đọc, chưa sửa (nhánh của phiên khác)
Không thấy lỗ XSS hay vượt quyền ở phần video và Sen. Nên sửa trước khi đưa lên:
1. `anh_noi.sql`: ảnh đã duyệt tráo được (như lỗi 6 ở trên).
2. `video.sql`, `js/services/video.js`: mỗi lần thử lại giữ thêm 20 MB; năm lần hỏng là bị khóa 3 giờ, vài tài khoản làm đầy kho được.
3. `api/giong`: ai cũng làm máy chủ nạp mô hình được, không cần đăng nhập, không giới hạn.
4. Xóa tài khoản, bài, tin không xóa video.
5. `link_limit.sql`: đường dẫn viết hoa hoặc có `?` lọt qua giới hạn liên kết.
6. `video.sql`: mức video mỗi ngày bị đặt lại sau 3 giờ.

## Đã đưa lên ngày 29/12
- **Web:** `main` đi từ `3e6bfa2` lên `a107489`, Vercel báo `READY`.
- **Hàm AI:** `sen` v11, `viet-tin` v9, `viet-giup` v7, `van-phong` v4, ghim commit `a107489`, giữ nguyên `verify_jwt`. Cả bốn khởi động được; chưa thử một lượt gọi AI thật.
- **Quay lại nếu cần:** web thì chọn bản triển khai trước trên Vercel; hàm thì deploy lại với commit cũ `78575ae74f66c49e127f9cd1ba4454772c967568`.

`preview-ui` đang được phiên khác sửa tiếp và chưa có các bản sửa này. Trước khi đưa `preview-ui` lên, phải gộp `main` vào nó (sẽ xung đột ở `config.js`, `post-view.js`, `vn-map.js`, `sen-du-lieu.js`, `shop.js`, `run_local.sh`, `ban-do.test.mjs`, `sen-nhanh.test.mjs`) rồi chạy lại bộ thử.

## Việc chủ chợ tự quyết
- **Quản trị viên xóa tài khoản:** ảnh của tin đã chuyển cho người khác (nằm trong thư mục quản trị viên) mất theo.
- **Tiếng Trung phồn thể:** app mới có giản thể, nhiều người Macao đọc phồn thể.
- **Trang quyền riêng tư và tên thành viên:** khách chưa đăng nhập đọc được tên hiển thị và vai trò của mọi thành viên, kể cả hồ sơ riêng tư (view `public_authors`). Tên đăng nhập bằng Google/Facebook thường là tên thật.
- **Tem dán cửa:** nơi trên bản đồ không phải quán cũng in dòng "Quán đã có mặt…".
- **Số liệu pháp lý:** từ 1/1/2027 bài thuế lương trong app thành số liệu năm cũ, chưa có bản 2027. Giờ mở cửa các quán đêm sẽ ngừng hiện sau 30 ngày kể từ 25/12 nếu không kiểm lại.
- **Huy hiệu xác minh:** đổi địa chỉ, ghim, số điện thoại hay nghề vẫn giữ dấu ✔; chỉ đổi tên mới mất.
- **Tỷ giá** đang viết số kiểu Anh (`4,770,000`) trong khi phần còn lại viết kiểu Việt (`3.180đ`).

## Các bé AI: che số và chờ AI (30/12), đã sửa trên nhánh, CHƯA lên web thật
- **Số điện thoại gõ không dấu hoặc đọc theo chục** ("khong chin mot hai…", "sáu mươi sáu năm mươi lăm…", "linh ba") giờ được che (`js/core/che-so.js`). Bảng ví dụ nên che và không được che nằm trong `tests/che-so.test.mjs`.
- **Mọi đường gửi chữ người dùng cho AI đều che số ở máy chủ:** `sen` (trước đây không che), `viet-giup` (trước đây chỉ web che), `van-phong` (thêm câu hỏi của chủ chợ), `dich` (số được cất thành `[#1]` rồi đặt lại vào bản dịch). Web cũng che trước khi gửi cho Sen.
- **`viet-tin` (Đăng nhanh) cố ý không che:** AI phải đọc số điện thoại trong bài và trong ảnh chụp để điền ô liên hệ; trang Quyền riêng tư đã nói rõ.
- **Trang duyệt chờ AI 145 giây:** hàm `viet-tin` giờ tính giờ từ lúc nhận yêu cầu (trước chỉ tính từ lúc gọi AI), viết và soát xong trong 120 giây, mọi lượt hỏi database có hạn. Chỉ lấy đúng tin được hỏi thay vì cả danh sách chờ kèm ảnh.
- **Mở tin mà máy chủ đang viết ngầm:** trang duyệt báo "Sen đang viết tin này", không trả tiền viết lần hai.
- **Nhờ viết lại mà AI hỏng:** trước hiện lại bản cũ như thể đã viết lại; giờ nói rõ.
- **Người gửi:** tin gửi đã lâu mà AI chưa viết thì ghi "Đang chờ duyệt", không ghi "Sen đang viết giúp bạn…" mãi.

Để có tác dụng: deploy lại `viet-tin`, `viet-giup`, `van-phong`, `sen`, `dich`. Web mới chạy được với hàm cũ và ngược lại.

Che số còn sót: đọc theo trăm ("chín trăm mười hai"), "chục"; tiếng Anh, chữ Hán ("六六五五…"); chữ O thay số 0, số toàn chiều rộng (６６５５); số ngắt qua hai dòng hoặc chen chữ khác vào giữa; số không dấu chỉ có 7 chữ số; dưới bốn chữ số đọc bằng chữ lẫn với số ("66 nam nam 1407"); số nằm trong ảnh.

## Còn lại, chưa làm
- Gửi lại "đăng nhanh" sau khi mất câu trả lời tạo hai tin chờ (cần đổi database).
- Trên iPhone, tải lại một phần lỗi có thể không ăn; chưa có máy để thử.
- Chưa thử bản sửa nào trên điện thoại thật; mọi kiểm thử chạy với máy chủ giả.

## Bộ thử tự chạy
`.github/workflows/kiem-thu.yml` chạy cả ba bộ thử mỗi lần đẩy mã; sau khi vào `main` thì thêm mỗi ngày 09:00 giờ Macao. Nó chạy trên GitHub nên không phụ thuộc Claude. Bài hỏng cả hai lần chạy thì GitHub gửi thư; bài chỉ hỏng lần đầu được ghi là "chập chờn" trong trang của lượt chạy. Nó không tự sửa.
