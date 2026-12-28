// Người đang chia sẻ ở Quanh đây: hình nhân vật trên bản đồ, thẻ khi bấm vào, xin tới, đồng ý, chỉ đường, và lời khuyên an toàn.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { timeAgo } from '../core/format.js';
import { icon } from './icons.js';
import { avatar } from './components.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { openDirections } from './directions.js';
import { openLogin } from './auth.js';
import { AuthRequiredError } from '../services/session.js';
import { zoneOf, zoneName, findZone } from '../services/vn-map.js';
import { moodIcon, listNear, readStory, sayNear, askNear, answerNear } from '../services/near.js';

const STILL = 150000; // hơn chừng này không có điểm mới: ứng dụng của họ đang đóng, hình đứng lại
export const zoneText = (n) => { const z = n.lat === null ? null : findZone(zoneOf(n)); return n.spot || (z ? zoneName(z) : ''); };
export const leftText = (endsAt) => { const m = Math.max(1, Math.ceil((Date.parse(endsAt) - Date.now()) / 60000)); return m >= 60 ? t('near.leftH', { h: Math.floor(m / 60), m: m % 60 }) : t('near.leftM', { m }); };
export const isStill = (n) => n.isLive && !n.isPaused && Date.now() - Date.parse(n.movedAt) > STILL;
/** Câu nói rõ hình đang chạy, đang đứng hay đang ẩn. Rỗng nếu không phải "Đi theo mình". */
export const liveText = (n) => (!n.isLive ? '' : n.isPaused ? t('near.paused') : isStill(n) ? t('near.still', { ago: timeAgo(n.movedAt) }) : t('near.moving'));
export const person = (n) => html`<span class="near-chat"><b>${n.isMine ? t('near.you') : n.name}</b> ${moodIcon(n.mood)} ${n.body}</span>${avatar(n.name, 'near-face', n.avatar)}`;
export const onMap = (n) => ({ ...n, isStill: isStill(n), content: person(n) });

export const sorry = (error) => { toast(error.message, 'error'); if (error instanceof AuthRequiredError) openLogin(); };
/** Chạy một nút: khóa nút trong lúc chờ, lỗi thì nói rồi mở lại. */
export const press = async (b, work) => { if (b.disabled) return; b.disabled = true; try { await work(); } catch (error) { sorry(error); } finally { b.disabled = false; } };

/* Nút tới chỗ người đó. "Đi theo mình" mà chưa được đồng ý thì phải xin; đã bị từ chối thì chỉ còn tới khu. */
export const wayButton = (n) => {
  if (n.lat === null) return html`<p class="notice">🏡 <span>${t('near.pausedNote')}</span></p>`;
  if (n.isExact || n.spot) return html`<button class="btn btn-primary btn-block" data-way>${icon('navigation')}${t('near.way', { name: n.spot || n.name })}</button>`;
  return html`${n.isLive && n.asked === '' && html`<button class="btn btn-primary btn-block" data-ask-way>🙋 ${t('near.ask', { name: n.name })}</button><p class="muted small">${t('near.askNote', { name: n.name })}</p>`}${n.isLive && n.asked === 'ask' && html`<p class="notice">⏳ <span>${t('near.asked', { name: n.name })}</span></p>`}
    <button class="btn btn-quiet btn-block" data-way>${icon('navigation')}${t('near.wayZone')}</button>`;
};
/** Mở chỉ đường. Người đang đi thì đường tự vẽ lại theo điểm mới nhất của họ. */
export const goTo = (n) => openDirections({ lat: n.lat, lng: n.lng, name: n.isExact || n.spot ? n.spot || n.name : t('near.zoneOf', { name: n.name }), ...(n.isExact && { face: String(avatar(n.name, 'near-face', n.avatar)) }) }, {
  note: t(n.isExact ? 'near.wayNote' : n.spot ? 'near.waySpotNote' : 'near.wayZoneNote', { name: n.name }),
  ...(n.isExact && { track: async () => { const now = (await listNear()).items.find((x) => x.id === n.id); return now?.isExact && now.lat !== null ? { lat: now.lat, lng: now.lng } : null; }, lost: t('near.wayLost', { name: n.name }) }),
});

const card = (n) => html`<div class="near-person">${avatar(n.name, `near-face ${n.isLive ? 'is-live' : ''}`, n.avatar)}<span><b>${n.name}</b><small>${[liveText(n), zoneText(n), leftText(n.endsAt)].filter(Boolean).join(' · ')}</small></span></div>
  <p class="near-say">${moodIcon(n.mood)} ${n.body}</p>${wayButton(n)}
  <div class="near-four"><a href="#/nguoi-dung/${n.userId}">${icon('user')}${t('near.profile')}</a><button data-action="follow-user" data-id="${n.userId}" aria-pressed="${String(n.follows)}">${icon(n.follows ? 'check' : 'user-plus')}<span>${t(n.follows ? 'follow.following' : 'follow.follow')}</span></button><button data-action="chat" data-user="${n.userId}">${icon('message-circle')}${t('near.chat')}</button><button data-come aria-pressed="false">🙋<span>${t('near.come')}</span></button></div>
  <a class="btn btn-quiet btn-block" href="#/quanh-day/${n.id}">${t('near.seeStory')}</a><p class="muted small">🛟 ${t('near.meetNote')}</p>`;
/** Thẻ một người, mở khi bấm vào hình. Trả về hàm vẽ lại khi có tin mới; hàm trả về false khi thẻ đã đóng. */
export function openPerson(n, again) {
  const sheet = openSheet(n.name, html`<div class="near-sheet" data-person>${card(n)}</div>`, 'is-near');
  const box = sheet.querySelector('[data-person]');
  let now = n;
  /* Bấm "lên đây" là bật hoặc tắt trên máy chủ, nên nút phải nói đúng tình trạng thật, kể cả khi mở lại thẻ. */
  const joined = async () => (await readStory(now.id)).some((x) => x.kind === 'join' && x.isMine);
  const mark = (on) => box.querySelector('[data-come]')?.setAttribute('aria-pressed', String(on));
  let touched = false;
  joined().then((on) => { if (!touched) mark(on); }).catch(() => {}); // không đọc được thì nút để như chưa bấm
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-way], [data-ask-way], [data-come]');
    if (!b) return;
    if ('way' in b.dataset) { goTo(now); return; }
    press(b, async () => {
      if ('come' in b.dataset) { touched = true; await sayNear(now.id, 'join'); const on = await joined(); mark(on); toast(t(on ? 'near.comeDone' : 'near.comeOff', { name: now.name })); } else { await askNear(now.id); toast(t('near.askDone', { name: now.name })); }
      await again();
    });
  });
  return (next) => {
    if (!box.isConnected || !sheet.open) return false;
    if (!next) { closeSheet(); toast(t('near.gone')); return false; }
    const come = box.querySelector('[data-come]').getAttribute('aria-pressed');
    now = next;
    const text = String(card(next));
    if (box.dataset.text !== text) { box.dataset.text = text; const held = box.contains(document.activeElement); box.innerHTML = text; if (held) box.querySelector('button, a').focus({ preventScroll: true }); }
    box.querySelector('[data-come]').setAttribute('aria-pressed', come);
    return true;
  };
}

/** Ai đang xin tới, ai đang thấy đúng điểm của mình. */
export const palsCard = (n) => { const [asks, seen] = [n.pals.filter((p) => p.state === 'ask'), n.pals.filter((p) => p.state === 'yes')];
  return html`${asks.length > 0 && html`<div class="near-asks"><h4>🙋 ${t('near.asksTitle')}</h4><p class="muted small">${t('near.asksNote')}</p><ul>${asks.map((p) => html`<li><a href="#/nguoi-dung/${p.id}">${avatar(p.name, '', p.avatar)}<b>${p.name}</b></a><button class="btn btn-small btn-primary" data-let="${p.id}">${t('near.yes')}</button><button class="btn btn-small btn-quiet" data-deny="${p.id}">${t('near.no')}</button></li>`)}</ul></div>`}
    ${n.isLive && html`<p class="near-seen">${n.isOpen ? html`<b>👀 ${t('near.openNow')}</b>` : seen.length ? html`👀 ${t('near.seenBy')} ${seen.map((p) => html`<button class="chip" data-deny="${p.id}" aria-label="${t('near.takeBack', { name: p.name })}">${p.name} ✕</button>`)}` : html`🔒 ${t('near.seenNone')}`}</p>`}`; };
/** Trả về true nếu nút này thuộc phần xin tới. */
export function pressPal(b, again) {
  const [id, isOk] = b.dataset.let ? [b.dataset.let, true] : [b.dataset.deny, false];
  if (!id) return false;
  press(b, async () => { await answerNear(id, isOk); toast(t(isOk ? 'near.yesDone' : 'near.noDone')); await again(); });
  return true;
}

const TIPS = [['📱', 'app'], ['👀', 'exact'], ['🙋', 'ask'], ['👥', 'meet'], ['🏡', 'home'], ['🔋', 'power'], ['🚨', 'danger']];
/** Lời khuyên của Thổ địa. */
export const nearTips = (isOpen = false) => html`<details class="card near-tips" ${isOpen ? 'open' : ''}><summary>🐱 ${t('tips.title')}${icon('chevron-down')}</summary><ul>${TIPS.map(([face, id]) => html`<li><i aria-hidden="true">${face}</i><span><b>${t(`tips.${id}`)}</b>${t(`tips.${id}Text`)}</span></li>`)}</ul></details>`;
