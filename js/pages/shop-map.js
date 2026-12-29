// Các nhà của một chủ trọ trên bản đồ: ghim đánh số, kèm danh sách phòng từng nhà.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasShops, areaName } from '../core/config.js';
import { housesOf } from '../services/houses.js';
import { getStore, searchListings } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { icon } from '../ui/icons.js';
import { topBar, notFound, emptyState, followButton } from '../ui/components.js';
import { roomRow } from '../ui/shop.js';

export async function shopMapPage({ id }) {
  preloadMap();
  const s = await getStore(id);
  if (!s || !hasShops) return { title: t('store.notFound'), nav: 'explore', body: html`${topBar({ title: t('store.label') })}${notFound(t('store.notFound'), t('store.notFoundText'))}` };
  const houses = housesOf((await searchListings({ storeId: id, category: 'tim-tro', pageSize: 100 })).items);
  const title = t('shop.rent.mapTitle', { name: s.name });
  const mine = s.ownerId === getUser()?.id;
  if (!houses.length) return { title, nav: null, body: html`${topBar({ title, back: `#/cua-hang/${s.id}` })}${emptyState({ iconName: 'house', title: t('shop.rent.none'), text: mine ? '' : t('shop.rent.empty'),
    action: mine ? html`<a class="btn btn-primary" href="#/dang-tin?category=tim-tro&store=${s.id}">${icon('plus')}${t('shop.rent.add')}</a>` : followButton(s) })}` };
  const pins = houses.map((h, i) => h.at && { id: `nha-${i + 1}`, ...h.at, name: `${t('shop.rent.house', { n: i + 1 })} · ${h.name || areaName(h.area)}`, face: String(i + 1), tone: 'viet', kind: 'nha-tro' }).filter(Boolean);
  return {
    title, nav: null,
    body: html`${topBar({ title, back: `#/cua-hang/${s.id}` })}
      <p class="muted">${t('shop.rent.summary', { h: houses.length, n: houses.reduce((n, h) => n + h.free, 0) })}</p>
      ${pins.length > 0 && html`<div class="card house-map" data-house-map><div class="vm-map" data-map></div></div>`}
      ${houses.some((h) => h.at?.near) && html`<p class="muted small">${t('shop.rent.approx')}</p>`}
      ${houses.map((h, i) => html`<section class="card house" data-house="nha-${i + 1}"><h3>${t('shop.rent.house', { n: i + 1 })} · ${h.name || areaName(h.area)}</h3>
        <ul>${h.rooms.map((l) => roomRow(l, false))}</ul></section>`)}
      <div class="action-bar">${s.ownerId !== getUser()?.id && followButton(s)}<a class="btn btn-primary" href="#/cua-hang/${s.id}/lien-he">${icon('phone')}${t('shop.rent.action')}</a></div>`,
    async mount(root) {
      const box = root.querySelector('[data-map]');
      if (!box) return;
      try {
        const view = await createMap(box, { onTiles: () => {}, onPick: (pin) => { view.pick(pin); if (pin) root.querySelector(`[data-house="${pin}"]`).scrollIntoView({ block: 'center' }); }, room: () => ({ top: 30, bottom: 10, left: 0 }) });
        if (!view || !box.isConnected) return;
        view.show(pins);
        view.fit();
      } catch (error) { console.error(error); }
    },
  };
}
