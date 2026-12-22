// Trang quản trị (#/quan-tri): báo cáo và thành viên.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { parseHash, buildHash, navigate } from '../core/router.js';
import { icon } from '../ui/icons.js';
import { getUser, loadProfile } from '../services/session.js';
import { REPORT_REASONS } from '../services/rules.js';
import { listReports, listMembers } from '../services/admin.js';
import { topBar, guestState, emptyState, avatar, roleBadge } from '../ui/components.js';

const PATH = '/quan-tri';
const kinds = { post: t('post.title'), comment: t('comment.label'), profile: t('profile.title'), listing: t('listing.kind'), store: t('store.label'), conversation: t('chat.conversation'), message: t('chat.message') };

const reportCard = (r, open) => html`<article class="card admin-card">
  <p class="muted small">${kinds[r.targetType] ?? r.targetType} · ${timeAgo(r.createdAt)}</p>
  <h3>${REPORT_REASONS[r.reason] ?? r.reason}</h3>
  ${r.details && html`<p>${r.details}</p>`}
  <blockquote>${r.content === null ? t('admin.gone') : html`${r.content || t('admin.photoOnly')}<footer>${r.ownerName}${r.isHidden && html` · <b>${t('admin.hidden')}</b>`}</footer>`}</blockquote>
  <p class="muted small">${t('admin.reportedBy', { name: r.reporterName })}</p>
  <div class="btn-row">
    ${open && r.targetType === 'conversation' && r.content !== null && html`<button class="btn btn-small btn-quiet" data-action="admin-chat" data-id="${r.id}">${t('admin.chat')}</button>`}
    ${r.link && html`<a class="btn btn-small btn-quiet" href="${r.link}">${t('admin.view')}</a>`}
    ${r.isHidden !== null && r.content !== null && html`<button class="btn btn-small btn-quiet" data-action="admin-hide" data-type="${r.targetType}" data-id="${r.targetId}" data-to="${r.isHidden ? '' : '1'}">${t(r.isHidden ? 'admin.unhide' : 'admin.hide')}</button>`}
    ${open ? html`<button class="btn btn-small btn-primary" data-action="admin-review" data-id="${r.id}" data-to="resolved">${t('admin.resolve')}</button><button class="btn btn-small btn-quiet" data-action="admin-review" data-id="${r.id}" data-to="dismissed">${t('admin.dismiss')}</button>`
      : html`<button class="btn btn-small btn-quiet" data-action="admin-review" data-id="${r.id}" data-to="open">${t('admin.reopen')}</button>`}</div></article>`;

const memberRow = (m) => html`<article class="store-row">${avatar(m.displayName)}<div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${m.id}">${m.displayName}</a></h3>
  <p>${m.username ? `@${m.username}` : t('admin.noUsername')}</p>${roleBadge(m.role)}</div>
  ${m.id !== getUser().id && html`<button class="btn btn-small btn-quiet" data-action="admin-role" data-id="${m.id}" data-role="${m.role}" data-name="${m.displayName}">${t('admin.changeRole')}</button>`}</article>`;

export async function adminPage(_, query) {
  const title = t('admin.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}`, mount });
  if (!getUser()) return page(guestState(t('admin.only')));
  if (getUser().role !== 'admin' && !isDemo) await loadProfile();
  if (getUser()?.role !== 'admin') return page(emptyState({ iconName: 'lock', title: t('admin.only'), text: t('admin.onlyText') }));
  const tab = ['da-xu-ly', 'thanh-vien'].includes(query.tab) ? query.tab : 'bao-cao';
  const items = tab === 'thanh-vien' ? await listMembers(query.q ?? '') : await listReports(tab === 'bao-cao');
  const heading = t({ 'bao-cao': 'admin.reports', 'da-xu-ly': 'admin.done', 'thanh-vien': 'admin.members' }[tab]);
  return page(html`<h2 class="sr-only">${heading}</h2><nav class="feed-tabs" aria-label="${title}">${[['bao-cao', t('admin.reports')], ['da-xu-ly', t('admin.done')], ['thanh-vien', t('admin.members')]].map(([id, label]) => html`<a data-replace href="${buildHash(PATH, { tab: id })}" ${id === tab ? html`aria-current="true"` : ''}><span>${label}</span></a>`)}</nav>
    ${tab === 'thanh-vien' ? html`<form class="admin-search" data-members><label class="field"><span>${t('admin.search')}</span><input name="q" type="search" maxlength="60" value="${query.q ?? ''}" autocapitalize="none"></label><button class="btn btn-primary">${t('admin.find')}</button></form>
      ${items.length ? html`<div class="row-list">${items.map(memberRow)}</div>` : emptyState({ iconName: 'users', title: t('admin.noMembers'), text: t('admin.noMembersText') })}`
      : items.length ? items.map((r) => reportCard(r, tab === 'bao-cao')) : emptyState({ iconName: 'flag', title: t('admin.noReports'), text: t('admin.noReportsText') })}`,
  (root) => root.querySelector('[data-members]')?.addEventListener('submit', (e) => { e.preventDefault(); navigate(buildHash(PATH, { ...parseHash().query, q: new FormData(e.target).get('q').trim() })); }));
}
