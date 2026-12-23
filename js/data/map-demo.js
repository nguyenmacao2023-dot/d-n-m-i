// DỮ LIỆU THỬ NGHIỆM cho Bản đồ người Việt. Không nơi nào dưới đây có thật; tọa độ chỉ là điểm bất kỳ trong khu vực.
// Chỉ hiện ở máy lập trình, bản Preview và chế độ Xem thử (xem showDemo trong js/services/vn-map.js), luôn kèm nhãn "Dữ liệu thử nghiệm".
// Không ghi số điện thoại, đánh giá hay dấu xác minh ở đây.
import { lang } from '../core/i18n.js';
const at = { vi: 0, 'zh-CN': 1, en: 2 }[lang] ?? 0;
const row = (id, kind, area, lat, lng, name, about, more = {}) => ({ id: `mau-${id}`, kind, area, lat, lng, name: name[at], about: about[at], address: '', ...more });
const EXAMPLE = [' (ví dụ)', '（示例）', ' (example)'][at];
export const DEMO_PLACES = [
  row('quan-an-1', 'quan-an', 'peninsula', 22.1969, 113.5405, ['Quán ăn mẫu 1', '示例餐馆 1', 'Sample eatery 1'], ['Ví dụ về một quán phở, bún trên bản đồ.', '地图上越南粉店的示例。', 'An example of a noodle place on the map.']),
  row('quan-an-2', 'quan-an', 'taipa', 22.1545, 113.5569, ['Quán ăn mẫu 2', '示例餐馆 2', 'Sample eatery 2'], ['Ví dụ về một quán bán mang về.', '外卖小店的示例。', 'An example of a takeaway place.']),
  row('cho-viet-1', 'cho-viet', 'peninsula', 22.2085, 113.5482, ['Chợ Việt mẫu', '示例越南杂货店', 'Sample Vietnamese grocery'], ['Ví dụ về nơi bán rau củ, gia vị Việt Nam.', '出售越南蔬菜和调料的示例。', 'An example of a shop with Vietnamese greens and spices.']),
  row('cua-hang-1', 'cua-hang', 'peninsula', 22.1932, 113.5437, ['Cửa hàng mẫu', '示例商店', 'Sample shop'], ['Ví dụ về một cửa hàng quần áo.', '服装店的示例。', 'An example of a clothing shop.']),
  row('nha-tro-1', 'nha-tro', 'peninsula', 22.2052, 113.5461, ['Nhà trọ mẫu', '示例出租房', 'Sample room'], ['Ví dụ về một phòng cho thuê. Vị trí nhà trọ chỉ nên ghi tới khu vực, không ghi số nhà.', '出租房的示例。位置只应标注到区域，不写门牌号。', 'An example of a room for rent. Rooms should be pinned to the area only, never the door number.'],
    { rent: `3,000 MOP${EXAMPLE}`, deposit: `3,000 MOP${EXAMPLE}` }),
  row('dich-vu-1', 'dich-vu', 'taipa', 22.1583, 113.5588, ['Dịch vụ mẫu', '示例服务', 'Sample service'], ['Ví dụ về một nơi nhận sửa điện nước.', '水电维修的示例。', 'An example of a home repair service.']),
];
