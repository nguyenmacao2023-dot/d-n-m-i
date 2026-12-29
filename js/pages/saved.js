// Tìm kiếm đã lưu (#/tim-kiem-da-luu) và tin vừa xem (#/da-xem). Cả hai nằm trên máy này, khách chưa đăng nhập cũng dùng được. Bật chuông báo tin mới thì cần đăng nhập.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { savedSearches, seenIds, MAX_SEARCHES } from '../core/mine.js';
import { getUser } from '../services/session.js';
import { isDemo } from '../core/config.js';
import { canInvite } from '../services/push.js';
import { toldSearches } from '../services/searches.js';
import { listListings } from '../services/marketplace.js';
import { icon } from '../ui/icons.js';
import { fillNew, searchText, noteBox } from '../ui/mine.js';
import { topBar, emptyState, listingRow, pushInvite } from '../ui/components.js';
import { searchName, countNew, openHash } from './browse.js';

const note = (text) => html`<p class="muted small only-here">${icon('lock')} ${text}</p>`;
const explore = (label) => html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${label}</a>`;

const bell = (hash, name, on) => html`<button class="tell" role="switch" aria-checked="${String(on)}" data-action="tell-search" data-id="${hash}" data-to="${on ? 'off' : 'on'}" aria-label="${t('saved.tellName', { name })}">${icon('bell')}<span>${t('saved.tell')}</span><b class="switch-state">${t(on ? 'settings.on' : 'settings.off')}</b></button>`;

export async function searchesPage() {
  const told = await toldSearches(); // hỏi trước: tìm kiếm bật chuông ở máy khác được thêm vào danh sách
  const all = savedSearches();
  const invite = told?.size > 0 && await canInvite();
  const foot = told ? t('saved.whereTold', { n: MAX_SEARCHES }) : t('saved.onlyHere', { n: MAX_SEARCHES });
  return {
    title: t('saved.title'), nav: 'home',
    body: html`${topBar({ title: t('saved.title') })}${pushInvite(invite, t('saved.inviteTitle'))}${!all.length ? emptyState({ iconName: 'bookmark', title: t('saved.none'), text: t('saved.noneText'), action: explore(t('account.exploreListings')) })
      : html`<ul class="saved-list">${all.map((s) => { const name = searchName(s.hash); return html`<li class="card"><a href="${openHash(s.hash)}"><span>${searchText(name)}</span><i class="badge" data-new hidden></i>${icon('chevron-right')}</a>
          <button class="icon-btn" data-action="drop-search" data-id="${s.hash}" aria-label="${t('saved.dropName', { name: name.join(', ') })}">${icon('trash-2')}</button>${told && bell(s.hash, name.join(', '), told.has(s.hash))}</li>`; })}</ul>${note(foot)}
        ${!isDemo && !getUser() && html`<p class="tell-guest">${icon('bell')}<span>${t('saved.guestTell')}</span><button class="btn btn-small btn-quiet" data-action="login">${t('login.title')}</button></p>`}`}`,
    mount: (root) => fillNew(root, all, countNew),
  };
}

export async function seenPage() {
  const items = await listListings(seenIds());
  return {
    title: t('seen.title'), nav: 'home',
    body: html`${topBar({ title: t('seen.title'), actions: items.length > 0 && html`<button class="text-btn" data-action="clear-seen">${t('seen.clear')}</button>` })}
      ${items.length ? html`${items.length > 1 && html`<a class="text-btn to-compare" href="#/so-sanh">${icon('arrow-left-right')}${t('compare.open')}</a>`}<div class="row-list">${items.map((l) => html`<div class="noted">${listingRow(l)}${noteBox(l.id, { empty: false })}</div>`)}</div>${note(t('seen.onlyHere'))}` : emptyState({ iconName: 'history', title: t('seen.none'), text: t('seen.noneText'), action: explore(t('account.exploreListings')) })}`,
  };
}
