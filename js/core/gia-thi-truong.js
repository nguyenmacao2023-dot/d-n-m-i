// Tính toán mặt bằng giá phòng trọ và lương việc làm (trung vị, P25–P75) từ tin đăng thật.
// Thuần tính toán: không đụng mạng, storage hay DOM, dùng được cả trên web lẫn Node.
import { payMonth } from './pay.js';
import { percentile, trimEnds } from './luong-nghe.js';
import { fold } from './format.js';

export const MIN_MARKET_SAMPLE = 3;

const roundToStep = (n, step) => Math.round(n / step) * step;
const asc = (list) => [...list].sort((a, b) => a - b);

/** Thống kê P25 / P50 / P75 sau khi cắt 5% hai đầu. Dưới minSample thì không trả số. */
export function summarizePrices(values, { roundTo = 100, minSample = MIN_MARKET_SAMPLE } = {}) {
  const nums = asc((Array.isArray(values) ? values : []).map(Number).filter((n) => Number.isFinite(n) && n > 0));
  const count = nums.length;
  if (count < minSample) {
    return { enough: false, count, need: Math.max(0, minSample - count), low: null, mid: null, high: null, min: null, max: null };
  }
  const kept = trimEnds(nums);
  const src = kept.length >= minSample ? kept : nums;
  return {
    enough: true,
    count,
    need: 0,
    low: roundToStep(percentile(src, 0.25), roundTo),
    mid: roundToStep(percentile(src, 0.5), roundTo),
    high: roundToStep(percentile(src, 0.75), roundTo),
    min: nums[0],
    max: nums.at(-1),
  };
}

const isActiveListing = (l, category) => Boolean(l && l.category === category && (!l.status || l.status === 'published') && !l.isHidden);

/**
 * Thống kê giá phòng trọ theo tháng (MOP/HKD/CNY...) từ danh sách tin đang đăng.
 * Thứ tự lùi mẫu khi thiếu tin: (area + roomType) → (area) → (roomType) → toàn Macao.
 */
export function summarizeRooms(listings, { area = '', roomType = '', currency = 'MOP', minSample = MIN_MARKET_SAMPLE } = {}) {
  const pool = (Array.isArray(listings) ? listings : []).filter((l) => {
    if (!isActiveListing(l, 'tim-tro')) return false;
    if ((l.currency || 'MOP') !== currency) return false;
    const attr = l.attributes ?? {};
    if (attr.roomKind === 'Cần thuê') return false;
    const per = attr.payPer || l.priceUnit || 'tháng';
    if (per !== 'tháng') return false;
    const price = Number(l.price);
    return Number.isFinite(price) && price >= 500 && price <= 80000;
  });

  const scopes = [
    [area, roomType],
    ...(area && roomType ? [[area, ''], ['', roomType]] : []),
    ['', ''],
  ];
  const seen = new Set();
  for (const [a, rt] of scopes) {
    const key = `${a}|${rt}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const matched = pool.filter((l) => (!a || l.area === a) && (!rt || l.attributes?.roomType === rt));
    const stats = summarizePrices(matched.map((l) => Number(l.price)), { roundTo: 100, minSample });
    if (stats.enough) {
      return {
        ...stats,
        area: a,
        roomType: rt,
        fallback: a !== area || rt !== roomType,
        currency,
        source: 'listings',
      };
    }
  }
  const allStats = summarizePrices(pool.map((l) => Number(l.price)), { roundTo: 100, minSample });
  return { ...allStats, area: '', roomType: '', fallback: Boolean(area || roomType), currency, source: 'listings' };
}

/**
 * Thống kê lương việc làm quy về tháng từ tin tuyển người, có thể kết hợp báo cáo lương ẩn danh (`payReport`).
 */
export function summarizeJobs(listings, { area = '', jobType = '', keyword = '', currency = 'MOP', payReport = null, minSample = MIN_MARKET_SAMPLE } = {}) {
  const kw = fold(String(keyword ?? '')).trim();
  const pool = (Array.isArray(listings) ? listings : [])
    .filter((l) => isActiveListing(l, 'viec-lam') && (l.currency || 'MOP') === currency && l.attributes?.jobKind !== 'Tìm việc')
    .map((l) => {
      const m = l.price > 0 ? payMonth(Number(l.price), l.attributes?.payPer || l.priceUnit) : null;
      return { l, monthly: m };
    })
    .filter((x) => x.monthly !== null && x.monthly >= 3000 && x.monthly <= 80000);

  const scopes = [
    [area, jobType, kw],
    ...(kw ? [[area, '', kw], ['', '', kw]] : []),
    [area, jobType, ''],
    [area, '', ''],
    ['', '', ''],
  ];
  const report = payReport?.enough
    ? { count: payReport.count, low: payReport.low, mid: payReport.mid, high: payReport.high, area: payReport.area ?? '' }
    : null;

  const seen = new Set();
  for (const [a, jt, k] of scopes) {
    const key = `${a}|${jt}|${k}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const matched = pool.filter(({ l }) => (!a || l.area === a) && (!jt || l.attributes?.jobType === jt) && (!k || fold(`${l.title ?? ''} ${l.description ?? ''}`).includes(k)));
    const stats = summarizePrices(matched.map((x) => x.monthly), { roundTo: 100, minSample });
    if (stats.enough) {
      return {
        ...stats,
        area: a,
        jobType: jt,
        keyword: k,
        fallback: a !== area || jt !== jobType || (Boolean(kw) && k !== kw),
        currency,
        source: 'listings',
        ...(report && { report }),
      };
    }
  }

  if (report) {
    return {
      enough: true,
      count: report.count,
      need: 0,
      low: report.low,
      mid: report.mid,
      high: report.high,
      min: report.low,
      max: report.high,
      area: report.area,
      jobType: '',
      keyword: kw,
      fallback: Boolean(area && report.area !== area),
      currency: 'MOP',
      source: 'reports',
      report,
    };
  }
  const allStats = summarizePrices(pool.map((x) => x.monthly), { roundTo: 100, minSample });
  return { ...allStats, area: '', jobType: '', keyword: '', fallback: Boolean(area || jobType || kw), currency, source: 'listings' };
}

/** So một mức giá hoặc lương với mặt bằng: 'deal' | 'fair' | 'high' | 'unknown'. */
export function compareToMarket(amount, band) {
  const n = Number(amount);
  if (!band?.enough || !Number.isFinite(n) || n <= 0 || !band.mid) {
    return { verdict: 'unknown', ratio: null, diff: null, labelKey: 'mkt.unknown' };
  }
  const ratio = Math.round((n / band.mid) * 100) / 100;
  const diff = Math.round(n - band.mid);
  const verdict = n < band.low * 0.9 ? 'deal' : n > band.high * 1.15 ? 'high' : 'fair';
  return { verdict, ratio, diff, labelKey: `mkt.${verdict}` };
}
