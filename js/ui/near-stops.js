// "Trạm xe buýt gần đây", dùng chung cho địa điểm, cơ quan và nơi tổ chức sự kiện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { loadBus, nearest } from '../services/bus.js';

const row = ({ stop, far }) => html`<a class="bus-row" href="#/xe-buyt/tram/${encodeURIComponent(stop.id)}"><span class="bus-pin">${icon('bus')}</span><span class="bus-main">${stop.name ? html`<b>${stop.name}</b><small lang="zh-Hant">${stop.zh}</small>` : html`<b lang="zh-Hant">${stop.zh}</b>`}<span class="bus-chips">${[...new Set(stop.routes.map((r) => r.route.id))].slice(0, 9).map((n) => html`<i>${n}</i>`)}</span></span><span class="bus-far">${Math.round(far / 10) * 10} m</span>${icon('chevron-right')}</a>`;
/** Không tải được tuyến xe thì bỏ trống phần này, trang vẫn đầy đủ. */
export function mountStops(box, point, title = '') {
  loadBus().then((bus) => {
    if (box.isConnected) box.innerHTML = String(html`<h2 class="bus-h">${t('place.stops')}${title && html`: ${title}`}</h2><p class="bus-hint">${t('bus.straight')}</p>${nearest(bus, point, 3).map(row)}`);
  }, () => {});
}
