# Dữ liệu địa điểm Macao

Tra cứu ngày 25/12/2026. Dữ liệu nằm ở `js/data/dia-diem.js` (ứng dụng dùng) và `docs/dia-diem.csv` (mở bằng Excel, đủ nguồn từng nơi).

## Có gì

- **646 nơi mới**, thêm vào 49 điểm tham quan (`js/data/places.js`), 43 nơi về đêm (`js/data/night-places.js`) và khoảng 80 cơ quan đã có từ trước. Tổng cộng bản đồ chung có 812 bản ghi, 730 bản ghi có tọa độ.
- Trong 646 nơi mới: **568 nơi có tọa độ**, trong đó 65 nơi chỉ chính xác tới tòa nhà (nhà hàng nằm trong khách sạn; giao diện ghi rõ điều này). 78 nơi chưa có tọa độ nên **không có ghim**, chỉ hiện trong danh sách.
- Mỗi nơi một mã cố định, một bản ghi, nhiều loại. Bản đồ chung, "Macao về đêm", "Macao theo buổi" và trang chi tiết cùng đọc một bản ghi đó.

| Trạng thái | Số nơi | Nghĩa là gì |
|---|---|---|
| Đã xác minh | 79 | Tên và vị trí khớp ở hai bộ dữ liệu độc lập (Overture Maps và OpenStreetMap, lệch dưới 150 m), **và** có trang của cơ quan, MGTO, Michelin hoặc chủ địa điểm nhắc tới |
| Có nguồn, cần xác minh thêm | 551 | Có ít nhất một nguồn nhưng chưa đủ điều kiện trên |
| Chưa xác minh | 6 | Nguồn yếu và chưa rõ vị trí |
| Đã đóng cửa hoặc tạm đóng | 10 | Có nguồn nói đã đóng. Không hiện trên bản đồ, chỉ ra khi tìm đúng tên |

"Đã xác minh" **không** có nghĩa là đã đến tận nơi hay đã mở trang gốc. Xem phần Giới hạn.

## Phân bố của 646 nơi mới

| Loại | Bán đảo | Taipa | Cotai | Coloane | Chưa rõ | Cộng |
|---|---|---|---|---|---|---|
| Khu nghỉ dưỡng | 5 | 0 | 10 | 0 | 0 | 15 |
| Khách sạn | 40 | 10 | 25 | 3 | 0 | 78 |
| Trung tâm thương mại | 5 | 2 | 8 | 0 | 0 | 15 |
| Phố mua sắm | 7 | 1 | 0 | 0 | 0 | 8 |
| Chợ | 9 | 2 | 0 | 1 | 0 | 12 |
| Nhà hàng | 44 | 9 | 64 | 4 | 2 | 123 |
| Quán Việt | 13 | 3 | 2 | 0 | 0 | 18 |
| Quán ăn địa phương | 31 | 9 | 0 | 2 | 1 | 43 |
| Cà phê | 10 | 5 | 3 | 2 | 0 | 20 |
| Bánh, món ngọt | 9 | 4 | 0 | 0 | 0 | 13 |
| Bar | 7 | 1 | 7 | 0 | 0 | 15 |
| Câu lạc bộ đêm | 0 | 0 | 2 | 0 | 0 | 2 |
| Nơi biểu diễn, thi đấu | 13 | 3 | 15 | 0 | 0 | 31 |
| Vui chơi gia đình | 6 | 1 | 12 | 4 | 1 | 24 |
| Di tích | 10 | 1 | 0 | 1 | 0 | 12 |
| Bảo tàng | 26 | 1 | 0 | 1 | 0 | 28 |
| Phòng trưng bày | 12 | 0 | 0 | 0 | 0 | 12 |
| Nhà thờ | 9 | 0 | 0 | 1 | 0 | 10 |
| Chùa, miếu | 17 | 6 | 0 | 5 | 0 | 28 |
| Quảng trường | 11 | 0 | 0 | 1 | 0 | 12 |
| Công viên | 25 | 8 | 4 | 12 | 0 | 49 |
| Điểm ngắm cảnh | 8 | 3 | 3 | 8 | 3 | 25 |
| Đường đi bộ | 2 | 4 | 0 | 12 | 0 | 18 |
| Thư viện | 1 | 1 | 1 | 0 | 0 | 3 |
| Ga LRT | 1 | 6 | 7 | 1 | 0 | 15 |
| Bến xe buýt | 4 | 3 | 1 | 1 | 0 | 9 |
| Sân bay | 0 | 0 | 1 | 0 | 0 | 1 |
| Cửa khẩu | 1 | 0 | 0 | 0 | 0 | 1 |
| Cầu | 5 | 0 | 1 | 0 | 0 | 6 |
| **Cộng** | **331** | **83** | **166** | **59** | **7** | **646** |

Nơi có nhiều loại được đếm ở loại chính.

## Nguồn

Đã dùng:

- **Overture Maps** (Places, tải từ kho mở trên Amazon S3; giấy phép CDLA-Permissive-2.0, phần góp từ Foursquare theo Apache-2.0): tên, địa chỉ, tọa độ.
- **OpenStreetMap** (ODbL): tên, tọa độ, đường đi. Giao diện ghi nguồn ở bản đồ và ở từng trang.
- **Tìm kiếm web**: danh sách nơi và liên kết nguồn. Chỉ đọc được phần tóm tắt kết quả, không mở được trang gốc. Nguồn chính của 646 nơi: MGTO 138, trang chủ địa điểm 126, cơ quan chính phủ 112, báo chí 108, chỉ có dữ liệu mở 76, Michelin 56, OpenRice 4, khác 26.

Không truy cập được từ môi trường làm việc:

| Nguồn | Vì sao | Đã thay bằng |
|---|---|---|
| Google Maps | Mạng của phiên làm việc chặn; điều khoản cũng cấm chép hàng loạt | Overture Maps, OpenStreetMap |
| 大众点评, 小红书, 美团 | Mạng chặn; phần lớn nội dung cần đăng nhập | Michelin, OpenRice, báo chí qua tóm tắt tìm kiếm |
| macaotourism.gov.mo, iam.gov.mo, icm.gov.mo, trang khách sạn | Mạng chặn khi mở trực tiếp | Tóm tắt tìm kiếm có liên kết tới đúng trang |

## Cách làm và những gì đã loại

1. Tìm theo từng khu và từng nhóm, ghi 743 mục kèm liên kết.
2. So tên (Trung, Anh, Bồ) với Overture và OpenStreetMap để lấy tọa độ. Lệch xa hoặc khớp nhầm chi nhánh thì bỏ tọa độ, giữ nơi đó ở dạng chưa có ghim.
3. Bỏ tọa độ giả: nhiều địa chỉ khác nhau cùng trỏ về một điểm (Overture đặt tạm giữa đường).
4. Từ 743 mục, loại 77 mục đã có sẵn trong ứng dụng, 40 mục không có nguồn nào ngoài trí nhớ, 21 mục là sự kiện (thuộc lịch sự kiện) và 10 mục không hợp với ứng dụng, trong đó có sòng bài riêng lẻ. Thêm 79 nơi lấy thẳng từ OpenStreetMap, rồi gộp 28 mục trùng. Còn lại 646 nơi.

Không có trường nào được đoán: giờ mở cửa, giá, số điện thoại, đánh giá và ảnh của 646 nơi này đều để trống và giao diện ghi "Chưa có thông tin". Câu giới thiệu chỉ ghép từ loại, món, khu và giải thưởng đã có nguồn.

## Còn thiếu

**Chưa có tọa độ (78 nơi)**

| Ưu tiên | Nơi | Loại | Khu | Nguồn cần để hoàn tất |
|---|---|---|---|---|
| Cao | Paiza Grand at Londoner | Khách sạn | Cotai | trang chủ khách sạn hoặc MGTO |
| Cao | REM Hotel | Khách sạn | Cotai | trang chủ khách sạn hoặc MGTO |
| Cao | YOHO Gold Coast Hotel | Khách sạn | Taipa | trang chủ khách sạn hoặc MGTO |
| Cao | YOHO Resorts World Shopping Centre (Treasure Island) | Trung tâm thương mại | Bán đảo | trang chủ trung tâm |
| Cao | Gold Coast Shops (YOHO Gold Coast) | Trung tâm thương mại | Taipa | trang chủ trung tâm |
| Cao | 臨時提督街市 | Chợ | Bán đảo | IAM (iam.gov.mo) |
| Cao | Macao Outdoor Performance Venue | Nơi biểu diễn, thi đấu | Cotai | trang nơi tổ chức hoặc MGTO |
| Cao | Sands Theatre | Nơi biểu diễn, thi đấu | Bán đảo | trang nơi tổ chức hoặc MGTO |
| Cao | Zheng Guanying Memorial Museum · 鄭觀應紀念館 | Bảo tàng | Bán đảo | Cục Văn hóa (icm.gov.mo) |
| Cao | Moosa Houses | Di tích | Bán đảo | culturalheritage.mo |
| Cao | Lotus Square at Bairro da Ilha Verde | Quảng trường | Bán đảo | IAM |
| Cao | 恩尼斯總統前地 | Quảng trường | Coloane | IAM |
| Cao | 氹仔舊城區行人專用區 | Phố mua sắm | Taipa | IAM hoặc MGTO |
| Vừa | 002 Mohinga | Nhà hàng | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Estuary by Vicky Cheng | Nhà hàng | chưa rõ | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Carlos | Nhà hàng | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Casa do Porco Preto | Nhà hàng | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Café Lisboa | Nhà hàng | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Tai On (Quán Ăn Việt) | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pho Tik · 伙牛越南料理 | Quán Việt | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pho Hanoi Macau | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pho Real | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Hanoi Vietnam | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pho Fresh | Quán Việt | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pho Mak Mak | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | 滿記東南亞美食 | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | 海越越式美食 | Quán Việt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | House of Origin | Nhà hàng | chưa rõ | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Pony & Plume | Bar | Cotai | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | The Bar at L'Attitude | Bar | Cotai | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | The Gallery | Bar | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Vừa | Sam Seng Temple (Ká Hó) | Chùa, miếu | Coloane | MGTO |
| Vừa | 市政署畫廊 | Phòng trưng bày | Bán đảo | icm.gov.mo hoặc IAM |
| Vừa | Barra House | Phòng trưng bày | Bán đảo | icm.gov.mo hoặc IAM |
| Vừa | 藝竹苑 | Phòng trưng bày | Bán đảo | icm.gov.mo hoặc IAM |
| Vừa | South Shore Waterfront Green Promenade – Phase 2, Zone 1 · 南岸海濱綠廊二期一區 | Công viên | Bán đảo | IAM (nature.iam.gov.mo) |
| Vừa | South Shore Waterfront Green Promenade – Phase 2, Zone 2 · 南岸海濱綠廊二期二區 | Công viên | Bán đảo | IAM (nature.iam.gov.mo) |
| Vừa | South Shore Waterfront Green Promenade – Phase 2, Zone 3 (Zone B) · 南岸海濱綠廊二期三區 | Công viên | Bán đảo | IAM (nature.iam.gov.mo) |
| Vừa | Rua do General Ivens Ferraz Waterfront Leisure Area (Fai Chi Kei) · 筷子基北灣俾若翰街沿岸休憩區 | Công viên | Bán đảo | IAM (nature.iam.gov.mo) |
| Vừa | Waterfront Duet Leisure Area | Công viên | Bán đảo | IAM (nature.iam.gov.mo) |
| Vừa | 彩虹屋及三幅壁畫 | Điểm ngắm cảnh | chưa rõ | MGTO |
| Vừa | 沙井天巷壁畫 | Điểm ngắm cảnh | chưa rõ | MGTO |
| Vừa | 雞公圍5號壁畫 | Điểm ngắm cảnh | chưa rõ | MGTO |
| Vừa | 十月初五馬路壁畫 | Điểm ngắm cảnh | Coloane | MGTO |
| Vừa | 澳門科學館海堤 | Điểm ngắm cảnh | Bán đảo | MGTO |
| Vừa | 沙格斯大馬路（澳門文華東方酒店側） | Điểm ngắm cảnh | Bán đảo | MGTO |
| Vừa | 氹仔海洋大馬路 | Điểm ngắm cảnh | Taipa | MGTO |
| Vừa | Coloane Fitness Trail | Đường đi bộ | Coloane | IAM (nature.iam.gov.mo) |
| Vừa | Mak Mak Experience Hub | Vui chơi gia đình | chưa rõ | trang chủ nơi đó |
| Thấp | Cheong Kei · 祥記 | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Unique | Quán ăn địa phương | chưa rõ | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Lun Kee Rice Roll | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Ving Kei · 榮記荳腐 | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Yi Shun · 義順鮮奶 | Bánh, món ngọt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Ng Teng Kei | Bánh, món ngọt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | San Hong Fat · 新鴻發美食 | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | 青洲灶記 | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Medan | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Mei Mei Hin | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | San Hong Cafe | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Duckling Gourmet | Quán ăn địa phương | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Cafe Neptune | Quán ăn địa phương | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Coloane Pier Noodle Shop | Quán ăn địa phương | Coloane | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Cidade Cafe | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Hou Mei Mei | Quán ăn địa phương | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Ka Lei Weng | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Chat Yin Noodle Haus | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Hin Kei | Quán ăn địa phương | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Taipa Lin Kee Grill | Quán ăn địa phương | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Koi Kei Bakery · 鉅記餅家 | Bánh, món ngọt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Koi Kei Bakery (Taipa) · 鉅記餅家 | Bánh, món ngọt | Taipa | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Hang Heong Un · 杏香園 | Bánh, món ngọt | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Single Origin | Cà phê | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Soul of Seed (S.O.S.) | Cà phê | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Communal Table | Cà phê | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Amigos Coffee Roaster | Cà phê | Bán đảo | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Lord Stow's Garden Café | Cà phê | Coloane | Google Maps, 大众点评 hoặc gọi điện cho quán |
| Thấp | Cafe Dos Amigos | Cà phê | Coloane | Google Maps, 大众点评 hoặc gọi điện cho quán |

**Thiếu theo nhóm**

| Ưu tiên | Nhóm | Thiếu gì | Nguồn cần |
|---|---|---|---|
| Cao | Khu nghỉ dưỡng, trung tâm thương mại, nơi biểu diễn | Giờ mở cửa, ảnh được phép dùng | Trang chủ từng nơi; xin phép dùng ảnh |
| Cao | Quán Việt | Mới có 18 quán và 9 quán chưa có vị trí. Nhiều quán nhỏ chưa có trên dữ liệu mở | Chủ quán tự đăng, hoặc khách gửi qua "Đề xuất địa điểm" |
| Cao | Nhà hàng, quán địa phương | Quán đông khách trên 大众点评 và 小红书 chưa đối chiếu được | Người có tài khoản xem và gửi danh sách |
| Vừa | Bar, câu lạc bộ đêm | Tình trạng còn mở hay đã đóng thay đổi nhanh | Gọi điện hoặc trang mạng xã hội của quán |
| Vừa | Cửa khẩu, bến phà, bệnh viện, trạm y tế | Đã có ở mục Cơ quan, chưa ghép thêm giờ hoạt động | fsm.gov.mo, dsat.gov.mo, ssm.gov.mo |
| Thấp | Điểm chụp ảnh, tranh tường | Vị trí từng bức tranh | MGTO hoặc đi thực tế |

**Đã đóng hoặc tạm đóng (theo nguồn đã đọc)**

- Red Market (Almirante Lacerda Market) (提督街市(紅街市))
- A Vencedora (坤記餐室)
- Cozinha Aida
- Café Lisboa
- 六六美食 (六六美食)
- Club Cubic
- Pacha Macau (派馳)
- Patane Night Watch House (沙梨頭更館)
- Ká Hó Reservoir Natural Park (九澳水庫郊野公園)
- Ká Hó Reservoir Trail (九澳水庫環湖徑)

## Cập nhật

Sửa `js/data/dia-diem.js` theo thứ tự cột ghi ở đầu tệp, sửa cùng mã trong `docs/dia-diem.csv`, rồi chạy `node --test tests/dia-diem.test.mjs`. Đổi trạng thái sang "Đã xác minh" chỉ khi đủ hai điều kiện ở bảng trên.
