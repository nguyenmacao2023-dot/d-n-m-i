// Quy đổi lương, chia tiền phòng và so chỗ gửi tiền. Chỉ tính toán, không đọc ghi dữ liệu, không chứa chữ hiển thị.

/** Lương tối thiểu MOP từ 1/1/2026 (Luật 14/2025). Nguồn và ngày kiểm: bài 'luong-toi-thieu' trong data/law.js; đổi luật thì sửa cả hai, kiểm thử so hai nơi với nhau. */
export const MIN_WAGE = { 'giờ': 35, 'ngày': 280, 'tuần': 1680, 'tháng': 7280 };
export const PERS = Object.keys(MIN_WAGE);
export const WEEKS = 52 / 12; // số tuần trung bình của một tháng

/** Đổi một mức lương ra bốn cách tính, theo giờ làm mỗi ngày và ngày làm mỗi tuần. Đây là phép chia đều, không phải công thức trong luật. */
export function convertPay({ amount, per, hours, days }) {
  const week = hours * days;
  const hour = amount / { 'giờ': 1, 'ngày': hours, 'tuần': week, 'tháng': week * WEEKS }[per];
  return { 'giờ': hour, 'ngày': hour * hours, 'tuần': hour * week, 'tháng': hour * week * WEEKS, [per]: amount };
}
/* Lương quy về một tháng, CHỈ để xếp thứ tự và lọc tin việc làm (cột pay_month, supabase/proposals/salary_unit.sql). Lấy số mặc định của trang Tính lương:
   8 giờ một ngày, 6 ngày một tuần, tức 26 ngày và 208 giờ một tháng. Đổi ở đây thì đổi cả biểu thức trong tệp SQL và trong tests/trinh-duyet/may-chu-gia.mjs. Tin không ghi đơn vị: coi là lương tháng. */
export const PAY_MONTH = { 'giờ': 208, 'ngày': 26, 'tuần': WEEKS, 'tháng': 1 };
export const payMonth = (price, per) => (price === null || price === undefined ? null : Math.round(price * (PAY_MONTH[per] ?? 1) * 100) / 100);
/** Thiếu bao nhiêu so với lương tối thiểu của đúng cách trả đó; 0 là không thấp hơn. */
export const belowMinimum = (amount, per) => Math.max(0, MIN_WAGE[per] - amount);

const STEP = 10; // chia tới 0,1 MOP: đồng xu nhỏ nhất là 10 avos
/** Chia một khoản theo trọng số sao cho cộng lại đúng bằng khoản đó. Phần lẻ dồn cho người có số dư lớn nhất. */
export function share(total, weights) {
  const all = weights.reduce((a, b) => a + b, 0);
  if (!(all > 0)) return weights.map(() => 0);
  const units = Math.round(total * STEP);
  const exact = weights.map((w) => (units * w) / all);
  const out = exact.map(Math.floor);
  const order = exact.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const left = units - out.reduce((a, b) => a + b, 0); // luôn nhỏ hơn số người
  order.slice(0, left).forEach(([, i]) => { out[i] += 1; });
  return out.map((x) => x / STEP);
}
/** Tiền phòng chia đều theo đầu người; điện, nước và các khoản dùng chung chia theo số ngày ở. */
export function splitBill({ rent = 0, bills = 0 }, days) {
  const rents = share(rent, days.map(() => 1));
  const shared = share(bills, days);
  return days.map((_, i) => ({ rent: rents[i], bills: shared[i], total: Math.round((rents[i] + shared[i]) * STEP) / STEP }));
}

/** Tiền người nhà nhận được ở từng nơi (got), nhiều nhất lên trước. decimals: số lẻ của tiền quê nhà (peso 2, tiền Việt và rupiah 0). amount là tất cả số tiền bỏ ra, phí trừ vào đó trước khi đổi. places: [{ name, rate, fee }]; nơi chưa có tỷ giá hoặc phí ăn hết tiền thì bỏ qua. */
export const compareRemit = (amount, places, decimals = 0) => places.filter((p) => p.rate > 0 && p.fee >= 0 && p.fee < amount)
  .map((p) => ({ ...p, got: Math.floor(Math.round((amount - p.fee) * p.rate * 100) / 10 ** (2 - decimals)) / 10 ** decimals })).sort((a, b) => b.got - a.got);
