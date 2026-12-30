# Đo độ chậm khi bấm nút (30/12/2026)

Chủ dự án báo: bấm chuyển nút trong app phản hồi chậm 2–3 giây. Tệp này ghi đã đo gì, sửa gì, và phần nào mã không xoá được.

## Vì sao chậm

1. **Database ở London (eu-west-2), người dùng ở Macao.** Mỗi lượt hỏi đi nửa vòng trái đất. Lượt đầu của mỗi địa chỉ còn thêm một lượt "hỏi trước" của trình duyệt (CORS preflight; trình duyệt nhớ theo từng địa chỉ đầy đủ, nên mỗi tin, mỗi bộ lọc là một lượt hỏi trước mới). Kết nối nguội thêm bắt tay TLS.
2. **Bản giữ lại bị xoá oan.** App đã có "giữ bản vừa xem, hiện ngay rồi mới làm mới" (`js/core/fresh.js`), nhưng lượt ghi nào cũng làm mọi bản giữ hết giá trị, và các lệnh *chỉ đọc* gọi bằng POST cũng bị tính là ghi: trang Chợ hỏi "ai quanh đây" (`near_list`) mỗi lần mở, mở cuộc trò chuyện thì đánh dấu đã đọc, mở cửa hàng thì ghi một lượt xem. Kết quả: cứ ghé trang Chợ hay đọc một tin nhắn là mọi tab phải tải lại từ đầu, kèm khung chờ. Đây là nguyên nhân lớn nhất nằm trong mã.
3. **Vài trang hỏi nối đuôi**, lượt sau chờ lượt trước: trang cửa hàng (hỏi cửa hàng xong mới hỏi tin), trang Chợ khi quay lại (tin rao xong mới hỏi các khối cửa hàng, bài cộng đồng, tin tức), hộp thư (ảnh đại diện).
4. **Lần đầu bấm mỗi tab và mỗi tin luôn phải chờ đủ một lượt đi về**, dù dữ liệu của tin đã nằm sẵn trong danh sách vừa xem.
5. Bấm liên kết thường (không phải tab) thì 110 ms đầu màn hình không đổi gì: khung chờ chỉ hiện sau 90 ms.

Mã *không* vẽ chậm: bóp CPU 4 lần, trang nặng nhất (Chợ) vẫn lên trong khoảng 0,1–0,2 giây sau khi có dữ liệu. Thanh tab và thẻ không dùng `backdrop-filter`, không có chuyển cảnh nào dài hơn 0,2 giây trên đường bấm chuyển trang, nên CSS được giữ nguyên.

## Cách đo

Bộ thử trình duyệt (`tests/trinh-duyet`, máy chủ giả), mở bằng địa chỉ web chính, đăng nhập sẵn, đợi app rảnh 4,5 giây rồi bấm lần lượt bằng thao tác chạm. Mỗi lượt gọi máy chủ bị giữ lại 300 ms hoặc 800 ms (`page.route` rồi `route.fallback()`); có và không bóp CPU 4 lần (`Emulation.setCPUThrottlingRate`). Một bộ quan sát trong trang ghi thời điểm, tính từ `pointerdown`:

- **Đổi lần đầu**: lần đầu màn hình khác đi (tab đổi màu, liên kết mờ đi, khung chờ, hoặc nội dung).
- **Nội dung lên**: nội dung thật của trang mới đã trên màn hình (không tính khung chờ).
- **Xong**: lần đổi cuối cùng, kể cả các khối tải sau.

Đơn vị mili giây. "Trước" là mã ở commit gốc của nhánh, "sau" là nhánh này; cùng một kịch bản, cùng máy. Máy đo dùng chung với việc khác nên mỗi số xê dịch vài chục mili giây (bóp CPU thì cả trăm); chỉ nên đọc các khác biệt lớn. Bộ giả không tính lượt hỏi trước (preflight) và bắt tay TLS, nên số thật ngoài đời cao hơn bảng này (xem phần cuối). Tệp kịch bản đo là tệp tạm, không nằm trong kho.

Dòng "khi không còn bản giữ" là lúc vừa có một lượt ghi (đăng, thích, bình luận…): mọi bản giữ hết giá trị, đúng như thiết kế; ba dòng sau nó vì thế cũng tải lại từ đầu.
### Mỗi lượt gọi chậm 300 ms, CPU thường

| Bấm | Đổi lần đầu (trước → sau) | Nội dung lên (trước → sau) | Xong (trước → sau) | Lượt gọi (trước → sau) |
|---|---|---|---|---|
| Chợ → tab Sống ở Macao | 55 → 12 | 92 → 59 | 92 → 59 | 0 → 0 |
| → tab Cộng đồng | 22 → 3 | 351 → 37 | 351 → 37 | 2 → 2 |
| → tab Tin nhắn | 19 → 3 | 665 → 27 | 665 → 27 | 2 → 1 |
| Tin nhắn → mở cuộc trò chuyện | 110 → 16 | 367 → 357 | 681 → 676 | 8 → 8 |
| → tab Tôi | 17 → 4 | 367 → 38 | 367 → 381 | 7 → 6 |
| Tôi → Thông báo | 108 → 15 | 329 → 338 | 329 → 338 | 1 → 1 |
| Tôi → Tin đã đăng | 107 → 17 | 386 → 367 | 386 → 367 | 2 → 2 |
| → tab Chợ | 19 → 3 | 377 → 39 | 730 → 732 | 9 → 11 |
| Chợ → mở một tin | 112 → 18 | 362 → 43 | 684 → 377 | 4 → 4 |
| Chợ → danh mục Việc làm | 110 → 18 | 337 → 341 | 337 → 341 | 1 → 1 |
| Danh mục → mở một tin | 113 → 17 | 350 → 29 | 701 → 343 | 3 → 3 |
| → tab Cộng đồng (lần hai) | 16 → 2 | 350 → 29 | 350 → 29 | 3 → 2 |
| Cộng đồng → mở một bài | 110 → 18 | 343 → 346 | 343 → 346 | 2 → 3 |
| → tab Tin nhắn (lần hai) | 17 → 2 | 336 → 29 | 336 → 29 | 1 → 1 |
| → tab Tôi (lần hai) | 19 → 2 | 351 → 29 | 351 → 29 | 6 → 6 |
| → tab Chợ (lần hai) | 38 → 2 | 38 → 44 | 38 → 44 | 9 → 9 |
| → tab Cộng đồng (lần ba) | 20 → 7 | 352 → 32 | 352 → 32 | 2 → 2 |
| → tab Chợ khi không còn bản giữ | 18 → 4 | 357 → 371 | 686 → 680 | 9 → 9 |
| Sống → Bản đồ | 111 → 17 | 437 → 476 | 568 → 611 | 4 → 4 |
| Chợ → mở một cửa hàng | 112 → 20 | 645 → 348 | 645 → 348 | 3 → 3 |
| → tab Tôi (lần ba) | 18 → 8 | 373 → 372 | 373 → 372 | 6 → 6 |
| Tôi → Thông báo (lần hai) | 110 → 18 | 330 → 334 | 330 → 334 | 1 → 1 |

### Mỗi lượt gọi chậm 300 ms, CPU chậm 4 lần

| Bấm | Đổi lần đầu (trước → sau) | Nội dung lên (trước → sau) | Xong (trước → sau) | Lượt gọi (trước → sau) |
|---|---|---|---|---|
| Chợ → tab Sống ở Macao | 116 → 32 | 175 → 161 | 175 → 161 | 0 → 0 |
| → tab Cộng đồng | 37 → 22 | 432 → 145 | 432 → 145 | 2 → 2 |
| → tab Tin nhắn | 14 → 22 | 746 → 125 | 746 → 125 | 2 → 1 |
| Tin nhắn → mở cuộc trò chuyện | 127 → 18 | 470 → 453 | 789 → 795 | 8 → 8 |
| → tab Tôi | 15 → 8 | 469 → 98 | 469 → 640 | 7 → 6 |
| Tôi → Thông báo | 115 → 16 | 358 → 375 | 358 → 375 | 1 → 1 |
| Tôi → Tin đã đăng | 123 → 29 | 500 → 566 | 500 → 566 | 2 → 2 |
| → tab Chợ | 17 → 13 | 442 → 131 | 785 → 985 | 9 → 11 |
| Chợ → mở một tin | 141 → 35 | 401 → 180 | 737 → 513 | 4 → 4 |
| Chợ → danh mục Việc làm | 137 → 72 | 396 → 468 | 396 → 468 | 1 → 1 |
| Danh mục → mở một tin | 119 → 27 | 377 → 78 | 708 → 437 | 3 → 3 |
| → tab Cộng đồng (lần hai) | 20 → 13 | 351 → 106 | 351 → 106 | 2 → 2 |
| Cộng đồng → mở một bài | 116 → 23 | 393 → 392 | 393 → 392 | 2 → 2 |
| → tab Tin nhắn (lần hai) | 16 → 9 | 351 → 77 | 351 → 77 | 1 → 1 |
| → tab Tôi (lần hai) | 24 → 22 | 444 → 84 | 444 → 84 | 6 → 6 |
| → tab Chợ (lần hai) | 143 → 9 | 143 → 196 | 143 → 196 | 9 → 9 |
| → tab Cộng đồng (lần ba) | 39 → 18 | 402 → 88 | 402 → 88 | 2 → 3 |
| → tab Chợ khi không còn bản giữ | 27 → 13 | 436 → 572 | 859 → 888 | 10 → 9 |
| Sống → Bản đồ | 196 → 45 | 689 → 744 | 1101 → 1288 | 4 → 4 |
| Chợ → mở một cửa hàng | 131 → 29 | 696 → 451 | 696 → 451 | 3 → 3 |
| → tab Tôi (lần ba) | 35 → 27 | 468 → 521 | 468 → 521 | 6 → 6 |
| Tôi → Thông báo (lần hai) | 128 → 23 | 361 → 368 | 361 → 368 | 1 → 1 |

### Mỗi lượt gọi chậm 800 ms, CPU thường

| Bấm | Đổi lần đầu (trước → sau) | Nội dung lên (trước → sau) | Xong (trước → sau) | Lượt gọi (trước → sau) |
|---|---|---|---|---|
| Chợ → tab Sống ở Macao | 26 → 10 | 39 → 61 | 39 → 61 | 0 → 0 |
| → tab Cộng đồng | 17 → 5 | 839 → 36 | 839 → 36 | 2 → 2 |
| → tab Tin nhắn | 20 → 3 | 1648 → 26 | 1648 → 26 | 2 → 1 |
| Tin nhắn → mở cuộc trò chuyện | 108 → 19 | 850 → 849 | 1657 → 1668 | 8 → 8 |
| → tab Tôi | 14 → 3 | 861 → 33 | 861 → 893 | 7 → 6 |
| Tôi → Thông báo | 109 → 16 | 832 → 844 | 832 → 844 | 1 → 1 |
| Tôi → Tin đã đăng | 110 → 18 | 868 → 889 | 868 → 889 | 2 → 2 |
| → tab Chợ | 21 → 4 | 850 → 51 | 1694 → 1745 | 9 → 11 |
| Chợ → mở một tin | 112 → 17 | 850 → 37 | 1669 → 857 | 4 → 4 |
| Chợ → danh mục Việc làm | 109 → 20 | 836 → 844 | 836 → 844 | 1 → 1 |
| Danh mục → mở một tin | 112 → 20 | 842 → 35 | 1658 → 854 | 3 → 3 |
| → tab Cộng đồng (lần hai) | 17 → 3 | 839 → 36 | 839 → 36 | 2 → 2 |
| Cộng đồng → mở một bài | 110 → 16 | 834 → 868 | 834 → 868 | 2 → 2 |
| → tab Tin nhắn (lần hai) | 19 → 3 | 835 → 33 | 835 → 33 | 1 → 2 |
| → tab Tôi (lần hai) | 18 → 3 | 850 → 28 | 850 → 28 | 6 → 6 |
| → tab Chợ (lần hai) | 35 → 4 | 35 → 43 | 35 → 43 | 9 → 9 |
| → tab Cộng đồng (lần ba) | 19 → 5 | 844 → 32 | 844 → 32 | 2 → 2 |
| → tab Chợ khi không còn bản giữ | 21 → 3 | 849 → 889 | 1681 → 1702 | 9 → 9 |
| Sống → Bản đồ | 133 → 22 | 937 → 994 | 1018 → 1102 | 4 → 4 |
| Chợ → mở một cửa hàng | 113 → 17 | 1645 → 846 | 1645 → 846 | 4 → 4 |
| → tab Tôi (lần ba) | 15 → 5 | 837 → 878 | 837 → 878 | 6 → 6 |
| Tôi → Thông báo (lần hai) | 108 → 16 | 830 → 834 | 830 → 834 | 1 → 1 |

### Mỗi lượt gọi chậm 800 ms, CPU chậm 4 lần

| Bấm | Đổi lần đầu (trước → sau) | Nội dung lên (trước → sau) | Xong (trước → sau) | Lượt gọi (trước → sau) |
|---|---|---|---|---|
| Chợ → tab Sống ở Macao | 76 → 37 | 126 → 254 | 126 → 254 | 0 → 0 |
| → tab Cộng đồng | 44 → 13 | 912 → 125 | 912 → 125 | 2 → 2 |
| → tab Tin nhắn | 21 → 7 | 1690 → 72 | 1690 → 72 | 2 → 1 |
| Tin nhắn → mở cuộc trò chuyện | 114 → 26 | 918 → 953 | 1740 → 1800 | 8 → 8 |
| → tab Tôi | 22 → 6 | 1072 → 90 | 1072 → 1024 | 7 → 6 |
| Tôi → Thông báo | 135 → 38 | 913 → 880 | 913 → 880 | 1 → 1 |
| Tôi → Tin đã đăng | 118 → 32 | 979 → 1037 | 979 → 1037 | 2 → 2 |
| → tab Chợ | 25 → 18 | 947 → 123 | 1789 → 2001 | 9 → 11 |
| Chợ → mở một tin | 125 → 41 | 943 → 211 | 1782 → 1058 | 5 → 5 |
| Chợ → danh mục Việc làm | 134 → 36 | 891 → 888 | 891 → 888 | 1 → 1 |
| Danh mục → mở một tin | 131 → 32 | 884 → 121 | 1720 → 979 | 3 → 3 |
| → tab Cộng đồng (lần hai) | 33 → 11 | 933 → 109 | 933 → 109 | 2 → 2 |
| Cộng đồng → mở một bài | 116 → 17 | 872 → 875 | 872 → 875 | 2 → 2 |
| → tab Tin nhắn (lần hai) | 26 → 5 | 916 → 51 | 916 → 51 | 1 → 1 |
| → tab Tôi (lần hai) | 18 → 15 | 947 → 69 | 947 → 69 | 6 → 6 |
| → tab Chợ (lần hai) | 147 → 8 | 147 → 109 | 147 → 109 | 9 → 9 |
| → tab Cộng đồng (lần ba) | 49 → 16 | 907 → 78 | 907 → 78 | 2 → 2 |
| → tab Chợ khi không còn bản giữ | 39 → 10 | 1000 → 1038 | 1896 → 1856 | 9 → 9 |
| Sống → Bản đồ | 148 → 49 | 1329 → 1221 | 1905 → 1771 | 5 → 5 |
| Chợ → mở một cửa hàng | 145 → 38 | 1701 → 945 | 1701 → 945 | 3 → 3 |
| → tab Tôi (lần ba) | 24 → 15 | 957 → 974 | 957 → 974 | 6 → 6 |
| Tôi → Thông báo (lần hai) | 109 → 33 | 855 → 884 | 855 → 884 | 2 → 1 |

## Đã sửa

| Việc | Ở đâu | Lợi đo được (mức 800 ms) |
|---|---|---|
| Lệnh chỉ đọc, và ba lệnh chỉ ghi sổ "đã xem" (`mark_conversation_read`, `log_store_hit`, `save_push_device`), không còn xoá các bản giữ | `js/services/supabase.js` (READS) | Quay lại tab đã xem: 840 → 30 |
| Lúc máy rảnh, hỏi sẵn các tab của thanh dưới và giữ như bản vừa xem; bấm là hiện, rồi mới làm mới. Tắt khi bật tiết kiệm dữ liệu, khi tab ẩn; để nền quá một phút rồi quay lại thì hỏi lại tab nào đã hết hạn (10 phút) | `js/main.js` (readyTabs) | Lần đầu bấm Cộng đồng 839 → 36, Tin nhắn 1648 → 26, Tôi 861 → 33 |
| Tin vừa thấy trong danh sách: bấm là vẽ ngay bằng dữ liệu đó, cùng lúc hỏi bản mới; khác thì vẽ lại, tin đã gỡ thì báo không còn, mất mạng thì giữ bản đó và báo chưa có bản mới, máy chủ lỗi thì hiện trang lỗi như trước | `js/core/fresh.js` (keepRows, takeRow), `js/pages/listing.js` | Mở một tin: 850 → 37, xong 1669 → 857 |
| Trang cửa hàng hỏi tin cùng lúc với cửa hàng (chỉ nhà trọ mới phải hỏi lại) | `js/pages/store.js` | 1645 → 846 |
| Trang Chợ hỏi các khối tải sau ngay từ đầu, cùng lượt với tin rao; bản giữ và bản mới hỏi chung một lượt | `js/pages/home.js` | Khi không còn bản giữ, các khối cửa hàng, cộng đồng, tin tức lên lúc 913 thay vì 1680 (cột "Xong" không đổi vì ô đếm tin và ô Quanh đây vẫn hỏi sau) |
| Bấm tab: mục được tô ngay trong lượt bấm. Bấm liên kết trong trang: liên kết mờ đi ngay trong lúc chờ | `js/main.js`, `css/components.css` | Đổi lần đầu: 110 → dưới 20; bóp CPU 4 lần: dưới 50 |
| Nối sẵn (`preconnect`) tới đúng database của từng địa chỉ ngay khi trang vừa mở; nối lại khi quay về app sau hơn một phút để nền | `js/som.js`, `js/main.js` | Không đo được bằng bộ giả. Ngoài đời bớt được phần bắt tay của lượt hỏi đầu tiên |

Các luật an toàn của bản giữ lại vẫn nguyên: đúng người và đúng khu vực mới hiện, có lượt ghi thật thì bỏ, quá 10 phút thì bỏ, chỉ nằm trong bộ nhớ, không vẽ đè form đang viết. Dữ liệu tốn thêm: mỗi lần mở app khoảng 10 lượt hỏi nhỏ cho ba tab còn lại (người đã đăng nhập), không có gì khi bật tiết kiệm dữ liệu.

Bài thử canh các việc trên: `tests/trinh-duyet/kich-ban/64-bam-la-hien.mjs` và một bài trong `tests/mo-nhanh.test.mjs` (địa chỉ nối sẵn phải khớp `js/core/config.js`).

## Không làm, và vì sao

- **Giữ ấm kết nối bằng lượt gọi định kỳ**: không đo được lợi bằng bộ giả, lại tốn dữ liệu và pin. Thay bằng nối sẵn lúc quay lại app, không gửi dữ liệu gì.
- **Giảm hiệu ứng CSS**: đo không thấy tốn (xem trên).
- **Thêm tệp vào danh sách tải trước**: năm mục của thanh dưới đã có sẵn mã (Chợ, Sống ở Macao, Cộng đồng nạp ngay; Tin nhắn, Tôi nạp lúc rảnh). Trang Bản đồ lần đầu tải thêm 11 tệp, nhưng tệp nằm ở máy chủ Vercel gần người dùng và phần chờ chính vẫn là dữ liệu.
- **Hộp thư hỏi ảnh đại diện nối đuôi, cuộc trò chuyện hỏi số chưa đọc ba lần**: sau khi có bản hỏi sẵn thì không còn chặn màn hình; để nguyên cho gọn.
- **Hỏi sẵn lại các tab sau mỗi lượt ghi**: tốn dữ liệu cho người hay thích, bình luận. Sau một lượt ghi, lần bấm tab kế tiếp vẫn chờ một lượt đi về.
- **Trang bài viết, cuộc trò chuyện, trang có form**: vẫn luôn tải mới như trước (có ô đang viết).

## Còn lại do khoảng cách tới London

Mã chỉ giấu được việc chờ khi dữ liệu **đã từng về máy** (tab hỏi sẵn, trang vừa xem, tin trong danh sách). Còn lại vẫn phải chờ đủ đường đi về:

- Mở lần đầu một danh mục, một bài viết, một cuộc trò chuyện, thông báo, trang người dùng, bản đồ, kết quả tìm kiếm: ít nhất một lượt đi về, thường là hai vì có lượt hỏi trước. Trong bảng, các dòng này trước và sau gần như bằng nhau.
- Mọi thao tác ghi (gửi tin nhắn, đăng, thích, lưu): chờ máy chủ trả lời.
- Sau một lượt ghi, lần bấm tab kế tiếp.
- Lần mở app đầu tiên trong ngày.

Ước lượng, **chưa đo trên mạng thật** (phiên làm việc này không được chạm database): một lượt đi về Macao ↔ London khoảng 0,25–0,4 giây trên mạng di động; có lượt hỏi trước thì gấp đôi; kết nối nguội thêm một nhịp nữa. Tức mỗi trang mở lần đầu vẫn mất khoảng 0,5–1 giây, mạng yếu thì hơn. Phần này chỉ hết khi database ở gần:

1. **Dời database về khu vực gần Macao** (Singapore, Tokyo hoặc Seoul): mỗi lượt còn vài chục mili giây. Đây là cách duy nhất xoá được phần chậm còn lại; là quyết định của chủ dự án.
2. Chưa dời được thì có hai cách bỏ lượt hỏi trước, **đều cần thử trên bản xem trước rồi mới dùng**, nên chưa làm: cho yêu cầu đi qua chính địa chỉ của web (Vercel chuyển tiếp tới Supabase; phải xem giới hạn đăng nhập theo địa chỉ IP và phí chuyển tiếp), hoặc với khách chưa đăng nhập thì gửi khóa công khai trong địa chỉ thay vì trong tiêu đề.
