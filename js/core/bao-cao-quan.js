// "Quán của bạn tuần này": cộng số theo tuần và chọn lời gợi ý. Chỉ là phép tính và luật soạn sẵn, không gọi mạng, không dùng AI.
// Số liệu lấy từ store_stats (mỗi cửa hàng mỗi ngày một dòng): lượt xem, bấm liên hệ, bấm chỉ đường; langs là bảng đếm ngôn ngữ giao diện của người xem (bao_cao_quan.sql).

/** Dưới chừng này lượt xem trong 7 ngày thì KHÔNG khoe số: con số quá nhỏ chỉ làm chủ quán nản. Thay bằng lời khuyên cách có thêm khách. */
export const MIN_VIEWS = 5;
/** Đủ chừng này lượt có ghi ngôn ngữ thì mới chia phần trăm: 2 trên 3 người mà ghi "67%" là nói quá. */
export const MIN_LANG = 5;
const KEYS = ['views', 'contacts', 'directions'];
const LANG_IDS = ['vi', 'zh-CN', 'en', 'id', 'tl'];
const DAY = 86400000;
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** Ngày (YYYY-MM-DD, giờ Macao) cách hôm nay n ngày. */
export const dayBefore = (today, n) => new Date(Date.parse(`${today}T00:00:00Z`) - n * DAY).toISOString().slice(0, 10);

/**
 * rows: [{ day, views, contacts, directions, langs? }] của 14 ngày gần nhất; today: ngày Macao hôm nay.
 * Trả về { now, before, isSmall, langs, days }: now là 7 ngày tính cả hôm nay, before là 7 ngày liền trước đó.
 * langs: [{ id, n, share }] xếp nhiều trước, phần trăm cộng đúng 100; rỗng khi chưa ghi ngôn ngữ hoặc quá ít để chia.
 * days: 7 số lượt xem theo ngày, cũ trước, để vẽ cột.
 */
export function weekReport(rows, today) {
  const from = dayBefore(today, 6);
  const start = dayBefore(today, 13);
  const zero = () => ({ views: 0, contacts: 0, directions: 0 });
  const [now, before, tally] = [zero(), zero(), {}];
  const days = Array.from({ length: 7 }, () => 0);
  for (const r of Array.isArray(rows) ? rows : []) {
    if (typeof r?.day !== 'string' || r.day > today || r.day < start) continue;
    const week = r.day >= from ? now : before;
    for (const k of KEYS) week[k] += count(r[k]);
    if (week !== now) continue;
    days[6 - Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${r.day}T00:00:00Z`)) / DAY)] += count(r.views);
    for (const id of LANG_IDS) if (r.langs && typeof r.langs === 'object') tally[id] = (tally[id] ?? 0) + count(r.langs[id]);
  }
  return { now, before, isSmall: now.views < MIN_VIEWS, langs: langShares(tally), days };
}

/** Chia phần trăm sao cho tổng đúng 100 (phần dư dồn cho thứ tiếng có phần lẻ lớn nhất). */
export function langShares(tally) {
  const list = LANG_IDS.map((id) => ({ id, n: count(tally?.[id]) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const total = list.reduce((sum, x) => sum + x.n, 0);
  if (total < MIN_LANG) return [];
  const out = list.map((x) => ({ ...x, share: Math.floor((x.n * 100) / total), rest: ((x.n * 100) / total) % 1 }));
  let left = 100 - out.reduce((sum, x) => sum + x.share, 0);
  for (const x of [...out].sort((a, b) => b.rest - a.rest)) { if (left <= 0) break; x.share += 1; left -= 1; }
  return out.map(({ id, n, share }) => ({ id, n, share }));
}

/** So với tuần trước: 'up' | 'down' | 'same' | 'new' (tuần trước chưa có gì để so). */
export const trend = (now, before) => (before === 0 ? (now > 0 ? 'new' : 'same') : now > before ? 'up' : now < before ? 'down' : 'same');

/**
 * Lời gợi ý soạn sẵn cho chủ quán, xếp theo việc nên làm trước. Trả về mã; chữ và liên kết do trang quyết định.
 * s: cửa hàng ở dạng giao diện dùng. today: ngày Macao hôm nay (để biết hôm nay đã dùng lượt nổi chưa).
 */
export function suggest(s, today = '') {
  const home = s.storeType === 'Dịch vụ tại nhà';
  const onMap = home ? Boolean(s.areaOnly) : Boolean(s.hasMap || s.areaOnly);
  const out = [];
  if (!s.openingHours && !home && s.storeType !== 'Nhà trọ') out.push('hours'); // nhà trọ và người tới tận nhà không có giờ mở cửa
  if (!s.cover && !s.logo && !(s.gallery?.length > 0)) out.push('photo');
  if (!s.isVerified) out.push('verify');
  else if (!onMap) out.push('pin');
  else if (!s.boostUntil && s.boostDay !== today) out.push('boost');
  if (!(s.prices?.length > 0)) out.push('prices');
  if (!s.todayNote) out.push('today');
  out.push('flyer');
  return out;
}
