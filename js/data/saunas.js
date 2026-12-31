// Mục "Sauna" trên bản đồ. Chỉ ghi tên, địa chỉ và chỗ đứng: không giá, không giờ, không dịch vụ, không số điện thoại.
// TẤT CẢ chưa xác minh: tên và địa chỉ lấy từ tóm tắt kết quả tìm kiếm ngày 28/12/2026 (phần lớn là trang quảng cáo), tọa độ từ Overture Maps 2026-12-16.0, chỉ tới tòa nhà.
// sign: chữ Hoa trên biển, để đưa tài xế xem. Tên tiếng Việt là tên bà con quen gọi, do chủ web đưa ngày 28/12/2026; không phải tên chính thức.
const s = (id, area, lat, lng, [vi, zh, en], [viAt, zhAt, enAt], sign) => ({ id: `sauna-${id}`, area, lat, lng, name: { vi, zh, en }, address: { vi: viAt, zh: zhAt, en: enAt }, sign });

export const SAUNAS = [
  s('bat-thang', 'peninsula', 22.19122, 113.54885, ['Nhất Hầu', '八湯御桑拿', 'Yu Sauna'], ['Khách sạn Tân Đông Phương, tầng 4', '新東方置地酒店4樓', 'New Orient Landmark Hotel, 4/F'], '八湯御桑拿 · 新東方置地酒店'),
  s('dong-phuong', 'peninsula', 22.19665, 113.55358, ['Hoàng Ca Căm Vẩu', '東方皇堡水療', 'East Castle Spa'], ['Khách sạn Hoàng Gia Kim Bảo, tầng 3–4, số 1118 Av. do Dr. Rodrigo Rodrigues', '皇家金堡酒店3及4樓', 'Casa Real Hotel, 3–4/F, 1118 Av. do Dr. Rodrigo Rodrigues'], '東方皇堡 · 皇家金堡酒店'),
  s('khai-hoan', 'peninsula', 22.18845, 113.54811, ['Hoi Xuỳn Victoria Hotel', '凱旋桑拿', 'Victoria Sauna'], ['Khách sạn Khải Hoàn Môn, tầng 5', '澳門凱旋門酒店5樓', "L'Arc Hotel, 5/F"], '凱旋桑拿 · 凱旋門酒店'),
  s('18', 'peninsula', 22.1957, 113.5542, ['Sập Bạt Sauna', '18桑拿', '18 Sauna'], ['Khách sạn Kim Long, tầng 5–6', '金龍酒店5及6樓', 'Golden Dragon Hotel, 5–6/F'], '18桑拿 · 金龍酒店'),
  s('loi-ao', 'peninsula', 22.1929, 113.54997, ['Rio', '利澳桑拿', 'Rio Sauna'], ['Khách sạn Lợi Áo, tầng 5', '利澳酒店5樓', 'Rio Hotel, 5/F'], '利澳酒店'),
  s('anh-hoang', 'peninsula', 22.19095, 113.5477, ['Inh Oáng Kịt Bẩn', 'Emperor Sauna', 'Emperor Sauna'], ['Khách sạn Emperor, phố Thượng Hải', '上海街 Emperor Hotel', 'Emperor Hotel, Rua de Xangai'], '上海街 Emperor Hotel'),
  s('boss', 'peninsula', 22.19258, 113.54269, ['Boss Sauna', 'Boss Sauna', 'Boss Sauna'], ['Số 762–804 Av. da Praia Grande', '南灣大馬路762–804號', '762–804 Av. da Praia Grande'], '南灣大馬路762號 Boss Sauna'),
  s('m-club', 'peninsula', 22.19315, 113.55311, ['Waldo', 'M Club', 'M Club'], ['Khách sạn Hoa Đô, tầng 5', '華都酒店5樓', 'Waldo Hotel, 5/F'], '華都酒店 M Club'),
  s('so-9', 'peninsula', 22.19345, 113.55035, ['Cẩu Hầu', '玖號水療', 'No.9 Spa'], ['Khách sạn Ngự Long', '御龍酒店', 'Royal Dragon Hotel'], '玖號水療 · 御龍酒店'),
  s('ton-quy', 'peninsula', 22.19052, 113.55592, ['Chuyn Quầy', '尊貴水療', 'Harbourview Spa'], ['Khách sạn Lệ Đình, bến Ngư Nhân', '漁人碼頭勵庭海景酒店', "Harbourview Hotel, Fisherman's Wharf"], '尊貴水療 · 勵庭海景酒店'),
  s('thuong-pham', 'cotai', 22.14146, 113.57276, ['Xèng Bẩn', '尚品水療', 'Shang Pin Spa'], ['Khu Bồ Kinh Nhân (Lisboeta)', '葡京人酒店2樓', 'Lisboeta Macau, 2/F'], '尚品水療 · 葡京人'),
  s('man-hao', 'taipa', 22.15723, 113.55202, ['Màn Hầu', '曼濠水療', 'Manhao Spa'], ['Khách sạn Quân Di, Taipa', '氹仔君怡酒店', 'Grandview Hotel, Taipa'], '曼濠水療 · 君怡酒店'),
  s('cu-hanh', 'peninsula', 22.19207, 113.54799, ['Quầy Hăng', '巨亨桑拿', 'Empire Sauna'], ['Số 154–162 phố Thượng Hải', '上海街154–162號海冠中心', '154–162 Rua de Xangai'], '巨亨桑拿 · 上海街162號海冠中心'),
];
