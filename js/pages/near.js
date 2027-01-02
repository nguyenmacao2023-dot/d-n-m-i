// Quanh đây: #/quanh-day (bản đồ bong bóng), #/quanh-day/viet (chia sẻ), #/quanh-day/:id (theo chân một người).
// Vị trí chỉ gửi khi người dùng bấm. Riêng "Đi theo mình" thì máy gửi tiếp trong lúc mở ứng dụng (services/near-live.js). Hết giờ hoặc bấm tắt thì máy chủ xóa.
import { t } from '../core/i18n.js';
import { html, star, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { navigate } from '../core/router.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { ZONES } from '../data/khu-vuc.js';
import { zoneName, findZone } from '../services/vn-map.js';
import { MOODS, moodIcon, HOURS, isAdult, setAdult, listNear, readStory, validateNear, putNear, tellStory, moveNear, sayNear, askNear, moreNear, reportNear } from '../services/near.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { pinBox, mountPin } from '../ui/pin-box.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { openLogin } from '../ui/auth.js';
import { topBar, avatar, photo, emptyState, guestState, errorState, notice } from '../ui/components.js';
import { mapTabs } from '../ui/map-tabs.js';
import { startLive, endLive, extendLive, quietLive, locate, isRough, myHome, setHome, isNearHome } from '../services/near-live.js';
import { initLiveBar } from '../ui/live-bar.js';
import { listFollowedPeople } from '../services/social.js';
import { listFriends } from '../services/friends.js';
import { zoneText, leftText, liveText, onMap, press, wayButton, goTo, openPerson, palsCard, pressPal, nearTips } from '../ui/near-who.js';

const EVERY = 30000;
const QUICK = 8000; // có người đang đi thì hỏi nhanh hơn để hình chạy theo
const isOn = () => hasFeature('quanhDay') && !isDemo;
const page = (content, mount, more = {}) => ({ title: t('near.title'), nav: 'living', body: html`${topBar({ title: t('near.title'), back: '#/ban-do' })}${content}`, mount, ...more });
const closed = () => page(emptyState({ iconName: 'map-pin', title: t('near.closed'), text: t('near.closedText') }));

const card = (n) => html`<a class="near-row ${n.held ? 'is-held' : ''}" href="#/quanh-day/${n.id}">${avatar(n.name, `near-face ${n.isLive ? 'is-live' : ''}`, n.avatar)}<span><b>${n.isMine ? t('near.you') : n.name} ${moodIcon(n.mood)}</b><span>${n.body}</span><small>${[liveText(n), zoneText(n), leftText(n.endsAt), n.joins > 0 && t('near.joins', { n: n.joins })].filter(Boolean).join(' · ')}</small></span>${icon('chevron-right')}</a>`;
const mineCard = (n) => html`<section class="card near-mine" data-mine><h3>${moodIcon(n.mood)} ${t('near.sharing')}</h3><p>${n.body}</p><small>${[liveText(n), zoneText(n), leftText(n.endsAt), t(n.isPick ? 'near.who.pick' : n.isFriends ? 'near.who.friends' : n.isAll ? 'near.who.all' : 'near.who.follow')].filter(Boolean).join(' · ')}</small>
  ${n.held && html`<p class="notice notice-warn">${icon('alert')}<span>${t('near.held')}</span></p>`}
  ${palsCard(n)}${n.isLive && html`<p class="muted small">📱 ${t('tips.appText')}</p>`}
  <div class="btn-row"><button class="btn btn-small btn-danger" data-off>${t('near.off')}</button><a class="btn btn-small btn-primary" href="#/quanh-day/${n.id}">${t('near.tell')}</a><button class="btn btn-small btn-quiet" data-more>${t('near.more')}</button></div></section>`;
function mountMine(root, again, signal) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-off], [data-more], [data-let], [data-deny]');
    if (!b || pressPal(b, again)) return;
    press(b, async () => {
      if ('off' in b.dataset) { await endLive(); toast(t('near.offDone')); } else { const end = await moreNear(); if (end) extendLive(end); toast(end ? t('near.moreDone', { left: leftText(end) }) : t('near.error.gone')); }
      again();
    });
  }, { signal });
}

/** Hỏi lại đều đặn tới khi rời trang. */
function repeat(work, isQuick, signal) {
  let timer;
  const next = () => { timer = setTimeout(async () => { await work(); if (!signal.aborted) next(); }, isQuick() ? QUICK : EVERY); };
  next();
  signal.addEventListener('abort', () => clearTimeout(timer));
  return () => clearTimeout(timer);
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
    <div data-list>${list()}</div>${notice(t('near.safety'))}${nearTips()}`, (root, signal) => {
    const box = root.querySelector('[data-map]');
    let view = null;
    let follow = null; // vẽ lại thẻ người đang mở
    let shownId = null;
    const paint = () => { root.querySelector('[data-list]').innerHTML = String(list()); view?.bubbles(data.items.map(onMap), tap); if (follow && !follow(data.items.find((n) => n.id === shownId))) follow = null; };
    const tap = (id) => { const n = data.items.find((x) => x.id === id); if (!n) return; if (n.isMine) { navigate(`#/quanh-day/${id}`); return; } shownId = id; follow = openPerson(n, again); };
    const again = async () => { if (document.hidden || signal.aborted) return; try { const old = data.items; data = await listNear(); if (signal.aborted) return; for (const n of data.items) if (n.isExact && !n.isMine && old.find((x) => x.id === n.id)?.asked === 'ask') toast(t('near.letIn', { name: n.name })); paint(); } catch (error) { console.warn(error); } };
    mountMine(root, again, signal);
    createMap(box, { onPick() {}, onZone(id) { const z = findZone(id); if (z) view?.look({ lat: z.at[0], lng: z.at[1] }, 16); }, room: () => ({ top: 0, bottom: 0, left: 0 }), onTiles: (ok) => { if (box.isConnected) root.querySelector('[data-bad]').hidden = ok; } }).then((made) => {
      if (!made || signal.aborted) return;
      view = made; box.querySelector('.vm-wait')?.remove(); view.show([]); paint();
      const seen = data.items.filter((n) => n.lat !== null);
      if (seen.length) view.gather(seen);
    }).catch((error) => { console.error(error); if (box.isConnected) root.querySelector('[data-bad]').hidden = false; });
    repeat(again, () => data.items.some((n) => n.isLive), signal);
    document.addEventListener('visibilitychange', again, { signal });
  });
}

const radios = (name, list, on) => html`<div class="pick-grid">${list.map(([id, label, note]) => html`<label><input type="radio" name="${name}" value="${id}" ${id === on ? 'checked' : ''}><span>${label}${note && html`<small>${note}</small>`}</span></label>`)}</div>`;
export async function nearNewPage() {
  if (!isOn()) return closed();
  if (!getUser()) return page(guestState(t('near.guest')));
  const friendsOn = hasFeature('banBe');
  const [followed, friendList] = await Promise.all([
    listFollowedPeople().catch((error) => { console.warn(error); return []; }),
    friendsOn ? listFriends().then((r) => r.friends, () => []) : [],
  ]);
  // Bạn bè đứng trước, rồi tới người theo dõi (không lặp lại người đã là bạn).
  const friendIds = new Set(friendList.map((f) => f.id));
  const people = [...friendList, ...followed.filter((p) => !friendIds.has(p.id))];
  const whoOptions = [
    ...(friendsOn ? [['friends', t('near.who.friends'), t('near.who.friendsNote')]] : []),
    ['follow', t('near.who.follow'), t('near.who.followNote')],
    ['all', t('near.who.all'), t('near.who.allNote')],
    ['pick', t('near.who.pick'), t('near.who.pickNote')],
  ];
  // Chỉ mặc định "Chỉ bạn bè" khi người dùng đã có bạn bè; người mới chưa có bạn giữ mặc định cũ để tương thích.
  const defaultWho = friendsOn && friendList.length > 0 ? 'friends' : 'follow';
  const group = (name, label, control, must = true) => html`<div class="field" data-field="${name}" role="group" aria-label="${label}"><span>${label}${must && star(t('form.required'))}</span>${control}<em class="error"></em></div>`;
  return page(html`<form class="form card" novalidate data-near-form>
      ${group('mood', t('near.mood'), radios('mood', MOODS.map(([id, face]) => [id, `${face} ${t(`near.mood.${id}`)}`])))}
      <label class="field" data-field="body"><span>${t('near.body')}${star(t('form.required'))}</span><textarea name="body" rows="2" maxlength="140" placeholder="${t('near.bodyHint')}"></textarea><em class="error"></em></label>
      ${group('pin', t('near.where'), html`${radios('where', [['near', t('near.where.near'), t('near.where.nearNote')], ['spot', t('near.where.spot'), t('near.where.spotNote')], ['live', `🏃 ${t('near.where.live')}`, t('near.where.liveNote')]], 'near')}<p class="near-hint" data-hint role="status"></p><div data-pin>${pinBox()}</div>`)}
      <div class="near-live-set" data-live hidden><div data-home></div>${navigator.wakeLock ? html`<label class="check"><input type="checkbox" name="awake"><span>${t('near.awake')}</span></label>` : ''}</div>
      <label class="field" data-field="spot" hidden><span>${t('near.spot')}${star(t('form.required'))}</span><input name="spot" maxlength="80" autocomplete="off" placeholder="${t('near.spotHint')}"><em class="error"></em></label>
      ${group('who', t('near.who'), radios('who', whoOptions, defaultWho), false)}
      <div class="near-pals" data-pals hidden>${people.length ? people.map((p) => html`<label class="check"><input type="checkbox" name="pals" value="${p.id}"><span>${avatar(p.displayName, '', p.avatar)}${p.displayName}${friendIds.has(p.id) && html` <small class="pill">${t('friends.isFriend')}</small>`}</span></label>`) : html`<p class="notice">${icon('info')}<span>${t('near.noPals')}</span></p>`}</div>
      <div data-open hidden><label class="check"><input type="checkbox" name="open"><span>${t('near.open')}</span></label><p class="notice notice-warn" data-open-warn hidden>${icon('alert')}<span>${t('near.openWarn')}</span></p></div>
      ${group('hours', t('near.hours'), radios('hours', HOURS.map((h) => [String(h), h < 1 ? t('near.half') : t('near.hour', { n: h })]), '1'), false)}
      <p class="notice notice-warn">${icon('alert')}<span>${t('near.warnHome')}</span></p>
      <div class="field" data-field="adult"><label class="check"><input type="checkbox" name="adult" ${isAdult() ? 'checked' : ''}><span>${t('near.adult')}</span></label><em class="error"></em></div>
      <em class="error" role="alert" data-problem></em><button class="btn btn-primary btn-block" type="submit">${t('near.send')}</button><p class="muted small" data-send-note>${t('near.sendNote')}</p></form>${nearTips(true)}`, (root) => {
    const form = root.querySelector('[data-near-form]');
    const button = form.querySelector('[type=submit]');
    const problem = form.querySelector('[data-problem]');
    const error = (name, text = '') => { const f = form.querySelector(`[data-field=${name}]`); f.querySelector('.error').textContent = text; setInvalid(f.querySelector('input, textarea'), Boolean(text)); };
    const pin = mountPin(form, { onPut: () => error('pin'), onError: (text) => error('pin', text), isNear: () => form.elements.where.value === 'near' });
    /* Chỉ hỏi phần hợp với lựa chọn, và nói ngay người khác sẽ thấy gì. */
    const paintForm = () => {
      const [where, who] = [form.elements.where.value, form.elements.who.value];
      const isLive = where === 'live';
      form.querySelector('[data-field=spot]').hidden = where !== 'spot';
      form.querySelector('[data-pin]').hidden = isLive;
      form.querySelector('[data-live]').hidden = !isLive;
      form.querySelector('[data-pals]').hidden = who !== 'pick';
      form.querySelector('[data-open]').hidden = !(isLive && who === 'all');
      form.querySelector('[data-open-warn]').hidden = !form.elements.open.checked;
      form.querySelector('[data-hint]').textContent = t(isLive ? `near.hint.live.${who}` : `near.hint.${where}`);
      form.querySelector('[data-send-note]').textContent = t(isLive ? 'near.sendNoteLive' : 'near.sendNote');
      button.textContent = t(isLive ? 'near.sendLive' : 'near.send');
    };
    const homeBox = form.querySelector('[data-home]');
    const paintHome = () => { homeBox.innerHTML = String(html`<button type="button" class="btn btn-quiet btn-block" data-home-set>🏡 ${t(myHome() ? 'near.homeDrop' : 'near.homeSet')}</button><p class="muted small">${t(myHome() ? 'near.homeOn' : 'near.homeNote')}</p>`); };
    homeBox.addEventListener('click', (e) => { const b = e.target.closest('[data-home-set]'); if (!b) return; press(b, async () => { if (myHome()) setHome(null); else { const at = await locate().catch(() => { throw new Error(t('near.error.gps')); }); if (isRough(at)) throw new Error(t('near.error.coarse')); setHome(at); } paintHome(); }); });
    paintForm(); paintHome();
    form.addEventListener('input', (e) => { const f = e.target.closest('[data-field]'); if (f) error(f.dataset.field); if (e.target.name === 'pals') error('who'); paintForm(); if (e.target.name === 'where') pin.repaint(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      let found = null;
      if (new FormData(form).get('where') === 'live') { button.disabled = true; button.textContent = t('near.finding'); found = await locate().catch(() => null); if (!form.isConnected) return; button.disabled = false; paintForm(); }
      // Đọc biểu mẫu SAU khi có vị trí: ai đổi "ai được thấy" trong lúc chờ thì theo lựa chọn mới.
      const data = new FormData(form);
      const input = { ...Object.fromEntries(data), at: pin.at(), pals: data.getAll('pals') };
      const isLive = input.where === 'live';
      const rough = isLive && isRough(found);
      if (isLive) input.at = rough ? null : found;
      const errors = validateNear(input);
      if (rough) errors.pin = t('near.error.coarse');
      problem.textContent = '';
      if (isLive && !errors.pin && isNearHome(input.at)) errors.pin = t('near.error.atHome');
      ['mood', 'body', 'pin', 'spot', 'who', 'adult'].forEach((name) => error(name, errors[name]));
      const first = [...form.querySelectorAll('[data-field]')].find((f) => errors[f.dataset.field]);
      if (first) { const to = first.querySelector('textarea, [name=spot], [name=mood], [name=adult], [name=who]') ?? (isLive ? first.querySelector('[name=where]:checked') : first.querySelector('[data-map]')); to.focus(); return; }
      button.disabled = true;
      try { const id = await putNear(input); setAdult(true); if (isLive) { startLive({ id, endsAt: new Date(Date.now() + Number(input.hours) * 3600000).toISOString(), at: input.at, isAwake: Boolean(input.awake) }); initLiveBar(); } toast(t(isLive ? 'near.sentLive' : 'near.sent')); navigate('#/quanh-day'); } catch (err) { problem.textContent = err.message; button.disabled = false; if (err instanceof AuthRequiredError) openLogin(); }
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
    return html`${n.isMine ? mineCard(n) : html`<section class="card near-who"><a class="near-person" href="#/nguoi-dung/${n.userId}">${avatar(n.name, '', n.avatar)}<span><b>${n.name}</b><small>${[liveText(n), zoneText(n), leftText(n.endsAt)].filter(Boolean).join(' · ')}</small></span></a><p class="near-say">${moodIcon(n.mood)} ${n.body}</p>${wayButton(n)}</section>`}
      <h2 class="near-h">${t('near.story')}</h2><ol class="near-steps"><li class="near-step"><time datetime="${n.createdAt}">${timeAgo(n.createdAt)}</time><p>${moodIcon(n.mood)} ${n.body}</p></li>${notes.map(step)}</ol>
      ${!n.isMine && html`<div class="btn-row near-acts"><button class="btn btn-primary" data-do="join" aria-pressed="${String(has('join'))}">🙋 ${t(has('join') ? 'near.joined' : 'near.join')}</button><button class="btn btn-quiet" data-do="like" aria-pressed="${String(has('like'))}">${icon('heart')}${n.likes || t('post.like')}</button><button class="btn btn-quiet" data-action="chat" data-user="${n.userId}">${icon('message-circle')}${t('near.chat')}</button></div>`}
      ${joins.length > 0 && html`<p class="near-joins">🙋 ${t('near.coming', { names: joins.map((x) => (x.isMine ? t('near.you') : x.name)).join(', ') })}</p>`}
      ${talks.length > 0 && html`<h2 class="near-h">${t('near.talk')}</h2><ul class="near-talks">${talks.map((x) => reply(x, n.userId))}</ul>`}`; };
  return page(html`<div data-live>${live()}</div>
    ${n0.isMine ? html`<form class="form card" data-note><h3>${t('near.next')}</h3><label class="field"><span class="sr-only">${t('near.next')}</span><textarea name="body" rows="2" maxlength="280" placeholder="${t('near.nextHint')}"></textarea></label>${photoPicker(t('near.photoAdd'))}
      <label class="field"><span>${t('near.move')}</span><select name="zone"><option value="">${t('near.stay')}</option>${ZONES.map((z) => html`<option value="${z.id}">${zoneName(z)}</option>`)}</select></label><em class="error" role="alert"></em><button class="btn btn-primary btn-block" type="submit">${t('near.nextGo')}</button></form>` : ''}
    <form class="form near-reply" data-reply-form><label class="field"><span class="sr-only">${t('near.reply')}</span><input name="body" maxlength="280" autocomplete="off" placeholder="${t('near.reply')}"></label><button class="btn btn-primary">${t('near.replyGo')}</button><em class="error" role="alert"></em></form>
    ${!n0.isMine && html`<nav class="card menu-list"><button data-report>${icon('flag')}<span>${t('near.report')}</span>${icon('chevron-right')}</button><button data-action="ask-block" data-id="${n0.userId}" data-name="${n0.name}">${icon('x')}<span>${t('block.name', { name: n0.name })}</span>${icon('chevron-right')}</button></nav>`}`, (root, signal) => {
    const again = async () => { if (document.hidden || signal.aborted) return; try { const next = await read(); if (signal.aborted) return; if (!next) { stop(); root.querySelectorAll('form, .menu-list').forEach((e) => e.remove()); root.querySelector('[data-live]').innerHTML = String(gone()); return; } now = next; root.querySelector('[data-live]').innerHTML = String(live()); } catch (error) { console.warn(error); } };
    mountMine(root, again, signal);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do], [data-way], [data-ask-way]');
      if (!b) return;
      if ('way' in b.dataset) goTo(now[0]);
      else if ('askWay' in b.dataset) press(b, async () => { await askNear(id); toast(t('near.askDone', { name: now[0].name })); await again(); });
      else press(b, async () => { await sayNear(id, b.dataset.do); await again(); });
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
      if (z && now[0].isLive) quietLive(); // tự chọn khu thì thôi gửi vị trí của máy
      if (z) await moveNear(id, { lat: z.at[0], lng: z.at[1] }); // làm trước: gửi lại lần nữa cũng không thành hai lời kể
      await tellStory({ id, body, photos, zone: z ? zoneName(z) : '' });
    });
    send(root.querySelector('[data-reply-form]'), async (form) => { const body = form.elements.body.value.trim(); if (!body) throw new Error(t('near.error.body')); await sayNear(id, 'reply', body); });
    root.querySelector('[data-report]')?.addEventListener('click', () => {
      const box = openSheet(t('near.report'), html`<p class="sheet-text">${t('near.reportText')}</p><div class="btn-col">${['scam', 'rude', 'home', 'other'].map((why) => html`<button class="btn btn-quiet btn-block" data-why="${why}">${t(`near.why.${why}`)}</button>`)}</div>`);
      box.querySelectorAll('[data-why]').forEach((b) => b.addEventListener('click', () => press(b, async () => { await reportNear(id, b.textContent.trim()); closeSheet(); toast(t('near.reported')); navigate('#/quanh-day'); })));
    });
    const stop = repeat(again, () => now[0].isLive, signal);
  });
}
