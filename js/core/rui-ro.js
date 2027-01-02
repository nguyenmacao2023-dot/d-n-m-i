// Bộ chấm điểm rủi ro và trích xuất thông tin liên hệ cho tin đăng. Thuần logic, dùng được cả trên web lẫn máy chủ.
import { normalizePhone } from './so-may.js';
import { payMonth } from './pay.js';

const PHONE_RE = /(?<![\d])(?:\+?(?:853|852|84|86)[ .\-–()]?)?(?:\d[ .\-–()]?){7,11}\d(?![\d])/g;
const WECHAT_RE = /(?:wechat|wx|vi\s*tín|weixin)\s*[:：\-]?\s*([a-zA-Z][a-zA-Z0-9_-]{4,24})/giu;
const TG_RE = /(?:https?:\/\/t\.me\/|telegram\s*[:：\-]?\s*@?|@)([a-zA-Z][a-zA-Z0-9_]{4,31})/giu;
const URL_RE = /https?:\/\/[^\s"'<>]+/giu;

const SAFE_HOSTS = /(?:^|\.)(?:facebook\.com|fb\.com|fb\.watch|fb\.me|maps\.app\.goo\.gl|google\.com|zalo\.me|d-n-m-i-tau\.vercel\.app|d-n-m-i-git-preview-ui-nguyenmacao\.vercel\.app)$/i;
const SHORT_OR_TG = /(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|t\.me)/i;

const RULES = [
  ['forbidden_service', 80, 'high', /đổi tiền (?:lậu|chui)|chuyển tiền (?:chui|tay|không phí)|cá độ|lô đề|casino online|ma túy|súng|phá thai|bán (?:quota|chỉ tiêu|thẻ xanh|hộ chiếu)/iu],
  ['passport_trafficking', 90, 'high', /(?:thu|giữ) (?:hộ chiếu|passport)|(?:campuchia|myanmar|miến điện|tam giác vàng).{0,40}lương|lương.{0,40}(?:campuchia|myanmar|miến điện|tam giác vàng)/iu],
  ['upfront_job_fee', 75, 'high', /(?:đóng|nộp|thu|mất) phí.{0,30}(?:việc|hồ sơ|phỏng vấn|nhận việc)|(?:việc|tuyển).{0,60}phí (?:giới thiệu|hồ sơ|giữ chỗ)/iu],
  ['deposit_before_view', 45, 'caution', /đặt cọc trước|cọc trước|chuyển khoản trước|chuyển tiền trước khi (?:xem|nhận)/iu],
  ['offplatform_crypto_lure', 30, 'caution', /\b(?:usdt|crypto|binance|trc20|lợi nhuận ngày|kiếm tiền online|hoa hồng mỗi ngày|chỉ cần điện thoại)\b/iu],
];

const LURE_JOB_RE = /việc nhẹ.{0,20}lương cao|không cần kinh nghiệm.{0,30}lương|lương cao bất thường/iu;

/** Trích xuất số điện thoại chuẩn hóa (+853/+852/+84/+86), WeChat, Telegram và đường link từ chữ. */
export function extractContacts(text) {
  const src = String(text ?? '');
  const phones = new Set();
  for (const m of src.matchAll(PHONE_RE)) {
    const p = normalizePhone(m[0]);
    if (p) phones.add(p);
  }
  const wechat = new Set();
  for (const m of src.matchAll(WECHAT_RE)) wechat.add(m[1]);
  const telegram = new Set();
  for (const m of src.matchAll(TG_RE)) {
    if (!/^(?:gmail|yahoo|icloud|outlook|hotmail)$/i.test(m[1])) telegram.add(m[1]);
  }
  const urls = [...new Set((src.match(URL_RE) ?? []).map((u) => u.replace(/[.,);:]+$/, '')))];
  return { phones: [...phones], wechat: [...wechat], telegram: [...telegram], urls };
}

const isSuspiciousUrl = (url) => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
    if (SHORT_OR_TG.test(host)) return true;
    return !SAFE_HOSTS.test(host);
  } catch { return true; }
};

/**
 * Chấm điểm rủi ro một tin đăng.
 * @returns {{ level: 'safe'|'caution'|'high', score: number, flags: { code: string, severity: 'caution'|'high', key: string }[] }}
 */
export function assessListingRisk(listing, { warnedPhones = new Set(), medianPay = null } = {}) {
  if (!listing || typeof listing !== 'object') return { level: 'safe', score: 0, flags: [] };
  const contactText = [listing.contacts?.phone, listing.contacts?.whatsapp, listing.contacts?.website].filter(Boolean).join(' ');
  const fullText = [listing.title, listing.description, contactText].filter(Boolean).join('\n');
  const extracted = extractContacts(fullText);
  const flags = [];
  const seen = new Set();
  let sum = 0;

  const add = (code, pts, severity) => {
    if (seen.has(code)) return;
    seen.add(code);
    sum += pts;
    flags.push({ code, severity, key: `risk.${code}` });
  };

  for (const [code, pts, severity, re] of RULES) {
    if (re.test(fullText)) add(code, pts, severity);
  }

  const warned = warnedPhones instanceof Set ? warnedPhones : new Set(warnedPhones ?? []);
  if (extracted.phones.some((p) => warned.has(p))) add('reported_contact', 85, 'high');

  if (listing.category === 'viec-lam' || LURE_JOB_RE.test(fullText)) {
    const cap = Math.max(55000, (Number(medianPay) || 15000) * 3.5);
    const monthly = listing.price > 0 && ['MOP', 'HKD'].includes(listing.currency || 'MOP')
      ? payMonth(listing.price, listing.attributes?.payPer || listing.priceUnit)
      : null;
    if (LURE_JOB_RE.test(fullText) || (monthly !== null && monthly > cap)) {
      add('unrealistic_salary', 35, 'caution');
    }
  }

  if (extracted.urls.some(isSuspiciousUrl)) add('suspicious_link', 30, 'caution');

  const score = Math.min(100, sum);
  const level = flags.some((f) => f.severity === 'high') || score >= 70 ? 'high' : score >= 25 ? 'caution' : 'safe';
  return { level, score, flags };
}
