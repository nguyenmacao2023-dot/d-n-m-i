// Lương thật của nghề mình (#/luong-nghe): phép tính gộp, dùng chung cho chế độ Xem thử, bộ giả của bài thử trình duyệt và bài thử logic.
// Database thật tự tính bằng hàm luong_xem trong supabase/proposals/luong_nghe.sql; hai nơi phải ra cùng con số (tests/luong-nghe.test.mjs và luong_nghe_test.sql dùng chung một bộ số).
// Tệp này không đụng tới trình duyệt hay ngôn ngữ, để Node chạy thẳng được.

/** Danh sách nghề cố định. Tin việc làm ghi nghề bằng chữ tự do nên không dùng lại được; đây là các nghề phổ biến của lao động nước ngoài ở Macao. */
export const JOBS = ['phuc-vu', 'bep', 'don-phong', 'giup-viec', 'bao-ve', 'xay-dung', 'ban-hang', 'lam-dep', 'khac'];
export const JOB_AREAS = ['peninsula', 'taipa', 'cotai', 'coloane'];
/** min: nhóm dưới 5 bản báo thì không hiện gì. perkMin, perkRound: ba tỷ lệ bao ăn, bao ở, tăng ca chỉ hiện khi nhóm có từ 10 bản và làm tròn tới 10%, để một người mới vào nhóm nhỏ không bị đoán ra câu trả lời. trim: bỏ 5% hai đầu. round: làm tròn tới 100 MOP. newHours: tài khoản mới tạo chưa đủ 24 giờ thì chưa tính. */
export const PAY_RULES = { pay: [3000, 60000], fee: [0, 150000], min: 5, perkMin: 10, perkRound: 10, trim: 0.05, round: 100, newHours: 24 };

/** Phân vị kiểu nội suy thẳng, y như percentile_cont của Postgres. `sorted` đã xếp tăng dần. */
export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const at = (sorted.length - 1) * p;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}
/** Bỏ 5% số bản ở mỗi đầu (làm tròn xuống: dưới 20 bản thì không bỏ bản nào), để một hai con số bịa không kéo lệch khoảng. */
export function trimEnds(sorted) {
  const cut = Math.floor(sorted.length * PAY_RULES.trim);
  return sorted.slice(cut, sorted.length - cut);
}
export const roundPay = (n) => Math.round(n / PAY_RULES.round) * PAY_RULES.round;
const share = (rows, key) => (rows.length < PAY_RULES.perkMin ? null : Math.round((rows.filter((r) => r[key]).length * 100) / rows.length / PAY_RULES.perkRound) * PAY_RULES.perkRound);
const ascending = (list) => [...list].sort((a, b) => a - b);

/**
 * Số liệu gộp của một nghề. rows: mọi bản báo { userId, job, area, pay, meals, housing, overtime, fee, accountAt }.
 * Khu được hỏi mà chưa đủ 5 bản thì lùi về cả Macao (fallback: true). Cả Macao cũng chưa đủ thì chỉ trả về còn thiếu mấy người, không kèm con số nào.
 * mine: lương của chính người hỏi cho nghề này, lấy từ bản của họ (kể cả khi bản đó chưa được tính).
 */
export function summarize(rows, { job, area = null, me = null, now = Date.now() } = {}) {
  const old = now - PAY_RULES.newHours * 3600000;
  const counted = rows.filter((r) => r.job === job && !(Date.parse(r.accountAt) > old)); // không có ngày tạo thì coi là tài khoản cũ
  const inArea = area ? counted.filter((r) => r.area === area) : [];
  const local = inArea.length >= PAY_RULES.min;
  const scope = local ? inArea : counted;
  if (scope.length < PAY_RULES.min) return { enough: false, job, need: PAY_RULES.min - scope.length };
  const pays = trimEnds(ascending(scope.map((r) => r.pay)));
  const fees = ascending(scope.filter((r) => r.fee !== null && r.fee !== undefined).map((r) => r.fee));
  const feeKept = trimEnds(fees);
  const own = me ? rows.find((r) => r.job === job && r.userId === me) : null;
  return {
    enough: true, job, area: local ? area : null, fallback: Boolean(area) && !local, count: scope.length,
    low: roundPay(percentile(pays, 0.25)), mid: roundPay(percentile(pays, 0.5)), high: roundPay(percentile(pays, 0.75)),
    meals: share(scope, 'meals'), housing: share(scope, 'housing'), overtime: share(scope, 'overtime'),
    fee: fees.length >= PAY_RULES.min ? { low: roundPay(percentile(feeKept, 0.25)), high: roundPay(percentile(feeKept, 0.75)), count: fees.length } : null,
    mine: own ? own.pay : null,
  };
}

/** Thanh ngang: đoạn xanh là khoảng "phần lớn mọi người", chấm đỏ là lương của người xem. Trả về phần trăm chiều ngang; lương nằm ngoài thanh thì ghim vào mép. */
export function barOf({ low, high, mine }) {
  const pad = Math.max(high - low, 1000) * 0.75;
  const from = low - pad;
  const width = high + pad - from;
  const at = (n) => Math.round(Math.min(100, Math.max(0, ((n - from) / width) * 100)));
  return { from: at(low), to: at(high), mark: mine === null || mine === undefined ? null : Math.min(98, Math.max(2, at(mine))) };
}
/** Lương của mình so với mức giữa đã làm tròn: 'below', 'same' hay 'above'. */
export const versusMid = (mine, mid) => (mine < mid ? 'below' : mine > mid ? 'above' : 'same');

const whole = (text) => { const v = String(text ?? '').replace(/[\s.,]/g, ''); return /^\d{1,9}$/.test(v) ? Number(v) : v === '' ? null : NaN; };
const yesNo = (v) => (v === 'co' || v === true ? true : v === 'khong' || v === false ? false : null);
/**
 * Đọc biểu mẫu báo lương. errors: khóa của ô sai và loại lỗi ('need', 'range').
 * Chỉ nhận các giá trị trong danh sách và con số: không có chỗ nào cho chữ tự do, nên không ai ghi được tên người hay tên công ty.
 */
export function readReport(values) {
  const errors = {};
  const job = JOBS.includes(values.job) ? values.job : null;
  const area = JOB_AREAS.includes(values.area) ? values.area : null;
  const pay = whole(values.pay);
  const fee = whole(values.fee);
  const data = { job, area, pay, meals: yesNo(values.meals), housing: yesNo(values.housing), overtime: yesNo(values.overtime), fee };
  if (!job) errors.job = 'need';
  if (!area) errors.area = 'need';
  if (pay === null) errors.pay = 'need';
  else if (!(pay >= PAY_RULES.pay[0] && pay <= PAY_RULES.pay[1])) errors.pay = 'range';
  for (const key of ['meals', 'housing', 'overtime']) if (data[key] === null) errors[key] = 'need';
  if (fee !== null && !(fee >= PAY_RULES.fee[0] && fee <= PAY_RULES.fee[1])) errors.fee = 'range';
  return { data, errors };
}
