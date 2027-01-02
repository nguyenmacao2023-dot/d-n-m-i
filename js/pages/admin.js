// Trang quản trị (#/quan-tri): báo cáo, đơn xin làm thương gia và thành viên.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, areaName, hasFeature, hasShops } from '../core/config.js';
import { listVisitAsks } from '../services/shops.js';
import { timeAgo, formatDate } from '../core/format.js';
import { parseHash, buildHash, navigate, refresh } from '../core/router.js';
import { icon } from '../ui/icons.js';
import { getUser, loadProfile } from '../services/session.js';
import { REPORT_REASONS, areaAt } from '../services/rules.js';
import { listReports, listMembers, listRequests, readOffice, setCat } from '../services/admin.js';
import { countQuick } from '../services/quick.js';
import { listWrong, dropWrong } from '../services/sen-sai.js';
import { listScams, reviewScam, resolveScam } from '../services/lua-dao.js';
import { listClaims, reviewClaim, CLAIM_LIMITS } from '../services/quan.js';
import { listSuggestions, reviewPlace, PLACE_LIMITS, listSpots, adminShots, showShot, dropShot } from '../services/places.js';
import { spotReview, waitingSpots } from '../ui/spot-review.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { openMap } from '../ui/directions.js';
import { photo, topBar, guestState, emptyState, avatar, roleBadge } from '../ui/components.js';

const PATH = '/quan-tri';
const kinds = { post: t('post.title'), comment: t('comment.label'), profile: t('profile.title'), listing: t('listing.kind'), store: t('store.label'), conversation: t('chat.conversation'), message: t('chat.message'), place: t('sug.place') };

const reportCard = (r, open) => html`<article class="card admin-card">
  <p class="muted small">${kinds[r.targetType] ?? r.targetType} · ${timeAgo(r.createdAt)}</p>
  <h3>${REPORT_REASONS[r.reason] ?? r.reason}</h3>
  ${r.details && html`<p>${r.details}</p>`}
  <blockquote>${r.content === null ? t('admin.gone') : html`${r.content || t(r.targetType === 'conversation' ? 'chat.conversation' : 'admin.photoOnly')}<footer>${r.ownerName}${r.isHidden && html` · <b>${t('admin.hidden')}</b>`}</footer>`}</blockquote>
  <p class="muted small">${t('admin.reportedBy', { name: r.reporterName })}</p>
  <div class="btn-row">
    ${open && ['conversation', 'message'].includes(r.targetType) && r.content !== null && html`<button class="btn btn-small btn-quiet" data-action="admin-chat" data-type="${r.targetType}" data-id="${r.id}">${t(r.targetType === 'message' ? 'admin.openMessage' : 'admin.chat')}</button>`}
    ${r.link && html`<a class="btn btn-small btn-quiet" href="${r.link}">${t('admin.view')}</a>`}
    ${r.isHidden !== null && r.content !== null && html`<button class="btn btn-small btn-quiet" data-action="admin-hide" data-type="${r.targetType}" data-id="${r.targetId}" data-to="${r.isHidden ? '' : '1'}">${t(r.isHidden ? 'admin.unhide' : 'admin.hide')}</button>`}
    ${open ? html`<button class="btn btn-small btn-primary" data-action="admin-review" data-id="${r.id}" data-to="resolved">${t('admin.resolve')}</button><button class="btn btn-small btn-quiet" data-action="admin-review" data-id="${r.id}" data-to="dismissed">${t('admin.dismiss')}</button>`
      : html`<button class="btn btn-small btn-quiet" data-action="admin-review" data-id="${r.id}" data-to="open">${t('admin.reopen')}</button>`}</div></article>`;

const memberRow = (m) => html`<article class="store-row">${avatar(m.displayName, '', m.avatar)}<div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${m.id}">${m.displayName}</a></h3>
  <p>${m.username ? `@${m.username}` : t('admin.noUsername')}</p>${roleBadge(m.role)}</div>
  ${m.id !== getUser().id && html`<button class="btn btn-small btn-quiet" data-action="admin-role" data-id="${m.id}" data-role="${m.role}" data-name="${m.displayName}">${t('admin.changeRole')}</button>`}</article>`;

const requestCard = (r) => html`<article class="card admin-card">
  <p class="muted small">${timeAgo(r.createdAt)}</p><h3>${r.shopName}</h3>
  <blockquote>${r.about}<footer>${r.displayName}${r.username && ` · @${r.username}`} · ${t('account.joined', { date: formatDate(r.joinedAt) })}</footer></blockquote>
  <div class="btn-row"><button class="btn btn-small btn-primary" data-action="request-approve" data-id="${r.id}">${t('admin.approve')}</button>
    <button class="btn btn-small btn-quiet" data-action="request-reject" data-id="${r.id}" data-name="${r.displayName}">${t('admin.reject')}</button>
    <a class="btn btn-small btn-quiet" href="#/nguoi-dung/${r.userId}">${t('admin.viewProfile')}</a></div></article>`;

const visitList = (list) => list.length > 0 && html`<section data-visits><h3>${t('admin.visits')}</h3>${list.map((s) => html`<article class="card admin-card"><a href="#/cua-hang/${s.id}"><b>${s.name}</b><br><small class="muted">${[areaName(s.area), s.address].filter(Boolean).join(' · ')}</small></a>
  <div class="btn-row"><button class="btn btn-small btn-quiet" data-action="dismiss-visit" data-id="${s.id}">${t('admin.visitDrop')}</button></div></article>`)}</section>`;

/* Yêu cầu nhận quán (nhan_quan.sql): quản trị viên gọi số của quán để đối chiếu rồi mới duyệt. Duyệt thì nơi đó gắn với cửa hàng của người gửi. */
const claimList = (list) => list?.length > 0 && html`<section data-claims><h3>${t('claim.admin.title', { n: list.length })}</h3><p class="notice">${icon('info')}<span>${t('claim.admin.note')}</span></p>
  ${list.map((c) => html`<article class="card admin-card claim-card" data-claim="${c.id}"><p class="muted small">${timeAgo(c.createdAt)}</p><h3><a href="#/ban-do/${c.placeId}">${c.placeName}</a></h3>
    <p class="muted small">${[t(`vm.kind.${c.kind}`), areaName(c.area), c.address].filter(Boolean).join(' · ')}</p>
    <dl><div><dt>${t('claim.admin.who')}</dt><dd><a href="#/nguoi-dung/${c.userId}">${c.displayName || t('member')}</a></dd></div>
      <div><dt>${t('claim.admin.phone')}</dt><dd><a href="tel:${c.phone}">${c.phone}</a></dd></div>
      <div><dt>${t('claim.admin.store')}</dt><dd>${c.storeId ? html`<a href="#/cua-hang/${c.storeId}">${c.storeName}</a>` : t('claim.admin.noStore')}</dd></div></dl>
    ${c.note && html`<blockquote>${c.note}</blockquote>`}
    ${c.same > 1 && html`<p class="notice notice-warn">${icon('alert')}<span>${t('claim.admin.same', { n: c.same })}</span></p>`}
    <label class="field"><span>${t('claim.admin.reply')}</span><input name="reply" maxlength="${CLAIM_LIMITS.reply}"></label>
    <div class="btn-row"><button class="btn btn-primary" data-claim-ok>${t('admin.approve')}</button><button class="btn btn-quiet" data-claim-no>${t('admin.reject')}</button></div></article>`)}</section>`;
function mountClaims(root, signal) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-claim-ok], [data-claim-no]');
    if (!b || b.disabled) return;
    b.disabled = true;
    const card = b.closest('[data-claim]');
    const approve = 'claimOk' in b.dataset;
    try {
      const done = await reviewClaim(card.dataset.claim, approve, card.querySelector('[name=reply]').value);
      toast(t(!done ? 'claim.admin.gone' : approve ? 'claim.admin.approved' : 'claim.admin.rejected'));
    } catch (error) { toast(error.message, 'error'); }
    refresh();
  }, { signal });
}

/* Ảnh bà con gửi cho một nơi trong danh mục: xem đúng nơi, không lộ mặt ai rồi mới cho hiện. */
const shotCard = (x) => html`<article class="card admin-card" data-shot-card="${x.id}"><p class="muted small">${x.displayName} · ${timeAgo(x.createdAt)}</p><h3><a href="#/dia-diem/${x.placeId}">${x.placeName || x.placeId}</a></h3>
  <div class="vm-hero">${photo(x.photo, x.placeName)}</div>
  <div class="btn-row"><button class="btn btn-small btn-primary" data-shot-show>${t('shot.show')}</button><button class="btn btn-small btn-quiet" data-shot-drop>${t('shot.drop')}</button></div></article>`;
function mountShots(root) {
  root.querySelectorAll('[data-shot-card]').forEach((card) => card.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-shot-show], [data-shot-drop]');
    if (!b || b.disabled) return;
    b.disabled = true;
    const show = 'shotShow' in b.dataset;
    try { await (show ? showShot : dropShot)(card.dataset.shotCard); toast(t(show ? 'shot.shown' : 'shot.dropped')); refresh(); } catch (error) { toast(error.message, 'error'); b.disabled = false; }
  }));
}
const placeCard = (p) => html`<article class="card admin-card" data-place="${p.id}">
  <p class="muted small">${t(`vm.kind.${p.kind}`)} · ${areaName(p.area)} · ${timeAgo(p.createdAt)}</p><h3>${p.name}</h3>
  <blockquote>${p.address}${p.about && html`<br>${p.about}`}<footer>${p.displayName}</footer></blockquote>
  ${areaAt(p) !== p.area && html`<p class="notice notice-warn">${icon('alert')}<span>${t('sug.pinArea', { pin: areaName(areaAt(p)) })}</span></p>`}
  <div class="btn-row"><button class="btn btn-small btn-quiet" data-see>${t('map.view')}</button><button class="btn btn-small btn-primary" data-result="checked">${t('sug.checkedYes')}</button>
    <button class="btn btn-small btn-quiet" data-result="approved">${t('sug.showOnly')}</button><button class="btn btn-small btn-quiet" data-no>${t('admin.reject')}</button></div></article>`;
function mountPlaces(root, places) {
  const answer = async (id, result, reply) => {
    const done = await reviewPlace(id, result, reply);
    closeSheet();
    toast(t(!done ? 'sug.gone' : result === 'rejected' ? 'sug.rejected' : 'sug.shown'));
    refresh();
  };
  root.querySelectorAll('[data-place]').forEach((card) => card.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    const p = places.find((x) => x.id === card.dataset.place);
    if (!b || b.disabled) return;
    if ('see' in b.dataset) openMap({ lat: p.lat, lng: p.lng, name: p.name });
    else if (b.dataset.result) { b.disabled = true; try { await answer(p.id, b.dataset.result); } catch (error) { toast(error.message, 'error'); b.disabled = false; } }
    else openSheet(t('sug.rejectOf', { name: p.name }), html`<form class="form" data-reject-place><label class="field"><span>${t('admin.reason')}</span><textarea name="reply" rows="3" maxlength="${PLACE_LIMITS.reply}"></textarea><small>${t('sug.reasonHint')}</small></label>
      <em class="error" role="alert"></em><button class="btn btn-danger btn-block">${t('admin.reject')}</button></form>`).querySelector('[data-reject-place]').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const send = ev.target.querySelector('.btn');
      if (send.disabled) return;
      send.disabled = true;
      try { await answer(p.id, 'rejected', new FormData(ev.target).get('reply').trim()); } catch (error) { ev.target.querySelector('.error').textContent = error.message; send.disabled = false; }
    });
  }));
}

// Chép cả danh sách để dán cho người dạy Sen.
const wrongText = (list) => list.map((w) => `Hỏi: ${w.question}\nSen: ${w.answer}\n${w.note ? `Góp ý: ${w.note}\n` : ''}`).join('\n');
const wrongCard = (w) => html`<article class="card admin-card" data-wrong-id="${w.id}"><p class="muted small">${timeAgo(w.createdAt)}</p><h3>${w.question}</h3>
  <blockquote>${w.answer}</blockquote>${w.note && html`<p>${icon('pencil')} ${w.note}</p>`}
  <div class="btn-row"><button class="btn btn-small btn-quiet" data-done="${w.id}">${t('admin.senDone')}</button></div></article>`;
const wrongList = (list) => (list.length ? html`<p class="notice">${t('admin.senNote')}</p><button class="btn btn-quiet btn-block" data-action="copy" data-copy-wrong data-text="${wrongText(list)}">${icon('copy')}${t('admin.senCopy')}</button>${list.map(wrongCard)}` : emptyState({ iconName: 'message-circle', title: t('admin.senNone'), text: t('admin.senNoneText') }));

/* Kiểm tra lừa đảo: lời báo chờ duyệt, lời đang được tính (gỡ được) và khiếu nại "số này là của tôi, báo sai". Chỉ thấy vài số cuối của số điện thoại. */
const scamCard = (r) => html`<article class="card admin-card" data-scam="${r.id}"><p class="muted small">${r.hint} · ${timeAgo(r.createdAt)}${r.status === 'approved' && html` · <b>${t('scam.admin.counted')}</b>`}</p><h3>${t(`scam.kind.${r.kind}`)}</h3>
  <blockquote>${r.details}<footer><a href="#/nguoi-dung/${r.userId}">${r.reporterName || t('scam.admin.noName')}</a></footer></blockquote>
  <p class="muted small">${t('scam.admin.same', { n: r.same, ok: r.approved })}</p>
  <div class="btn-row">${r.status === 'pending' ? html`<button class="btn btn-small btn-primary" data-scam-ok>${t('admin.approve')}</button><button class="btn btn-small btn-quiet" data-scam-no>${t('admin.reject')}</button>` : html`<button class="btn btn-small btn-quiet" data-scam-no>${t('scam.admin.remove')}</button>`}</div></article>`;
const disputeCard = (d) => html`<article class="card admin-card" data-scam-dispute="${d.id}"><p class="muted small">${d.hint} · ${timeAgo(d.createdAt)}</p><h3>${t('scam.admin.dispute')}</h3>
  <blockquote>${d.note}<footer><a href="#/nguoi-dung/${d.userId}">${d.senderName || t('scam.admin.noName')}</a></footer></blockquote>
  <p class="muted small">${t('scam.admin.has', { ok: d.approved, wait: d.pending })}</p>
  <div class="btn-row"><button class="btn btn-small btn-danger" data-scam-clear>${t('scam.admin.clear')}</button><button class="btn btn-small btn-quiet" data-scam-keep>${t('scam.admin.keep')}</button></div></article>`;
const scamList = ({ reports, disputes }) => (reports.length + disputes.length ? html`<p class="notice">${icon('info')}<span>${t('scam.admin.note')}</span></p>
  ${disputes.length > 0 && html`<h3>${t('scam.admin.disputes', { n: disputes.length })}</h3>${disputes.map(disputeCard)}`}
  ${reports.some((r) => r.status === 'pending') && html`<h3>${t('scam.admin.waiting', { n: reports.filter((r) => r.status === 'pending').length })}</h3>${reports.filter((r) => r.status === 'pending').map(scamCard)}`}
  ${reports.some((r) => r.status === 'approved') && html`<h3>${t('scam.admin.live')}</h3>${reports.filter((r) => r.status === 'approved').map(scamCard)}`}` : emptyState({ iconName: 'shield-check', title: t('scam.admin.none'), text: t('scam.admin.noneText') }));
function mountScams(root, signal) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-scam-ok], [data-scam-no], [data-scam-clear], [data-scam-keep]');
    if (!b || b.disabled) return;
    b.disabled = true;
    const d = b.dataset;
    try {
      if ('scamOk' in d || 'scamNo' in d) await reviewScam(b.closest('[data-scam]').dataset.scam, 'scamOk' in d);
      else await resolveScam(b.closest('[data-scam-dispute]').dataset.scamDispute, 'scamClear' in d);
      toast(t('scamOk' in d ? 'scam.admin.approved' : 'scamKeep' in d ? 'scam.admin.kept' : 'scam.admin.removed'));
      refresh();
    } catch (error) { toast(error.message, 'error'); b.disabled = false; refresh(); }
  }, { signal });
}

export async function adminPage(_, query) {
  const title = t('admin.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}`, mount });
  if (!getUser()) return page(guestState(t('admin.only')));
  if (getUser().role !== 'admin' && !isDemo) await loadProfile();
  if (getUser()?.role !== 'admin') return page(emptyState({ iconName: 'lock', title: t('admin.only'), text: t('admin.onlyText'), action: html`<button class="btn btn-quiet" data-action="back" data-fallback="#/tai-khoan">${t('action.back')}</button>` }));
  const isNew = hasFeature('banDoViet') && !isDemo;
  const [requests, places, quick, visits, wrong, scams, claims, office] = await Promise.all([listRequests(), isNew ? listSpots() : listSuggestions(), countQuick(), hasShops ? listVisitAsks() : [], listWrong(), listScams(), listClaims(), !isDemo ? readOffice().catch(() => null) : null]); // places null: máy chủ chưa bật phần đề xuất địa điểm
  const TABS = [['bao-cao', t('admin.reports')], ['don-xin', t('admin.requests')], ...(places ? [['dia-diem', t('sug.place')]] : []), ...(wrong ? [['sen', t('admin.senWrong')]] : []), ...(scams ? [['lua-dao', t('scam.admin.tab')]] : []), ['thanh-vien', t('admin.members')], ['da-xu-ly', t('admin.done')]];
  const shots = places ? await adminShots() : null; // ảnh bà con gửi, chờ duyệt
  const [tab, heading] = TABS.find(([id]) => id === query.tab) ?? TABS[0];
  const [items, openReportCount] = await Promise.all([
    tab === 'thanh-vien' ? listMembers(query.q ?? '') : ['don-xin', 'dia-diem', 'sen', 'lua-dao'].includes(tab) ? [] : listReports(tab === 'bao-cao'),
    tab === 'bao-cao' ? null : listReports(true).then((x) => x.length, () => 0),
  ]);
  const reportCount = tab === 'bao-cao' ? items.length : (openReportCount ?? 0);
  const waiting = { 'don-xin': requests.length + visits.length + (claims?.length ?? 0), 'dia-diem': (isNew && places ? waitingSpots(places) : places?.length) + (shots?.length ?? 0), sen: wrong?.length, 'lua-dao': scams && scams.disputes.length + scams.reports.filter((r) => r.status === 'pending').length };
  const safetyTotal = reportCount + (waiting['lua-dao'] || 0);
  const shopTotal = (waiting['don-xin'] || 0) + (waiting['dia-diem'] || 0);
  const senTotal = waiting.sen || 0;
  const grandTotal = (hasFeature('dangNhanh') ? quick : 0) + safetyTotal + shopTotal + senTotal;
  const autoCats = office?.cats ? [['press', 'office.press'], ['near', 'office.near']].filter(([id]) => id in office.cats) : [];
  const [spots, mountSpots] = tab === 'dia-diem' && isNew ? await spotReview(places, query) : [];
  return page(html`<section class="cvm-admin-top" aria-label="${title}">
      <div class="cvm-admin-banner">
        <span class="cvm-health-pill ${grandTotal > 0 ? 'is-alert' : ''}">${icon(grandTotal > 0 ? 'alert' : 'check')}${grandTotal > 0 ? t('admin.pendingTotal', { n: grandTotal }) : t('admin.allClear')}</span>
        <div class="cvm-admin-links">
          <a class="btn btn-small btn-quiet" href="#/van-phong">${t('office.open')}</a>
          ${hasFeature('dangNhanh') && html`<a class="btn btn-small btn-quiet" href="#/nhap-tin" aria-label="${t('many.title')}">${icon('plus')}</a>`}
        </div>
      </div>
      <div class="cvm-admin-kpis">
        ${hasFeature('dangNhanh') && html`<a class="cvm-admin-kpi ${quick > 0 ? 'is-hot' : ''}" href="#/duyet-tin"><b class="${quick > 0 ? 'badge' : ''}">${quick}</b><span>${t('admin.kpiQuick')}</span></a>`}
        <a class="cvm-admin-kpi ${safetyTotal > 0 ? 'is-hot' : ''}" data-replace href="${buildHash(PATH, { tab: 'bao-cao' })}"><b>${safetyTotal}</b><span>${t('admin.kpiSafety')}</span></a>
        <a class="cvm-admin-kpi ${shopTotal > 0 ? 'is-hot' : ''}" data-replace href="${buildHash(PATH, { tab: 'don-xin' })}"><b>${shopTotal}</b><span>${t('admin.kpiShop')}</span></a>
        <a class="cvm-admin-kpi ${senTotal > 0 ? 'is-hot' : ''}" data-replace href="${buildHash(PATH, { tab: wrong ? 'sen' : 'thanh-vien' })}"><b>${senTotal}</b><span>${t('admin.kpiSen')}</span></a>
      </div>
      ${autoCats.length > 0 && html`<div class="cvm-admin-auto"><div class="cvm-admin-auto-head"><div><b>${t('admin.autoTitle')}</b><small>${t('admin.autoDesc')}</small></div></div>
        <div class="cvm-auto-list">${autoCats.map(([id, key]) => html`<button class="office-turn" type="button" role="switch" aria-checked="${String(office.cats[id].on !== false)}" data-admin-cat="${id}"><span><b>${t(key)}</b></span><em></em></button>`)}</div></div>`}
    </section>
    <h2 class="sr-only">${heading}</h2><nav class="feed-tabs" aria-label="${title}">${TABS.map(([id, label]) => html`<a data-replace href="${buildHash(PATH, { tab: id })}" ${id === tab ? html`aria-current="true"` : ''}><span>${label}${waiting[id] > 0 && ` (${waiting[id]})`}</span></a>`)}</nav>
    ${tab === 'thanh-vien' ? html`<form class="admin-search" data-members><label class="field"><span>${t('admin.search')}</span><input name="q" type="search" maxlength="60" value="${query.q ?? ''}" autocapitalize="none"></label><button class="btn btn-primary">${t('admin.find')}</button></form>
      ${items.length ? html`<div class="row-list">${items.map(memberRow)}</div>` : emptyState({ iconName: 'users', title: t('admin.noMembers'), text: t('admin.noMembersText') })}`
      : tab === 'don-xin' ? (requests.length || visits.length || claims?.length ? html`${requests.map(requestCard)}${claimList(claims)}${visitList(visits)}` : emptyState({ iconName: 'store', title: t('admin.noRequests'), text: t('admin.noRequestsText') }))
      : tab === 'sen' ? wrongList(wrong)
      : tab === 'lua-dao' ? scamList(scams)
      : spots ? html`${shots?.length > 0 && html`<h3>${t('shot.waiting', { n: shots.length })}</h3>${shots.map(shotCard)}`}${spots}`
      : tab === 'dia-diem' ? (places.length ? html`<p class="notice">${t('sug.adminNote')}</p>${places.map(placeCard)}` : emptyState({ iconName: 'map-pin', title: t('sug.noneWaiting'), text: t('sug.noneWaitingText') }))
      : items.length ? items.map((r) => reportCard(r, tab === 'bao-cao')) : emptyState({ iconName: 'flag', title: t('admin.noReports'), text: t('admin.noReportsText') })}`,
  (root, signal) => {
    const tabs = root.querySelector('.feed-tabs');
    const active = tabs.querySelector('[aria-current]');
    if (active) tabs.scrollLeft = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2; // màn hình hẹp: tab đang mở có thể nằm ngoài mép
    if (tab === 'dia-diem') mountShots(root);
    if (mountSpots) mountSpots(root, signal); else if (tab === 'dia-diem') mountPlaces(root, places);
    if (tab === 'lua-dao') mountScams(root, signal);
    if (tab === 'don-xin') mountClaims(root, signal);
    if (autoCats.length > 0) root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-admin-cat]');
      if (!b || b.disabled) return;
      b.disabled = true;
      const on = b.getAttribute('aria-checked') !== 'true';
      try { await setCat(b.dataset.adminCat, on); b.setAttribute('aria-checked', String(on)); toast(t('admin.saved')); } catch (error) { toast(error.message, 'error'); }
      b.disabled = false;
    }, { signal });
    if (tab === 'sen') root.addEventListener('click', async (e) => { const b = e.target.closest('[data-done]'); if (!b || b.disabled) return; b.disabled = true; try { await dropWrong(b.dataset.done); refresh(); } catch (error) { b.disabled = false; toast(error.message, 'error'); } }, { signal });
    root.querySelector('[data-members]')?.addEventListener('submit', (e) => { e.preventDefault(); navigate(buildHash(PATH, { ...parseHash().query, q: new FormData(e.target).get('q').trim() })); });
  });
}
