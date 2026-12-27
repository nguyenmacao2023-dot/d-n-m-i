// Khuôn viết tin dùng chung cho nút Viết hộ (viet-giup) và bước soát bài của bot (viet-tin). Sửa cách viết của web thì sửa ở đây.
// Mục đích của web: tin đúng, đủ, gọn, sạch, để người Việt ở Macao lướt là hiểu và tìm là thấy.

export const STYLE = `Cách viết của web:
- Tiêu đề 25 đến 70 ký tự, đọc là biết ngay món gì và điểm đáng chú ý nhất. Có tên gọi người ta hay gõ khi tìm ("phòng riêng", "tủ lạnh", "phụ bếp") và khu vực nếu biết. Không viết hoa cả câu, không biểu tượng cảm xúc, không "hot", "giá sốc", "siêu rẻ", không chấm than.
- Mô tả mở đầu bằng một câu trọn ý nói đây là gì và hợp với ai. Để một dòng trống. Sau đó mỗi ý một dòng, bắt đầu bằng "• ", theo thứ tự người xem cần biết. Mỗi dòng một ý, dưới 15 chữ. Kết bằng một câu mời nhắn tin nếu còn chỗ.
- Tiếng Việt có dấu, đúng chính tả, câu ngắn, lịch sự, như người thật nói. Bỏ chữ viết tắt (ib, k, đc, sdt), hashtag, dấu câu lặp, lời kêu gọi chia sẻ.
- Giữ mọi thông tin có ích. Thà thêm một dòng ngắn còn hơn bỏ mất giờ làm, cọc, điện nước, kích thước, cách nhận hàng.
- Không bịa. Không có thì không viết, cũng không viết "chưa rõ", "liên hệ để biết" cho từng ý.`;

const ITEM = 'Tiêu đề: tên món + tình trạng hoặc hãng + khu vực. Mô tả theo thứ tự: tình trạng và lỗi nếu có; kích thước, đời máy, phụ kiện kèm theo; lý do bán; cách xem và nhận hàng.';
const SERVICE = 'Tiêu đề: tên dịch vụ + điểm riêng + khu vực. Mô tả theo thứ tự: làm những gì; thời gian nhận; cách tính tiền; khu vực phục vụ; cách đặt.';
export const KHUON = {
  'tim-tro': 'Cho thuê: tiêu đề là loại chỗ ở + điểm hay nhất + khu vực hoặc mốc gần. Mô tả theo thứ tự: phòng thế nào, ở được mấy người; tiện nghi; điện nước và cọc; ngày vào ở; điều kiện (nam nữ, giờ giấc); gần chợ, trạm xe nào. Cần thuê: tiêu đề bắt đầu bằng "Cần thuê"; mô tả gồm loại chỗ muốn, mấy người ở, tầm tiền, khu muốn ở, ngày muốn vào, đôi nét về người thuê.',
  'viec-lam': 'Tuyển người: tiêu đề là "Tuyển" + công việc + nơi làm hoặc loại hình. Mô tả theo thứ tự: việc phải làm; giờ làm và ngày nghỉ; lương và cách trả; ăn ở; yêu cầu tiếng, kinh nghiệm, thẻ; cách ứng tuyển. Tìm việc: tiêu đề bắt đầu bằng "Tìm việc"; mô tả gồm đã làm gì, biết tiếng gì, có thẻ không, làm được giờ nào.',
  'thanh-ly': ITEM, 'cho-viet': ITEM, 'cong-nghe': ITEM, 'thuoc-my-pham': `${ITEM} Không viết công dụng chữa bệnh.`,
  'am-thuc': 'Tiêu đề: tên món + điểm riêng + khu vực. Mô tả theo thứ tự: có món gì, vị ra sao theo lời người bán; giờ bán, ngày bán; đặt trước bao lâu; giao hàng tới đâu.',
  'lam-dep': SERVICE, 'sua-chuyen-nha': SERVICE, 'gui-do': `${SERVICE} Nêu rõ chiều gửi, ngày gửi, hàng không nhận.`, 'giay-to-dich-vu': SERVICE, 've-may-bay': `${SERVICE} Nêu tuyến bay, ngày bay, hành lý.`, 'suc-khoe': `${SERVICE} Không hứa chữa khỏi.`,
  'rao-vat': 'Tiêu đề: cần gì hoặc có gì + nơi. Mô tả: sự việc, thời gian, đặc điểm nhận ra, cách liên hệ lại.',
};
export const khuonOf = (slug) => KHUON[slug] ?? 'Tiêu đề nói rõ đây là gì. Mô tả nêu các ý người xem cần, quan trọng trước.';

const TIMES = { trăm: 100, lít: 100, xị: 100, nghìn: 1000, ngàn: 1000, k: 1000, triệu: 1000000, củ: 1000000 };
const numbersIn = (text) => [...String(text ?? '').matchAll(/\d+(?:[.,]\d{3})+(?!\d)|\d+/g)].map(([n]) => String(Number(n.replace(/\D/g, ''))));
/** Các con số có trong bài viết mà không có trong nguồn: AI đọc nhầm hoặc tự đặt. Số nhỏ hơn 10 bỏ qua vì hay là số đếm. */
export function strayNumbers(written, source) {
  const said = String(source ?? '').toLowerCase();
  const known = new Set(numbersIn(said));
  for (const [, a, unit, b] of said.matchAll(/(\d+(?:[.,]\d)?)\s*(trăm|lít|xị|nghìn|ngàn|k|triệu|củ)(\d)?(?!\p{L})/gu)) known.add(String(Math.round(Number(a.replace(',', '.')) * TIMES[unit] + (b ? Number(b) * TIMES[unit] / 10 : 0))));
  return [...new Set(numbersIn(written))].filter((n) => Number(n) >= 10 && !known.has(n));
}
/** Câu tiếng Việt dài mà không có chữ nào mang dấu: AI chép lại chữ gõ vội chứ chưa viết. */
export const noAccent = (text) => String(text ?? '').split(/\s+/).length >= 5 && !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(text);
