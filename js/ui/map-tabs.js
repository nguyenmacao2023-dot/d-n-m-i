// Ba cách xem bản đồ: người Việt (mặc định), tất cả địa điểm Macao, và người đang chia sẻ quanh đây.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasFeature, isDemo } from '../core/config.js';

const TABS = [['viet', '#/ban-do', 'mt.viet'], ['all', '#/ban-do?kieu=tat', 'mt.all'], ['near', '#/quanh-day', 'mt.near']];
export const mapTabs = (on) => html`<nav class="map-tabs" aria-label="${t('mt.label')}">${TABS.filter(([id]) => id !== 'near' || (hasFeature('quanhDay') && !isDemo)).map(([id, href, key]) => html`<a href="${href}" data-map-tab="${id}" data-replace ${id === on ? html`aria-current="true"` : ''}>${t(key)}</a>`)}</nav>`;
