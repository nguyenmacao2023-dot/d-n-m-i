// Trang của một nơi trong danh mục địa điểm (#/dia-diem/:id khi mã không thuộc js/data/places.js). Chỉ hiện điều có nguồn; thiếu thì nói là chưa có.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { formatDate } from '../core/format.js';
import { topBar, photo } from '../ui/components.js';
import { PLACES, getPlace } from '../data/places.js';
import { metres } from '../services/bus.js';
import { kindIcon, isViet } from '../services/vn-map.js';
import { mountTips } from '../ui/tips.js';
import { loadDirectory, directory, inDirectory, otherName, kindOf, pinNote, sourcesOf, isShown, toMap } from '../services/noi.js';
import { openDirections } from '../ui/directions.js';
import { shotButton, mountShot, creditOf } from '../ui/shot.js';
import { directionsUrl } from '../ui/actions.js';
import { mountStops } from '../ui/near-stops.js';

const TRUST = { ok: 'badge-check', ref: 'file-text', chua: 'circle-help', dong: 'x' };
export const trustOf = (p) => html`<span class="vm-status is-${p.status}">${icon(TRUST[p.status])}${t(`vm.status.${p.status}`)}</span>`;
const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ['vi', 'id'].includes(lang) ? ',' : '.')} km`);
/* Bốn nơi gần nhất ở cả danh mục và các điểm tham quan có sẵn. Nơi cùng tòa nhà thì bỏ: chúng trùng một ghim. */
const nearby = (p) => [...PLACES.map((x) => ({ id: x.id, name: x.name, lat: x.lat, lng: x.lng, kind: 'tham-quan', label: t('vm.kind.tham-quan') })), ...directory().filter((x) => x.lat && !x.near && isShown(toMap(x))).map((x) => ({ id: x.id, name: x.name, lat: x.lat, lng: x.lng, kind: x.cats[0], label: kindOf(x) }))]
  .filter((x) => x.id !== p.id).map((x) => ({ ...x, far: metres(p, x) })).filter((x) => x.far > 5).sort((a, b) => a.far - b.far).slice(0, 4);

export async function listedPage(id) {
  await loadDirectory();
  const p = inDirectory(id);
  if (!p) return null;
  const at = inDirectory(p.inside) ?? getPlace(p.inside);
  const spot = p.lat && { lat: p.lat, lng: p.lng, name: p.name };
  const fact = (label, value) => html`<div><dt>${label}</dt><dd>${value || html`<span class="muted">${t('nv.noInfo')}</span>`}</dd></div>`;
  return {
    title: p.name, nav: 'living',
    body: html`${topBar({ title: t('noi.title'), back: '#/ban-do', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp noi">
      ${p.photo ? html`<figure class="noi-shot"><div class="vm-hero">${photo(p.photo.src, p.name)}</div><figcaption class="bus-hint">${creditOf(p.photo)}</figcaption></figure>`
        : html`<div class="vm-hero"><span class="vm-nophoto is-${p.groups[0]}">${icon(kindIcon(p.cats[0]))}<small>${t('nv.noPhoto')}</small></span></div>`}
      ${shotButton(p)}
      <h2 class="law-title">${p.name}</h2>${otherName(p) && html`<p class="muted">${otherName(p)}</p>`}
      <p class="noi-kind"><b>${kindOf(p)}</b>${p.area && html` · ${areaName(p.area)}`}</p>
      ${p.award && html`<p class="noi-award">${icon('star')}${t(`noi.award.${p.award}`)}</p>`}
      ${at && html`<a class="all-link" href="#/dia-diem/${at.id}"><span class="all-icon">${icon('store')}</span><span><b>${t('noi.inside', { name: at.name })}</b></span>${icon('chevron-right')}</a>`}
      <p class="vm-state">${trustOf(p)}<span>${t(`vm.about.${p.status}`)}</span></p>
      ${spot ? html`<div class="btn-row"><a class="btn btn-quiet" href="#/ban-do?chon=${p.id}">${icon('map-pin')}${t('nv.map')}</a><button class="btn btn-primary" data-directions>${icon('navigation')}${t('contact.directions')}</button></div>${p.near && html`<p class="bus-hint">${pinNote(p)}</p>`}`
    : html`<p class="notice">${icon('map-pin')}<span>${t('nv.noPoint')}</span></p>${p.address && html`<a class="btn btn-quiet btn-block" href="${directionsUrl({ address: `${p.address}, Macau`, hasMap: false })}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('noi.byAddress')}</a>`}`}
      <dl class="facts card law-facts">${fact(t('nv.type'), p.cats.map((c) => t(`noi.cat.${c}`)).join(', '))}${fact(t('field.area'), p.area && areaName(p.area))}${fact(t('place.address'), p.address && html`<span lang="${/\p{Script=Han}/u.test(p.address) ? 'zh-Hant' : 'pt'}">${p.address}</span>`)}
        ${fact(t('place.hours'), '')}${fact(t('place.price'), '')}${fact(t('nv.rating'), '')}${fact(t('nv.checked'), formatDate(p.checked))}</dl>
      <section><h2 class="bus-h">${t('nv.sources')}</h2><ul class="nv-sources">${sourcesOf(p).map((x) => html`<li><a href="${x.url}" target="_blank" rel="noopener">${x.label}${icon('external-link')}</a>${x.official && html` <small>${t('nv.official')}</small>`}</li>`)}</ul><p class="bus-hint">${t('noi.sourceNote')}</p></section>
      ${isViet({ groups: p.groups, kind: p.cats[0] }) && html`<div data-tips></div>`}<section data-stops></section>
      ${spot && html`<h2 class="bus-h">${t('place.near')}</h2><p class="bus-hint">${t('bus.straight')}</p><div class="noi-near">${nearby(p).map((x) => html`<a class="card" href="#/dia-diem/${x.id}"><span class="vm-nophoto">${icon(kindIcon(x.kind))}</span><span><b>${x.name}</b><small>${x.label} · ${away(x.far)}</small></span></a>`)}</div>`}
      <a class="all-link" href="#/de-xuat-dia-diem"><span class="all-icon">${icon('pencil')}</span><span><b>${t('noi.fix')}</b><small>${t('noi.fixText')}</small></span>${icon('chevron-right')}</a></div>`,
    mount(root) {
      mountTips(root.querySelector('[data-tips]'), p);
      mountShot(root, p);
      if (!spot) return;
      root.querySelector('[data-directions]').addEventListener('click', () => openDirections(spot));
      mountStops(root.querySelector('[data-stops]'), spot);
    },
  };
}
