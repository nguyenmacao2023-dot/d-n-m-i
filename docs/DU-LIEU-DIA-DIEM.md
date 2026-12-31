# Dữ liệu địa điểm Macao

Tra cứu ngày 25/12/2026. Dữ liệu nằm ở `js/data/dia-diem.js` (ứng dụng dùng) và `docs/dia-diem.csv` (mở bằng Excel, đủ nguồn từng nơi).

## Có gì

- **646 nơi mới**, thêm vào 49 điểm tham quan (`js/data/places.js`), 43 nơi về đêm (`js/data/night-places.js`) và khoảng 80 cơ quan đã có từ trước. Tổng cộng bản đồ chung có 812 bản ghi, 805 bản ghi có tọa độ.
- Trong 646 nơi mới: **643 nơi có tọa độ**: 548 nơi tới đúng chỗ, 82 nơi chỉ tới tòa nhà (nhà hàng nằm trong khách sạn), 13 nơi chỉ tới con phố hoặc khu. Hai mức sau được ghi rõ ở bản đồ và trang chi tiết. 3 nơi chưa có tọa độ nên **không có ghim**.
- Mỗi nơi một mã cố định, một bản ghi, nhiều loại. Bản đồ chung, "Macao về đêm", "Macao theo buổi" và trang chi tiết cùng đọc một bản ghi đó.

| Trạng thái | Số nơi | Nghĩa là gì |
|---|---|---|
| Đã xác minh | 104 | Tên và vị trí khớp ở hai bộ dữ liệu độc lập (Overture Maps và OpenStreetMap, lệch dưới 150 m), **và** có trang của cơ quan, MGTO, Michelin hoặc chủ địa điểm nhắc tới |
| Có nguồn, cần xác minh thêm | 528 | Có ít nhất một nguồn nhưng chưa đủ điều kiện trên |
| Chưa xác minh | 0 | Nguồn yếu và chưa rõ vị trí |
| Đã đóng cửa, tạm đóng hoặc chưa mở | 14 | Có nguồn nói đã đóng hoặc chưa mở. Không hiện trên bản đồ, chỉ ra khi tìm đúng tên |

"Đã xác minh" **không** có nghĩa là đã đến tận nơi hay đã mở trang gốc. Xem phần Giới hạn.

Đối chiếu thêm ngày 28/12/2026: 24 nơi chuyển sang "Đã xác minh" vì bản Overture ngày 16/12/2026 có bản ghi cùng tên, lệch không quá 150 m so với vị trí OpenStreetMap, và đã ghi sẵn đường dẫn trang chính quyền (không mở lại từng trang).

## Phân bố của 646 nơi mới

| Loại | Bán đảo | Taipa | Cotai | Coloane | Cộng |
|---|---|---|---|---|---|
| Khu nghỉ dưỡng | 5 | 0 | 10 | 0 | 15 |
| Khách sạn | 40 | 10 | 25 | 3 | 78 |
| Trung tâm thương mại | 5 | 2 | 8 | 0 | 15 |
| Phố mua sắm | 7 | 1 | 0 | 0 | 8 |
| Chợ | 9 | 2 | 0 | 1 | 12 |
| Nhà hàng | 44 | 9 | 66 | 4 | 123 |
| Quán Việt | 12 | 3 | 3 | 0 | 18 |
| Quán ăn địa phương | 33 | 8 | 0 | 2 | 43 |
| Cà phê | 10 | 5 | 3 | 2 | 20 |
| Bánh, món ngọt | 9 | 4 | 0 | 0 | 13 |
| Bar | 7 | 1 | 7 | 0 | 15 |
| Câu lạc bộ đêm | 0 | 0 | 2 | 0 | 2 |
| Nơi biểu diễn, thi đấu | 13 | 3 | 15 | 0 | 31 |
| Vui chơi gia đình | 7 | 1 | 12 | 4 | 24 |
| Di tích | 10 | 1 | 0 | 1 | 12 |
| Bảo tàng | 26 | 1 | 0 | 1 | 28 |
| Phòng trưng bày | 12 | 0 | 0 | 0 | 12 |
| Nhà thờ | 9 | 0 | 0 | 1 | 10 |
| Chùa, miếu | 17 | 6 | 0 | 5 | 28 |
| Quảng trường | 11 | 0 | 0 | 1 | 12 |
| Công viên | 25 | 8 | 4 | 12 | 49 |
| Điểm ngắm cảnh | 10 | 3 | 3 | 9 | 25 |
| Đường đi bộ | 2 | 4 | 0 | 12 | 18 |
| Thư viện | 1 | 1 | 1 | 0 | 3 |
| Ga LRT | 1 | 6 | 7 | 1 | 15 |
| Bến xe buýt | 4 | 3 | 1 | 1 | 9 |
| Sân bay | 0 | 0 | 1 | 0 | 1 |
| Cửa khẩu | 1 | 0 | 0 | 0 | 1 |
| Cầu | 5 | 0 | 1 | 0 | 6 |
| **Cộng** | **335** | **82** | **169** | **60** | **646** |

Nơi có nhiều loại được đếm ở loại chính.

## Chỗ nào được hiện

Bản đồ Macao, "Macao theo buổi" và "Macao về đêm" chỉ hiện nơi **có ảnh** (`isShown` trong `js/services/noi.js`), kể cả chưa xác minh; thẻ vẫn ghi đúng trạng thái. Nơi đã đóng cửa thì không hiện. Người làm tại nhà và cơ quan, bệnh viện đã xác minh không cần ảnh. Nơi khác **không bị xóa**: dữ liệu còn nguyên, liên kết thẳng vẫn mở được; có ảnh thì tự hiện lại.

## Nguồn

Đã dùng:

- **Overture Maps** (Places, tải từ kho mở trên Amazon S3; giấy phép CDLA-Permissive-2.0, phần góp từ Foursquare theo Apache-2.0): tên, địa chỉ, tọa độ.
- **OpenStreetMap** (ODbL; đợt bổ sung dùng bản trích Protomaps ngày 31/3/2026): tên, tọa độ, tòa nhà, đường đi. Giao diện ghi nguồn ở bản đồ và ở từng trang.
- **Foursquare OS Places** (bản 6/2/2025, lấy qua Source Cooperative; Apache-2.0, © Foursquare Labs): tên, địa chỉ, tọa độ của những quán mà hai nguồn trên không có. Đây là dữ liệu cũ hơn, nên các nơi chỉ dựa vào nó không được xếp "Đã xác minh".
- **Cục Du lịch Macao (MGTO)**: tọa độ ghi sẵn trên trang từng điểm tham quan, bảo tàng, nhà thờ, chùa, công viên. Dùng để đặt ghim các bức tranh tường và để soát lại dữ liệu.
- **Nominatim** (OpenStreetMap, ODbL): tra số nhà của các quán mới thêm.
- **Tìm kiếm web**: danh sách nơi và liên kết nguồn. Chỉ đọc được phần tóm tắt kết quả, không mở được trang gốc. Nguồn chính của 646 nơi: MGTO 138, trang chủ địa điểm 126, cơ quan chính phủ 112, báo chí 108, chỉ có dữ liệu mở 76, Michelin 56, OpenRice 4, khác 26.

Không truy cập được từ môi trường làm việc:

| Nguồn | Vì sao | Đã thay bằng |
|---|---|---|
| Google Maps | Mạng của phiên làm việc chặn; điều khoản cũng cấm chép hàng loạt | Overture Maps, OpenStreetMap |
| 大众点评, 小红书, 美团 | Mạng chặn; phần lớn nội dung cần đăng nhập | Michelin, OpenRice, báo chí qua tóm tắt tìm kiếm |
| iam.gov.mo, icm.gov.mo, trang khách sạn | Mạng chặn khi mở trực tiếp | Tóm tắt tìm kiếm có liên kết tới đúng trang |

## Cách làm và những gì đã loại

1. Tìm theo từng khu và từng nhóm, ghi 743 mục kèm liên kết.
2. So tên (Trung, Anh, Bồ) với Overture và OpenStreetMap để lấy tọa độ. Lệch xa hoặc khớp nhầm chi nhánh thì bỏ tọa độ, giữ nơi đó ở dạng chưa có ghim.
3. Bỏ tọa độ giả: nhiều địa chỉ khác nhau cùng trỏ về một điểm (Overture đặt tạm giữa đường).
4. Từ 743 mục, loại 77 mục đã có sẵn trong ứng dụng, 40 mục không có nguồn nào ngoài trí nhớ, 21 mục là sự kiện (thuộc lịch sự kiện) và 10 mục không hợp với ứng dụng, trong đó có sòng bài riêng lẻ. Thêm 79 nơi lấy thẳng từ OpenStreetMap, rồi gộp 28 mục trùng. Còn lại 646 nơi.
5. Đối chiếu với tọa độ của MGTO: 68 nơi trùng tên, 67 nơi lệch không quá 90 m; còn lại là 十月初五街 (lệch 203 m, vì là cả một con phố dài).
6. Đợt bổ sung cho 78 nơi chưa có tọa độ: tìm theo tên trong ba bộ dữ liệu, rồi theo số nhà, rồi theo tòa nhà chứa nơi đó, cuối cùng mới theo con phố. Sau đó soát lại bằng số nhà: một ghim lệch khoảng 85 m (YOHO Gold Coast) và một ghim lệch 114 m (林記燒烤) đã được sửa. Nơi chỉ tìm được con phố được ghi mức chính xác riêng, không ghi như đã tới đúng chỗ.

Không có trường nào được đoán: giờ mở cửa, giá, số điện thoại và đánh giá của 646 nơi này đều để trống và giao diện ghi "Chưa có thông tin". Ảnh chỉ gán khi chụp đúng nơi đó và có giấy phép dùng tự do (`js/data/noi-photos.js`). Câu giới thiệu chỉ ghép từ loại, món, khu và giải thưởng đã có nguồn.

## Còn thiếu

**Chưa có tọa độ (3 nơi)**

| Ưu tiên | Nơi | Loại | Khu | Vì sao chưa có | Nguồn cần để hoàn tất |
|---|---|---|---|---|---|
| Cao | Pho Hanoi Macau | Quán Việt | Bán đảo | Đã mở bài của Macao News: có tên quán (mở 8/2025) nhưng không ghi địa chỉ, chỉ dẫn tới Instagram @phohanoimacau | Hỏi quán qua Instagram |
| Cao | Pho Tik · 伙牛越南料理 | Quán Việt | Taipa | Chỉ biết có chi nhánh ở làng Taipa; mọi nguồn khác chỉ ghi quán ở Rua do Bispo Medeiros | Bài của macaulifestyle.com (trang trả lỗi 404 khi mở), hoặc hỏi quán |
| Thấp | South Shore Waterfront Green Promenade – Phase 2, Zone 3 (Zone B) · 南岸海濱綠廊二期三區 | Công viên | Bán đảo | Đang xây, chưa mở; chưa có bản đồ chính thức | IAM |

**Mới tới con phố hoặc khu (13 nơi)**, cần số nhà hoặc tọa độ chính xác

| Nơi | Loại | Khu | Địa chỉ đã biết |
|---|---|---|---|
| Temporary Red Market · 臨時提督街市 | Chợ | Bán đảo | 林茂海邊街 (Rua Marginal do Lam Mau) |
| Medan · 美丹印尼小食店 | Quán ăn địa phương | Bán đảo | 40-41 Rua de Marques de Oliveira (柯利維喇街) |
| Moosa Houses · 穆薩家族房屋 | Di tích | Bán đảo | 45-47 Rua Central (龍嵩正街) |
| Rua do Comandante João Belo Waterfront Leisure Area (Fai Chi Kei) · 筷子基北灣俾若翰街沿岸休憩區 | Công viên | Bán đảo | 俾若翰街 (Rua do Comandante João Belo) |
| South Shore Waterfront Green Promenade – Phase 2, Zone 1 · 南岸海濱綠廊二期一區 | Công viên | Bán đảo | Avenida Dr. Sun Yat-Sen, by Ponte Governador Nobre de Carvalho |
| South Shore Waterfront Green Promenade – Phase 2, Zone 2 · 南岸海濱綠廊二期二區 | Công viên | Bán đảo | between Macau Tower and Portas do Entendimento (融和門) |
| Waterfront Duet Leisure Area | Công viên | Bán đảo | chưa có |
| Avenida de Sagres waterfront (by Mandarin Oriental) · 沙格斯大馬路（澳門文華東方酒店側） | Điểm ngắm cảnh | Bán đảo | chưa có |
| Macao Science Center seawall · 澳門科學館海堤 | Điểm ngắm cảnh | Bán đảo | chưa có |
| Rainbow houses and three murals · 彩虹屋及三幅壁畫 | Điểm ngắm cảnh | Bán đảo | 十月初五日街、海邊新街、皇子街、康公廟前地一帶 |
| Taipa old town pedestrian zone · 氹仔舊城區行人專用區 | Phố mua sắm | Taipa | chưa có |
| Hou Mei Mei | Quán ăn địa phương | Taipa | Rua do Cunha, Taipa (number not stated) |
| Avenida do Oceano waterfront (Taipa) · 氹仔海洋大馬路 | Điểm ngắm cảnh | Taipa | chưa có |

**Thiếu theo nhóm**

| Ưu tiên | Nhóm | Thiếu gì | Nguồn cần |
|---|---|---|---|
| Cao | Khu nghỉ dưỡng, trung tâm thương mại, nơi biểu diễn | Giờ mở cửa, ảnh được phép dùng | Trang chủ từng nơi; xin phép dùng ảnh |
| Cao | Quán Việt | Mới có 18 quán, 2 quán chưa có vị trí và 2 quán có nguồn ghi đã đóng. Nhiều quán nhỏ chưa có trên dữ liệu mở | Chủ quán tự đăng, hoặc khách gửi qua "Đề xuất địa điểm" |
| Cao | Nhà hàng, quán địa phương | Quán đông khách trên 大众点评 và 小红书 chưa đối chiếu được | Người có tài khoản xem và gửi danh sách |
| Vừa | Bar, câu lạc bộ đêm | Tình trạng còn mở hay đã đóng thay đổi nhanh | Gọi điện hoặc trang mạng xã hội của quán |
| Vừa | Cửa khẩu, bến phà, bệnh viện, trạm y tế | Đã có ở mục Cơ quan, chưa ghép thêm giờ hoạt động | fsm.gov.mo, dsat.gov.mo, ssm.gov.mo |
| Thấp | Điểm chụp ảnh, tranh tường | Vị trí từng bức tranh | MGTO hoặc đi thực tế |

**Đã đóng, tạm đóng hoặc chưa mở (theo nguồn đã đọc)**

- Temporary Red Market · 臨時提督街市: stopped operating on 28 May 2024, stalls moved back to the Red Market, which reopened on 30 May 2024
- A Vencedora · 坤記餐室: closed November 2023; a later Macao News story reported reopening rumours without confirmation
- Café Lisboa: closed August 2026
- Cozinha Aida: closed February 2024
- 六六美食: OpenRice marks it 'Now Closed' although its listed hours are 24 hours; likely shut, not confirmed
- Pho Real: Foursquare marks it closed since 4 January 2020; not confirmed elsewhere
- Communal Table: Foursquare marks it closed since 21 December 2020; not confirmed elsewhere
- Patane Night Watch House · 沙梨頭更館: Marked "temporarily closed" on the MGTO list; the result gives no dates.
- Barra House: temporary arts season, 19 October to 19 December 2026; no later run found
- South Shore Waterfront Green Promenade – Phase 2, Zone 3 (Zone B) · 南岸海濱綠廊二期三區: under construction, not open yet; completion targeted for the first half of 2027
- Club Cubic: replaced by Para Club according to the guide
- Pacha Macau · 派馳: closing date not stated
- Ká Hó Reservoir Natural Park · 九澳水庫郊野公園: Facilities suspended for reservoir expansion works; no end date in the result.
- Ká Hó Reservoir Trail · 九澳水庫環湖徑: Suspended for reservoir expansion works; no end date in the result.

**Đã sửa lỗi:** bản trước ghi nhầm Chợ Đỏ (Red Market) là đang đóng. Chợ đã mở lại ngày 30/5/2024; tin bị đọc nhầm là về chợ Tamagnini Barbosa (台山街市). Chợ tạm thay cho Chợ Đỏ mới là nơi đã ngừng.

## Cập nhật

Sửa `js/data/dia-diem.js` theo thứ tự cột ghi ở đầu tệp, sửa cùng mã trong `docs/dia-diem.csv`, rồi chạy `node --test tests/dia-diem.test.mjs`. Đổi trạng thái sang "Đã xác minh" chỉ khi đủ hai điều kiện ở bảng trên.
