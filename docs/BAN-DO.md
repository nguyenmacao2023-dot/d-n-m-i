# Bản đồ Macao

Một bản đồ duy nhất ở `#/ban-do`, mười hai nhóm bật/tắt được. Trang chi tiết là `#/ban-do/:id`. Trang bản đồ chỉ đọc dữ liệu. Đề xuất địa điểm ở `#/de-xuat-dia-diem`, duyệt ở Quản trị → Địa điểm; hai phần này tự ẩn khi database chưa có bảng `places`. Địa chỉ cũ `#/ban-do-macao` và `?loai=` tự đổi sang địa chỉ mới.

## Bốn cách xem

- `#/ban-do`: bản đồ người Việt, mở sẵn. Lọc bằng `?muc=quan|tap-hoa|rau|an-san` (`VIET_CHIPS`). Nhà trọ và việc làm chỉ là số tin theo khu vực.
- `#/ban-do?kieu=tat` hoặc `?lop=...`: mọi địa điểm, mười hai nhóm như bảng dưới.
- `#/quanh-day`: người đang chia sẻ vị trí (`js/pages/near.js`, `js/services/near.js`, `supabase/proposals/quanh_day.sql`).
- `#/ban-do-cua-toi`: bản đồ cá nhân (`js/pages/ban-do-ca-nhan.js`, `js/core/ban-do-ca-nhan.js`), tự gắn tối đa 50 điểm cần lưu ý trên máy người dùng (`localStorage`), mặc định riêng tư; web chính điều khiển bằng cờ `LIVE_READY.banDoCaNhan`.

Bản đồ người Việt cần `supabase/proposals/ban_do_viet.sql`; web chính chưa bật (`LIVE_READY.banDoViet`, `quanhDay`, `phongVien` trong `js/core/config.js`) thì vẫn chạy form và bảng duyệt cũ. Bảng duyệt mới ở `js/ui/spot-review.js`, lời mách ở `js/ui/tips.js`.

Ảnh bà con gửi cho nơi trong danh mục cần thêm `supabase/proposals/anh_noi.sql`, rồi `anh_noi_khoa.sql` để ảnh đã gửi không tráo được (web chính chưa chạy: `LIVE_READY.anhNoi`). Trang một nơi có nút "Gửi ảnh cho chỗ này", danh sách chỗ thiếu ảnh ở `#/gop-anh`, quản trị viên duyệt ở Quản trị → Địa điểm; duyệt rồi nơi đó mới hiện trên bản đồ. Mỗi nơi một ảnh, mỗi người tối đa 10 ảnh một ngày.

| Tệp | Việc |
|---|---|
| `js/pages/vn-map.js` | Trang bản đồ kèm danh sách, trang chi tiết |
| `js/services/vn-map.js` | Gom dữ liệu, **quy tắc hiển thị và chia nhóm** (`allPlaces`, `isMappable`, `groupsOf`), lọc, tìm, gộp ghim |
| `js/pages/suggest-place.js`, `js/services/places.js` | Gửi, theo dõi và duyệt đề xuất |
| `js/services/noi.js`, `js/data/dia-diem.js` | Danh mục 646 địa điểm, xem [DU-LIEU-DIA-DIEM.md](DU-LIEU-DIA-DIEM.md) |
| `js/ui/map-view.js` | Nơi duy nhất chạm vào Leaflet, MapLibre và nền bản đồ |
| `js/data/khu-vuc.js` | 26 khu (có khu sân bay): tên người Việt quen gọi, tên thật, đường bao |
| `js/data/map-style.js` | Màu của nền pastel |
| `js/data/map-demo.js` | Địa điểm mẫu, chỉ hiện ở localhost, bản Preview và chế độ Xem thử |
| `css/map.css`, `assets/brand/banner-map.svg` | Giao diện |
| `tests/ban-do.test.mjs`, `tests/trinh-duyet/kich-ban/10-ban-do.mjs` | Kiểm thử, không gọi mạng |

## Nhóm và nguồn dữ liệu

Mỗi nơi chỉ có một bản ghi ở nguồn của nó và mang danh sách `groups`. Thuộc nhiều nhóm thì vẫn hiện một lần, ghim lấy màu của nhóm đang bật đứng trước.

| Nhóm (`?lop=`) | Lấy từ đâu |
|---|---|
| Cộng đồng Việt (`viet`) | Cửa hàng loại "Nhà hàng Việt Nam" đã xác minh; đề xuất (`places`) đã duyệt; 11 cơ quan về giấy tờ, lao động, bệnh viện; quán Việt trong danh mục |
| Du lịch (`du-lich`) | Điểm tham quan (`places.js`), công viên trong `gov-places.js`; di tích, bảo tàng, chùa, nhà thờ, công viên, điểm ngắm cảnh, đường đi bộ trong danh mục |
| Ăn uống (`an-uong`), Mua sắm (`mua-sam`), Khách sạn (`luu-tru`), Giải trí (`giai-tri`) | Danh mục và `night-places.js` |
| Tàu, xe, cửa khẩu (`di-chuyen`) | Danh mục: ga LRT, bến xe, sân bay, cầu; cửa khẩu và bến tàu trong `gov-places.js` |
| Cơ quan & y tế (`co-quan`) | Cơ quan, bệnh viện, trạm y tế trong `gov-places.js` có tọa độ |
| Cửa hàng (`cua-hang`) | Quán và cửa hàng (`stores`) đã xác minh; đề xuất loại quán, chợ, cửa hàng đã "Đã kiểm tra thông tin" |
| Dịch vụ (`dich-vu`) | Cửa hàng "Làm đẹp" đã xác minh; đề xuất loại dịch vụ đã kiểm tra |
| Sauna (`sauna`) | `js/data/saunas.js`. Nút "Sauna" ở bản đồ người Việt và nhóm riêng ở phần Tất cả, không bật sẵn, ghi 18+ và "Chưa xác minh"; chỉ tên, địa chỉ, đường đi, không có ô mách nhỏ. Web chính chưa bật (`LIVE_READY.sauna`) |
| Nhà trọ (`nha-tro`), Việc làm (`viec-lam`) | Không có địa điểm. Chỉ có số tin đang đăng của từng khu vực |

- Không bao giờ hiện: cửa hàng chưa xác minh hoặc đang ẩn, "Dịch vụ tại nhà", đề xuất chờ duyệt, bị từ chối hay đang ẩn (RLS chặn).
- Không xét quốc tịch của chủ quán. Cửa hàng loại khác "Nhà hàng Việt Nam" là chưa xác định có phục vụ cộng đồng Việt hay không: vẫn ở nhóm Cửa hàng, không đoán theo tên. Database chưa có chỗ ghi tiêu chí này.
- Cùng tên và cách nhau dưới 80 m: chỉ hiện cửa hàng của chủ, bỏ bản cộng đồng đề xuất.
- Hàng mở nhanh 11 cơ quan luôn hiện dưới bản đồ, kể cả khi tắt hết nhóm.
- Trang đang mở đọc lại mỗi phút và khi người xem quay lại tab, nên nơi vừa bị ẩn hoặc xóa sẽ mất. Mở thẳng `#/ban-do/:id` cũng theo đúng các điều kiện trên.
- Đây là điều kiện ở giao diện. Bảng `stores` vẫn cho đọc công khai cửa hàng chưa xác minh (trang cửa hàng cần), nên API không phải là nơi chặn.
- Đổi địa chỉ, ghim hoặc loại hình chưa làm mất dấu xác minh; chỉ đổi tên mới mất. Muốn sửa phải đổi database.

Nhãn không gộp chung: `owner` (cột `is_verified`, quản trị viên đã kiểm tra đúng chủ), `checked` (đã đối chiếu nguồn chính thức), `community` (cộng đồng đề xuất, chưa kiểm tra), `demo`. Danh mục có bốn nhãn riêng: `ok`, `ref`, `chua`, `dong`; nơi `dong` chỉ ra khi tìm đúng tên.

Cùng một nơi có ở nhiều nguồn thì chỉ hiện một lần. Nơi chưa có tọa độ nằm trong danh sách, không có ghim. Nơi chỉ biết tới tòa nhà thì thẻ ghi rõ.

## Số tin theo khu vực

`countAdsByArea()` chỉ hỏi cột `category_id` và `area` của tin đang đăng, không đọc tên tin, địa điểm hay tọa độ. Con số đặt ở một điểm cố định của khu vực, bấm vào thì mở `#/danh-muc/tim-tro?khu=taipa`. Tin chưa ghi khu vực được đếm riêng trong danh sách.

Vị trí gần đúng hay chính xác của tin trọ **chưa** lên bản đồ chung, kể cả khi chủ tin đã chọn. Chỉ làm sau khi `supabase/proposals/room_location.sql` được duyệt và áp dụng.

## Nhớ lựa chọn

Nhóm đang bật nằm trên địa chỉ (`?lop=viet,co-quan`, tắt hết là `khong`) và ở `ctm17:map-groups-2` trên máy. Thứ tự: địa chỉ, lựa chọn đã nhớ, rồi mặc định (tất cả, trừ Tàu xe, Dịch vụ và Việc làm). Mở liên kết của người khác không đổi lựa chọn đã nhớ.

## Vị trí của tin trọ

Người đăng chọn một trong ba mức ở ô Địa điểm; mặc định là chỉ khu vực.

- **Chỉ khu vực**: không gửi tọa độ hay liên kết nào.
- **Gần đúng**: `nearby()` trong `js/services/rules.js` đưa điểm về lưới cố định 0,003 độ (lệch tối đa khoảng 230 m) **ngay trong form**, trước khi ghi nháp và trước khi gửi. `category_data.place` chỉ có tọa độ đã làm tròn và `near: true`; điểm thật không tới máy chủ. Không nhận liên kết rút gọn, vì liên kết trỏ đúng nhà.
- **Chính xác**: phải bấm xác nhận; lúc đó `place` mới có tọa độ thật kèm `exact: true`.

Tin trọ cũ giữ nguyên ghim cũ tới khi chủ tự đổi; đổi ghim thì phải xác nhận.

Đây vẫn là việc của ứng dụng: người gọi thẳng API vẫn tự ghi được điểm chính xác của mình mà không xác nhận. `supabase/proposals/room_location.sql` (CHƯA áp dụng) để máy chủ tự làm tròn và tự bỏ điểm chưa xác nhận. Ô tên địa điểm là chữ tự gõ: ai ghi số nhà vào đó thì người xem vẫn đọc được, form có nhắc. Tọa độ làm tròn không che được nếu ảnh hay mô tả nói rõ địa chỉ.

## Bộ lọc

Nhóm (`lop`), khu vực (`khu`), từ khóa (`q`), nơi đang chọn (`chon`) và số trang (`xem`) nằm trên địa chỉ, nên xem chi tiết rồi quay lại vẫn đúng chỗ. Địa điểm cộng đồng được giữ một phút trong máy; vừa ghi gì thì đọc lại ngay.

## Khu theo cách gọi của người Việt

- Đổi tên: sửa `vi` trong `js/data/khu-vuc.js`. Không sửa `id`, vì nó nằm trên địa chỉ (`?vung=`). Ghi tên cũ vào `khac` để người quen gọi cách cũ vẫn tìm ra.
- Đường bao tự chia theo đường phố quanh tên khu trên OpenStreetMap, không phải ranh giới hành chính; trang có ghi rõ điều này.
- Phóng xa: bốn khu vực lớn. Gần hơn: tên khu kèm số địa điểm. Bấm vào khu, đang tìm, hoặc phóng gần nữa: hiện ghim.
- Giao diện tiếng Trung và tiếng Anh hiện tên thật của khu. Tìm kiếm nhận cả hai cách gọi.
- Ô tìm khớp từ **đầu** mỗi từ và xét dấu khi người dùng gõ có dấu ("quán" không ra "cơ quan"); tên tiếng khác và mã viết tắt của cơ quan cũng tìm được.
- Bàn phím: Tab tới khu, cụm, ghim rồi Enter hoặc phím cách. Từ mức phóng 17, các ghim cách nhau dưới 24 px được xếp cạnh nhau để ghim nào cũng bấm được.

## Nền bản đồ

MapLibre vẽ nền pastel từ dữ liệu của OpenFreeMap (miễn phí, không cần khóa) bên dưới Leaflet. Máy không có WebGL2, OpenFreeMap hỏng trước khi hiện được gì, hoặc quá 9 giây chưa hiện: tự về ảnh nền OpenStreetMap. Khung đặt ghim trong form luôn dùng ảnh OpenStreetMap vì có tên tòa nhà. Bắt buộc giữ dòng ghi nguồn ở góc bản đồ.

`assets/vendor/maplibre/leaflet-maplibre-gl.js` có **một dòng do dự án thêm** (trong `_transitionEnd`): lớp nền đã gỡ thì không vẽ tiếp. Thiếu dòng này, đổi cỡ màn hình rồi rời bản đồ ngay sẽ báo lỗi `getZoom`. Nâng cấp thư viện thì chép lại; bài thử "đổi cỡ màn hình rồi rời bản đồ ngay" trong `10-ban-do.mjs` canh việc này.

## Vì sao chọn Leaflet làm bộ máy chính

Bảng này so các lựa chọn lúc đầu; nay MapLibre chỉ được thêm để vẽ nền.

| | Leaflet + OpenStreetMap | MapLibre | Google Maps |
|---|---|---|---|
| Tải thêm (nén) | khoảng 43 KB | khoảng 270 KB, chưa kể phần worker | tải từ máy chủ Google |
| Khóa API | không | tùy nơi cấp bản đồ | có, phải giới hạn theo tên miền |
| Chi phí | không mất phí, không cam kết luôn chạy | tùy nơi cấp bản đồ | miễn phí 10.000 lượt mở mỗi tháng, sau đó 7 USD mỗi 1.000 lượt (đọc 24/12/2026) |
| Hợp với dự án | có, OpenStreetMap đã dùng sẵn | cần WebGL | phải nới CSP cho mã của Google |

Chỉ đường vẽ ngay trong ứng dụng, xem [KHAM-PHA-MACAO.md](KHAM-PHA-MACAO.md#chỉ-đường); Google Maps chỉ là liên kết thêm, không cần khóa. Khi đông người dùng, nên chuyển ảnh nền sang nhà cung cấp có cam kết dịch vụ: đổi `TILES` và `img-src` trong `index.html`.

## Phần backend, đã áp dụng vào CHỢ MACAO và staging ngày 24/12/2026

### Đợt 1: cộng đồng đề xuất địa điểm

`supabase/migrations/20261224030000_v17_places.sql`, hoàn tác bằng tệp cùng tên trong `supabase/rollback`, thử bằng `bash supabase/tests/run_local.sh`.

- Thêm bảng `places` và bốn hàm. Thay ba hàm báo cáo đang chạy (`check_report`, `moderate_content`, `admin_reports`), mỗi hàm thêm một dòng. Nếu ba hàm này được sửa sau ngày 24/12/2026 thì phải cập nhật bản hoàn tác trước khi chạy.
- Thành viên đăng nhập mới gửi được, tối đa 5 lần một ngày và 5 đề xuất đang chờ. Không ai ghi thẳng vào bảng.
- Chỉ quản trị viên duyệt, với hai mức: "Cộng đồng đề xuất, chưa xác minh" và "Đã kiểm tra thông tin". "Chủ đã xác minh" vẫn chỉ có ở cửa hàng.
- API công khai không trả về người đề xuất và lý do từ chối.
- Không nhận nhà trọ và không có ô số điện thoại, để không ai ghim chỗ ở hay số của người khác.
- Chủ quán muốn tự quản lý thì đi theo luồng xin làm thương gia có sẵn, rồi quản trị viên ẩn địa điểm trùng.
- Hoàn tác sẽ xóa các đề xuất đã nhận.

### Đợt sau, chưa soạn

- Dấu "phục vụ cộng đồng Việt" kèm lý do, do quản trị viên đặt; đổi địa chỉ hoặc ghim thì duyệt lại; nhật ký duyệt.
- Người bán lưu động: tự bật "Đang bán ở đây" có hạn giờ.
- Bằng chứng xác minh trong kho riêng tư, chỉ người gửi và quản trị viên đọc.
- Lịch sử thay đổi của cửa hàng.

### Staging

- Dự án Supabase CHỢ MACAO STAGING (`orxwmpcytgmdqzpwbwqy`), tạo ngày 24/12/2026, gói Free. Cấu trúc và quyền đã so khớp với CHỢ MACAO trước khi thêm `places.sql`. Không chép dữ liệu thật sang.
- Chọn database: `HOSTS` trong `js/core/config.js` là danh sách tên máy so khớp nguyên văn. `d-n-m-i-tau.vercel.app` dùng dự án thật; localhost và `d-n-m-i-git-preview-ui-nguyenmacao.vercel.app` dùng staging. Địa chỉ khác, kể cả địa chỉ có mã ngẫu nhiên của từng lần triển khai, không nối database nào.
- Lớp thứ hai: `js/boot.js` thêm CSP để trình duyệt chặn mọi yêu cầu tới dự án thật khi không ở website chính thức. Thêm tên miền chính thức thì sửa cả hai chỗ. Hàm `api/page.mjs` chọn theo `VERCEL_ENV`; thiếu biến này thì không đọc database.
- Đây là lớp chống nhầm lẫn, không phải lớp bảo mật: khóa publishable là công khai, quyền thật do RLS trong database quyết định.
- Tài khoản ở staging tách riêng với chợ thật. Đăng nhập Google và thông báo đẩy chưa bật ở staging.
- Edge Function `account` ở staging chạy mã trong repo, ghim theo commit 3128ca0. Sửa hàm này thì phải triển khai lại.
- Để có staging, dự án "nguyenmacao2023-dot's Project" đã được tạm dừng; mở lại trong Supabase Dashboard trong vòng 1 năm. Gói Free chỉ chạy được hai dự án cùng lúc.

### Lần thay đổi database sau

1. Chạy trên staging và thử trên bản Preview.
2. Chủ dự án duyệt riêng việc chạy trên CHỢ MACAO.
3. Chạy SQL trước, rồi mới gộp nhánh vào `main`.

## Bản đồ người Việt đủ loại và "Đi theo mình" (`supabase/proposals/ban_do_dong.sql`)

- 24 ô ở bảng "Bạn tìm gì?" là `KIND_GROUPS` trong `js/services/vn-map.js`. Loại `khac` do người gửi tự gõ (`kind_text`).
- `owner_id`: người làm nghề tự đưa mình lên, đồng ý hiện tên, hình, nút nhắn tin. `is_home`: máy và trigger `guard_spot` đều làm tròn về ô 250 m và bỏ địa chỉ.
- `listRooms()` đọc chỗ mà chính tin trọ đã công khai, chỉ để biết phòng thuộc khu nào. `roomSpots()` đặt con số ở giữa khu, không ở chỗ của tin.
- "Đi theo mình": `js/services/near-live.js` gửi điểm khi ứng dụng đang hiện; `private.near_exact` quyết ai thấy đúng điểm. Không lưu đường đã đi.

## Bản đồ cá nhân (`#/ban-do-cua-toi`) — Đợt 1 & Đợt 2

- **Đợt 1 (trên máy):** `js/core/ban-do-ca-nhan.js`, `js/pages/ban-do-ca-nhan.js`, cờ `LIVE_READY.banDoCaNhan`. Tối đa 50 ghim trong `localStorage`, 6 loại ghim, lọc/tìm không dấu, chỉ đường, lưu nhanh từ `#/ban-do/:id`.
- **Đợt 2 (đồng bộ tài khoản, chưa áp dụng SQL):** `supabase/proposals/personal_pins.sql` (+ `_rollback.sql`, `_test.sql`), `js/services/personal-map.js` (`live/`, `demo/`), cờ `LIVE_READY.banDoDongBo`.
  - Khi đăng nhập và đã áp dụng `personal_pins.sql`, tối đa 200 ghim/người, ảnh riêng tư trong bucket `personal-pins`, hỏi gộp ghim từ máy lên tài khoản.
  - Quyền riêng tư tuyệt đối: chỉ chính chủ đọc/ghi qua RPC, kể cả quản trị viên cũng không đọc được.
  - Liên thông Đợt 3: nút **Chia sẻ nhóm** chép 1 chạm điểm sang `group_pins` (tách biệt hoàn toàn khỏi ghim riêng tư).
