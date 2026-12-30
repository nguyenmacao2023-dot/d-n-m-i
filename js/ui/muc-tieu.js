// Chữ số và thanh tiến độ của "Mục tiêu của tôi", dùng chung cho trang Mục tiêu và khối Mục tiêu ở trang Macao của tôi.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { formatPrice } from '../core/format.js';

const LOCALE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', id: 'id-ID', tl: 'en-GB' }[lang] ?? 'vi-VN';
const short = new Intl.NumberFormat(LOCALE, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 });
/** Số tiền viết gọn: từ một triệu trở lên thì "186 triệu", "16,9 triệu" (ba chữ số có nghĩa); nhỏ hơn thì viết đủ. Trả về phần số và phần chữ để ô số tô đậm riêng phần số. */
export function moneyParts(n) {
  if (!(n >= 1e6)) return { num: formatPrice(Math.round(n)), unit: '' };
  const parts = short.formatToParts(n);
  const pick = (isUnit) => parts.filter((p) => (p.type === 'compact') === isUnit).map((p) => p.value).join('').trim();
  return { num: pick(false), unit: pick(true) };
}
export const moneyText = (n) => { const { num, unit } = moneyParts(n); return unit ? (LOCALE === 'zh-CN' ? `${num}${unit}` : `${num} ${unit}`) : num; };
/** Số tiền viết đủ từng đồng, cho sổ các lần đã ghi. */
export const moneyFull = (n) => formatPrice(n);

export const goalBar = (stats) => html`<progress class="mt-bar" max="100" value="${stats.percent}" aria-label="${t('mt.percentSay', { n: stats.percent })}"></progress>`;
/** "Đã gửi về 186 triệu / 400 triệu VND", phần đã gửi tô đậm. */
export const sentLine = (goal, stats) => html`<p class="mt-sent">${t('mt.sentLabel')} <b>${moneyText(stats.sent)}</b> / ${moneyText(goal.target)} ${goal.currency}</p>`;
