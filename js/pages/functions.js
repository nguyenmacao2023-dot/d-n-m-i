// Tất cả chức năng (#/danh-muc), danh sách cửa hàng (#/cua-hang) và trang tỷ giá (#/ty-gia).
import { t, term, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName, isDemo } from '../core/config.js';
import { fold } from '../core/format.js';
import { getCategory } from '../data/categories.js';
import { listStores } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { ratesCard, mountRates } from '../ui/rates.js';
import { topBar, menuButton, photo, storeName, openState, followButton, storeRow, emptyState, categoryBadge, badge } from '../ui/components.js';

// Mỗi danh mục nằm trong đúng một nhóm; kiểm thử đếm đủ 16.
export const GROUPS = [
  ['all.live', ['viec-lam', 'tim-tro', 'sua-chuyen-nha', 'giay-to-dich-vu']],
  ['all.trade', ['thanh-ly', 'cho-viet', 'cong-nghe', 'rao-vat']],
  ['all.care', ['am-thuc', 'lam-dep', 'suc-khoe', 'thuoc-my-pham']],
  ['all.send', ['gui-do', 'gui-tien', 've-may-bay', 'tin-tuc-luat']],
];
/** Cho tên có dấu gạch chéo xuống dòng ngay sau dấu đó, thay vì cắt giữa một từ. */
export const breakable = (name) => name.replace('/', '/\u200b');
const tile = ({ href, action }, mark, label, note = '') => {
  const body = html`${mark}<b>${breakable(label)}</b>${note && html`<small>${note}</small>`}`;
  return action ? html`<button class="func" data-action="${action}">${body}</button>` : html`<a class="func" href="${href}">${body}</a>`;
};
const group = (title, items) => html`<section class="func-group card"><h2>${title}</h2><div class="func-grid">${items}</div></section>`;

export async function functionsPage() {
  const user = getUser();
  const canSell = isDemo || ['merchant', 'admin'].includes(user?.role);
  const area = getArea();
  return {
    title: t('all.title'), nav: 'home',
    body: html`${topBar({ title: t('all.title'), actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}
      <div class="searchbar func-find" role="search">${icon('search')}<input type="search" name="find" placeholder="${t('all.find')}" aria-label="${t('all.find')}" autocomplete="off" enterkeyhint="search" maxlength="40"></div>
      <p class="func-none" role="status"></p>
      <div class="func-groups">${GROUPS.map(([title, slugs]) => group(t(title), [...slugs.map((slug) => tile({ href: `#/danh-muc/${slug}` }, categoryBadge(slug), getCategory(slug).name)), title === 'all.trade' && tile({ href: '#/kham-pha?tab=mua-ban&free=1' }, badge('gift', 'green'), t('free.title'))]))}
      ${group(t('all.together'), [
    tile({ href: '#/kham-pha?tab=cong-dong' }, badge('messages-square', 'green'), t('all.posts')),
    tile({ href: '#/viet-bai' }, badge('pencil', 'blue'), t('post.write')),
    tile({ href: '#/cua-hang' }, badge('store', 'red'), t('stores.title')),
    tile({ href: '#/kham-pha?tab=mua-ban' }, badge('tag', 'orange'), t('all.listings'))])}
      ${group(t('home.explore'), [
    tile({ href: '#/co-quan' }, badge('landmark', 'blue'), t('gov.short')),
    tile({ href: '#/su-kien' }, badge('calendar', 'red'), t('evt.short')),
    tile({ href: '#/xe-buyt' }, badge('bus', 'green'), t('dc.bus.title')),
    tile({ href: '#/dia-diem' }, badge('map-pin', 'orange'), t('dc.places.title')),
    tile({ href: '#/ban-do-macao' }, badge('map-pin', 'green'), t('mm.title')),
    tile({ href: '#/ban-do' }, badge('map-pin', 'red'), t('vm.title')),
    tile({ href: '#/goc-anh' }, badge('camera', 'pink'), t('snap.short')),
    tile({ href: '#/phap-luat' }, badge('scale', 'blue'), t('law.short'))])}
      ${group(t('all.tools'), [
    tile({ href: '#/ty-gia' }, badge('chart-line', 'gold'), t('rates.short'), 'VND'),
    tile({ href: '#/lich' }, badge('calendar', 'green'), t('cal.title')),
    tile({ href: '#/thoi-tiet' }, badge('wind', 'blue'), t('weather.short')),
    tile({ href: '#/kham-pha?tab=mua-ban&map=1' }, badge('map-pin', 'red'), t('filter.map')),
    tile({ action: 'area' }, badge('navigation', 'blue'), t('field.area'), area ? areaName(area) : t('area.all')),
    tile({ action: 'lang' }, badge('languages', 'purple'), t('settings.language'), LANGS.find((l) => l.id === lang).name)])}
      ${group(t('all.mine'), [
    tile({ href: '#/tai-khoan/bai-dang' }, badge('file-text', 'blue'), t('account.myPosts')),
    tile({ href: '#/tai-khoan/tin-nhan' }, badge('message-circle', 'green'), t('account.messages')),
    tile({ href: '#/tai-khoan/da-luu' }, badge('heart', 'red'), t('account.favorites')),
    tile({ href: '#/tai-khoan/theo-doi' }, badge('users', 'green'), t('follow.following')),
    tile({ href: '#/thong-bao' }, badge('bell', 'gold'), t('nav.notifications')),
    canSell ? tile({ href: '#/tai-khoan/cua-hang' }, badge('store', 'orange'), t('store.mine')) : tile({ href: '#/xin-lam-thuong-gia' }, badge('store', 'orange'), t('merchant.title')),
    tile({ href: '#/tai-khoan/cai-dat' }, badge('settings', 'slate'), t('settings.title')),
    tile({ href: '#/tai-khoan/tro-giup' }, badge('circle-help', 'purple'), t('account.help')),
    tile({ href: '#/gioi-thieu' }, badge('info', 'green'), t('menu.about')),
    !isDemo && user?.role === 'admin' && tile({ href: '#/quan-tri' }, badge('shield-check', 'slate'), t('admin.title'))])}</div>`,
    mount: mountFind,
  };
}

/** Lọc theo tên ngay trên trang, gõ không dấu cũng ra. */
function mountFind(root) {
  const input = root.querySelector('.func-find input');
  const none = root.querySelector('.func-none');
  const apply = () => {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    root.querySelectorAll('.func-group').forEach((box) => {
      const hits = [...box.querySelectorAll('.func')].filter((el) => { const text = fold(el.textContent); el.hidden = !words.every((w) => text.includes(w)); return !el.hidden; }).length;
      box.hidden = !hits;
      shown += hits;
    });
    none.textContent = shown ? '' : t('all.findNone');
  };
  input.addEventListener('input', apply);
  apply(); // bản giữ lại khi quay về có thể còn ô đang ẩn
}

/** Thẻ cửa hàng có ảnh bìa, dùng trên trang chủ. Ứng dụng chưa có đánh giá nên không hiện sao. */
export const shopCard = (s) => html`<article class="shop-card"><div class="shop-photo">${photo(s.cover || s.logo, '', { emoji: icon('store') })}</div>
  <h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${term(s.storeType)}</p><p>${openState(s)}</p>${followButton(s)}</article>`;

export async function storesPage() {
  const area = getArea();
  const stores = (await listStores()).filter((s) => !area || s.area === area);
  return {
    title: t('stores.title'), nav: 'explore',
    body: html`${topBar({ title: t('stores.title'), actions: menuButton() })}<h2 class="sr-only">${t('stores.title')}</h2>
      ${stores.length ? html`<p class="result-count" role="status">${area ? `${t('stores.count', { n: stores.length })} · ${areaName(area)}` : t('stores.count', { n: stores.length })}</p><div class="row-list">${stores.map(storeRow)}</div>`
        : emptyState({ iconName: 'store', title: t('stores.none'), text: area ? t('filter.viewingArea', { area: areaName(area) }) : t('stores.noneText'), action: area ? html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` : html`<a class="btn btn-primary" href="#/xin-lam-thuong-gia">${t('banner.shop.go')}</a>` })}`,
  };
}

export async function ratesPage() {
  return { title: t('rates.short'), nav: 'home', body: html`${topBar({ title: t('rates.short') })}<div class="rates-page">${ratesCard()}</div>`, mount: (root) => mountRates(root, true) };
}
