// Tạo assets/data/chia-se.json: tên, mô tả, ảnh của địa điểm, cơ quan, bài pháp luật, danh mục và trang công cụ, để api/page.mjs điền thẻ chia sẻ mà không phải nạp mã của ứng dụng.
// Chạy lại sau khi sửa js/data/places.js, js/data/gov-places.js, js/data/law.js, js/data/law-vn.js hoặc hai bảng dưới đây:  node tools/chia-se.mjs     (tests/chia-se.test.mjs báo lỗi nếu quên)
import { writeFileSync } from 'node:fs';

// Tên và mô tả hiện trên Google. Chỉ viết điều trang đó thật sự có.
const CATEGORY = {
  'cho-viet': ['Chợ Việt ở Macao: thực phẩm, đồ gia dụng, quần áo', 'Người Việt ở Macao bán thực phẩm, đồ gia dụng, quần áo và hàng khác. Xem giá, khu vực rồi nhắn trực tiếp cho người bán.'],
  'tin-tuc-luat': ['Tin tức và luật cho người Việt ở Macao', 'Tin cộng đồng, lao động, cư trú và đời sống do người Việt ở Macao đăng, có ghi nguồn.'],
  'am-thuc': ['Món Việt ở Macao: phở, bún, cơm, bánh mì, chè', 'Quán Việt và người nấu món Việt ở Macao, Taipa, Cotai, Coloane. Xem món còn bán, giá và nhắn đặt trực tiếp.'],
  'tim-tro': ['Thuê phòng trọ ở Macao: phòng riêng, ở ghép, giường tầng', 'Phòng trọ cho người Việt ở Macao, Taipa, Cotai và Coloane. Xem giá, tiền cọc, điện nước, ngày vào ở rồi nhắn cho chủ nhà. Đăng được cả tin cần thuê.'],
  'viec-lam': ['Việc làm ở Macao cho người Việt', 'Tin tuyển người và tìm việc ở Macao: phục vụ, bếp, trông trẻ, dọn dẹp, bán hàng. Xem lương, giờ làm, ăn ở rồi nhắn trực tiếp.'],
  'sua-chuyen-nha': ['Sửa nhà, chuyển nhà ở Macao', 'Người Việt nhận chuyển nhà, sửa điện nước và sửa chữa chung ở Macao. Xem phạm vi công việc, giá và nhắn trực tiếp.'],
  'gui-do': ['Gửi đồ Việt Nam – Macao', 'Người nhận gửi đồ hai chiều Việt Nam và Macao. Xem chiều gửi, giá và nhắn hỏi trước khi gửi.'],
  'thanh-ly': ['Thanh lý đồ cũ ở Macao', 'Đồ cũ người Việt ở Macao bán lại hoặc cho tặng. Xem ảnh, tình trạng, lý do thanh lý và giá.'],
  've-may-bay': ['Vé máy bay Macao – Việt Nam', 'Tin về vé máy bay do người Việt ở Macao đăng: tuyến bay, ngày đi, hãng hoặc đơn vị bán vé. Chợ không đặt vé, hãy hỏi trực tiếp người đăng.'],
  'lam-dep': ['Làm đẹp ở Macao: nail, tóc, da, trang điểm', 'Người Việt nhận làm nail, tóc, chăm sóc da và trang điểm ở Macao. Xem dịch vụ, giá rồi nhắn hỏi trực tiếp.'],
  'cong-nghe': ['Điện thoại, máy tính, phụ kiện ở Macao', 'Người Việt ở Macao mua bán điện thoại, máy tính, phụ kiện và nhận sửa chữa. Xem tình trạng máy và giá.'],
  'thuoc-my-pham': ['Thuốc và mỹ phẩm Việt ở Macao', 'Mỹ phẩm, đồ chăm sóc cá nhân và sản phẩm nhà thuốc do người Việt ở Macao đăng, có lưu ý an toàn khi mua.'],
  'gui-tien': ['Gửi tiền từ Macao về Việt Nam', 'Tin của đơn vị chuyển tiền, có ghi thông tin giấy phép để bạn tự kiểm tra. Chợ không chuyển tiền và không giữ tiền. Có sổ so sánh phí và tỷ giá giữa các nơi gửi.'],
  'rao-vat': ['Rao vặt người Việt ở Macao', 'Cần tìm, cho tặng, sự kiện và các tin rao khác của người Việt ở Macao.'],
  'suc-khoe': ['Sức khỏe cho người Việt ở Macao', 'Phòng khám, nha khoa và dịch vụ sức khỏe do người Việt ở Macao đăng. Có sẵn danh sách bệnh viện, trung tâm y tế công ở Macao.'],
  'giay-to-dich-vu': ['Giấy tờ và dịch vụ cho người Việt ở Macao', 'Người nhận dịch thuật, làm giấy tờ và phiên dịch ở Macao. Có sẵn địa chỉ các cơ quan làm thủ tục.'],
};
const PAGE = {
  'phap-luat': ['Pháp luật và thủ tục cho người Việt ở Macao', 'Bài tóm tắt tiếng Việt về lao động, cư trú, giấy tờ, thuế, giao thông ở Macao và quy định của Việt Nam, kèm liên kết tới trang chính thức. Không phải tư vấn pháp lý.'],
  'co-quan': ['Cơ quan và dịch vụ công ở Macao', 'Địa chỉ, tên tiếng Trung và việc làm được ở từng cơ quan, bệnh viện, trung tâm y tế của Macao, viết bằng tiếng Việt.'],
  'dia-diem': ['Địa điểm tham quan ở Macao', 'Di sản, bảo tàng, công viên và khu vui chơi ở Macao, giới thiệu bằng tiếng Việt, có bản đồ.'],
  'su-kien': ['Sự kiện ở Macao tháng này', 'Lễ hội, biểu diễn, triển lãm ở Macao trong tháng này và tháng sau, lấy từ trang của Cục Du lịch Macao.'],
  'cua-hang': ['Cửa hàng của người Việt ở Macao', 'Quán ăn và cửa hàng của người Việt ở Macao: giờ mở cửa, địa chỉ, món và hàng đang bán.'],
  'ban-do': ['Bản đồ Macao tiếng Việt', 'Quán Việt, cơ quan, bệnh viện, điểm tham quan và phòng trọ trên một bản đồ Macao.'],
  'xe-buyt': ['Xe buýt Macao bằng tiếng Việt', 'Tra tuyến và trạm xe buýt Macao, tên trạm kèm tiếng Trung để đối chiếu ngoài đường.'],
  'ty-gia': ['Tỷ giá MOP, HKD, CNY, USD sang VND', 'Đổi nhanh tiền Macao, Hồng Kông, nhân dân tệ, đô la sang tiền Việt. Tỷ giá tham khảo, có thể khác nơi đổi tiền.'],
  'tinh-luong': ['Tính lương ở Macao, đổi ra tiền Việt', 'Đổi lương giờ, ngày, tuần, tháng qua lại và xem bằng bao nhiêu tiền Việt.'],
  'chia-tien': ['Chia tiền phòng, điện nước khi ở ghép', 'Chia tiền nhà và tiền điện nước cho từng người, tính được theo số ngày ở, rồi gửi kết quả cho cả phòng.'],
  'giay-to': ['Nhắc hạn giấy tờ khi sống ở Macao', 'Ghi ngày hết hạn hộ chiếu, thẻ lao động, hợp đồng nhà. Mở ứng dụng là thấy giấy nào sắp hết hạn, và đưa được vào lịch của máy để máy nhắc.'],
  'so-gui-tien': ['So sánh chỗ gửi tiền về Việt Nam', 'Nhập phí và tỷ giá của từng nơi để biết người nhà nhận được bao nhiêu.'],
  'cau-noi': ['Câu tiếng Quảng Đông thường dùng ở Macao', 'Câu nói khi mua bán, đi làm, thuê nhà, đi lại, khám bệnh và khi gặp chuyện, có chữ Hán và phiên âm.'],
  lich: ['Lịch âm Việt Nam và ngày lễ Macao', 'Xem ngày âm lịch, ngày lễ của Việt Nam và Macao trên cùng một tờ lịch.'],
  'thoi-tiet': ['Thời tiết Macao và dự báo 7 ngày', 'Nhiệt độ, độ ẩm, gió và dự báo bảy ngày ở Macao bằng tiếng Việt.'],
};

const saved = new Map();
globalThis.localStorage ??= { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
export async function shareData() {
  const { PLACES } = await import('../js/data/places.js');
  const { OFFICES } = await import('../js/data/gov-places.js');
  const { ALL } = await import('../js/data/law.js');
  const { CATEGORIES } = await import('../js/data/categories.js');
  const row = (p, text) => [p.name, text, p.photo?.src ?? null];
  const missing = CATEGORIES.filter((c) => !CATEGORY[c.slug]).map((c) => c.slug);
  if (missing.length) throw new Error(`Thiếu tên và mô tả của danh mục: ${missing}`);
  return {
    trang: Object.fromEntries(Object.entries(PAGE).map(([id, [title, text]]) => [id, [title, text, null]])),
    'danh-muc': Object.fromEntries(CATEGORIES.map((c) => [c.slug, [...CATEGORY[c.slug], null]])),
    'phap-luat': Object.fromEntries(ALL.map(({ id, checked, text: { vi } }) => [id, [vi.title, vi.change, null, [`Ai cần biết: ${vi.who}`, ...vi.todo, `Đối chiếu với trang chính thức ngày ${checked.split('-').reverse().join('/')}. Bản tóm tắt, không phải tư vấn pháp lý.`]]])),
    'dia-diem': Object.fromEntries(PLACES.map((p) => [p.id, row(p, p.about ?? '')])),
    'co-quan': Object.fromEntries(OFFICES.filter((p) => !p.reused).map((p) => [p.id, row(p, [p.about, p.does.join('. '), p.addr?.[1] ?? p.addr?.[0]].filter(Boolean).join('. '))])),
  };
}
export const FILE = new URL('../assets/data/chia-se.json', import.meta.url);
export const write = (data) => `${JSON.stringify(data, null, 1)}\n`;
if (process.argv[1]?.endsWith('chia-se.mjs')) writeFileSync(FILE, write(await shareData()));
