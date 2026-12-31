// Mục tiêu của tôi (#/muc-tieu): một mục tiêu, số tiền đích và sổ các lần gửi về. Chỉ tính toán: không đọc ghi dữ liệu, không chứa chữ hiển thị.
// Đây là sổ ghi của riêng người dùng. Không có tỷ giá, không có phí, không so nơi gửi: mọi số đều do người dùng tự ghi bằng đúng một loại tiền.

export const GOAL_CURRENCIES = ['VND', 'PHP', 'IDR', 'CNY', 'MOP'];
/** Số tiền lớn nhất nhận cho đích và cho một lần gửi, bằng mức tối đa của các ô tiền khác trong ứng dụng. */
export const MAX_GOAL = 999999999999;
export const MAX_SENDS = 400; // hơn ba mươi năm mỗi tháng gửi một lần
export const NAME_LENGTH = 40;
export const FIRST_DAY = '2000-01-01';

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Ngày có thật, dạng 2027-01-15 (2027-02-30 thì không). */
export const isRealDay = (v) => typeof v === 'string' && DAY.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= MAX_GOAL ? round2(n) : null);
const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
const cleanName = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '');

/** Mục tiêu đọc từ máy: { name, target, currency, sends: [{ id, date, amount }] }, lần gửi cũ trước mới sau. Dữ liệu hỏng thì trả null; lần gửi hỏng thì bỏ riêng lần đó. */
export function cleanGoal(raw) {
  const name = cleanName(raw?.name);
  const target = money(raw?.target);
  if (!name || !target || !GOAL_CURRENCIES.includes(raw.currency)) return null;
  const seen = new Set();
  const sends = (Array.isArray(raw.sends) ? raw.sends : [])
    .filter((s) => typeof s?.id === 'string' && s.id && !seen.has(s.id) && seen.add(s.id) && isRealDay(s.date) && s.date >= FIRST_DAY && money(s.amount))
    .map((s) => ({ id: s.id, date: s.date, amount: money(s.amount) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(-MAX_SENDS);
  return { name, target, currency: raw.currency, sends };
}

/** Lỗi của biểu mẫu mục tiêu: 'name' chưa có tên, 'target' số tiền đích chưa hợp lệ (trống, 0, âm, quá lớn), '' là được. */
export const goalError = ({ name, target }) => (!cleanName(name) ? 'name' : !money(target) ? 'target' : '');
/** Đặt mới hoặc sửa: giữ nguyên các lần đã ghi. Đã có lần gửi thì không đổi loại tiền, vì số đã ghi là số của loại tiền cũ. */
export function saveGoal(old, { name, target, currency }) {
  const sends = old?.sends ?? [];
  return cleanGoal({ name, target, currency: sends.length ? old.currency : currency, sends });
}

/** Lỗi của một lần gửi: 'date' ngày không có thật hoặc trước năm 2000, 'future' ngày chưa tới (theo ngày ở Macao), 'amount' số tiền trống, 0 hoặc âm, 'tooLarge', 'full' sổ đã đầy. */
export function sendError(goal, { date, amount }, today) {
  if (!isRealDay(date) || date < FIRST_DAY) return 'date';
  if (date > today) return 'future';
  if (typeof amount === 'number' && amount > MAX_GOAL) return 'tooLarge';
  if (!money(amount)) return 'amount';
  return goal.sends.length >= MAX_SENDS ? 'full' : '';
}
export const addSend = (goal, { id, date, amount }) => cleanGoal({ ...goal, sends: [...goal.sends, { id, date, amount }] });
export const dropSend = (goal, id) => ({ ...goal, sends: goal.sends.filter((s) => s.id !== id) });

/** Số tròn dễ nhớ (1, 2, 5 nhân lũy thừa của 10) đầu tiên không nhỏ hơn n. */
function niceFrom(n) {
  const base = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 5, 10].map((k) => k * base).find((x) => x >= n);
}
const nextNice = (x) => { const base = 10 ** Math.floor(Math.log10(x) + 1e-9); const k = Math.round(x / base); return (k < 2 ? 2 : k < 5 ? 5 : 10) * base; };
/** "Gửi thêm X mỗi tháng thì xong sớm N tháng": X là số tròn nhỏ nhất (từ khoảng 3% mức đang gửi, không quá mức đang gửi) làm bớt được ít nhất một tháng. Không có số nào như vậy thì trả null. */
export function fasterHint(left, average, monthsLeft) {
  if (!(left > 0) || !(average > 0) || !(monthsLeft >= 2)) return null;
  for (let extra = niceFrom(average * 0.03); extra <= average; extra = nextNice(extra)) {
    const months = Math.max(1, Math.ceil(left / (average + extra)));
    if (months < monthsLeft) return { extra, sooner: monthsLeft - months };
  }
  return null;
}

/** Mọi con số của trang, tính từ sổ và ngày hôm nay ở Macao (dạng 2027-01-15).
    months: số tháng có ghi lần gửi. average: tổng đã gửi chia cho số tháng tính từ tháng gửi đầu tới tháng gửi cuối; tháng đã qua mà không gửi cũng tính (để không tô hồng), tháng này chưa hết thì chưa tính là tháng trống.
    monthsLeft, hint: chỉ có khi sổ có từ 2 tháng dữ liệu và chưa tới đích; ít hơn thì null, không đoán.
    thisMonth: tổng, số lần và ngày gửi gần nhất của tháng này. */
export function goalStats(goal, today) {
  const sent = round2(goal.sends.reduce((n, s) => n + s.amount, 0));
  const yms = [...new Set(goal.sends.map((s) => s.date.slice(0, 7)))].sort();
  const todayYm = today.slice(0, 7);
  const span = yms.length ? Math.max(monthIndex(yms.at(-1)), monthIndex(todayYm) - 1) - monthIndex(yms[0]) + 1 : 0;
  const average = span ? sent / span : 0;
  const isDone = sent >= goal.target;
  const left = isDone ? 0 : round2(goal.target - sent);
  const percent = isDone ? 100 : Math.min(99, Math.floor((sent / goal.target) * 100));
  const canGuess = !isDone && yms.length >= 2 && average > 0;
  const monthsLeft = canGuess ? Math.max(1, Math.ceil(left / average)) : null;
  const now = goal.sends.filter((s) => s.date.startsWith(`${todayYm}-`));
  return { sent, left, percent, isDone, months: yms.length, average, monthsLeft, hint: canGuess ? fasterHint(left, average, monthsLeft) : null,
    thisMonth: { total: round2(now.reduce((n, s) => n + s.amount, 0)), count: now.length, last: now.at(-1)?.date ?? null } };
}
