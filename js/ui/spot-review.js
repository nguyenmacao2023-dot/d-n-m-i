// Bảng Địa điểm của quản trị viên (#/quan-tri?tab=dia-diem): Chờ duyệt, Đã lên, Báo sai. Kèm lời nhắc của bé Thổ địa, tính bằng quy tắc, không dùng AI.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { AREAS, areaName } from '../core/config.js';
import { fold, timeAgo } from '../core/format.js';
import { buildHash, refresh } from '../core/router.js';
import { areaAt } from '../services/rules.js';
import { metres } from '../services/bus.js';
import { loadDirectory } from '../services/noi.js';
import { zoneOf, findZone, zoneName, kindIcon, emptyZones, allPlaces } from '../services/vn-map.js';
import { reviewSpot, showTip, dropTip, askText, SUGGEST_KINDS, PLACE_LIMITS } from '../services/places.js';
import { listSpoken } from '../services/noi-tieng.js';
import { TONGUE_NAMES } from './noi-tieng.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { openMap } from './directions.js';
import { icon } from './icons.js';
import { photo, emptyState } from './components.js';

const TABS = ['cho', 'len', 'sai'];
export const waitingSpots = ({ places, tips }) => places.filter((p) => p.status === 'pending').length + tips.length + places.filter((p) => p.reports > 0).length;
/** Bản đồ nhỏ là hình vẽ sẵn; cùng phép chiếu với tools/ban-do-nho.mjs. Ngoài hình (Taipa, Coloane) thì không vẽ. */
const mini = (p) => { const x = (p.lng - 113.5130) * 13600 * 0.926; const y = (22.2182 - p.lat) * 13600; return x > 0 && x < 724 && y > 0 && y < 340 && html`<span class="mini-map" aria-hidden="true"><img src="assets/brand/ban-do-nho.svg" alt="" loading="lazy"><i style="left:${((x / 724) * 100).toFixed(1)}%;top:${((y / 340) * 100).toFixed(1)}%"></i></span>`; };
/** Những điều Thổ địa thấy cần để ý. others: mọi nơi khác đã biết. */
export function landHints(p, others) {
  const near = others.filter((o) => o.id !== p.id && o.lat !== null);
  const twin = near.find((o) => fold(o.name) === fold(p.name) && metres(o, p) < 400) ?? near.find((o) => metres(o, p) < 25);
  return [twin && t('land.twin', { name: twin.name, m: Math.round(metres(twin, p)) }), areaAt(p) !== p.area && t('sug.pinArea', { pin: areaName(areaAt(p)) }), !zoneOf(p) && t('land.noZone'), !p.photo && !p.isMine && t('land.noPhoto'), !p.address && !p.isHome && t('land.noAddress')].filter(Boolean);
}
const note = (list) => list.length > 0 && html`<div class="land-say"><b>${t('land.says')}</b><ul>${list.map((x) => html`<li>${x}</li>`)}</ul></div>`;
const card = (p, hints) => { const zone = findZone(zoneOf(p)); return html`<article class="card admin-card" data-spot="${p.id}">
  <p class="muted small">${icon(kindIcon(p.kind))} ${p.kindText || t(`vm.kind.${p.kind}`)} · ${zone ? `${zoneName(zone)}, ` : ''}${areaName(p.area)} · ${timeAgo(p.createdAt)}</p><h3>${p.name}</h3>
  <div class="spot-pics">${p.photo && photo(p.photo, p.name)}${mini(p)}</div>
  ${p.isMine && html`<p class="notice">🧵 <span>${t(p.isHome ? 'land.selfHome' : 'land.self')}</span></p>`}
  <blockquote>${p.address || (!p.isHome && html`<i>${t('land.noAddress')}</i>`)}${p.about && html`<br>${p.about}`}${p.price && html`<br>${t('land.price')}: ${p.price}`}${p.hours && html`<br>${t('land.hours')}: ${p.hours}`}${p.tongues?.length > 0 && html`<br><span data-said-tongues>${t('ntb.admin', { list: p.tongues.map((x) => TONGUE_NAMES[x]).join(', ') })}</span>`}<footer>${p.displayName}</footer></blockquote>
  ${p.reports > 0 && html`<p class="notice notice-warn">${icon('flag')}<span>${t('land.reported', { n: p.reports })}${p.reportText && ` “${p.reportText}”`}</span></p>`}
  ${p.ask && html`<p class="notice">${icon('message-circle')}<span>${t('land.asking', { ask: askText(p.ask) })}</span></p>`}
  ${note(hints)}
  <div class="btn-row"><button class="btn btn-small btn-quiet" data-see>${t('map.view')}</button>
    ${p.status === 'pending' ? html`<button class="btn btn-small btn-primary" data-to="checked">${t('land.up')}</button><button class="btn btn-small btn-quiet" data-to="approved">${t('sug.showOnly')}</button><button class="btn btn-small btn-quiet" data-ask>${t('land.ask')}</button>` : html`<button class="btn btn-small btn-primary" data-to="seen">${t('land.still')}</button><button class="btn btn-small btn-quiet" data-to="${p.isHidden ? 'show' : 'hide'}">${t(p.isHidden ? 'admin.unhide' : 'admin.hide')}</button>`}
    <button class="btn btn-small btn-quiet" data-edit>${t('land.edit')}</button>${p.status === 'pending' && html`<button class="btn btn-small btn-quiet" data-no>${t('land.drop')}</button>`}</div></article>`; };
const tipCard = (x) => html`<article class="card admin-card" data-tip="${x.id}"><p class="muted small">${t('tip.title')} · ${timeAgo(x.createdAt)}</p><h3>${x.placeName || x.placeId}</h3><blockquote>${x.body}<footer>${x.displayName}</footer></blockquote><div class="btn-row"><button class="btn btn-small btn-primary" data-tip-yes>${t('tip.show')}</button><button class="btn btn-small btn-quiet" data-tip-no>${t('land.drop')}</button></div></article>`;

/** Trả về [nội dung, hàm gắn nút]. */
export async function spotReview({ places, tips }, query) {
  const tab = TABS.includes(query.xem) ? query.xem : 'cho';
  await loadDirectory().catch((error) => console.warn(error));
  const known = allPlaces([], []);
  // Tiếng người mách đã tick (cờ noiTieng): quản trị viên thấy ngay trên thẻ, duyệt nơi đó thì các tiếng hiện ra cùng lúc.
  const said = await listSpoken();
  for (const p of places) p.tongues = said.pending[p.id] ?? said.spoken[p.id] ?? [];
  const mine = places.map((p) => ({ ...p, source: 'place' }));
  const groups = { cho: places.filter((p) => p.status === 'pending'), len: places.filter((p) => p.status === 'approved' && !p.reports).sort((a, b) => b.isOld - a.isOld), sai: places.filter((p) => p.reports > 0) };
  const count = { cho: groups.cho.length + tips.length, len: groups.len.filter((p) => p.isOld).length, sai: groups.sai.length };
  const lonely = emptyZones([...known, ...mine.filter((p) => p.status === 'approved' && !p.isHidden).map((p) => ({ ...p, groups: ['viet'] }))]);
  const list = groups[tab];
  const view = html`<nav class="chips chips-fit" aria-label="${t('sug.place')}">${TABS.map((id) => html`<a class="chip" data-replace href="${buildHash('/quan-tri', { tab: 'dia-diem', xem: id })}" ${id === tab ? html`aria-current="true"` : ''}>${t(`land.tab.${id}`)}${count[id] > 0 && ` (${count[id]})`}</a>`)}</nav>
    ${tab === 'cho' && html`<p class="notice">${t('sug.adminNote')}</p>${tips.map(tipCard)}`}
    ${tab === 'len' && lonely.length > 0 && note([t('land.lonely', { zones: lonely.slice(0, 6).map(zoneName).join(', ') })])}
    ${list.map((p) => card(p, [...(p.isOld ? [t('land.old')] : []), ...(p.status === 'pending' ? landHints(p, [...known, ...mine]) : [])]))}
    ${!list.length && !(tab === 'cho' && tips.length) && emptyState({ iconName: 'map-pin', title: t(`land.none.${tab}`), text: t('sug.noneWaitingText') })}`;
  const done = async (work) => { const ok = await work; closeSheet(); toast(t(ok === false ? 'sug.gone' : 'land.done')); refresh(); };
  const writeBack = (p, result, title, hint, button) => openSheet(title, html`<form class="form" data-back><label class="field"><span>${hint}</span><textarea name="reply" rows="3" maxlength="${PLACE_LIMITS.reply}"></textarea><small>${t('sug.reasonHint')}</small></label><em class="error" role="alert"></em><button class="btn btn-primary btn-block">${button}</button></form>`).querySelector('[data-back]').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = e.target.querySelector('.btn'); if (b.disabled) return; b.disabled = true;
    try { await done(reviewSpot(p.id, result, e.target.elements.reply.value.trim())); } catch (error) { e.target.querySelector('.error').textContent = error.message; b.disabled = false; }
  });
  const edit = (p) => { const pick = (name, label, items) => html`<label class="field"><span>${label}</span><select name="${name}">${items.map(([id, text]) => html`<option value="${id}" ${id === p[name] ? 'selected' : ''}>${text}</option>`)}</select></label>`; const line = (name, label, max) => html`<label class="field"><span>${label}</span><input name="${name}" value="${p[name]}" maxlength="${max}"></label>`;
    openSheet(t('land.edit'), html`<form class="form" data-fix>${line('name', t('sug.name'), PLACE_LIMITS.name)}${pick('kind', t('sug.kind'), [...new Set([...SUGGEST_KINDS, p.kind])].map((k) => [k, t(`vm.kind.${k}`)]))}${pick('area', t('field.area'), AREAS.map((a) => [a.id, a.name]))}${line('kindText', t('sug.kindText'), PLACE_LIMITS.kindText)}${!p.isHome && line('address', t('contact.address'), PLACE_LIMITS.address)}${line('price', t('land.price'), PLACE_LIMITS.price)}${line('hours', t('land.hours'), PLACE_LIMITS.hours)}<label class="field"><span>${t('sug.aboutNew')}</span><textarea name="about" rows="3" maxlength="${PLACE_LIMITS.about}">${p.about}</textarea></label><em class="error" role="alert"></em><button class="btn btn-primary btn-block">${t(p.status === 'pending' ? 'land.saveUp' : 'land.save')}</button></form>`).querySelector('[data-fix]').addEventListener('submit', async (e) => {
      e.preventDefault(); const b = e.target.querySelector('.btn'); if (b.disabled) return; b.disabled = true;
      try { await done(reviewSpot(p.id, p.status === 'pending' ? 'checked' : 'seen', '', { address: '', ...Object.fromEntries(new FormData(e.target)) })); } catch (error) { e.target.querySelector('.error').textContent = error.message; b.disabled = false; }
    }); };
  return [view, (root, signal) => root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-spot] button, [data-tip] button');
    if (!b || b.disabled) return;
    const p = places.find((x) => x.id === b.closest('[data-spot]')?.dataset.spot);
    const tip = b.closest('[data-tip]')?.dataset.tip;
    if ('see' in b.dataset) { openMap({ lat: p.lat, lng: p.lng, name: p.name }); return; }
    if ('edit' in b.dataset) { edit(p); return; }
    if ('ask' in b.dataset) { writeBack(p, 'ask', t('land.askOf', { name: p.name }), t('land.askWhat'), t('land.askGo')); return; }
    if ('no' in b.dataset) { writeBack(p, 'rejected', t('sug.rejectOf', { name: p.name }), t('admin.reason'), t('land.drop')); return; }
    b.disabled = true;
    try { await done(tip ? ('tipYes' in b.dataset ? showTip(tip) : dropTip(tip)) : reviewSpot(p.id, b.dataset.to)); } catch (error) { toast(error.message, 'error'); b.disabled = false; }
  }, { signal })];
}
