// Tất cả chức năng (#/danh-muc), danh sách cửa hàng (#/cua-hang) và trang tỷ giá (#/ty-gia).
import { t, term, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { getCategory } from '../data/categories.js';
import { listStores } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { ratesCard, mountRates } from '../ui/rates.js';
import { cityCard, weatherAlert, mountTodayLine } from '../ui/today-line.js';
import { gemLink, ico3d, pageHead } from '../ui/sketch.js';
import { senHelp, senTile } from '../ui/sen-giup.js';
import { weekCard, mountWeekCard } from '../ui/tuan-dau.js';
import { morningEntry, mountMorningEntry } from '../ui/sang-nay.js';
import { clockIn } from '../core/format.js';
import { topBar, bellButton, chatButton, menuButton, photo, storeName, openState, followButton, storeRow, emptyState, categoryBadge, badge } from '../ui/components.js';

// Mỗi danh mục nằm trong đúng một nhóm; kiểm thử đếm đủ 16.
export const GROUPS = [
  ['all.live', ['viec-lam', 'tim-tro', 'sua-chuyen-nha', 'giay-to-dich-vu']],
  ['all.trade', ['thanh-ly', 'cho-viet', 'cong-nghe', 'rao-vat']],
  ['all.care', ['am-thuc', 'lam-dep', 'suc-khoe', 'thuoc-my-pham']],
  ['all.send', ['gui-do', 'gui-tien', 've-may-bay', 'tin-tuc-luat']],
];
const tile = ({ href, action, senDo }, mark, label, note = '') => {
  const body = html`${mark}<b>${label}</b>${note && html`<small>${note}</small>`}`;
  if (senDo) return html`<button class="func" data-sen-do="${senDo}">${body}</button>`; // việc mèo Sen tự làm, ui/buddy.js nghe
  return action ? html`<button class="func" data-action="${action}">${body}</button>` : html`<a class="func" href="${href}">${body}</a>`;
};
const group = (title, items) => html`<section class="func-group card"><h2>${title}</h2><div class="func-grid">${items}</div></section>`;

const exploreTiles = () => [
  tile({ href: '#/co-quan' }, badge('landmark', 'blue'), t('gov.short')),
  tile({ href: '#/su-kien' }, badge('calendar', 'red'), t('evt.short')),
  tile({ href: '#/xe-buyt' }, badge('bus', 'green'), t('dc.bus.title')),
  tile({ href: '#/dia-diem' }, badge('map-pin', 'orange'), t('dc.places.title')),
  tile({ href: '#/ban-do' }, badge('map-pin', 'red'), t('vm.title')),
  tile({ href: '#/macao-ve-dem' }, badge('martini', 'purple'), t('nv.title')),
  tile({ href: '#/goc-anh' }, badge('camera', 'pink'), t('snap.short')),
  tile({ href: '#/phap-luat' }, badge('scale', 'blue'), t('law.short')),
  hasFeature('cuoiTuan') && tile({ href: '#/cuoi-tuan' }, badge('sun', 'gold'), t('ct.title')),
  hasFeature('noiTiengBan') && tile({ href: '#/noi-tieng-ban' }, badge('languages', 'green'), t('ntb.title'))];
const toolTiles = () => [
  tile({ href: '#/ty-gia' }, badge('chart-line', 'gold'), t('rates.short'), 'VND'),
  tile({ href: '#/tinh-luong' }, badge('calculator', 'orange'), t('pay.title')),
  hasFeature('luongNghe') && tile({ href: '#/luong-nghe' }, badge('banknote', 'green'), t('lg.title')),
  tile({ href: '#/lich-ca' }, badge('calendar', 'gold'), t('live.shifts')),
  tile({ href: '#/tuan-dau' }, badge('check', 'green'), t('td.short')),
  tile({ href: '#/chia-tien' }, badge('coins', 'purple'), t('split.title')),
  tile({ href: '#/so-gui-tien' }, badge('arrow-left-right', 'green'), t('remit.short')),
  hasFeature('mucTieu') && tile({ href: '#/muc-tieu' }, badge('flag', 'gold'), t('mt.title')),
  tile({ href: '#/giay-to' }, badge('id-card', 'blue'), t('paper.title')),
  hasFeature('bienBanPhong') && tile({ href: '#/bien-ban-phong' }, badge('camera', 'green'), t('bb.title')),
  tile({ href: '#/cau-noi' }, badge('languages', 'red'), t('phrase.short')),
  hasFeature('quangMoiNgay') && tile({ href: '#/tieng-quang-moi-ngay' }, badge('volume-2', 'green'), t('tq.title')),
  tile({ href: '#/lich' }, badge('calendar', 'green'), t('cal.title')),
  tile({ href: '#/thoi-tiet' }, badge('wind', 'blue'), t('weather.short')),
  hasFeature('sangNay') && tile({ href: '#/sang-nay' }, badge('m-sun', 'gold'), t('sn.title'))];

/* 4 nhóm tiện ích gọn gàng. Phần tử thứ năm là tên cờ tính năng (chỉ hiện khi đã bật). */
const LIVING_MONEY = [
  ['#/ty-gia', 'm-money', 'live.rates', 'g'],
  ['#/tinh-luong', 'm-tool', 'live.pay', 'b'],
  ['#/chia-tien', 'm-people', 'live.split', 'v'],
  ['#/so-gui-tien', 'm-bag', 'live.remit', 'y'],
  ['#/lich-ca', 'm-cal', 'live.shifts', 'g'],
  ['#/muc-tieu', 'm-star', 'mt.short', 'o', 'mucTieu'],
  ['#/luong-nghe', 'm-work', 'lg.short', 'r', 'luongNghe'],
];
const LIVING_GO = [
  ['#/xe-buyt', 'm-bus', 'live.bus', 'g'],
  ['#/dia-diem', 'm-heart', 'live.sights', 'o'],
  ['#/cuoi-tuan', 'm-sun', 'ct.short', 'y', 'cuoiTuan'], ['#/noi-tieng-ban', 'm-chat', 'ntb.short', 'v', 'noiTiengBan'],
  ['#/macao-ve-dem', 'm-star', 'nv.title', 'v'],
  ['#/su-kien', 'm-cal', 'live.events', 'o'],
];
const LIVING_SAFETY = [
  ['#/kiem-tra-lua-dao', 'shield-check', 'scam.title', 'r', 'luaDao'],
  ['#/giay-to', 'm-list', 'live.expiry', 'c'],
  ['#/bien-ban-phong', 'm-cam', 'bb.short', 'g', 'bienBanPhong'],
  ['#/co-quan', 'm-home', 'live.gov', 'b'],
  ['#/phap-luat', 'm-news', 'live.law', 's'],
];
const LIVING_COMM = [
  ['#/cau-noi', 'm-chat', 'live.phrases', 'v'],
  ['#/tieng-quang-moi-ngay', 'm-star', 'tq.short', 'y', 'quangMoiNgay'],
  ['#/thiep', 'm-gift', 'thiep.title', 'r', 'thiepSen'],
];
// Lưới công cụ chỉ dùng ô màu (gem) cho đồng bộ; icon 3D để dành cho danh mục chính và thẻ lớn.
const gridLinks = (items) => items.filter(([, , , , flag]) => !flag || hasFeature(flag)).map(([href, name, key, tone]) => gemLink([href, name, t(key), tone]));

const LINES = [...(hasFeature('macaoCuaToi') ? [['#/macao-cua-toi', 'm-user', 'mm.title']] : []), ...(hasFeature('banDoCaNhan') ? [['#/ban-do-cua-toi', 'm-map', 'pm.title']] : []), ['#/goc-anh', 'm-heart', 'snap.short'], ['#/macao-theo-gio/sang', 'm-sun', 'hr.day.title'], ['#/lich', 'm-cal', 'cal.title'], ['#/kham-pha-macao', 'm-news', 'home.explore'], ['#/danh-muc', 'm-grid', 'all.title']];
const line = ([href, name, key]) => html`<a class="tl-row" href="${href}">${icon(name)}<span>${t(key)}</span>${icon('chevron-right')}</a>`;
const clocks = () => html`${t('area.macao')} <b>${clockIn('Asia/Macau')}</b> · ${t('country.vietnam')} <b>${clockIn('Asia/Ho_Chi_Minh')}</b>`;

/** Trang "Tiện ích Macao": sáng nay, thời tiết/tỷ giá, 4 nhóm công cụ 3D và Trợ lý Sen. */
export async function livingPage() {
  return {
    title: t('nav.living'), nav: 'living',
    body: html`<div class="living">${pageHead(t('nav.living'), html`${chatButton()}${bellButton()}`)}
      ${hasFeature('sangNay') && morningEntry()}
      ${cityCard()}${weatherAlert()}
      ${weekCard()}
      <section class="gem-group"><h2>${t('live.money')}</h2><nav class="gems" aria-label="${t('live.money')}">${gridLinks(LIVING_MONEY)}</nav></section>
      <section class="gem-group"><h2>${t('live.go')}</h2>
        <div class="cvm-live-duo">
          <a href="#/ban-do">${ico3d('ban-do')}<span><b>${t('vm.title')}</b><small>${t('hm.short')}</small></span></a>
          <a href="${hasFeature('quanhDay') ? '#/quanh-day' : '#/dia-diem'}">${ico3d('bus-3d')}<span><b>${t(hasFeature('quanhDay') ? 'hm.near' : 'dc.places.title')}</b><small>${t(hasFeature('quanhDay') ? 'live.go' : 'live.sights')}</small></span></a>
        </div>
        <nav class="gems" aria-label="${t('live.go')}">${gridLinks(LIVING_GO)}</nav>
      </section>
      <section class="gem-group"><h2>${t('live.safety')}</h2><nav class="gems" aria-label="${t('live.safety')}">${gridLinks(LIVING_SAFETY)}${senHelp(['chup', 'thu']).map((x) => senTile(x, 'g'))}</nav></section>
      <section class="gem-group"><h2>${t('live.comm')}</h2>
        <div class="cvm-sen-card">
          <div class="cvm-sen-head"><img src="assets/brand/sen-chao.svg" alt="" width="52" height="52"><div><b>${t('live.senTitle')}</b><p>${t('live.senDesc')}</p></div></div>
          <div class="cvm-sen-actions">
            <button type="button" class="btn btn-primary" data-sen-do="talk">${icon('m-chat')}${t('sg.talk')}</button>
            <button type="button" class="btn btn-quiet" data-sen-do="menu">${icon('m-grid')}${t('live.senAll')}</button>
            <button type="button" class="btn btn-quiet" data-sen-do="help">${icon('circle-help')}${t('account.help')}</button>
          </div>
        </div>
        <nav class="gems" aria-label="${t('live.comm')}">${senHelp(['dich']).map((x) => senTile(x, 'g'))}${gridLinks(LIVING_COMM)}</nav>
      </section>
      <nav class="tl-list" aria-label="${t('live.more')}">${LINES.map(line)}</nav>
      <p class="living-clock" data-clocks>${clocks()}</p></div>`,
    mount(root) {
      mountTodayLine(root);
      mountWeekCard(root);
      mountMorningEntry(root);
      const clock = root.querySelector('[data-clocks]');
      const timer = setInterval(() => { if (clock.isConnected) clock.innerHTML = String(clocks()); else clearInterval(timer); }, 15000);
    },
  };
}

export async function functionsPage() {
  const user = getUser();
  const canSell = isDemo || ['merchant', 'admin'].includes(user?.role);
  const area = getArea();
  return {
    title: t('all.title'), nav: 'home',
    body: html`${topBar({ title: t('all.title'), actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}
      <div class="func-groups">${GROUPS.map(([title, slugs]) => group(t(title), [...slugs.map((slug) => tile({ href: `#/danh-muc/${slug}` }, categoryBadge(slug), getCategory(slug).name)), title === 'all.trade' && tile({ href: '#/kham-pha?tab=mua-ban&free=1' }, badge('gift', 'green'), t('free.title'))]))}
      ${group(t('all.together'), [
    tile({ href: '#/kham-pha?tab=cong-dong' }, badge('messages-square', 'green'), t('all.posts')),
    tile({ href: '#/viet-bai' }, badge('pencil', 'blue'), t('post.write')),
    tile({ href: '#/cua-hang' }, badge('store', 'red'), t('stores.title')),
    tile({ href: '#/kham-pha?tab=mua-ban' }, badge('tag', 'orange'), t('all.listings')),
    hasFeature('banBe') && tile({ href: '#/ban-be' }, badge('users', 'green'), t('friends.title')),
    tile({ href: '#/moi-ban-be' }, badge('user-plus', 'purple'), t('invite.title')),
    hasFeature('nhom') && tile({ href: '#/nhom' }, badge('users', 'green'), t('grp.title')),
    hasFeature('thiepSen') && tile({ href: '#/thiep' }, badge('gift', 'red'), t('thiep.title'))])}
      ${group(t('sg.title'), senHelp().map(({ id, href, badge: name }) => tile(href ? { href } : { senDo: id }, badge(name, 'orange'), t(`sg.${id}`))))}
      ${group(t('home.explore'), exploreTiles())}
      ${group(t('all.tools'), [...toolTiles(),
    hasFeature('luaDao') && tile({ href: '#/kiem-tra-lua-dao' }, badge('shield-check', 'red'), t('scam.title')),
    tile({ href: '#/kham-pha?tab=mua-ban&map=1' }, badge('map-pin', 'red'), t('filter.map')),
    tile({ action: 'area' }, badge('navigation', 'blue'), t('field.area'), area ? areaName(area) : t('area.all')),
    tile({ action: 'lang' }, badge('languages', 'purple'), t('settings.language'), LANGS.find((l) => l.id === lang).name)])}
      ${group(t('all.mine'), [
    hasFeature('macaoCuaToi') && tile({ href: '#/macao-cua-toi' }, badge('id-card', 'green'), t('mm.title')),
    tile({ href: '#/tai-khoan/bai-dang' }, badge('file-text', 'blue'), t('account.myPosts')),
    tile({ href: '#/tai-khoan/tin-nhan' }, badge('message-circle', 'green'), t('account.messages')),
    tile({ href: '#/tai-khoan/da-luu' }, badge('heart', 'red'), t('account.favorites')),
    tile({ href: '#/tim-kiem-da-luu' }, badge('bookmark', 'blue'), t('saved.title')),
    tile({ href: '#/da-xem' }, badge('history', 'orange'), t('seen.title')),
    tile({ href: '#/so-sanh' }, badge('arrow-left-right', 'purple'), t('compare.title')),
    tile({ href: '#/tai-khoan/theo-doi' }, badge('users', 'green'), t('follow.following')),
    tile({ href: '#/thong-bao' }, badge('bell', 'gold'), t('nav.notifications')),
    canSell ? tile({ href: '#/tai-khoan/cua-hang' }, badge('store', 'orange'), t('store.mine')) : tile({ href: '#/xin-lam-thuong-gia' }, badge('store', 'orange'), t('merchant.title')),
    canSell && (isDemo || hasFeature('thucDon')) && tile({ href: '#/thuc-don' }, badge('utensils', 'red'), t('tdon.title')), // Thực đơn nhiều thứ tiếng cho chủ quán
    tile({ href: '#/tai-khoan/cai-dat' }, badge('settings', 'slate'), t('settings.title')),
    tile({ href: '#/tai-khoan/tro-giup' }, badge('circle-help', 'purple'), t('account.help')),
    tile({ href: '#/gioi-thieu' }, badge('info', 'green'), t('menu.about')),
    !isDemo && user?.role === 'admin' && tile({ href: '#/quan-tri' }, badge('shield-check', 'slate'), t('admin.title'))])}</div>`,
  };
}

/** Thẻ cửa hàng có ảnh bìa, dùng trên trang chủ. Ứng dụng chưa có đánh giá nên không hiện sao. */
export const shopCard = (s) => html`<article class="shop-card"><div class="shop-photo">${photo(s.cover || s.logo, '', { emoji: icon('store') })}</div>
  <h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${term(s.storeType)}</p><p>${openState(s)}</p>${followButton(s)}</article>`;

export async function storesPage() {
  const area = getArea();
  const stores = (await listStores()).filter((s) => !area || s.area === area);
  return {
    title: t('stores.title'), nav: 'home',
    body: html`${topBar({ title: t('stores.title'), actions: menuButton() })}<h2 class="sr-only">${t('stores.title')}</h2>
      ${stores.length ? html`<p class="result-count" role="status">${area ? `${t('stores.count', { n: stores.length })} · ${areaName(area)}` : t('stores.count', { n: stores.length })}</p><div class="row-list">${stores.map(storeRow)}</div>`
        : emptyState({ iconName: 'store', title: t('stores.none'), text: area ? t('filter.viewingArea', { area: areaName(area) }) : t('stores.noneText'), action: area ? html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` : html`<a class="btn btn-primary" href="#/xin-lam-thuong-gia">${t('banner.shop.go')}</a>` })}`,
  };
}

export async function ratesPage() {
  return { title: t('rates.short'), nav: 'home', body: html`${topBar({ title: t('rates.short') })}<div class="rates-page">${ratesCard()}<nav class="card menu-list"><a href="#/so-gui-tien">${icon('arrow-left-right')}<span>${t('remit.title')}</span>${icon('chevron-right')}</a></nav></div>`, mount: (root) => mountRates(root, true) };
}
