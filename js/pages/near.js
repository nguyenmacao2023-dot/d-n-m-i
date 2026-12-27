// Quanh đây: #/quanh-day (bản đồ bong bóng), #/quanh-day/viet (chia sẻ), #/quanh-day/:id (theo chân một người).
// Không theo dõi ngầm: vị trí chỉ gửi khi người dùng bấm. Hết giờ hoặc bấm tắt thì máy chủ xóa.
import { t } from '../core/i18n.js';
import { html, star, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { navigate } from '../core/router.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { ZONES } from '../data/khu-vuc.js';
import { zoneOf, zoneName, findZone } from '../services/vn-map.js';
import { MOODS, moodIcon, HOURS, isAdult, setAdult, listNear, readStory, validateNear, putNear, tellStory, moveNear, sayNear, moreNear, stopNear, reportNear } from '../services/near.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { pinBox, mountPin } from '../ui/pin-box.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { openLogin } from '../ui/auth.js';
import { topBar, avatar, photo, emptyState, guestState, errorState, notice } from '../ui/components.js';
import { mapTabs } from '../ui/map-tabs.js';

const EVERY = 30000;
const isOn = () => hasFeature('quanhDay') && !isDemo;
const zoneText = (n) => { const z = findZone(zoneOf(n)); return n.spot || (z ? zoneName(z) : ''); };
export const leftText = (endsAt) => { const m = Math.max(1, Math.ceil((Date.parse(endsAt) - Date.now()) / 60000)); return m >= 60 ? t('near.leftH', { h: Math.floor(m / 60), m: m % 60 }) : t('near.leftM', { m }); };
export const bubble = (n) => html`<span class="near-chat"><i>${moodIcon(n.mood)}</i><span><b>${n.isMine ? t('near.you') : n.name}</b>${n.body}</span></span>`;
const page = (content, mount, more = {}) => ({ title: t('near.title'), nav: 'living', body: html`${topBar({ title: t('near.title'), back: '#/ban-do' })}${content}`, mount, ...more });
const closed = () => page(emptyState({ iconName: 'map-pin', title: t('near.closed'), text: t('near.closedText') }));
const sorry = (error) => { toast(error.message, 'error'); if (error instanceof AuthRequiredError) openLogin(); };
/** Chạy một nút: khóa nút trong lúc chờ, lỗi thì nói rồi mở lại. */
const press = async (b, work) => { if (b.disabled) return; b.disabled = true; try { await work(); } catch (error) { sorry(error); } finally { b.disabled = false; } };

const card = (n) => html`<a class="near-row ${n.held ? 'is-held' : ''}" href="#/quanh-day/${n.id}">${avatar(n.name, '', n.avatar)}<span><b>${n.isMine ? t('near.you') : n.name} ${moodIcon(n.mood)}</b><span>${n.body}</span><small>${[zoneText(n), leftText(n.endsAt), n.joins > 0 && t('near.joins', { n: n.joins })].filter(Boolean).join(' · ')}</small></span>${icon('chevron-right')}</a>`;
const mineCard = (n) => html`<section class="card near-mine" data-mine><h3>${moodIcon(n.mood)} ${t('near.sharing')}</h3><p>${n.body}</p><small>${zoneText(n)} · ${leftText(n.endsAt)} · ${t(n.isAll ? 'near.who.all' : 'near.who.follow')}</small>
  ${n.held && html`<p class="notice notice-warn">${icon('alert')}<span>${t('near.held')}</span></p>`}
  <div class="btn-row"><button class="btn btn-small btn-danger" data-off>${t('near.off')}</button><a class="btn btn-small btn-primary" href="#/quanh-day/${n.id}">${t('near.tell')}</a><button class="btn btn-small btn-quiet" data-more>${t('near.more')}</button></div></section>`;
function mountMine(root, again, signal) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-off], [data-more]');
    if (!b) return;
    press(b, async () => {
      if ('off' in b.dataset) { await stopNear(); toast(t('near.offDone')); } else { const end = await moreNear(); toast(end ? t('near.moreDone', { left: leftText(end) }) : t('near.error.gone')); }
      again();
    });
  }, { signal });
}

export async function nearPage() {
  if (!isOn()) return closed();
  if (!getUser()) return page(html`${mapTabs('near')}<p class="sheet-text">${t('near.lead')}</p>${guestState(t('near.guest'))}`);
  preloadMap();
  let data = await listNear().catch((error) => { if (['PGRST202', '42883'].includes(error.code)) return null; throw error; });
  if (!data) return closed();
  const list = () => { const [mine, others] = [data.items.find((n) => n.isMine), data.items.filter((n) => !n.isMine)];
    return html`${data.off && notice(t('near.offAll'))}${mine ? mineCard(mine) : !data.off && html`<a class="btn btn-primary btn-block" href="#/quanh-day/viet">${icon('plus')}${t('near.go')}</a>`}
      ${others.length ? html`<h2 class="near-h">${t('near.count', { n: others.length })}</h2><div class="near-list">${others.map(card)}</div>` : !data.off && emptyState({ iconName: 'users', title: t('near.none'), text: t('near.noneText') })}`; };
  return page(html`${mapTabs('near')}<div class="vm-mapbox near-map"><div class="vm-map" data-map><p class="vm-wait" role="status">${t('state.loading')}</p></div><div class="vm-bad" data-bad role="status" hidden>${icon('wifi-off')}<span>${t('near.tilesBad')}</span></div></div>
    <div data-list>${list()}</div>${notice(t('near.safety'))}`, (root, signal) => {
    const box = root.querySelector('[data-map]');
    let view = null;
    const paint = () => { root.querySelector('[data-list]').innerHTML = String(list()); view?.bubbles(data.items.map((n) => ({ ...n, content: bubble(n) })), (id) => navigate(`#/quanh-day/${id}`)); };
    const again = async () => { if (document.hidden || signal.aborted) return; try { data = await listNear(); if (!signal.aborted) paint(); } catch (error) { console.warn(error); } };
    mountMine(root, again, signal);
    createMap(box, { onPick() {}, onZone(id) { const z = findZone(id); if (z) view?.look({ lat: z.at[0], lng: z.at[1] }, 16); }, room: () => ({ top: 0, bottom: 0, left: 0 }), onTiles: (ok) => { if (box.isConnected) root.querySelector('[data-bad]').hidden = ok; } }).then((made) => {
      if (!made || signal.aborted) return;
      view = made; box.querySelector('.vm-wait')?.remove(); view.show([]); paint();
      if (data.items[0]) view.look(data.items[0]);
    }).catch((error) => { console.error(error); if (box.isConnected) root.querySelector('[data-bad]').hidden = false; });
    const timer = setInterval(again, EVERY);
    signal.addEventListener('abort', () => clearInterval(timer));
    document.addEventListener('visibilitychange', again, { signal });
  });
}

const radios = (name, list, on) => html`<div class="pick-grid">${list.map(([id, label, note]) => html`<label><input type="radio" name="${name}" value="${id}" ${id === on ? 'checked' : ''}><span>${label}${note && html`<small>${note}</small>`}</span></label>`)}</div>`;
export async function nearNewPage() {
  if (!isOn()) return closed();
  if (!getUser()) return page(guestState(t('near.guest')));
  const group = (name, label, control, must = true) => html`<div class="field" data-field="${name}" role="group" aria-label="${label}"><span>${label}${must && star(t('form.required'))}</span>${control}<em class="error"></em></div>`;
  return page(html`<form class="form card" novalidate data-near-form>
      ${group('mood', t('near.mood'), radios('mood', MOODS.map(([id, face]) => [id, `${face} ${t(`near.mood.${id}`)}`])))}
      <label class="field" data-field="body"><span>${t('near.body')}${star(t('form.required'))}</span><textarea name="body" rows="2" maxlength="140" placeholder="${t('near.bodyHint')}"></textarea><em class="error"></em></label>
      ${group('pin', t('near.where'), html`${radios('where', [['near', t('near.where.near'), t('near.where.nearNote')], ['spot', t('near.where.spot'), t('near.where.spotNote')]], 'near')}${pinBox()}`)}
      <label class="field" data-field="spot" hidden><span>${t('near.spot')}${star(t('form.required'))}</span><input name="spot" maxlength="80" autocomplete="off" placeholder="${t('near.spotHint')}"><em class="error"></em></label>
      ${group('who', t('near.who'), radios('who', [['follow', t('near.who.follow'), t('near.who.followNote')], ['all', t('near.who.all'), t('near.who.allNote')]], 'follow'), false)}
      ${group('hours', t('near.hours'), radios('hours', HOURS.map((h) => [String(h), t('near.hour', { n: h })]), '2'), false)}
      <p class="notice notice-warn">${icon('alert')}<span>${t('near.warnHome')}</span></p>
      <div class="field" data-field="adult"><label class="check"><input type="checkbox" name="adult" ${isAdult() ? 'checked' : ''}><span>${t('near.adult')}</span></label><em class="error"></em></div>
      <em class="error" role="alert" data-problem></em><button class="btn btn-primary btn-block" type="submit">${t('near.send')}</button><p class="muted small">${t('near.sendNote')}</p></form>`, (root) => {
    const form = root.querySelector('[data-near-form]');
    const button = form.querySelector('[type=submit]');
    const problem = form.querySelector('[data-problem]');
    const error = (name, text = '') => { const f = form.querySelector(`[data-field=${name}]`); f.querySelector('.error').textContent = text; setInvalid(f.querySelector('input, textarea'), Boolean(text)); };
    const pin = mountPin(form, { onPut: () => error('pin'), onError: (text) => error('pin', text), isNear: () => form.elements.where.value === 'near' });
    form.addEventListener('input', (e) => { const f = e.target.closest('[data-field]'); if (f) error(f.dataset.field); if (e.target.name === 'where') { form.querySelector('[data-field=spot]').hidden = e.target.value !== 'spot'; pin.repaint(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      const input = { ...Object.fromEntries(new FormData(form)), at: pin.at() };
      const errors = validateNear(input);
      problem.textContent = '';
      ['mood', 'body', 'pin', 'spot', 'adult'].forEach((name) => error(name, errors[name]));
      const first = [...form.querySelectorAll('[data-field]')].find((f) => errors[f.dataset.field]);
      if (first) { (first.querySelector('textarea, [name=spot], [name=mood], [name=adult]') ?? first.querySelector('[data-map]')).focus(); return; }
      button.disabled = true;
      try { await putNear(input); setAdult(true); toast(t('near.sent')); navigate('#/quanh-day'); } catch (err) { problem.textContent = err.message; button.disabled = false; if (err instanceof AuthRequiredError) openLogin(); }
    });
  });
}

const step = (x) => html`<li class="near-step"><time datetime="${x.createdAt}">${timeAgo(x.createdAt)}</time>${x.zone && html`<b>${icon('map-pin')}${x.zone}</b>`}${x.body && html`<p>${x.body}</p>`}${x.image && photo(x.image, t('near.photo'))}</li>`;
const reply = (x, ownerId) => html`<li>${avatar(x.name, '', x.avatar)}<div><b><a href="#/nguoi-dung/${x.userId}">${x.name}</a></b><p>${x.body}</p><small>${timeAgo(x.createdAt)}</small></div>${!x.isMine && x.userId !== ownerId && html`<button class="text-btn" data-action="ask-block" data-id="${x.userId}" data-name="${x.name}">${t('block.short')}</button>`}</li>`;
export async function nearStoryPage({ id }) {
  if (!isOn()) return closed();
  if (!getUser()) return page(guestState(t('near.guest')));
  const read = async () => { const { items } = await listNear(); const n = items.find((x) => x.id === id); return n ? [n, await readStory(id)] : null; };
  let now = await read().catch((error) => { if (['22P02', 'PGRST202'].includes(error.code)) return null; throw error; });
  const gone = () => emptyState({ iconName: 'clock', title: t('near.gone'), text: t('near.goneText'), action: html`<a class="btn btn-primary" href="#/quanh-day">${t('near.back')}</a>` });
  if (!now) return page(gone(), undefined, {});
  const me = getUser().id;
  const n0 = now[0];
  const live = () => { const [n, all] = now; const notes = all.filter((x) => x.kind === 'note'); const talks = all.filter((x) => x.kind === 'reply'); const joins = all.filter((x) => x.kind === 'join'); const has = (kind) => all.some((x) => x.kind === kind && x.userId === me);
    return html`${n.isMine ? mineCard(n) : html`<section class="card near-who"><a class="near-person" href="#/nguoi-dung/${n.userId}">${avatar(n.name, '', n.avatar)}<span><b>${n.name}</b><small>${[zoneText(n), leftText(n.endsAt)].filter(Boolean).join(' · ')}</small></span></a><p class="near-say">${moodIcon(n.mood)} ${n.body}</p></section>`}
      <h2 class="near-h">${t('near.story')}</h2><ol class="near-steps"><li class="near-step"><time datetime="${n.createdAt}">${timeAgo(n.createdAt)}</time><p>${moodIcon(n.mood)} ${n.body}</p></li>${notes.map(step)}</ol>
      ${!n.isMine && html`<div class="btn-row near-acts"><button class="btn btn-primary" data-do="join" aria-pressed="${String(has('join'))}">🙋 ${t(has('join') ? 'near.joined' : 'near.join')}</button><button class="btn btn-quiet" data-do="like" aria-pressed="${String(has('like'))}">${icon('heart')}${n.likes || t('post.like')}</button><button class="btn btn-quiet" data-action="chat" data-user="${n.userId}">${icon('message-circle')}${t('near.chat')}</button></div>`}
      ${joins.length > 0 && html`<p class="near-joins">🙋 ${t('near.coming', { names: joins.map((x) => (x.isMine ? t('near.you') : x.name)).join(', ') })}</p>`}
      ${talks.length > 0 && html`<h2 class="near-h">${t('near.talk')}</h2><ul class="near-talks">${talks.map((x) => reply(x, n.userId))}</ul>`}`; };
  return page(html`<div data-live>${live()}</div>
    ${n0.isMine ? html`<form class="form card" data-note><h3>${t('near.next')}</h3><label class="field"><span class="sr-only">${t('near.next')}</span><textarea name="body" rows="2" maxlength="280" placeholder="${t('near.nextHint')}"></textarea></label>${photoPicker(t('near.photoAdd'))}
      <label class="field"><span>${t('near.move')}</span><select name="zone"><option value="">${t('near.stay')}</option>${ZONES.map((z) => html`<option value="${z.id}">${zoneName(z)}</option>`)}</select></label><em class="error" role="alert"></em><button class="btn btn-primary btn-block" type="submit">${t('near.nextGo')}</button></form>` : ''}
    <form class="form near-reply" data-reply-form><label class="field"><span class="sr-only">${t('near.reply')}</span><input name="body" maxlength="280" autocomplete="off" placeholder="${t('near.reply')}"></label><button class="btn btn-primary">${t('near.replyGo')}</button><em class="error" role="alert"></em></form>
    ${!n0.isMine && html`<nav class="card menu-list"><button data-report>${icon('flag')}<span>${t('near.report')}</span>${icon('chevron-right')}</button><button data-action="ask-block" data-id="${n0.userId}" data-name="${n0.name}">${icon('x')}<span>${t('block.name', { name: n0.name })}</span>${icon('chevron-right')}</button></nav>`}`, (root, signal) => {
    const again = async () => { if (document.hidden || signal.aborted) return; try { const next = await read(); if (signal.aborted) return; if (!next) { clearInterval(timer); root.querySelectorAll('form, .menu-list').forEach((e) => e.remove()); root.querySelector('[data-live]').innerHTML = String(gone()); return; } now = next; root.querySelector('[data-live]').innerHTML = String(live()); } catch (error) { console.warn(error); } };
    mountMine(root, again, signal);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (b) press(b, async () => { await sayNear(id, b.dataset.do); await again(); });
    }, { signal });
    const send = (form, work) => form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = form.querySelector('.btn-primary');
      if (b.disabled) return;
      b.disabled = true; form.querySelector('.error').textContent = '';
      try { await work(form); form.reset(); await again(); } catch (error) { form.querySelector('.error').textContent = error.message; if (error instanceof AuthRequiredError) openLogin(); } finally { b.disabled = false; }
    });
    const note = root.querySelector('[data-note]');
    const photos = note ? mountPhotos(note, [], { max: 1, maxSide: 1280, button: note.querySelector('[type=submit]') }) : [];
    send(note, async (form) => {
      const z = findZone(form.elements.zone.value); const body = form.elements.body.value.trim();
      if (!body && !photos.length) throw new Error(t('near.error.body'));
      if (z) await moveNear(id, { lat: z.at[0], lng: z.at[1] }); // làm trước: gửi lại lần nữa cũng không thành hai lời kể
      await tellStory({ id, body, photos, zone: z ? zoneName(z) : '' });
    });
    send(root.querySelector('[data-reply-form]'), async (form) => { const body = form.elements.body.value.trim(); if (!body) throw new Error(t('near.error.body')); await sayNear(id, 'reply', body); });
    root.querySelector('[data-report]')?.addEventListener('click', () => {
      const box = openSheet(t('near.report'), html`<p class="sheet-text">${t('near.reportText')}</p><div class="btn-col">${['scam', 'rude', 'home', 'other'].map((why) => html`<button class="btn btn-quiet btn-block" data-why="${why}">${t(`near.why.${why}`)}</button>`)}</div>`);
      box.querySelectorAll('[data-why]').forEach((b) => b.addEventListener('click', () => press(b, async () => { await reportNear(id, b.textContent.trim()); closeSheet(); toast(t('near.reported')); navigate('#/quanh-day'); })));
    });
    const timer = setInterval(again, EVERY);
    signal.addEventListener('abort', () => clearInterval(timer));
  });
}
