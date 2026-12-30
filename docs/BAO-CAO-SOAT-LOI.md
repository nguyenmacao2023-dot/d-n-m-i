# Soát lỗi và nâng cấp, 29–30/12/2026

Soát trên bản `main` 3e6bfa2. Bộ thử sẵn có đều đạt trước khi soát (440 logic, 519 trình duyệt, quyền database), nên các lỗi dưới đây nằm ngoài những gì bộ thử từng chạm tới. **Đã lên web thật** tối 29/12 (giờ Macao), hai đợt: `main` ở commit `b1d456b`. `soat_loi_1230.sql` đã chạy trên **staging và Production** (29/12).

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

## Sáu lỗi database (đã áp dụng ngày 29/12): `supabase/proposals/soat_loi_1230.sql`
1. Tách tin không còn được tính lại số lần trả lời và không vượt trần hàng chờ.
2. Ảnh của tin được chủ chợ bàn giao bị xóa cùng tin hoặc tài khoản.
3. Mã băm người xem cửa hàng không giữ quá 2 ngày (đúng như trang quyền riêng tư).
4. Tin nhắn "Quanh đây" được AI kiểm lại nếu lần gọi trước hỏng.
5. Quản trị viên bỏ được lời xin ghé xác minh.
6. **Ảnh địa điểm đã duyệt** (đã vá): người gửi xóa tệp rồi tải ảnh khác đúng tên đó, ảnh đã duyệt đổi thành ảnh khác.

Đã chạy ở staging trước, rồi Production; chi tiết ở hai mục dưới.

## Đợt soát thứ ba (tối 29/12), đã lên web thật
- **Tài khoản:** phiên hỏng hay giờ máy sai từng làm app báo "đã xóa tài khoản" khi chưa xóa. Đổi tài khoản ở tab khác thì biểu mẫu cũ xóa hay sửa nhầm người mới. "Xóa dữ liệu trên máy" để nguyên chia sẻ vị trí và không đăng xuất thật.
- **Hàm `account`:** đứt mạng lúc khôi phục làm mất mã khôi phục (cần deploy lại).
- **Số điện thoại đọc bằng chữ** giờ bị che trước khi gửi cho AI (chữ không dấu và "mươi": xem đợt 30/12 bên dưới).
- **Mạng chập chờn:** xóa bài, xóa tài khoản không còn để sót ảnh, bản nháp; trang tải hỏng trên Safari có đường tải lại (mới mô phỏng, chưa thử máy thật).
- **AI viết tin** dùng Claude tự dừng ở 130 giây.
- **Tiếng Trung, tiếng Anh:** tỷ giá "3.180đ" đọc thành số lẻ; vài câu lệch nghĩa.
- **Dịch tin nhắn** hết lượt thì nói phải đợi.
- **Đăng nhanh gửi lại** tạo tin trùng: bản sửa viết sẵn ở `supabase/proposals/quick_posts_resend.sql`, chưa áp dụng.

Đã đưa lên: `viet-tin` v10, `van-phong` v5, `account` v8, ghim commit `b1d456b`; cả ba khởi động được, chưa thử lượt dùng thật. Bản cũ để quay lại: `viet-tin`, `van-phong` ở `a107489`, `account` ở `78575ae74f66c49e127f9cd1ba4454772c967568`.

## `soat_loi_1230.sql` trên staging (29/12)
- Đã áp dụng (`v17_soat_loi_1230`). Cả 10 hàm khớp đúng tệp; trigger, lịch `v17-store-hits` và quy tắc khóa ảnh đều có; `v17-near-sweep` chạy không lỗi.
- Thử trong giao dịch rồi hủy: tải ảnh bình thường được, tải đè tên ảnh địa điểm bị chặn.
- Chưa thử bằng tay trên bản staging của web. Hàm `van-phong` trên staging **chưa** deploy lại, nên lời nhắn "Quanh đây" ở staging sẽ được AI đọc lại tối đa 3 lần (không hại, chỉ tốn lượt).

## `soat_loi_1230.sql` trên Production (29/12)
- Đã áp dụng (`v17_soat_loi_1230`): sáu lỗi database ở trên đã sửa xong trên web thật.
- Cả 10 hàm khớp đúng tệp; hai lịch tự chạy, trigger và quy tắc khóa ảnh đều có. Thử trong giao dịch rồi hủy: tải ảnh bình thường được, tải đè tên ảnh địa điểm bị chặn.
- Nút "Bỏ lời hẹn" của quản trị giờ chạy được.
- Hoàn tác: `supabase/proposals/soat_loi_1230_rollback.sql` (ảnh và dấu băm đã dọn thì không lấy lại).

## Nhánh `preview-ui`: soát chỉ đọc, chưa sửa (nhánh của phiên khác)
Không thấy lỗ XSS hay vượt quyền ở phần video và Sen. Nên sửa trước khi đưa lên:
1. `anh_noi.sql`: ảnh đã duyệt tráo được (như lỗi 6 ở trên).
2. `video.sql`, `js/services/video.js`: mỗi lần thử lại giữ thêm 20 MB; năm lần hỏng là bị khóa 3 giờ, vài tài khoản làm đầy kho được.
3. `api/giong`: ai cũng làm máy chủ nạp mô hình được, không cần đăng nhập, không giới hạn.
4. Xóa tài khoản, bài, tin không xóa video.
5. `link_limit.sql`: đường dẫn viết hoa hoặc có `?` lọt qua giới hạn liên kết.
6. `video.sql`: mức video mỗi ngày bị đặt lại sau 3 giờ.

**Cập nhật:** đã gộp `main` và sửa cả sáu mục trên nhánh gộp (`anh_noi_khoa.sql`, `video_han_muc.sql`, `link_limit_hoa.sql`, hàm `video` và `account`, `api/giong`). Chưa chạy SQL mới, chưa triển khai hàm.

## Đã đưa lên ngày 29/12
- **Web:** `main` đi từ `3e6bfa2` lên `a107489`, Vercel báo `READY`.
- **Hàm AI:** `sen` v11, `viet-tin` v9, `viet-giup` v7, `van-phong` v4, ghim commit `a107489`, giữ nguyên `verify_jwt`. Cả bốn khởi động được; chưa thử một lượt gọi AI thật.
- **Quay lại nếu cần:** web thì chọn bản triển khai trước trên Vercel; hàm thì deploy lại với commit cũ `78575ae74f66c49e127f9cd1ba4454772c967568`.

`preview-ui` đang được phiên khác sửa tiếp và chưa có các bản sửa này. Trước khi đưa `preview-ui` lên, phải gộp `main` vào nó (sẽ xung đột ở `config.js`, `post-view.js`, `vn-map.js`, `sen-du-lieu.js`, `shop.js`, `run_local.sh`, `ban-do.test.mjs`, `sen-nhanh.test.mjs`) rồi chạy lại bộ thử.

## Việc chủ chợ tự quyết
- **Quản trị viên xóa tài khoản:** ảnh của tin đã chuyển cho người khác (nằm trong thư mục quản trị viên) mất theo.
- **Tiếng Trung phồn thể:** app mới có giản thể, nhiều người Macao đọc phồn thể.
- **Trang quyền riêng tư và tên thành viên:** khách chưa đăng nhập đọc được tên hiển thị và vai trò của mọi thành viên, kể cả hồ sơ riêng tư (view `public_authors`). Tên đăng nhập bằng Google/Facebook thường là tên thật.
- **Tem dán cửa:** đã sửa ngày 30/12/2026. Nơi trên bản đồ không thuộc các loại quán (`SHOP_KINDS` trong `js/pages/flyer.js`) hoặc là nơi làm tại nhà thì tem ghi "Nơi này đã có mặt trên…". Danh sách loại nào gọi là "quán" do chủ chợ quyết.
- **Số liệu pháp lý:** bài thuế lương 2027 đã viết ngày 30/12/2026 theo văn bản Hội Lập pháp thông qua, chưa có số luật vì luật chưa đăng Công báo: đăng rồi cần bổ sung. Giờ mở cửa 32 quán đêm đã đối chiếu lại ngày 30/12 và sẽ ngừng hiện sau 29/01/2027 nếu không kiểm lại; 11 quán chưa đối chiếu được.
- **Huy hiệu xác minh:** đổi địa chỉ, ghim, số điện thoại hay nghề vẫn giữ dấu ✔; chỉ đổi tên mới mất.
- **Tỷ giá:** đã sửa ngày 30/12/2026. Thẻ và trang tỷ giá viết số theo ngôn ngữ đang chọn, như giá trên tin: tiếng Việt `4.770.000` và `1.500,5`; tiếng Trung, tiếng Anh `4,770,000` và `1,500.5`. Gõ kiểu nào ô cũng hiểu như trước. Tính lương, Chia tiền phòng, So chỗ gửi tiền và các ô số khi đăng tin vẫn viết `9,000` ở mọi ngôn ngữ; muốn đổi nốt thì phải sửa cả ô nhập (`js/ui/amount-input.js`) và các bài thử đang ghi kiểu số đó.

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

## Staging đã cài ngày 30/12 (giờ Macao)
- SQL: `anh_noi_khoa`, `video_han_muc`, `link_limit_hoa`. Đã thử trong giao dịch rồi hủy: gửi lại video dùng lại chỗ cũ, tải ảnh tin vẫn được.
- Hàm: `account` v8, `video` v3, `sen` v37, `van-phong` v7, ghim commit `6ca5310`. Cả bốn khởi động được, chưa thử một lượt dùng thật.
- Production chưa cài phần nào của mục này.

## Chốt lúc 15:00 ngày 30/12 (giờ Macao)

### Tình trạng
- Web chính: `main` b1d456b. Bộ thử tự động chạy lại sáng 30/12 đạt. Nhật ký hàm Production 24 giờ qua không có lỗi máy chủ.
- Bản xem trước: `preview-ui` 5ed397a, bộ thử đạt. Có thêm nhiều việc về Sen, xe buýt, bản đồ của một phiên Claude khác.
- Staging: `sen` chạy đúng 5ed397a (phiên kia cài). `van-phong` còn ở 6ca5310, thiếu các bài luật mới.
- Staging có 3 lượt `sen` lỗi 502 (quá 30 giây) lúc 21:00 ngày 29/12 ở bản cũ v30. 24 giờ qua không thấy thêm.

### Còn chờ chủ dự án
1. Đưa bản xem trước lên web chính: gộp `preview-ui` vào `main`; chạy `link_limit.sql` và `link_limit_hoa.sql` trên Production; cài hàm `sen`, `account`, `van-phong`. Các công tắc tính năng mới vẫn tắt trên web chính. Xem trên link trước, vì lần này nhiều thay đổi.
2. Soát giao diện cho người lớn tuổi (giả lập, màn 360px), chưa sửa trên bản nào:
   mèo Sen che nút và chữ; nút "Gọi" nhỏ; "Tìm trọ" khác "Phòng trọ" và hai nút "Tất cả"; ô đăng tin viền đứt mờ, "Khu vực" để trống;
   hướng dẫn ghi "Chat với người bán" trong khi nút ghi "Nhắn tin"; chữ "dữ liệu trình duyệt" khó hiểu; nhiều chữ dưới 14px (nên có lựa chọn "Chữ to").
3. Khách chưa đăng nhập bấm "Gọi" phải đăng nhập mới thấy số: giữ hay đổi.
