// Nhóm tương trợ (#/nhom, #/nhom/:id): danh sách nhóm theo 6 chủ đề, bài viết, hẹn gặp (kèo) có nút Chia tiền & Chỉ đường, và bản đồ nhóm liên thông Bản đồ cá nhân.
import { t } from '../core/i18n.js';
import { html, raw, star, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName, isDemo, hasFeature } from '../core/config.js';
import { buildHash, parseHash, replaceRoute, navigate, refresh } from '../core/router.js';
import { formatDateTime } from '../core/format.js';
import { getUser } from '../services/session.js';
import { PIN_KINDS, pinKind, MAX_TITLE, MAX_NOTE } from '../core/ban-do-ca-nhan.js';
import {
  GROUP_CATS, MAX_GROUP_NAME, MAX_GROUP_DESC, MAX_GROUP_POST, MAX_MEETUP_TITLE, MAX_MEETUP_NOTE, MAX_PLACE_NAME,
  isGroupCat, groupCat, filterGroups, groupPinToMapItem, meetupToMapItem,
} from '../core/nhom.js';
import {
  listGroups, getGroup, createGroup, joinGroup, leaveGroup, decideMember,
  addGroupPost, dropGroupPost, pinGroupPost, createMeetup, rsvpMeetup,
  cancelMeetup, shareGroupPin, dropGroupPin, reportGroup,
} from '../services/groups.js';
import { loadPins, quickSavePlace } from '../services/personal-map.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { pinBox, mountPin } from '../ui/pin-box.js';
import { openDirections } from '../ui/directions.js';
import { openGate } from '../ui/auth.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { topBar, avatar, emptyState, notFound, notice } from '../ui/components.js';

const LIST_PATH = '/nhom';
const catLabel = (id) => t(`grp.cat.${id}`);
const pinKindLabel = (id) => t(`pm.kind.${id}`);
const formatWhen = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return formatDateTime(iso);
};
const defaultMeetupInput = () => {
  const d = new Date(Date.now() + 2 * 3600000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
};
const splitLink = (count) => `#/chia-tien?nguoi=${Math.min(12, Math.max(2, Number(count) || 2))}`;
const myBadge = (g) => {
  if (g.my_role === 'owner') return html`<span class="grp-pill is-owner">${t('grp.role.owner')}</span>`;
  if (g.my_status === 'active') return html`<span class="grp-pill is-joined">${t('grp.joined')}</span>`;
  if (g.my_status === 'pending') return html`<span class="grp-pill is-wait">${t('grp.pendingBadge')}</span>`;
  return '';
};

const groupCard = (g) => {
  const c = groupCat(g.category);
  return html`<a class="card grp-card" href="#/nhom/${g.id}" data-grp-card="${g.id}">
    <div class="grp-card-head">
      <span class="grp-face is-${c.tone}" aria-hidden="true">${c.face}</span>
      <div class="grp-card-title">
        <b>${g.name}</b>
        <small>${catLabel(g.category)}${g.area ? ` · ${areaName(g.area)}` : ''} · ${t(g.join_mode === 'approval' ? 'grp.mode.approval' : 'grp.mode.open')}</small>
      </div>
    </div>
    ${g.description && html`<p class="grp-desc">${g.description}</p>`}
    <div class="grp-meta">
      <span>${icon('users')}${t('grp.membersN', { n: g.member_count })}</span>
      <span>${icon('calendar')}${t('grp.meetupsN', { n: g.meetup_count })}</span>
      <span>${icon('map-pin')}${t('grp.pinsN', { n: g.pin_count })}</span>
      ${myBadge(g)}
    </div>
  </a>`;
};

function openReportSheet(targetType, targetId) {
  if (!isDemo && !getUser()) { openGate(t('grp.signInAction')); return; }
  const sheet = openSheet(t('grp.reportTitle'), html`<form class="form" novalidate data-grp-report-form>
    <label class="field"><span>${t('report.question')}</span>
      <select name="reason">
        <option value="spam">${t('grp.reason.spam')}</option>
        <option value="scam">${t('grp.reason.scam')}</option>
        <option value="harassment">${t('grp.reason.harassment')}</option>
        <option value="inappropriate">${t('grp.reason.inappropriate')}</option>
        <option value="other">${t('grp.reason.other')}</option>
      </select></label>
    <label class="field"><span>${t('report.details')}</span>
      <textarea name="details" rows="3" maxlength="300"></textarea></label>
    <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button><button type="submit" class="btn btn-primary" data-send>${t('report.send')}</button></div>
  </form>`);
  const f = sheet.querySelector('[data-grp-report-form]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('[data-send]');
    btn.disabled = true;
    try {
      await reportGroup(targetType, targetId, f.elements.reason.value, f.elements.details.value);
      closeSheet();
      toast(t('grp.reported'));
    } catch (error) {
      btn.disabled = false;
      toast(error?.message || t('error.generic'), 'error');
    }
  });
}

function openCreateGroupSheet(onCreated) {
  if (!isDemo && !getUser()) { openGate(t('grp.signInCreate')); return; }
  const sheet = openSheet(t('grp.createTitle'), html`<form class="form" novalidate data-grp-create>
    <label class="field" data-field="name">
      <span>${t('grp.name')}${star(t('form.required'))}</span>
      <input name="name" maxlength="${MAX_GROUP_NAME}" autocomplete="off" placeholder="${t('grp.namePh')}">
      <em class="error"></em>
    </label>
    <div class="field" data-field="category" role="group" aria-label="${t('grp.category')}">
      <span>${t('grp.category')}</span>
      <div class="pick-grid grp-cats-pick">${GROUP_CATS.map((c, i) => html`<label><input type="radio" name="category" value="${c.id}" ${i === 0 ? 'checked' : ''}><span><i aria-hidden="true">${c.face}</i>${catLabel(c.id)}</span></label>`)}</div>
      <em class="error"></em>
    </div>
    <div class="field-row two">
      <label class="field" data-field="area">
        <span>${t('field.area')}</span>
        <select name="area"><option value="">${t('area.all')}</option>${AREAS.map((a) => html`<option value="${a.id}">${a.name}</option>`)}</select>
      </label>
      <label class="field" data-field="join_mode">
        <span>${t('grp.joinMode')}</span>
        <select name="join_mode"><option value="open">${t('grp.mode.open')}</option><option value="approval">${t('grp.mode.approval')}</option></select>
      </label>
    </div>
    <label class="field" data-field="description">
      <span>${t('grp.desc')}</span>
      <textarea name="description" rows="3" maxlength="${MAX_GROUP_DESC}" placeholder="${t('grp.descPh')}"></textarea>
    </label>
    <p class="notice">${icon('shield-check')}<span>${t('grp.safetyHint')}</span></p>
    <em class="error" role="alert" data-problem></em>
    <div class="btn-row sheet-stick">
      <button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button>
      <button type="submit" class="btn btn-primary" data-submit>${t('grp.createSubmit')}</button>
    </div>
  </form>`);
  const f = sheet.querySelector('[data-grp-create]');
  const errEl = f.querySelector('[data-field=name] .error');
  f.elements.name.addEventListener('input', () => { errEl.textContent = ''; setInvalid(f.elements.name, false); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = f.elements.name.value.trim();
    if (name.length < 3) {
      errEl.textContent = t('grp.err.name');
      setInvalid(f.elements.name, true);
      f.elements.name.focus();
      return;
    }
    const btn = f.querySelector('[data-submit]');
    btn.disabled = true;
    f.querySelector('[data-problem]').textContent = '';
    try {
      const created = await createGroup({
        name,
        category: f.elements.category.value,
        area: f.elements.area.value,
        join_mode: f.elements.join_mode.value,
        description: f.elements.description.value.trim(),
      });
      closeSheet();
      toast(t('grp.created'));
      if (onCreated) onCreated(created);
      else navigate(`#/nhom/${created.id}`);
    } catch (error) {
      btn.disabled = false;
      f.querySelector('[data-problem]').textContent = error?.code === 'CB044' ? t('grp.err.maxOwned') : (error?.message || t('error.generic'));
    }
  });
}

/** Danh sách Nhóm tương trợ (#/nhom). */
export async function groupsPage(_, query = {}) {
  const initCat = isGroupCat(query.loai) ? query.loai : '';
  const initQ = String(query.q ?? '').slice(0, 60).trim();
  const initMine = query.cua === '1';
  const loaded = await listGroups();

  return {
    title: t('grp.title'), nav: 'explore',
    body: html`${topBar({ title: t('grp.title'), back: '#/kham-pha?tab=cong-dong', actions: html`<button class="icon-btn" data-create-group aria-label="${t('grp.create')}">${icon('plus')}</button>` })}
      <div class="grp-page">
        <form class="searchbar grp-search" role="search" data-grp-search>${icon('search')}<input type="search" name="q" value="${initQ}" placeholder="${t('grp.search')}" aria-label="${t('grp.search')}" autocomplete="off" maxlength="60"><button type="button" class="vm-x" data-x aria-label="${t('vm.clear')}" ${initQ ? '' : raw('hidden')}>${icon('x')}</button></form>
        <div class="grp-scope" role="group" aria-label="${t('grp.scope')}">
          <button type="button" class="chip" data-mine="0" aria-pressed="${String(!initMine)}">${t('grp.all')}</button>
          <button type="button" class="chip" data-mine="1" aria-pressed="${String(initMine)}">${t('grp.mine')}</button>
        </div>
        <nav class="chips chips-scroll grp-chips" aria-label="${t('grp.category')}" data-grp-cats>
          <button type="button" class="chip" data-cat="" aria-pressed="${String(!initCat)}">${t('filter.all')}</button>
          ${GROUP_CATS.map((c) => html`<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${String(initCat === c.id)}"><span aria-hidden="true">${c.face}</span>${catLabel(c.id)}</button>`)}
        </nav>
        ${loaded.isDemo ? notice(t('grp.demoNote')) : loaded.isLocalPreview ? notice(t('grp.localPreview')) : ''}
        <div class="grp-head">
          <p class="bus-hint" data-count role="status"></p>
          <button type="button" class="btn btn-small btn-primary" data-create-group>${icon('plus')}${t('grp.create')}</button>
        </div>
        <div class="grp-list" data-grp-list></div>
      </div>`,
    mount(root) {
      const $ = (s) => root.querySelector(s);
      const listBox = $('[data-grp-list]');
      const countBox = $('[data-count]');
      const form = $('[data-grp-search]');
      const clearX = $('[data-x]');
      let all = loaded.items;

      const state = () => {
        const { loai = '', q = '', cua = '' } = parseHash().query;
        return { category: isGroupCat(loai) ? loai : '', q: q.slice(0, 60).trim(), mine: cua === '1' };
      };
      const save = (more) => {
        const s = { ...state(), ...more };
        replaceRoute(buildHash(LIST_PATH, { loai: s.category, q: s.q, cua: s.mine ? '1' : '' }));
      };

      const paint = () => {
        const s = state();
        root.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === s.category)));
        root.querySelectorAll('[data-mine]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mine === '1') === s.mine)));
        const shown = filterGroups(all, s);
        countBox.textContent = t('grp.count', { n: shown.length });
        if (!shown.length) {
          listBox.innerHTML = String(emptyState({
            iconName: 'users',
            title: t('grp.empty'),
            text: t(s.mine ? 'grp.emptyMine' : 'grp.emptyText'),
            action: html`<button type="button" class="btn btn-primary" data-create-group>${icon('plus')}${t('grp.create')}</button>`,
          }));
          return;
        }
        listBox.innerHTML = String(html`${shown.map(groupCard)}`);
      };

      let timer;
      const runSearch = () => {
        const q = form.elements.q.value.trim();
        clearX.hidden = !q;
        save({ q });
        paint();
      };
      form.elements.q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(runSearch, 160); });
      form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); runSearch(); form.elements.q.blur(); });
      clearX.addEventListener('click', () => { form.elements.q.value = ''; runSearch(); form.elements.q.focus(); });

      root.querySelector('.grp-page').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('createGroup' in b.dataset) openCreateGroupSheet();
        else if ('cat' in b.dataset) { save({ category: b.dataset.cat }); paint(); }
        else if ('mine' in b.dataset) { save({ mine: b.dataset.mine === '1' }); paint(); }
      });
      root.querySelector('[data-create-group]')?.addEventListener('click', () => openCreateGroupSheet());
      paint();
    },
  };
}

/** Trang chi tiết một nhóm (#/nhom/:id) gồm 3 tab: Bài viết, Hẹn gặp, Bản đồ nhóm. */
export async function groupDetailPage({ id }, query = {}) {
  const { group, isLocalPreview } = await getGroup(id);
  if (!group) {
    return {
      title: t('grp.title'), nav: 'explore',
      body: html`${topBar({ title: t('grp.title'), back: '#/nhom' })}${notFound(t('grp.notFound'), t('grp.notFoundText'), ['#/nhom', t('grp.title')])}`,
    };
  }
  const tab = ['bai-viet', 'hen-gap', 'ban-do'].includes(query.tab) ? query.tab : 'bai-viet';
  if (tab === 'ban-do') preloadMap();
  const c = groupCat(group.category);
  const me = getUser()?.id ?? (isDemo || isLocalPreview ? 'demo-me' : '');
  const isMember = group.my_status === 'active';
  const isPending = group.my_status === 'pending';
  const isOwner = group.my_role === 'owner';
  const isStaff = Boolean(group.is_staff);
  const tabHref = (k) => `#/nhom/${group.id}?tab=${k}`;

  const renderPosts = () => html`
    ${isMember && html`<form class="card form grp-composer" novalidate data-post-form>
      <textarea name="content" rows="2" maxlength="${MAX_GROUP_POST}" placeholder="${t('grp.postPh')}" aria-label="${t('grp.postPh')}"></textarea>
      <div class="grp-composer-row">
        <em class="error" data-post-err></em>
        <button type="submit" class="btn btn-small btn-primary" data-submit>${icon('send')}${t('grp.postSubmit')}</button>
      </div>
    </form>`}
    ${group.posts.length ? html`<div class="grp-posts">${group.posts.map((p) => html`
      <article class="card grp-post ${p.is_pinned ? 'is-pinned' : ''}" data-grp-post="${p.id}">
        <div class="grp-post-head">
          ${avatar(p.author_name, '', p.author_avatar)}
          <div class="grp-post-who">
            <b>${p.author_name}</b>
            <small>${formatWhen(p.created_at)}${p.is_pinned ? html` · <span class="grp-pin-tag">${t('grp.pinned')}</span>` : ''}</small>
          </div>
        </div>
        <p class="grp-post-body">${p.content}</p>
        <div class="grp-actions">
          ${isStaff && html`<button type="button" class="btn btn-small btn-quiet" data-pin-post="${p.id}" data-to="${p.is_pinned ? '' : '1'}">${icon('flag')}${t(p.is_pinned ? 'grp.unpin' : 'grp.pin')}</button>`}
          ${p.author_id && p.author_id !== me && !isDemo && !isLocalPreview && html`<button type="button" class="btn btn-small btn-quiet" data-action="chat" data-user="${p.author_id}">${icon('message-circle')}${t('grp.chatAuthor')}</button>`}
          ${(p.author_id === me || isStaff) && html`<button type="button" class="btn btn-small btn-quiet" data-drop-post="${p.id}">${icon('trash-2')}${t('action.delete')}</button>`}
          ${p.author_id !== me && html`<button type="button" class="btn btn-small btn-quiet" data-grp-report="group_post" data-target="${p.id}">${icon('flag')}${t('action.report')}</button>`}
        </div>
      </article>`)}</div>`
      : emptyState({ iconName: 'messages-square', title: t('grp.noPosts'), text: t(isMember ? 'grp.noPostsMember' : 'grp.noPostsGuest') })}`;

  const renderMeetups = () => html`
    <div class="grp-head">
      <p class="bus-hint">${t('grp.meetupsN', { n: group.meetups.filter((m) => !m.is_cancelled).length })}</p>
      ${isMember && html`<button type="button" class="btn btn-small btn-primary" data-new-meetup>${icon('plus')}${t('grp.newMeetup')}</button>`}
    </div>
    ${group.meetups.length ? html`<div class="grp-meetups">${group.meetups.map((m) => {
    const full = Boolean(m.max_people && m.going_count >= m.max_people && !m.is_going);
    const hasCoords = m.lat != null && m.lng != null;
    return html`<article class="card grp-meetup ${m.is_cancelled ? 'is-cancelled' : ''}" data-meetup="${m.id}">
        <div class="grp-meetup-head">
          <b>${m.title}</b>
          <span class="grp-pill ${m.is_cancelled ? 'is-wait' : full ? 'is-full' : 'is-joined'}">${t(m.is_cancelled ? 'grp.meetupCancelled' : full ? 'grp.meetupFull' : 'grp.meetupOpen')}</span>
        </div>
        <p class="grp-meetup-meta">${icon('calendar')}${formatWhen(m.starts_at)}</p>
        ${(m.place_name || m.area) && html`<p class="grp-meetup-meta">${icon('map-pin')}${m.place_name || areaName(m.area)}${m.place_name && m.area ? ` · ${areaName(m.area)}` : ''}</p>`}
        <p class="grp-meetup-meta">${icon('users')}${m.max_people ? t('grp.goingOf', { n: m.going_count, max: m.max_people }) : t('grp.goingN', { n: m.going_count })}</p>
        ${m.note && html`<p class="grp-desc">${m.note}</p>`}
        <div class="grp-actions">
          ${isMember && !m.is_cancelled && html`<button type="button" class="btn btn-small ${m.is_going ? 'btn-quiet' : 'btn-primary'}" data-rsvp="${m.id}" data-going="${m.is_going ? '' : '1'}" ${full ? 'disabled' : ''}>${icon('check')}${t(m.is_going ? 'grp.rsvpLeave' : 'grp.rsvpJoin')}</button>`}
          ${hasCoords && html`<button type="button" class="btn btn-small btn-quiet" data-go-at="${m.lat},${m.lng}" data-go-name="${m.place_name || m.title}">${icon('navigation')}${t('contact.directions')}</button>`}
          ${hasCoords && hasFeature('banDoCaNhan') && html`<button type="button" class="btn btn-small btn-quiet" data-save-to-mine="meetup:${m.id}">${icon('bookmark')}${t('pm.savePlace')}</button>`}
          ${!m.is_cancelled && html`<a class="btn btn-small btn-quiet" href="${splitLink(m.going_count)}">${icon('coins')}${t('grp.splitBill')}</a>`}
          ${!m.is_cancelled && (m.creator_id === me || isStaff) && html`<button type="button" class="btn btn-small btn-quiet" data-cancel-meetup="${m.id}">${icon('x')}${t('grp.cancelMeetup')}</button>`}
        </div>
      </article>`;
  })}</div>`
      : emptyState({ iconName: 'calendar', title: t('grp.noMeetups'), text: t(isMember ? 'grp.noMeetupsMember' : 'grp.noMeetupsGuest') })}`;

  const renderMapTab = () => html`
    <div class="grp-map-wrap">
      <div class="grp-head">
        <p class="bus-hint">${t('grp.mapCount', { pins: group.pins.length, meetups: group.meetups.filter((m) => !m.is_cancelled && m.lat != null).length })}</p>
        ${isMember && html`<button type="button" class="btn btn-small btn-primary" data-share-pin>${icon('plus')}${t('grp.sharePin')}</button>`}
      </div>
      <div class="vm-mapbox grp-mapbox">
        <div class="vm-map" data-grp-map><p class="vm-wait" role="status">${t('state.loading')}</p></div>
        <div class="vm-pick" data-grp-chosen aria-live="polite" hidden></div>
      </div>
      <div class="grp-pin-list">
        ${group.pins.map((p) => {
    const k = pinKind(p.kind);
    return html`<article class="card grp-pin-card" data-grp-pin="${p.id}">
            <button type="button" class="grp-pin-main" data-pick-item="pin:${p.id}">
              <span class="vm-nophoto is-${k.tone}"><span class="pm-face" aria-hidden="true">${k.face}</span></span>
              <span class="vm-text"><b>${p.title}</b><small>${pinKindLabel(p.kind)} · ${areaName(p.area)} · ${p.shared_by_name}</small>${p.note && html`<span class="pm-note">${p.note}</span>`}</span>
            </button>
            <div class="grp-actions">
              <button type="button" class="btn btn-small btn-primary" data-go-at="${p.lat},${p.lng}" data-go-name="${p.title}">${icon('navigation')}${t('contact.directions')}</button>
              ${hasFeature('banDoCaNhan') && html`<button type="button" class="btn btn-small btn-quiet" data-save-to-mine="pin:${p.id}">${icon('bookmark')}${t('pm.savePlace')}</button>`}
              ${(p.shared_by === me || isStaff) && html`<button type="button" class="btn btn-small btn-quiet" data-drop-pin="${p.id}">${icon('trash-2')}${t('action.delete')}</button>`}
            </div>
          </article>`;
  })}
      </div>
      ${!group.pins.length && !group.meetups.some((m) => !m.is_cancelled && m.lat != null) && emptyState({ iconName: 'map-pin', title: t('grp.noPins'), text: t('grp.noPinsText') })}
    </div>`;

  return {
    title: group.name, nav: 'explore',
    body: html`${topBar({
      title: group.name,
      back: '#/nhom',
      actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>
        <button class="icon-btn" data-grp-report="group" data-target="${group.id}" aria-label="${t('action.report')}">${icon('flag')}</button>`,
    })}
      <div class="grp-detail">
        ${isLocalPreview && !isDemo ? notice(t('grp.localPreview')) : ''}
        <section class="card grp-hero">
          <div class="grp-card-head">
            <span class="grp-face is-${c.tone}" aria-hidden="true">${c.face}</span>
            <div class="grp-card-title">
              <h2>${group.name}</h2>
              <small>${catLabel(group.category)}${group.area ? ` · ${areaName(group.area)}` : ''} · ${t(group.join_mode === 'approval' ? 'grp.mode.approval' : 'grp.mode.open')}</small>
            </div>
          </div>
          ${group.description && html`<p class="grp-desc">${group.description}</p>`}
          <div class="grp-meta">
            <span>${icon('users')}${t('grp.membersN', { n: group.member_count })}</span>
            ${myBadge(group)}
          </div>
          <div class="grp-hero-actions">
            ${isOwner ? '' : isMember ? html`<button type="button" class="btn btn-quiet btn-block" data-leave-grp>${t('grp.leave')}</button>`
      : isPending ? html`<button type="button" class="btn btn-quiet btn-block" data-leave-grp>${t('grp.cancelRequest')}</button>`
        : html`<button type="button" class="btn btn-primary btn-block" data-join-grp>${icon('user-plus')}${t(group.join_mode === 'approval' ? 'grp.requestJoin' : 'grp.join')}</button>`}
          </div>
        </section>

        ${isStaff && group.members_pending?.length > 0 && html`<section class="card grp-pending" data-pending-box>
          <h3>${t('grp.pendingTitle', { n: group.members_pending.length })}</h3>
          <ul>${group.members_pending.map((u) => html`<li>
            <span>${avatar(u.display_name, '', u.avatar_url)}<b>${u.display_name}</b></span>
            <span class="grp-pending-btns">
              <button type="button" class="btn btn-small btn-primary" data-decide="approve" data-user="${u.user_id}">${t('grp.approve')}</button>
              <button type="button" class="btn btn-small btn-quiet" data-decide="reject" data-user="${u.user_id}">${t('grp.reject')}</button>
            </span>
          </li>`)}</ul>
        </section>`}

        ${group.locked ? html`<section class="card grp-locked" data-grp-locked>
          ${icon('lock')}
          <h3>${t('grp.lockedTitle')}</h3>
          <p class="muted">${t(isPending ? 'grp.lockedPending' : 'grp.lockedText')}</p>
        </section>`
      : html`<nav class="grp-tabs" role="tablist" aria-label="${group.name}">
          <a data-replace href="${tabHref('bai-viet')}" role="tab" aria-selected="${String(tab === 'bai-viet')}" ${tab === 'bai-viet' ? html`aria-current="true"` : ''}>${t('grp.tabPosts')}</a>
          <a data-replace href="${tabHref('hen-gap')}" role="tab" aria-selected="${String(tab === 'hen-gap')}" ${tab === 'hen-gap' ? html`aria-current="true"` : ''}>${t('grp.tabMeetups')}</a>
          <a data-replace href="${tabHref('ban-do')}" role="tab" aria-selected="${String(tab === 'ban-do')}" ${tab === 'ban-do' ? html`aria-current="true"` : ''}>${t('grp.tabMap')}</a>
        </nav>
        <div class="grp-body">
          ${tab === 'bai-viet' ? renderPosts() : tab === 'hen-gap' ? renderMeetups() : renderMapTab()}
        </div>`}
      </div>`,
    mount(root, signal) {
      const box = root.querySelector('.grp-detail');
      const mapEl = root.querySelector('[data-grp-map]');
      const chosenBox = root.querySelector('[data-grp-chosen]');
      let view = null;
      let mapSeq = 0;

      const mapItems = () => [
        ...group.pins.map(groupPinToMapItem),
        ...group.meetups.map(meetupToMapItem).filter(Boolean),
      ];

      const paintChosen = (itemId) => {
        if (!chosenBox) return;
        const item = mapItems().find((x) => x.id === itemId);
        chosenBox.hidden = !item;
        if (!item) { chosenBox.innerHTML = ''; return; }
        const rawPin = item.itemKind === 'pin' ? group.pins.find((p) => p.id === item.rawId) : null;
        const rawMeetup = item.itemKind === 'meetup' ? group.meetups.find((m) => m.id === item.rawId) : null;
        const name = rawPin?.title ?? rawMeetup?.title ?? item.name;
        const lat = rawPin?.lat ?? rawMeetup?.lat;
        const lng = rawPin?.lng ?? rawMeetup?.lng;
        chosenBox.innerHTML = String(html`<button type="button" class="vm-x" data-unpick aria-label="${t('action.close')}">${icon('x')}</button>
          <div class="vm-pick-main">
            <span class="vm-nophoto is-${item.tone}"><span class="pm-face" aria-hidden="true">${item.face}</span></span>
            <div class="vm-text"><b class="vm-name">${name}</b><small>${rawMeetup ? formatWhen(rawMeetup.starts_at) : `${pinKindLabel(rawPin.kind)} · ${rawPin.shared_by_name}`}</small></div>
          </div>
          <div class="vm-actions pm-actions">
            <button type="button" class="btn btn-small btn-primary" data-go-at="${lat},${lng}" data-go-name="${name}">${icon('navigation')}${t('contact.directions')}</button>
            ${hasFeature('banDoCaNhan') && html`<button type="button" class="btn btn-small btn-quiet" data-save-to-mine="${item.id}">${icon('bookmark')}${t('pm.savePlace')}</button>`}
            ${rawMeetup && html`<a class="btn btn-small btn-quiet" href="${splitLink(rawMeetup.going_count)}">${icon('coins')}${t('grp.splitBill')}</a>`}
          </div>`);
      };

      async function startMap() {
        if (!mapEl) return;
        const seq = (mapSeq += 1);
        try {
          const made = await createMap(mapEl, {
            onPick: (pickedId) => paintChosen(pickedId),
            onTiles: () => {},
            room: () => ({ top: 40, bottom: chosenBox?.hidden ? 30 : 160, left: 0 }),
          });
          if (!made || !mapEl.isConnected || signal.aborted || seq !== mapSeq) return;
          view = made;
          mapEl.querySelector('.vm-wait')?.remove();
          const items = mapItems();
          view.show(items, [], { pins: true });
          if (items.length) view.fit();
        } catch (error) { console.error(error); }
      }

      const saveItemToMine = async (key) => {
        const [kind, rawId] = key.split(':');
        const p = kind === 'pin' ? group.pins.find((x) => x.id === rawId) : group.meetups.find((x) => x.id === rawId);
        if (!p || p.lat == null || p.lng == null) return;
        const res = await quickSavePlace({
          title: p.place_name || p.title,
          kind: kind === 'meetup' ? 'hen-gap' : (p.kind || 'luu-y'),
          note: p.note || group.name,
          lat: Number(p.lat),
          lng: Number(p.lng),
          area: p.area || '',
          sourceRef: `#/nhom/${group.id}?tab=${kind === 'meetup' ? 'hen-gap' : 'ban-do'}&muc=${rawId}`,
        });
        if (!res.ok) { toast(t(res.error === 'full' ? (res.mode === 'cloud' ? 'pm.err.fullCloud' : 'pm.err.full') : 'pm.err.storage', { max: res.max }), 'error'); return; }
        toast(t(res.already ? 'pm.savedLink' : 'pm.savedPlace'));
      };

      const openMeetupSheet = () => {
        const sheet = openSheet(t('grp.newMeetup'), html`<form class="form" novalidate data-meetup-form>
          <label class="field" data-field="title"><span>${t('grp.meetupTitle')}${star(t('form.required'))}</span><input name="title" maxlength="${MAX_MEETUP_TITLE}" autocomplete="off" placeholder="${t('grp.meetupTitlePh')}"><em class="error"></em></label>
          <div class="field-row two">
            <label class="field" data-field="startsAt"><span>${t('grp.meetupTime')}${star(t('form.required'))}</span><input type="datetime-local" name="startsAt" value="${defaultMeetupInput()}"><em class="error"></em></label>
            <label class="field" data-field="maxPeople"><span>${t('grp.meetupMax')}</span><input type="number" name="maxPeople" min="2" max="100" placeholder="${t('grp.meetupMaxPh')}"><em class="error"></em></label>
          </div>
          <label class="field" data-field="placeName"><span>${t('grp.meetupPlace')}</span><input name="placeName" maxlength="${MAX_PLACE_NAME}" autocomplete="off" placeholder="${t('grp.meetupPlacePh')}"></label>
          <div class="field" data-field="pin" role="group" aria-label="${t('grp.meetupPin')}">
            <span>${t('grp.meetupPin')}</span>
            <small>${t('grp.meetupPinHint')}</small>
            ${pinBox()}
            <em class="error"></em>
          </div>
          <label class="field" data-field="note"><span>${t('pm.note')}</span><textarea name="note" rows="2" maxlength="${MAX_MEETUP_NOTE}" placeholder="${t('grp.meetupNotePh')}"></textarea></label>
          <em class="error" role="alert" data-problem></em>
          <div class="btn-row sheet-stick"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button><button type="submit" class="btn btn-primary" data-submit>${t('grp.meetupSave')}</button></div>
        </form>`);
        mapSeq += 1;
        view = null;
        sheet.addEventListener('close', () => { if (mapEl?.isConnected && !signal.aborted) startMap(); }, { once: true });
        const f = sheet.querySelector('[data-meetup-form]');
        const pin = mountPin(f, {
          onPut: () => { f.querySelector('[data-field=pin] .error').textContent = ''; },
          onError: (text) => { f.querySelector('[data-field=pin] .error').textContent = text; },
        });
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const title = f.elements.title.value.trim();
          const startsAt = f.elements.startsAt.value;
          const spot = pin.at();
          if (title.length < 2) { f.querySelector('[data-field=title] .error').textContent = t('grp.err.meetupTitle'); f.elements.title.focus(); return; }
          if (!startsAt) { f.querySelector('[data-field=startsAt] .error').textContent = t('grp.err.meetupTime'); return; }
          const btn = f.querySelector('[data-submit]');
          btn.disabled = true;
          try {
            await createMeetup(group.id, {
              title,
              starts_at: new Date(startsAt).toISOString(),
              max_people: f.elements.maxPeople.value.trim() || null,
              place_name: f.elements.placeName.value.trim(),
              note: f.elements.note.value.trim(),
              lat: spot?.lat ?? null,
              lng: spot?.lng ?? null,
            });
            closeSheet();
            toast(t('grp.meetupCreated'));
            refresh();
          } catch (error) {
            btn.disabled = false;
            f.querySelector('[data-problem]').textContent = error?.message || t('error.generic');
          }
        });
      };

      const openSharePinSheet = async () => {
        const mine = (await loadPins()).pins;
        const sheet = openSheet(t('grp.sharePin'), html`<form class="form" novalidate data-grp-pin-form>
          ${mine.length > 0 && html`<label class="field"><span>${t('grp.pickMyPin')}</span>
            <select data-my-pin-pick><option value="">${t('grp.pickMyPinNone')}</option>${mine.map((p, i) => html`<option value="${i}">${pinKind(p.kind).face} ${p.title}</option>`)}</select></label>`}
          <div class="field" data-field="pin" role="group" aria-label="${t('pm.location')}">
            <span>${t('pm.location')}${star(t('form.required'))}</span>
            ${pinBox()}
            <em class="error"></em>
          </div>
          <label class="field" data-field="title"><span>${t('pm.name')}${star(t('form.required'))}</span><input name="title" maxlength="${MAX_TITLE}" autocomplete="off" placeholder="${t('pm.namePh')}"><em class="error"></em></label>
          <div class="field" data-field="kind"><span>${t('pm.kindLabel')}</span>
            <div class="pick-grid pm-kinds">${PIN_KINDS.map((k, i) => html`<label><input type="radio" name="kind" value="${k.id}" ${i === 0 ? 'checked' : ''}><span><i aria-hidden="true">${k.face}</i>${pinKindLabel(k.id)}</span></label>`)}</div>
          </div>
          <label class="field" data-field="note"><span>${t('pm.note')}</span><textarea name="note" rows="2" maxlength="${MAX_NOTE}" placeholder="${t('pm.notePh')}"></textarea></label>
          <em class="error" role="alert" data-problem></em>
          <div class="btn-row sheet-stick"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button><button type="submit" class="btn btn-primary" data-submit>${t('pm.shareConfirm')}</button></div>
        </form>`);
        mapSeq += 1;
        view = null;
        sheet.addEventListener('close', () => { if (mapEl?.isConnected && !signal.aborted) startMap(); }, { once: true });
        const f = sheet.querySelector('[data-grp-pin-form]');
        let picked = null;
        const pin = mountPin(f, {
          onPut: (spot) => { picked = spot; f.querySelector('[data-field=pin] .error').textContent = ''; },
          onError: (text) => { f.querySelector('[data-field=pin] .error').textContent = text; },
        });
        f.querySelector('[data-my-pin-pick]')?.addEventListener('change', (e) => {
          const item = e.target.value !== '' ? mine[Number(e.target.value)] : null;
          if (!item) return;
          picked = { lat: item.lat, lng: item.lng };
          f.elements.title.value = item.title;
          f.elements.note.value = item.note || '';
          const radio = f.querySelector(`input[name=kind][value="${item.kind}"]`);
          if (radio) radio.checked = true;
          f.querySelector('[data-at]').textContent = t('sug.placed');
          f.querySelector('[data-field=pin] .error').textContent = '';
        });
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const spot = picked || pin.at();
          const title = f.elements.title.value.trim();
          if (!spot) { f.querySelector('[data-field=pin] .error').textContent = t('pm.err.pin'); return; }
          if (!title) { f.querySelector('[data-field=title] .error').textContent = t('pm.err.title'); f.elements.title.focus(); return; }
          const btn = f.querySelector('[data-submit]');
          btn.disabled = true;
          try {
            await shareGroupPin(group.id, { title, kind: f.elements.kind.value, note: f.elements.note.value.trim(), lat: spot.lat, lng: spot.lng });
            closeSheet();
            toast(t('pm.sharedToGroup'));
            refresh();
          } catch (error) {
            btn.disabled = false;
            f.querySelector('[data-problem]').textContent = error?.code === 'CB046' ? t('grp.err.pinsFull') : (error?.message || t('error.generic'));
          }
        });
      };

      const postForm = root.querySelector('[data-post-form]');
      postForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = postForm.elements.content.value.trim();
        const err = postForm.querySelector('[data-post-err]');
        if (content.length < 2) { err.textContent = t('grp.err.post'); return; }
        err.textContent = '';
        const btn = postForm.querySelector('[data-submit]');
        btn.disabled = true;
        try {
          await addGroupPost(group.id, content);
          toast(t('grp.posted'));
          refresh();
        } catch (error) {
          btn.disabled = false;
          err.textContent = error?.message || t('error.generic');
        }
      });

      root.querySelector('[data-grp-report="group"]')?.addEventListener('click', () => openReportSheet('group', group.id));

      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        try {
          if ('joinGrp' in b.dataset) {
            if (!isDemo && !getUser()) { openGate(t('grp.signInJoin')); return; }
            b.disabled = true;
            const st = await joinGroup(group.id);
            toast(t(st === 'pending' ? 'grp.joinRequested' : 'grp.joinedToast'));
            refresh();
          } else if ('leaveGrp' in b.dataset) {
            b.disabled = true;
            await leaveGroup(group.id);
            toast(t('grp.leftToast'));
            refresh();
          } else if (b.dataset.decide) {
            b.disabled = true;
            await decideMember(group.id, b.dataset.user, b.dataset.decide);
            toast(t(b.dataset.decide === 'approve' ? 'grp.approved' : 'grp.rejected'));
            refresh();
          } else if (b.dataset.pinPost) {
            await pinGroupPost(b.dataset.pinPost, Boolean(b.dataset.to));
            toast(t(b.dataset.to ? 'grp.pinnedToast' : 'grp.unpinnedToast'));
            refresh();
          } else if (b.dataset.dropPost) {
            await dropGroupPost(b.dataset.dropPost);
            toast(t('grp.deletedToast'));
            refresh();
          } else if ('newMeetup' in b.dataset) {
            openMeetupSheet();
          } else if (b.dataset.rsvp) {
            b.disabled = true;
            await rsvpMeetup(b.dataset.rsvp, Boolean(b.dataset.going));
            toast(t(b.dataset.going ? 'grp.rsvpJoined' : 'grp.rsvpLeft'));
            refresh();
          } else if (b.dataset.cancelMeetup) {
            await cancelMeetup(b.dataset.cancelMeetup);
            toast(t('grp.meetupCancelledToast'));
            refresh();
          } else if ('sharePin' in b.dataset) {
            openSharePinSheet();
          } else if (b.dataset.dropPin) {
            await dropGroupPin(b.dataset.dropPin);
            toast(t('pm.dropped'));
            refresh();
          } else if (b.dataset.pickItem) {
            view?.pick(b.dataset.pickItem, { move: true });
            paintChosen(b.dataset.pickItem);
            window.scrollTo({ top: 0, behavior: 'instant' });
          } else if ('unpick' in b.dataset) {
            view?.pick(null);
            paintChosen(null);
          } else if (b.dataset.goAt) {
            const [lat, lng] = b.dataset.goAt.split(',').map(Number);
            openDirections({ lat, lng, name: b.dataset.goName || group.name });
          } else if (b.dataset.saveToMine) {
            await saveItemToMine(b.dataset.saveToMine);
          } else if (b.dataset.grpReport) {
            openReportSheet(b.dataset.grpReport, b.dataset.target);
          }
        } catch (error) {
          b.disabled = false;
          toast(error?.code === 'CB045' ? t('grp.err.meetupFull') : (error?.message || t('error.generic')), 'error');
        }
      });

      if (tab === 'ban-do' && mapEl) startMap();
    },
  };
}
