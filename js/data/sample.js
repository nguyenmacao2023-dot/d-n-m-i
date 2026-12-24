// DỮ LIỆU MẪU cho Giai đoạn 1. Cửa hàng, người đăng, giá và lượt thích đều là minh họa.
// Số điện thoại dạng +853 0000 xxxx là số không có thật, để không gọi nhầm cho ai.
// Cấu trúc bám theo các bảng stores / listings / listing_images / listing_favorites của Giai đoạn 2.
import { t } from '../core/i18n.js';
import { PEOPLE, LISTING_OWNERS } from './social-sample.js';

const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
const H = 60;
const D = 24 * H;
const daily = (...ranges) => Array.from({ length: 7 }, () => ranges);
const except = (day, ...ranges) => daily(...ranges).map((r, i) => (i === day ? [] : r));
const photo = (name) => `assets/photos/${name}.jpg`;

export const STORES = [
  { id: 'pho-viet-nam', ownerId: 'm-1', name: 'Phở Việt Nam', storeType: 'Nhà hàng Việt Nam', verificationStatus: 'none',
    description: 'Quán phở gia đình, nước dùng ninh xương mỗi ngày. Có chỗ ngồi cho nhóm nhỏ, vui lòng gọi trước nếu đi trên 6 người.',
    logo: null, cover: photo('quan-an'), area: 'peninsula', address: 'Rua de Cinco de Outubro, Macao', latitude: 22.1977, longitude: 113.5392,
    openingHours: daily(['06:00', '22:00']), followerCount: 128,
    contacts: { phone: '+853 0000 0001', zalo: 'https://zalo.me/', whatsapp: '+853 0000 0001', messenger: 'https://www.messenger.com/', facebook: 'https://www.facebook.com/', tiktok: 'https://www.tiktok.com/', website: 'https://example.com/' } },
  { id: 'banh-mi-abc', ownerId: 'm-2', name: 'Bánh Mì ABC', storeType: 'Quán ăn', verificationStatus: 'none',
    description: 'Bánh mì nướng tại chỗ, bán từ sáng sớm đến chiều.', logo: null, cover: null, area: 'taipa', address: 'Rua do Cunha, Taipa', latitude: 22.1535, longitude: 113.5571,
    openingHours: daily(['06:30', '18:00']), followerCount: 64, contacts: { phone: '+853 0000 0002', whatsapp: '+853 0000 0002', facebook: 'https://www.facebook.com/' } },
  { id: 'quan-viet-88', ownerId: 'm-3', name: 'Quán Việt 88', storeType: 'Quán ăn', verificationStatus: 'none',
    description: 'Bún, phở và các món nướng kiểu miền Nam.', logo: null, cover: null, area: 'peninsula', address: 'Areia Preta, Macao', latitude: 22.2074, longitude: 113.5503,
    openingHours: except(1, ['10:30', '14:30'], ['17:00', '23:30']), followerCount: 87, contacts: { phone: '+853 0000 0003', zalo: 'https://zalo.me/', tiktok: 'https://www.tiktok.com/' } },
  { id: 'com-tam-123', ownerId: 'm-4', name: 'Cơm Tấm 123', storeType: 'Quán ăn', verificationStatus: 'none',
    description: 'Cơm tấm, xôi và món cơm phần mang đi.', logo: null, cover: null, area: 'cotai', address: 'Cotai, Macao', latitude: null, longitude: null,
    openingHours: except(0, ['10:00', '21:00']), followerCount: 41, contacts: { phone: '+853 0000 0004' } },
  { id: 'cho-viet-taipa', ownerId: 'm-5', name: 'Tạp Hóa Việt Taipa', storeType: 'Cửa hàng tạp hóa', verificationStatus: 'none',
    description: 'Thực phẩm khô, gia vị và đồ gia dụng Việt Nam.', logo: null, cover: null, area: 'taipa', address: 'Taipa, Macao', latitude: 22.1569, longitude: 113.5560,
    openingHours: daily(['09:00', '22:00']), followerCount: 210, contacts: { phone: '+853 0000 0005', whatsapp: '+853 0000 0005', messenger: 'https://www.messenger.com/' } },
  { id: 'tho-viet', ownerId: 'm-6', name: 'Thợ Việt Macao', storeType: 'Dịch vụ tại nhà', verificationStatus: 'none',
    description: 'Nhận chuyển nhà trọn gói và sửa điện nước nhỏ.', logo: null, cover: null, area: 'peninsula', address: 'Macao', latitude: null, longitude: null,
    openingHours: daily(['08:00', '20:00']), followerCount: 33, contacts: { phone: '+853 0000 0006', zalo: 'https://zalo.me/' } },
];

const food = (id, storeId, title, description, price, priceUnit, dishType, tags, images, minutes, likes, extra = {}) => ({
  id, storeId, ownerId: STORES.find((s) => s.id === storeId).ownerId, category: 'am-thuc', title, description, price, currency: 'MOP', priceUnit,
  available: true, featured: false, images: images.map(photo), publishedAt: ago(minutes), favoriteCount: likes, status: 'published',
  attributes: { dishType, tags }, ...extra,
});
const item = (id, category, title, description, price, attributes, minutes, extra = {}) => ({
  id, storeId: null, ownerId: LISTING_OWNERS[id] ?? null, sellerName: PEOPLE.find((p) => p.id === LISTING_OWNERS[id])?.displayName ?? t('member'), category, title, description, price, currency: 'MOP', priceUnit: '',
  available: true, featured: false, images: [], publishedAt: ago(minutes), favoriteCount: 0, status: 'published', area: 'peninsula',
  contacts: { phone: '+853 0000 0099' }, attributes, ...extra,
});

export const LISTINGS = [
  food('pho-bo-ha-noi', 'pho-viet-nam', 'Phở bò Hà Nội', 'Nước dùng ninh xương đậm đà, bánh phở mềm, thịt bò tươi và hành lá. Ăn kèm rau thơm, chanh và ớt tươi để riêng.', 60, 'tô', 'Phở & Bún', ['Không cay', 'Ăn sáng', 'Đặc biệt'], ['pho-bo', 'pho-bo-2', 'quan-an'], 10, 124, { featured: true }),
  food('banh-mi-thit', 'banh-mi-abc', 'Bánh mì thịt đặc biệt', 'Vỏ giòn, pate béo, thịt nguội, dưa leo và đồ chua. Có thể bớt ớt khi gọi.', 35, 'ổ', 'Bánh mì & Cuốn', ['Mang đi', 'Ăn sáng'], ['banh-mi'], 25, 98, { featured: true }),
  food('bun-thit-nuong', 'quan-viet-88', 'Bún thịt nướng', 'Thịt nướng thơm, bún tươi, rau sống, đậu phộng và nước mắm chua ngọt.', 50, 'tô', 'Phở & Bún', ['Không cay', 'Bữa trưa'], [], 40, 76),
  food('com-tam-suon', 'com-tam-123', 'Cơm tấm sườn bì', 'Sườn ướp nướng, bì, trứng ốp la và đồ chua, chan nước mắm nhà làm.', 58, 'phần', 'Cơm & Xôi', ['Bữa trưa', 'No bụng'], [], 1 * H, 52),
  food('bun-bo-hue', 'quan-viet-88', 'Bún bò Huế', 'Nước dùng thơm sả, vị cay nhẹ, bắp bò và chả.', 55, 'tô', 'Phở & Bún', ['Cay nhẹ'], ['bun-bo'], 3 * H, 67, { featured: true }),
  food('goi-cuon', 'pho-viet-nam', 'Gỏi cuốn tôm thịt', 'Tôm, thịt, bún và rau xanh cuốn trong ngày, chấm sốt đậu phộng.', 38, '2 cuốn', 'Bánh mì & Cuốn', ['Ít dầu', 'Không cay'], [], 5 * H, 45, { available: false }),
  food('xoi-man', 'com-tam-123', 'Xôi mặn chà bông', 'Xôi nếp dẻo với chà bông, lạp xưởng và hành phi.', 30, 'hộp', 'Cơm & Xôi', ['Ăn sáng', 'Mang đi'], [], 8 * H, 21),
  food('ca-phe-sua-da', 'banh-mi-abc', 'Cà phê sữa đá', 'Cà phê phin pha đậm, sữa đặc và đá.', 22, 'ly', 'Chè & Đồ uống', ['Mang đi'], ['ca-phe'], 1 * D, 39),
  food('pho-ga', 'pho-viet-nam', 'Phở gà ta', 'Nước dùng gà trong, thịt gà xé và lá chanh.', 58, 'tô', 'Phở & Bún', ['Không cay'], ['pho-ga'], 2 * D, 48),

  item('gao-st25', 'cho-viet', 'Gạo thơm và gia vị Việt', 'Gạo, nước mắm, bánh tráng và gia vị nấu phở. Ghé cửa hàng để xem đủ mặt hàng.', 95, { productType: 'Thực phẩm', condition: 'Mới' }, 2 * H, { storeId: 'cho-viet-taipa', ownerId: 'm-5', priceUnit: 'túi 5 kg', images: [photo('gao')], favoriteCount: 31 }),
  item('phong-taipa', 'tim-tro', 'Phòng riêng gần bến xe Taipa', 'Phòng sạch, có điều hòa và wifi, phù hợp người đi làm. Hẹn xem phòng trước khi quyết định.', 2800, { roomType: 'Phòng riêng', size: 12, deposit: '1 tháng tiền phòng', terms: 'Không hút thuốc trong phòng' }, 4 * H, { area: 'taipa', priceUnit: 'tháng', images: [photo('phong-tro')], favoriteCount: 18 }),
  item('giuong-duoi-pen', 'tim-tro', 'Giường tầng dưới gần chợ Đỏ', 'Phòng nữ bốn người, sạch, có tủ khóa riêng. Đi bộ ra trạm xe buýt vài phút.', 1300, { roomType: 'Giường tầng dưới', deposit: '1 tháng', utilities: 'Chia đều mỗi người', utilitiesNote: 'khoảng 120 MOP', moveIn: ago(D).slice(0, 10), people: 4, amenities: ['Điều hòa', 'Wifi', 'Máy giặt'] }, 26 * H, { area: 'peninsula', priceUnit: 'tháng', favoriteCount: 6 }),
  item('giuong-tren-taipa', 'tim-tro', 'Còn một giường tầng trên', 'Phòng nam ba người, có bếp nấu ăn, gần siêu thị.', 1100, { roomType: 'Giường tầng trên', deposit: 'Không cọc', utilities: 'Đã gồm trong giá', moveIn: ago(-12 * D).slice(0, 10), people: 3, amenities: ['Wifi', 'Bếp'] }, 27 * H, { area: 'taipa', priceUnit: 'tháng', favoriteCount: 3 }),
  item('tim-viec-phu-bep', 'viec-lam', 'Tìm việc phụ bếp buổi tối', 'Đã làm phụ bếp quán Việt, siêng năng, làm được từ 6 giờ tối.', null, { jobKind: 'Tìm việc', position: 'Phụ bếp', jobType: 'Bán thời gian', workHours: 'Từ 6 giờ tối', languages: ['Tiếng Việt', 'Tiếng Quảng Đông'], experience: 'Từ 1 năm trở lên' }, 28 * H, { area: 'peninsula', favoriteCount: 2 }),
  item('cho-noi-com', 'thanh-ly', 'Cho nồi cơm điện còn dùng tốt', 'Nồi 1 lít, vẫn nấu bình thường. Người nhận tự tới lấy.', 0, { condition: 'Đã qua sử dụng', reason: 'Về nước' }, 29 * H, { area: 'peninsula', favoriteCount: 4 }),
  item('phuc-vu-nha-hang', 'viec-lam', 'Tuyển nhân viên phục vụ', 'Phục vụ bàn tại nhà hàng Việt, có đào tạo. Ca làm trao đổi khi phỏng vấn.', 9000, { position: 'Nhân viên phục vụ', jobType: 'Toàn thời gian', requirements: 'Giao tiếp tiếng Trung cơ bản. Có giấy phép lao động hợp lệ.' }, 6 * H, { area: 'cotai', priceUnit: 'tháng', images: [photo('phuc-vu')], favoriteCount: 12 }),
  item('chuyen-nha-tron-goi', 'sua-chuyen-nha', 'Chuyển nhà trọn gói', 'Đóng gói, bốc xếp và vận chuyển trong Macao. Báo giá sau khi xem đồ.', null, { serviceType: 'Chuyển nhà', scope: 'Đóng gói, bốc xếp, vận chuyển', provider: 'Thợ Việt Macao' }, 9 * H, { storeId: 'tho-viet', ownerId: 'm-6', favoriteCount: 9 }),
  item('gui-do-ha-noi', 'gui-do', 'Nhận gửi đồ về Hà Nội', 'Gom hàng cuối tuần. Người gửi tự khai báo nội dung hàng.', 45, { direction: 'Macao → Việt Nam', schedule: 'Thứ Bảy hàng tuần', restrictions: 'Chất lỏng, pin rời, hàng cấm' }, 11 * H, { priceUnit: 'kg', images: [photo('gui-do')], favoriteCount: 7 }),
  item('ban-lam-viec', 'thanh-ly', 'Bàn làm việc gỗ', 'Bàn còn chắc chắn. Người mua tự đến lấy.', 250, { condition: 'Đã qua sử dụng', reason: 'Chuyển nhà' }, 1 * D, { area: 'taipa', images: [photo('ban-lam-viec')], favoriteCount: 5 }),
  item('ve-macao-ha-noi', 've-may-bay', 'Hỗ trợ tìm vé Macao – Hà Nội', 'Tư vấn lịch bay và hành lý. Giá vé theo thời điểm hỏi.', null, { route: 'Macao – Hà Nội', provider: 'Đại lý mẫu' }, 2 * D, { images: [photo('may-bay')], favoriteCount: 6 }),
  item('nail-taipa', 'lam-dep', 'Sơn gel và chăm sóc móng', 'Nhận khách theo lịch hẹn.', 120, { beautyType: 'Nail', duration: '60 – 90 phút' }, 2 * D, { area: 'taipa', images: [photo('nail')], favoriteCount: 14 }),
  item('iphone-13-pro', 'cong-nghe', 'iPhone 13 Pro 128GB', 'Máy hoạt động bình thường, gặp trực tiếp để kiểm tra trước khi mua.', 2300, { deviceType: 'Điện thoại', condition: 'Đã qua sử dụng', brand: 'Apple' }, 3 * D, { images: [photo('dien-thoai')], favoriteCount: 11 }),
  item('tim-ban-da-bong', 'rao-vat', 'Tìm thêm người đá bóng tối thứ Năm', 'Nhóm đá vui, chia tiền sân. Mới chơi cũng tham gia được.', null, { adType: 'Cần tìm' }, 3 * D, { favoriteCount: 4 }),
  item('dich-ho-so', 'giay-to-dich-vu', 'Dịch hồ sơ Việt – Trung', 'Dịch giấy tờ cá nhân. Hỏi trước cơ quan nhận hồ sơ về yêu cầu công chứng.', 150, { docService: 'Dịch thuật', provider: 'Dịch giả mẫu', conditions: 'Gửi bản chụp rõ nét' }, 4 * D, { priceUnit: 'trang', favoriteCount: 8 }),
];

// Những người đang theo dõi tài khoản mẫu (thay cho truy vấn count ở Giai đoạn 2).
export const DEMO_FOLLOWERS = ['m-1', 'm-3', 'm-5'];
// Câu thông báo do ứng dụng viết nên đi qua bản dịch; tên người, tên món và lời bình luận giữ nguyên.
export const DEMO_NOTIFICATIONS = [
  { id: 'n4', type: 'like', title: t('notif.like', { name: 'Thu Lan' }), body: 'Sáng chủ nhật, một ly cà phê sữa đá…', link: '#/bai/p-ca-phe', createdAt: ago(12) },
  { id: 'n5', type: 'comment', title: t('notif.comment', { name: 'Thu Lan' }), body: '“Quán nào thế bạn ơi?”', link: '#/bai/p-ca-phe', createdAt: ago(20) },
  { id: 'n1', type: 'follow', title: t('notif.follow', { name: 'Phở Việt Nam' }), body: t('notif.followBody'), link: '#/cua-hang/pho-viet-nam', createdAt: ago(35) },
  { id: 'n2', type: 'listing', title: t('notif.listing', { name: 'Quán Việt 88' }), body: t('notif.available', { name: 'Bún thịt nướng' }), link: '#/tin/bun-thit-nuong', createdAt: ago(5 * H) },
  { id: 'n3', type: 'system', title: t('notif.welcome'), body: t('notif.welcomeBody'), link: '#/tai-khoan/tro-giup', createdAt: ago(2 * D) },
];
