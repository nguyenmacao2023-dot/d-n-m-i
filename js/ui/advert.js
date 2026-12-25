// Bài rao soạn sẵn từ một tin, để dán vào nhóm Facebook, Zalo.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { formatNumber } from '../core/format.js';
import { areaName } from '../core/config.js';
import { getCategory, isAsked, isFree, isWanted, unitOf } from '../data/categories.js';
import { icon } from './icons.js';
import { openSheet, toast } from './overlay.js';

const MAX = 500;
/** Cắt ở ranh giới từ, không cắt đôi chữ có dấu hay biểu tượng cảm xúc. */
export function shorten(text, max = MAX) {
  const all = [...String(text ?? '').trim()];
  if (all.length <= max) return all.join('');
  const cut = all.slice(0, max - 1).join('');
  return `${cut.replace(/\s+\S*$/, '') || cut}…`;
}
/** Giá thành chữ. '' khi tin không ghi giá. */
export function plainPrice(l) {
  if (!getCategory(l.category)?.hasPrice) return '';
  if (isFree(l)) return t('free.label');
  return l.price ? `${formatNumber(l.price)} ${l.currency}${unitOf(l) ? ` / ${term(unitOf(l))}` : ''}` : '';
}
/** Chữ để dán. Không có số điện thoại, tên địa điểm hay vị trí ghim: tin trọ có thể là chỗ ở của người đăng. */
export function adText(l, url) {
  const c = getCategory(l.category);
  const kinds = c.fields.filter((f) => f.type === 'select' && !f.isUnit && (f.chips || f.key === c.variant?.key) && isAsked(f, l.attributes) && l.attributes[f.key]);
  const price = plainPrice(l);
  const label = (isWanted(l) && c.variant.priceLabel) || c.priceLabel || t('ad.price');
  return [
    `${c.icon} ${l.title}`, '',
    price ? `${label}: ${price}` : null,
    ...kinds.map((f) => `${f.label}: ${term(l.attributes[f.key])}`),
    l.area ? `${t('ad.area')}: ${areaName(l.area)}` : null, '',
    shorten(l.description), '',
    `${t('ad.open')}: ${url}`,
  ].filter((x) => x !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function openAdvert(l, url) {
  const el = openSheet(t('ad.copy'), html`<label class="field"><span>${t('ad.edit')}</span><textarea rows="10" data-advert>${adText(l, url)}</textarea><small>${t('ad.note')}</small></label>
    <button class="btn btn-primary btn-block" data-ad-copy>${icon('copy')}${t('ad.copy')}</button>
    ${navigator.share && html`<button class="btn btn-quiet btn-block" data-ad-send>${icon('share-2')}${t('ad.send')}</button>`}`);
  const box = el.querySelector('[data-advert]');
  el.querySelector('[data-ad-copy]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(box.value); toast(t('ad.copied')); } catch { box.focus(); box.select(); } // không được phép chép: bôi đen sẵn để người dùng tự chép
  });
  el.querySelector('[data-ad-send]')?.addEventListener('click', () => navigator.share({ text: box.value }).catch(() => {}));
}
