// Tìm kiếm đã lưu (#/tim-kiem-da-luu) và tin vừa xem (#/da-xem). Cả hai chỉ nằm trên máy này, khách chưa đăng nhập cũng dùng được.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { savedSearches, seenIds, MAX_SEARCHES } from '../core/mine.js';
import { listListings } from '../services/marketplace.js';
import { icon } from '../ui/icons.js';
import { fillNew, searchText } from '../ui/mine.js';
import { topBar, emptyState, listingRow } from '../ui/components.js';
import { searchName, countNew } from './browse.js';

const note = (text) => html`<p class="muted small only-here">${icon('lock')} ${text}</p>`;
const explore = (label) => html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${label}</a>`;

export async function searchesPage() {
  const all = savedSearches();
  return {
    title: t('saved.title'), nav: 'explore',
    body: html`${topBar({ title: t('saved.title') })}${!all.length ? emptyState({ iconName: 'bookmark', title: t('saved.none'), text: t('saved.noneText'), action: explore(t('account.exploreListings')) })
      : html`<ul class="saved-list">${all.map((s) => { const name = searchName(s.hash); return html`<li class="card"><a href="${s.hash}"><span>${searchText(name)}</span><i class="badge" data-new hidden></i>${icon('chevron-right')}</a>
          <button class="icon-btn" data-action="drop-search" data-id="${s.hash}" aria-label="${t('saved.dropName', { name: name.join(', ') })}">${icon('trash-2')}</button></li>`; })}</ul>${note(t('saved.onlyHere', { n: MAX_SEARCHES }))}`}`,
    mount: (root) => fillNew(root, all, countNew),
  };
}

export async function seenPage() {
  const items = await listListings(seenIds());
  return {
    title: t('seen.title'), nav: 'explore',
    body: html`${topBar({ title: t('seen.title'), actions: items.length > 0 && html`<button class="text-btn" data-action="clear-seen">${t('seen.clear')}</button>` })}
      ${items.length ? html`<div class="row-list">${items.map(listingRow)}</div>${note(t('seen.onlyHere'))}` : emptyState({ iconName: 'history', title: t('seen.none'), text: t('seen.noneText'), action: explore(t('account.exploreListings')) })}`,
  };
}
