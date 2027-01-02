// Khám phá (#/kham-pha): dòng tin cộng đồng xen tin rao vặt. Tab, từ khóa và bộ lọc nằm trên URL.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { nextOpening } from '../core/hours.js';
import { buildHash, parseHash, pageNumber } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { listCategories, listStores, searchListings } from '../services/marketplace.js';
import { listFeed, questionToAnswer } from '../services/social.js';
import { mixCats } from '../core/bao-meo.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { topBar, menuButton, searchBar, emptyState, firstListing, avatar, chatButton, bellButton } from '../ui/components.js';
import { feedList, saleTile } from '../ui/social.js';
import { pageHead } from '../ui/sketch.js';
import { toSearch, needSwitch, filterChips, filterSheet, filterButton, activeFilters, mountSearch, clearOrMove, cappedNote, searchHash, areaOf } from './browse.js';
import { saveSearchButton } from '../ui/mine.js';
import { openedSearch } from '../core/mine.js';

const PATH = '/kham-pha';
const TABS = [['danh-cho-ban', 'for-you', t('feed.forYou')], ['moi-nhat', 'latest', t('feed.latest')], ['cong-dong', 'community', t('feed.community')], ['mua-ban', 'market', t('feed.market')]];
const MARKET_KEYS = ['open', 'available', 'map', 'min', 'max', 'category', 'sort', 'free', 'can'];

// Liên kết cũ có bộ lọc tin (ví dụ ?open=1) vẫn mở đúng tab Mua bán.
const currentTab = (query) => TABS.find((t) => t[0] === query.tab) ?? (MARKET_KEYS.some((k) => query[k]) ? TABS[3] : TABS[0]);

function emptyFeed(tab, query, category) {
  // Tìm từ trang Chợ cũng tới đây: nói rõ đang bó theo khu nào, và có lối báo khi có tin, thay vì chỉ mời xóa chữ vừa gõ.
  const area = tab === 'community' ? '' : getArea();
  if (query.q && tab !== 'market') return emptyState({ title: t('feed.noMatch'), text: `${t('feed.noMatchText', { q: query.q })}${area ? ` ${t('filter.viewingArea', { area: areaName(area) })}` : ''}`, action: html`<div class="btn-row"><a class="btn btn-primary" data-replace href="${buildHash(PATH, { tab: query.tab })}">${t('search.clear')}</a>${area && html`<button class="btn btn-quiet" data-action="area">${t('area.change')}</button>`}${tab === 'community' && html`<a class="btn btn-quiet" data-replace href="${buildHash(PATH, { tab: 'mua-ban', q: query.q, searching: 1 })}">${t('feed.tryListings')}</a>`}</div>${tab !== 'community' && saveSearchButton(searchHash(null, query), true)}` });
  if (tab === 'market' && !query.q && !activeFilters(category, query, true) && !areaOf(query)) return firstListing(category);
  if (tab === 'market') return emptyState({ title: t(query.q ? 'feed.noMatch' : 'filter.noMatch'), text: query.q ? t('feed.noMatchText', { q: query.q }) : t('filter.tryOther'), action: html`${clearOrMove((query.q || activeFilters(category, query, true) || category || query.khu) && '#/kham-pha?tab=mua-ban', areaOf(query))}${saveSearchButton(searchHash(category, query), true)}` });
  return emptyState({ iconName: 'message-circle', title: t('feed.empty'), text: t('feed.emptyText'), action: html`<a class="btn btn-primary" href="#/viet-bai">${t('post.write')}</a>` });
}

async function results(query) {
  const [, tab] = currentTab(query);
  const pick = tab === 'community' ? PICK[query.loai] : null;
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const listing = market ? toSearch(category, query) : { area: getArea() };
  // Mèo viết cả ngày: dòng tin mặc định chỉ chen vài bài của mèo giữa bài bà con, đủ bài ở mục Báo Mèo.
  const mixing = tab === 'community' && !query.q && !query.loai && !query.searching && hasFeature('phongVien');
  const [{ items, total, hasMore }, cats] = await Promise.all([
    listFeed({ tab, q: query.q, page: query.page, pageSize: market ? 12 : 8, listing, ...(tab === 'community' && !query.q && { cat: 'none' }), ...pick }),
    mixing ? listFeed({ tab, cat: 'only', pageSize: 5 }).then((x) => x.items, (error) => { console.warn(error); return []; }) : [],
  ]);
  const shown = mixCats(items, cats);
  const chips = tab !== 'community' && filterChips(category, PATH, { ...query, tab: currentTab(query)[0] }, { market, cls: market ? 'is-wide' : '' });
  if (!shown.length && pick?.followed && !query.q) return emptyState({ iconName: 'm-people', title: t('feed.noFollowed'), text: t(getUser() ? 'feed.noFollowedText' : 'feed.noFollowedGuest'), action: getUser() ? '' : html`<button class="btn btn-primary" data-action="login">${t('login.title')}</button>` });
  if (!shown.length && pick?.friends && !query.q) return emptyState({ iconName: 'users', title: t('feed.noFriends'), text: t(getUser() ? 'feed.noFriendsText' : 'feed.noFriendsGuest'), action: getUser() ? html`<a class="btn btn-primary" href="#/ban-be">${t('friends.title')}</a>` : html`<button class="btn btn-primary" data-action="login">${t('login.title')}</button>` });
  if (!shown.length) return html`${chips}${emptyFeed(tab, query, category)}`;
  const hash = market && searchHash(category, query);
  return html`${chips}${(query.q || market) && html`<div class="result-head"><p class="result-count" role="status">${t(market ? 'list.count' : 'list.results', { n: total })}</p>${hash && saveSearchButton(hash)}</div>`}
    ${market ? html`<div class="tile-grid is-market">${items.map(saleTile)}</div>` : feedList(shown, { showFollow: false, showAnswer: tab !== 'community', stream: true })}
    ${hasMore ? html`<a class="btn btn-quiet btn-block feed-more" data-replace href="${buildHash(PATH, { ...query, page: pageNumber(query.page) + 1 })}">${t('list.more')}</a>`
      : cappedNote({ items, total, hasMore }) || html`<p class="feed-end">${t('feed.end')} <a href="${market ? '#/dang-tin' : '#/viet-bai'}">${market ? t('feed.endMarket') : t('feed.endStory')}</a></p>`}`;
}

/* Đầu trang Cộng đồng: ô viết bài, rồi hàng ô ảnh (ô đầu để đăng tin, các ô sau là lối tắt). */
const PLACES = [['#/danh-muc/am-thuc', 'bun-bo', 'food'], ['#/danh-muc/tim-tro', 'phong-tro', 'rooms'], ['#/dia-diem', 'dia-diem', 'travel'], ['#/goc-anh', 'goc-anh', 'photos'], ['#/danh-muc/gui-do', 'gui-do', 'send']];
const stories = () => html`<nav class="stories" aria-label="${t('feed.places')}"><a class="story is-new" href="#/dang-tin"><i aria-hidden="true">${icon('m-plus')}</i><b>${t('nav.post')}</b></a>${PLACES.map(([href, src, key]) => html`<a class="story" href="${href}"><img src="assets/photos/nho-${src}.webp" alt="" decoding="async"><b>${t(`feed.st.${key}`)}</b></a>`)}</nav>`;
const composer = (user) => html`<section class="cvm-composer" aria-label="${t('post.write')}">
  <div class="composer-row"><a class="composer-me" href="#/tai-khoan" aria-label="${t('nav.me')}">${user ? avatar(user.displayName, '', user.avatar) : html`<span class="person-avatar">${icon('m-user')}</span>`}</a>
    <a class="composer-text" href="#/viet-bai">${t('feed.composer')}</a></div>
  <div class="cvm-composer-actions">
    <a href="#/viet-bai">${icon('image-plus')}<span>${t('feed.quickPhoto')}</span></a>
    <a href="#/viet-bai?muc=question">${icon('message-circle')}<span>${t('feed.quickAsk')}</span></a>
    <a href="#/dang-tin">${icon('tag')}<span>${t('feed.quickSell')}</span></a>
  </div>
</section>`;
/* Bộ lọc của trang Cộng đồng. [tab, loại, chữ]. Tin rao có trang riêng (tab mua-ban). */
const KINDS = [['cong-dong', '', 'feed.newest'], ...(hasFeature('banBe') ? [['cong-dong', 'ban-be', 'feed.friends']] : []), ['cong-dong', 'hoi-dap', 'feed.ask'], ['cong-dong', 'chia-se', 'feed.stories'], ['cong-dong', 'theo-doi', 'feed.followed'], ...(hasFeature('phongVien') ? [['cong-dong', 'bao-meo', 'press.paperShort']] : []), ['danh-cho-ban', '', 'feed.forYou'], ['moi-nhat', '', 'feed.mixed']];
const PICK = { 'ban-be': { friends: true }, 'hoi-dap': { topics: ['question'] }, 'chia-se': { topics: ['share', 'experience'] }, 'theo-doi': { followed: true }, 'bao-meo': { cat: 'only' } };

/** "${t('now.title')}": mọi con số đều đếm từ dữ liệu đang có, không có thì không hiện. */
async function nowRail() {
  const area = getArea();
  const [question, stores, nearby] = await Promise.all([questionToAnswer(), listStores(), area ? searchListings({ area }) : null]);
  const open = stores.filter((s) => s.isOpen);
  const next = stores.map((s) => ({ s, at: nextOpening(s.openingHours) })).filter((x) => x.at).sort((a, b) => a.at.inDays - b.at.inDays || a.at.time.localeCompare(b.at.time))[0];
  return html`<section class="now" aria-labelledby="nowTitle"><h2 id="nowTitle">${t('now.title')}</h2>
    <div class="now-track">
      ${question && html`<a class="now-card is-ask" href="#/bai/${question.id}?viet=1"><small>${question.commentCount ? t('now.fewAnswers', { n: question.commentCount }) : t('now.noAnswers')}</small><b>${question.content}</b></a>`}
      ${open.length ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban&open=1"><small>${t('now.openCount', { n: open.length })}</small><b>${open.map((s) => s.name).join(', ')}</b></a>`
        : next && html`<a class="now-card" href="#/cua-hang/${next.s.id}"><small>${t('now.allClosed')}</small><b>${t(['now.reopens', 'now.reopensTomorrow'][next.at.inDays] ?? 'now.reopensLater', { name: next.s.name, time: next.at.time, n: next.at.inDays })}</b></a>`}
      ${area ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban"><small>${t('now.nearby')}</small><b>${nearby.total ? t('list.countIn', { n: nearby.total, area: areaName(area) }) : t('now.noneNearby', { area: areaName(area) })}</b></a>`
        : html`<button class="now-card" data-action="area"><small>${t('now.nearby')}</small><b>${t('now.pickArea')}</b></button>`}
    </div></section>`;
}

const categoryRail = (categories, current, query) => {
  // Đổi danh mục thì bỏ các bộ lọc riêng của danh mục cũ.
  const { q, searching, open, map, available, free } = query;
  // Đang xem người cần thì sang danh mục khác vẫn xem người cần.
  const can = query.can || (current?.variant && query[current.variant.key] === current.variant.value) ? 1 : '';
  const link = (c) => buildHash(PATH, { tab: 'mua-ban', ...(c?.variant ? can && { [c.variant.key]: c.variant.value } : !c && { can }), q, searching, open, map, available: c?.availability === null ? '' : available, free: c && (c.noFree || !c.hasPrice) ? '' : free, category: c?.slug });
  return html`<div class="market-bar">${filterButton(activeFilters(current, query, true))}
    <nav class="chips chips-scroll" aria-label="${t('category.label')}">
      <a class="chip" data-replace href="${link(null)}" ${current ? '' : html`aria-current="true"`}>${t('filter.all')}</a>
      ${categories.map((c) => html`<a class="chip" data-replace data-category="${c.slug}" href="${link(c)}" ${c === current ? html`aria-current="true"` : ''}><span aria-hidden="true">${c.icon}</span>${c.name}</a>`)}</nav></div>`;
};

export async function feedPage(_, query) {
  const [slug, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const searching = query.searching || query.q;
  const [rail, list] = await Promise.all([tab === 'for-you' && !searching && nowRail().catch(() => ''), results(query)]);
  const searchButton = html`<button class="icon-btn" data-toggle-search aria-label="${searching ? t('search.close') : t('search.postsAndListings')}">${icon(searching ? 'x' : 'm-search')}</button>`;
  return {
    title: t(market ? 'feed.market' : 'nav.explore'), nav: market ? 'home' : 'explore',
    body: html`${market ? topBar({ title: t('all.listings'), actions: html`${searchButton}${menuButton()}` })
      : html`<div class="cvm-feed-hero">${pageHead(t('nav.explore'), html`${searchButton}${chatButton()}${bellButton()}`)}</div>`}
      <div class="feed-top ${!market && 'is-stream'}">${searching && searchBar({ value: query.q, placeholder: t('search.postsPlaceholder'), autofocus: true })}
      ${!market && html`${!searching && html`${composer(getUser())}${stories()}`}<nav class="feed-kinds" aria-label="${t('feed.kinds')}">${KINDS.map(([tabSlug, kind, key]) => html`<a data-replace href="${buildHash(PATH, { tab: tabSlug, loai: kind, q: query.q, searching: query.searching })}" ${tabSlug === slug && (tabSlug !== 'cong-dong' || (query.loai ?? '') === kind) ? html`aria-current="true"` : ''}>${t(key)}</a>`)}${hasFeature('nhom') && html`<a href="#/nhom" data-groups-tab>${t('grp.tab')}</a>`}</nav>`}</div>
      ${isDemo && html`<p class="demo-line ${market ? 'is-wide' : ''}">${t('feed.demo')}</p>`}
      ${tab === 'for-you' && !searching && rail}
      ${market && categoryRail(await listCategories(), category, query)}${market && needSwitch(category, PATH, { ...query, tab: 'mua-ban' })}
      <div data-results>${list}</div>`,
    mount(root) {
      if (market) openedSearch(searchHash(category, parseHash().query));
      mountSearch(root, PATH, results);
      root.querySelector('[data-open-filters]')?.addEventListener('click', () => filterSheet(category, PATH, { ...parseHash().query, tab: 'mua-ban' }));
      const active = root.querySelector('.market-bar [aria-current]');
      if (active) active.parentElement.scrollLeft = active.offsetLeft - 8;
      const kinds = root.querySelector('.feed-kinds');
      const on = kinds?.querySelector('[aria-current]');
      if (on && on.offsetLeft + on.offsetWidth > kinds.clientWidth) kinds.scrollLeft = on.offsetLeft - 8;
    },
  };
}
