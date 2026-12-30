// Số mẫu của trang Lương thật của nghề mình ở chế độ Xem thử: do máy tự sinh theo công thức, KHÔNG phải lương của ai. Không nhập gì để Node chạy thẳng được trong bài thử.
/* [nghề, khu, số bản, lương thấp nhất, bước, % bao ăn, % bao ở, % tăng ca trả đủ, phí thấp nhất, bước phí, cứ mấy người thì một người điền phí].
   Bảo vệ chỉ có 3 bản và Xây dựng, Làm đẹp, Việc khác chưa có bản nào: để thấy màn "chưa đủ người báo". Phục vụ ở Taipa có 3 bản: để thấy lùi về cả Macao. */
const SEED = [
  ['phuc-vu', 'cotai', 47, 7300, 95, 81, 64, 58, 7000, 600, 2], ['phuc-vu', 'peninsula', 12, 7000, 220, 60, 40, 50, 6000, 900, 2], ['phuc-vu', 'taipa', 3, 8000, 400, 67, 33, 67, 7000, 0, 3],
  ['bep', 'cotai', 9, 9500, 450, 90, 60, 55, 8000, 1500, 2], ['bep', 'peninsula', 7, 8800, 500, 70, 30, 40, 7000, 1500, 3],
  ['don-phong', 'cotai', 14, 7200, 130, 70, 75, 60, 9000, 700, 2], ['giup-viec', 'peninsula', 6, 4800, 300, 100, 83, 33, 6000, 1000, 1],
  ['ban-hang', 'peninsula', 8, 8200, 350, 25, 10, 60, 5000, 1200, 4], ['bao-ve', 'cotai', 3, 9800, 300, 30, 30, 70, 0, 0, 9],
];
/** Con số cố định theo thứ tự, để ảnh chụp và bài thử không đổi giữa các lần mở. */
const pick = (i, percent) => ((i * 37 + 11) % 100) < percent;
export const DEMO_PAY = SEED.flatMap(([job, area, n, from, step, meals, housing, overtime, fee, feeStep, every]) => Array.from({ length: n }, (_, i) => ({
  userId: `mau-${job}-${area}-${i}`, job, area, pay: from + step * i, meals: pick(i, meals), housing: pick(i + 1, housing), overtime: pick(i + 2, overtime),
  fee: i % every === 0 ? fee + feeStep * (i % 17) : null, accountAt: '2026-01-01T00:00:00.000Z' })));
