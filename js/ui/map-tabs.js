// Bốn cách xem bản đồ: người Việt (mặc định), tất cả địa điểm Macao, người đang chia sẻ quanh đây, và bản đồ cá nhân của tôi.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasFeature, isDemo } from '../core/config.js';

const TABS = [['viet', '#/ban-do', 'mt.viet'], ['all', '#/ban-do?kieu=tat', 'mt.all'], ['near', '#/quanh-day', 'mt.near'], ['mine', '#/ban-do-cua-toi', 'mt.mine']];
export const mapTabs = (on) => html`<nav class="map-tabs" aria-label="${t('mt.label')}">${TABS.filter(([id]) => (id !== 'near' || (hasFeature('quanhDay') && !isDemo)) && (id !== 'mine' || hasFeature('banDoCaNhan'))).map(([id, href, key]) => html`<a href="${href}" data-map-tab="${id}" data-replace ${id === on ? html`aria-current="true"` : ''}>${t(key)}</a>`)}</nav>`;
