// Chấm điểm độ tin cậy khách quan cho tin đăng (0..100) dựa trên các tín hiệu có thể kiểm chứng.
// Thuần tính toán: không gọi mạng, không đọc DOM.
import { qualityScore } from '../services/ranking.js';

const BASE_SCORE = 50;
const DAY_MS = 86400000;

/**
 * Tính điểm tin cậy cho một tin đăng từ các tín hiệu khách quan.
 * @returns {{ score: number, tier: 'high'|'standard'|'limited', signals: { code: string, positive: boolean, key: string }[] }}
 */
export function scoreListingTrust(listing, { risk = null, priceComparison = null, isDuplicate = false, authorCreatedAt = '', now = Date.now() } = {}) {
  let score = BASE_SCORE;
  const signals = [];
  const add = (code, delta) => {
    score += delta;
    signals.push({ code, positive: delta > 0, key: `trust.${code}` });
  };

  if (listing?.store?.isVerified) add('verified_store', 20);

  const authorMs = Date.parse(authorCreatedAt || '');
  if (Number.isFinite(authorMs) && (now - authorMs) >= 30 * DAY_MS) add('established_account', 10);

  if (qualityScore(listing, now).score >= 70) add('complete_info', 10);

  if (priceComparison?.verdict === 'fair' || priceComparison?.verdict === 'deal') add('market_fair', 8);
  else if (priceComparison?.verdict === 'high') add('market_outlier', -6);

  if (isDuplicate) add('duplicate_post', -12);

  if (risk?.level === 'high') add('risk_high', -40);
  else if (risk?.level === 'caution') add('risk_caution', -15);

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier = clamped >= 75 ? 'high' : clamped >= 45 ? 'standard' : 'limited';
  return { score: clamped, tier, signals };
}
