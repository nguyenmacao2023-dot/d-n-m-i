// Văn phòng (#/van-phong), cho quản trị viên: mỗi chú mèo giữ một việc của chợ. Có việc chờ thì mèo thức, hết việc thì ngủ; bấm vào bàn là tới đúng trang.
// Mọi số do hàm admin_office trả về (supabase/proposals/office.sql). Không đọc tin nhắn, không tự ẩn, xóa hay duyệt gì.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { getUser, loadProfile } from '../services/session.js';
import { readOffice, listingOk, askCat, setCat, writeNow, pressPosts, dropPress } from '../services/admin.js';
import { listHeld, reviewNear } from '../services/near.js';
import { timeAgo } from '../core/format.js';
import { canInvite, closePush } from '../services/push.js';
import { draw, live } from '../ui/cat.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, pushInvite } from '../ui/components.js';

const EVERY = 60000;
const PROPS = {
  glass: `<g transform="translate(252 226) rotate(-35)"><rect x="-8" y="38" width="16" height="62" rx="8" fill="#9a5b2c"/><circle r="40" fill="#cdeefc" fill-opacity=".75" stroke="#33525f" stroke-width="10"/><path d="M-20-10a24 24 0 0 1 18-14" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></g>`,
  coin: `<g transform="translate(258 250)"><g fill="#f3b53c" stroke="#a86d08" stroke-width="5"><ellipse cy="28" rx="44" ry="15"/><ellipse cy="12" rx="44" ry="15"/><ellipse cy="-4" rx="44" ry="15"/><circle cy="-46" r="32"/></g><path d="M0-62v32M-11-54h16a7 7 0 0 1 0 14h-10a7 7 0 0 0 0 14" fill="none" stroke="#a86d08" stroke-width="5"/></g>`,
  clip: `<g transform="translate(222 196) rotate(8)"><rect width="84" height="104" rx="8" fill="#9a5b2c"/><rect x="8" y="12" width="68" height="84" rx="3" fill="#fff"/><rect x="26" y="-7" width="32" height="16" rx="5" fill="#5c6b75"/><path d="M16 32l5 5 9-10M16 54l5 5 9-10" fill="none" stroke="#08704a" stroke-width="5"/><path d="M38 32h30M38 54h30M18 76h50" stroke="#9fb3aa" stroke-width="5"/></g>`,
  horn: `<g transform="translate(236 236) rotate(-14)"><path d="M0-14L62-44V44L0 14z" fill="#d9482b"/><ellipse cx="62" rx="13" ry="44" fill="#ff8a66"/><rect x="-26" y="-15" width="30" height="30" rx="8" fill="#fff" stroke="#d9482b" stroke-width="5"/><path d="M84-26l16-10M88 0h20M84 26l16 10" stroke="#f3a712" stroke-width="7" stroke-linecap="round"/></g>`,
  broom: `<g transform="translate(262 206) rotate(14)"><rect x="-6" y="-84" width="12" height="130" rx="6" fill="#9a5b2c"/><path d="M-22 42h44l14 58h-72z" fill="#f3b53c"/><rect x="-24" y="34" width="48" height="14" rx="5" fill="#d9482b"/><path d="M-12 56l-6 40M0 56v40M12 56l6 40" stroke="#c98a18" stroke-width="4"/></g>`,
  shield: `<g transform="translate(248 236)"><path d="M0-52L46-36V6C46 36 22 52 0 62C-22 52-46 36-46 6V-36Z" fill="#2268b8" stroke="#fff" stroke-width="7"/><path d="M-18 4l13 14 24-28" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  stamp: `<g transform="translate(212 208) rotate(5)"><rect width="98" height="92" rx="6" fill="#fff" stroke="#33525f" stroke-width="4"/><path d="M12 18h60M12 34h40" stroke="#8aa197" stroke-width="6"/><circle cx="62" cy="62" r="24" fill="none" stroke="#08704a" stroke-width="6"/><path d="M51 62l8 8 15-16" fill="none" stroke="#08704a" stroke-width="6"/></g>`,
  chat: `<g transform="translate(208 196)"><path d="M12 0h86a12 12 0 0 1 12 12v48a12 12 0 0 1-12 12H50l-22 22V72H12A12 12 0 0 1 0 60V12A12 12 0 0 1 12 0z" fill="#fff" stroke="#08704a" stroke-width="6"/><circle cx="30" cy="36" r="7" fill="#08704a"/><circle cx="55" cy="36" r="7" fill="#08704a"/><circle cx="80" cy="36" r="7" fill="#08704a"/></g>`,
  chart: `<g transform="translate(212 204) rotate(5)"><rect width="98" height="94" rx="7" fill="#fff" stroke="#33525f" stroke-width="4"/><rect x="16" y="54" width="16" height="26" fill="#f3b53c"/><rect x="41" y="38" width="16" height="42" fill="#08704a"/><rect x="66" y="18" width="16" height="62" fill="#d9482b"/></g>`,
  net: `<g transform="translate(262 214) rotate(24)"><rect x="-6" y="-4" width="12" height="104" rx="6" fill="#9a5b2c"/><ellipse cy="-38" rx="42" ry="36" fill="#fff" fill-opacity=".8" stroke="#08704a" stroke-width="8"/><path d="M-24-62v48M0-72v68M24-62v48M-38-48h76M-38-26h76" stroke="#08704a" stroke-width="3"/></g>`,
  pin: `<g transform="rotate(-7 160 60)"><path d="M160-22L276 74Q160 112 44 74Z" fill="#f3d58c" stroke="#a8752a" stroke-width="6" stroke-linejoin="round"/><path d="M122 9Q160 20 198 9M88 38Q160 60 232 38M60 62Q160 92 260 62" fill="none" stroke="#c99a48" stroke-width="4"/></g><g transform="translate(196 206) rotate(7)"><path d="M0 8L34-4L68 8L104-4V84L68 96L34 84L0 96Z" fill="#fff" stroke="#33525f" stroke-width="5" stroke-linejoin="round"/><path d="M0 8L34-4V84L0 96Z" fill="#cfe8dc"/><path d="M34-4L68 8V96L34 84Z" fill="#f6dfc4"/><path d="M68 8L104-4V84L68 96Z" fill="#d8e4f5"/><path d="M52 74C34 50 32 42 32 34a20 20 0 0 1 40 0c0 8-2 16-20 40Z" fill="#d9482b" stroke="#fff" stroke-width="4"/><circle cx="52" cy="33" r="7" fill="#fff"/></g>`,
  camera: `<g transform="translate(204 208) rotate(-5)"><path d="M34 0h40l8 14h20a10 10 0 0 1 10 10v58a10 10 0 0 1-10 10H8A10 10 0 0 1-2 82V24A10 10 0 0 1 8 14h18z" fill="#2b3a42" stroke="#fff" stroke-width="5"/><circle cx="55" cy="52" r="26" fill="#cdeefc" stroke="#8aa197" stroke-width="7"/><circle cx="55" cy="52" r="12" fill="#1f4e79"/><circle cx="96" cy="30" r="6" fill="#f3b53c"/><path d="M46 42a12 12 0 0 1 10-5" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></g>`,
  lotus: `<g transform="translate(258 262)"><path d="M0 0C-16-24-14-52 0-70C14-52 16-24 0 0Z" fill="#f79ab8"/><path d="M0 0C-30-12-42-34-40-56C-20-52-4-28 0 0ZM0 0C30-12 42-34 40-56C20-52 4-28 0 0Z" fill="#ee6f98"/><path d="M0 0C-34 2-54-10-60-28C-36-34-14-20 0 0ZM0 0C34 2 54-10 60-28C36-34 14-20 0 0Z" fill="#d94f7d"/><ellipse cy="6" rx="58" ry="11" fill="#2f9e70"/></g>`,
};
const OWNER = `<svg viewBox="0 0 320 320"><ellipse cx="160" cy="304" rx="104" ry="12" fill="#0003"/><path d="M62 304c0-74 38-104 98-104s98 30 98 104z" fill="#08704a"/><path d="M160 200c30 0 54 6 70 20-10 40-20 60-20 84h48c0-74-38-104-98-104z" fill="#065a3b"/><rect x="138" y="172" width="44" height="44" rx="20" fill="#e0a57c"/><circle cx="160" cy="122" r="66" fill="#f3bf98"/><path d="M92 128c-8-62 30-88 70-88 44 0 74 30 66 88-10-8-16-22-20-38-30 14-66 14-92 2-6 14-14 28-24 36z" fill="#2b2320"/><circle cx="136" cy="128" r="7" fill="#2b2320"/><circle cx="184" cy="128" r="7" fill="#2b2320"/><circle cx="118" cy="146" r="10" fill="#ff8f8f" opacity=".5"/><circle cx="202" cy="146" r="10" fill="#ff8f8f" opacity=".5"/><path d="M142 152q18 20 36 0" fill="none" stroke="#7a3f2c" stroke-width="6" stroke-linecap="round"/><g transform="translate(196 208) rotate(10)"><rect width="50" height="84" rx="9" fill="#1b2b33"/><rect x="5" y="8" width="40" height="66" rx="3" fill="#dff5ea"/><path d="M12 20h26M12 32h26M12 44h16" stroke="#08704a" stroke-width="5"/></g><circle cx="200" cy="266" r="17" fill="#f3bf98"/></svg>`;
const SHOP = `<svg viewBox="0 0 320 320"><path d="M40 130h240v168H40z" fill="#fff"/><path d="M24 70h272l14 60H10z" fill="#d9482b"/><path d="M78 70h54l-4 60H66zM188 70h54l12 60h-62z" fill="#fff"/><rect x="62" y="156" width="90" height="70" rx="6" fill="#bfe4f5"/><rect x="190" y="156" width="66" height="142" rx="6" fill="#08704a"/><circle cx="240" cy="230" r="6" fill="#f3c96b"/></svg>`;

/* [mã, đồ cầm tay, màu tường, địa chỉ]. Bấm vào mèo mở bảng: số liệu, nút tới trang, ô hỏi mèo. Riêng quầy chợ đi thẳng. */
const DESKS = [
  ...(hasFeature('phongVien') ? [['sen', 'lotus', '#fde0ea'], ['press', 'camera', '#e4def8', '#/kham-pha?tab=cong-dong'], ['land', 'pin', '#dff3e9', '#/quan-tri?tab=dia-diem']] : []),
  ['gate', 'stamp', '#fbe6cf', '#/duyet-tin'], ['guard', 'shield', '#d8ebfb'], ['host', 'chat', '#dff3e9', '#/quan-tri?tab=don-xin'],
  ['tidy', 'broom', '#fdf0cf', '#/kham-pha?tab=mua-ban'], ['notes', 'chart', '#fde0d6'], ['watch', 'glass', '#d8ebfb'],
  ['money', 'coin', '#fdf0cf'], ['hunt', 'net', '#dff3e9', '#/nhap-tin'], ['invite', 'horn', '#fbe6cf', '#/moi-ban-be'],
  ['boss', 'clip', '#d8ebfb', 'https://claude.ai/code'], ['shop', '', '#dff3e9', '#/kham-pha?tab=mua-ban'],
];
const FIXED = ['hunt', 'invite', 'boss']; // bàn để bạn giao việc, không có số
const clock = (at) => new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Macau' });
const megabytes = (bytes) => (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0);
const isDown = (n) => n.web?.ok === false;

/** Bé đang được cho nghỉ. Database chưa có công tắc (doi_meo.sql) thì mọi bé đều đang làm. */
const isOff = (id, n) => n?.cats?.[id]?.on === false;
function lineOf(id, n) {
  if (isOff(id, n)) return t('office.resting');
  if (FIXED.includes(id)) return t(`office.${id}.do`);
  if (!n) return t('office.unread');
  if (id === 'notes') return t('office.notes.n', { posts: n.posts, people: n.people });
  if (id === 'guard') return n.suspects ? t('office.guard.odd', { n: n.suspects }) : n.reports ? t('office.guard.n', { n: n.reports }) : t('office.guard.none');
  if (id === 'watch') return t(!n.web ? 'office.watch.new' : isDown(n) ? 'office.watch.down' : n.jobs ? 'office.watch.jobs' : 'office.watch.none');
  if (id === 'money') return t('office.money.n', { n: n.sen + n.help + n.brain });
  return n[id] ? t(`office.${id}.n`, { n: n[id] }) : t(`office.${id}.none`);
}
const isBusy = (id, n) => Boolean(n) && !isOff(id, n) && ({ notes: n.posts + n.people, guard: n.suspects + n.reports, watch: isDown(n) || n.jobs, money: n.sen + n.help + n.brain }[id] ?? n[id]) > 0;
const rows = (list) => html`<dl class="office-facts">${list.map(([name, value]) => html`<div><dt>${name}</dt><dd>${value}</dd></div>`)}</dl>`;

/** Công tắc của một bé. Máy chủ giữ công tắc: tắt là bé thôi làm thật, không chỉ ẩn nút. */
const switchRow = (id, on, name, text) => html`<button class="office-turn" type="button" role="switch" aria-checked="${String(on)}" data-turn="${id}"><span><b>${name}</b><small>${text}</small></span><em></em></button>`;
const heldCard = (x) => html`<div class="office-odd" data-held-id="${x.id}"><b>${x.display_name}</b><span>${x.body}</span>${x.notes.map((s) => html`<span>${s}</span>`)}<small>${t(`office.held.${x.held}`)}${x.reasons && ` ${x.reasons}`}</small><div class="btn-row"><button class="btn btn-small btn-quiet" type="button" data-near-ok="1">${t('office.held.fine')}</button><button class="btn btn-small btn-danger" type="button" data-near-ok="">${t('office.held.drop')}</button></div></div>`;
const pressCard = (p) => html`<div class="office-odd" data-press-id="${p.id}"><span class="office-press-text">${p.text.replace(/\n→ #.*$/, '')}</span><small>${timeAgo(p.created_at)} · ♥ ${p.like_count} · ${t('office.press.talks', { n: p.comment_count })}</small><div class="btn-row"><a class="btn btn-small btn-quiet" href="#/bai/${p.id}">${t('admin.view')}</a><button class="btn btn-small btn-danger" type="button" data-press-drop>${t('action.delete')}</button></div></div>`;
/** Phần riêng của từng bàn. */
const SHEETS = {
  guard: (n) => html`${n.odd.length ? html`<p>${t('office.guard.note')}</p>${n.odd.map((o) => html`<div class="office-odd"><a href="#/tin/${o.id}"><b>${o.title}</b></a><span>${o.why === 'ai' ? o.note : t(`office.why.${o.why}`)}</span>${o.why !== 'ai' && o.note && html`<span>${o.note}</span>`}<div class="btn-row"><button class="btn btn-small btn-quiet" type="button" data-fine="${o.id}" data-mark="${o.mark}">${t('office.fine')}</button><a class="btn btn-small btn-primary" href="#/tin/${o.id}">${t('admin.view')}</a></div></div>`)}` : html`<p>${t('office.guard.clean')}</p>`}
    <a class="btn btn-quiet btn-block" href="#/quan-tri">${t('admin.reports')}${n.reports > 0 && html` <b class="badge">${n.reports}</b>`}</a>`,
  // Công tắc Sen trả lời Messenger của trang Facebook: chỉ hiện khi database đã có bàn "messenger" (supabase/proposals/sen_messenger.sql), mặc định tắt.
  sen: (n) => html`${rows([[t('office.f.sen'), n.sen], [t('office.f.help'), n.help]])}${n.cats?.messenger && switchRow('messenger', n.cats.messenger.on, t('office.messenger'), t('office.messenger.note'))}`,
  press: (n) => html`${rows([[t('office.press.today'), n.press], [t('office.press.last'), n.press_at ? clock(n.press_at) : t('office.press.never')]])}
    <fieldset class="office-every"><legend>${t('office.press.every')}</legend><div class="chips chips-wrap">${[30, 60, 120, 240].map((m) => html`<button class="chip" type="button" data-every="${m}" aria-pressed="${String(n.cats?.press.every === m)}">${m < 60 ? t('office.press.min', { n: m }) : t('office.press.hour', { n: m / 60 })}</button>`)}</div></fieldset>
    <p class="muted small">${t('office.press.note')}</p><button class="btn btn-primary btn-block" type="button" data-write>${t('office.press.now')}</button><button class="btn btn-quiet btn-block" type="button" data-posts>${t('office.press.list')}</button><div data-press-list></div>`,
  land: (n) => html`${rows([[t('office.land.spots'), n.spots ?? 0], [t('office.land.tips'), n.tips ?? 0], [t('office.land.old'), n.old ?? 0], ...(n.near === undefined ? [] : [[t('office.land.near'), n.near], [t('office.land.held'), n.held]])])}
    ${n.held > 0 && html`<button class="btn btn-primary btn-block" type="button" data-held>${t('office.land.seeHeld', { n: n.held })}</button><div data-held-list></div>`}
    ${n.cats?.near && switchRow('near', n.cats.near.on, t('office.near'), t('office.near.note'))}<p class="muted small">${t('office.land.note')}</p>`,
  notes: (n) => html`${n.note && html`<p class="office-say">${n.note}</p>`}${rows([[t('office.f.posts'), n.posts], [t('office.f.people'), n.people], [t('office.f.wait'), n.wait], [t('office.f.shop'), n.shop]])}<p class="muted small">${t('office.notes.note')}</p><a class="btn btn-quiet btn-block" href="#/quan-tri?tab=thanh-vien">${t('admin.members')}</a>`,
  watch: (n) => html`${rows([[t('office.f.web'), n.web ? `${t(isDown(n) ? 'office.bad' : 'office.good')} (${clock(n.web.at)})` : t('office.watch.new')], [t('office.f.missed'), n.missed], [t('office.f.jobs'), n.jobs]])}<p class="muted small">${t('office.watch.note')}</p>`,
  money: (n) => html`${rows([[t('office.f.sen'), n.sen], [t('office.f.help'), n.help], [t('office.f.brain'), n.brain], [t('office.f.db'), `${megabytes(n.db)} MB`], [t('office.f.files'), `${megabytes(n.files)} MB`]])}<p class="muted small">${t('office.money.note')}</p>`,
};

/** Ô hỏi mèo: hai câu gợi ý, gõ câu riêng, chép câu trả lời. Chuyện chỉ nhớ khi trang đang mở. */
const askBox = (id) => html`<section class="office-ask"><h3>${t('office.ask.title')}</h3><div class="office-talk" role="log" aria-live="polite"></div>
  <div class="office-hints">${[1, 2].map((k) => html`<button class="btn btn-small btn-quiet" type="button" data-hint>${t(`office.${id}.ask${k}`)}</button>`)}</div>
  <form class="form" data-ask><label class="field"><span class="sr-only">${t('office.ask.label')}</span><textarea name="question" rows="2" maxlength="2000" placeholder="${t('office.ask.label')}"></textarea></label><button class="btn btn-primary btn-block">${t('office.ask.send')}</button></form><p class="muted small">${t('office.ask.note')}</p></section>`;
function mountAsk(sheet, id, past) {
  const log = sheet.querySelector('.office-talk');
  const form = sheet.querySelector('[data-ask]');
  const bubble = (m) => html`<div class="office-bubble ${m.role === 'user' ? 'is-me' : ''}"><p>${m.content}</p>${m.role === 'assistant' && html`<button class="btn btn-small btn-quiet" type="button" data-copy>${t('office.ask.copy')}</button>`}</div>`;
  const paint = (more = '') => { log.innerHTML = String(html`${past.map(bubble)}${more}`); log.lastElementChild?.scrollIntoView({ block: 'nearest' }); };
  let busy = false;
  const ask = async (question) => {
    if (busy || !question) return;
    busy = true;
    form.querySelector('.btn').disabled = true;
    paint(html`${bubble({ role: 'user', content: question })}<p class="muted">${t('office.ask.wait')}</p>`);
    try {
      const text = await askCat(id, question, past.slice(-6));
      past.push({ role: 'user', content: question }, { role: 'assistant', content: text });
      if (!form.isConnected) return;
      form.reset();
      paint();
    } catch (error) { if (form.isConnected) { form.elements.question.value = question; paint(html`<p class="error" role="alert">${error.message}</p>`); } } finally { busy = false; form.querySelector('.btn').disabled = false; }
  };
  paint();
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(form.elements.question.value.trim()); });
  sheet.querySelectorAll('[data-hint]').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
  log.addEventListener('click', async (e) => {
    const said = e.target.closest('[data-copy]')?.previousElementSibling.textContent;
    if (said) try { await navigator.clipboard.writeText(said); toast(t('office.ask.copied')); } catch { toast(t('office.ask.copyFailed'), 'error'); }
  });
}

export async function officePage() {
  const title = t('office.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}`, mount });
  if (!getUser()) return page(guestState(t('admin.only')));
  if (getUser().role !== 'admin' && !isDemo) await loadProfile();
  if (isDemo || getUser()?.role !== 'admin') return page(emptyState({ iconName: 'lock', title: t('admin.only'), text: t('admin.onlyText') }));
  ['office-day', 'office-down', 'office-guard', 'office-land'].forEach((tag) => closePush(tag));
  const read = () => readOffice().catch((error) => { console.warn(error); return null; });
  let [n, invite] = await Promise.all([read(), canInvite().catch(() => false)]);
  return page(html`${pushInvite(invite, t('office.pushTitle'))}<div class="office">
    <section class="office-owner"><span class="office-you" aria-hidden="true">${raw(OWNER)}</span><div role="status"><h2 data-sum></h2><p data-tip></p></div></section>
    <nav class="office-rooms" aria-label="${title}">${DESKS.map(([id, , wall, href]) => { const inside = html`<span class="office-art" aria-hidden="true"></span><b>${t(`office.${id}`)}</b><small></small>`; return id === 'shop' ? html`<a class="office-room" data-desk="${id}" href="${href}" style="--wall:${wall}">${inside}</a>` : html`<div class="office-cell"><button class="office-room" type="button" data-desk="${id}" style="--wall:${wall}">${inside}</button><button class="office-switch" type="button" role="switch" data-turn="${id}" aria-label="${t('office.turn', { name: t(`office.${id}`) })}" hidden><em></em></button></div>`; })}</nav>
    <p class="muted small" data-when></p></div>`, (root, signal) => {
    const awake = new Map();
    const talks = new Map(); // bàn -> chuyện đã nói
    const paint = () => {
      const lost = !n;
      const waiting = n?.wait ?? 0;
      root.querySelector('[data-sum]').textContent = waiting ? t('office.wait', { n: waiting }) : t(lost ? 'office.lost' : 'office.calm');
      root.querySelector('[data-tip]').textContent = t(waiting ? 'office.waitTip' : lost ? 'office.lostTip' : 'office.calmTip');
      root.querySelector('[data-when]').textContent = t('office.when', { time: clock(Date.now()) });
      DESKS.forEach(([id, prop]) => {
        const desk = root.querySelector(`[data-desk=${id}]`);
        const busy = isBusy(id, n);
        const off = isOff(id, n);
        const turn = root.querySelector(`.office-switch[data-turn=${id}]`);
        if (turn) { turn.hidden = !n?.cats?.[id]; turn.setAttribute('aria-checked', String(!off)); }
        desk.classList.toggle('is-off', off);
        desk.querySelector('small').textContent = lineOf(id, n);
        desk.classList.toggle('is-busy', busy);
        const look = off ? 'off' : busy;
        if (awake.get(id) === look) return;
        awake.set(id, look);
        const old = desk.querySelector('.office-art');
        const art = old.cloneNode(false); // ô mới: hình động cũ tự dừng khi ô cũ rời trang
        old.replaceWith(art);
        if (id === 'shop') { art.innerHTML = SHOP; return; }
        const cat = document.createElement('span');
        art.append(cat);
        if (!busy) { cat.innerHTML = draw(FIXED.includes(id) && !off ? 'idle' : 'sleep', 0.3, `vp-${id}`); } else live(cat, () => 'idle');
        if ((busy || FIXED.includes(id)) && !off) art.insertAdjacentHTML('beforeend', `<svg class="office-prop" viewBox="0 0 320 320">${PROPS[prop]}</svg>`);
      });
    };
    paint();
    let reading = false;
    const again = async () => {
      if (reading || document.hidden || signal.aborted) return;
      reading = true;
      try { n = await read(); if (!signal.aborted) paint(); } finally { reading = false; }
    };
    /* Bật, tắt: đổi ngay trên màn hình, máy chủ từ chối thì trả lại như cũ. */
    const turn = async (b) => {
      if (b.disabled) return;
      const id = b.dataset.turn;
      const on = b.getAttribute('aria-checked') !== 'true';
      b.disabled = true;
      try {
        await setCat(id, on);
        if (n?.cats?.[id]) n.cats[id].on = on;
        b.setAttribute('aria-checked', String(on));
        paint();
        toast(t(id === 'near' ? (on ? 'office.near.on' : 'office.near.off') : on ? 'office.turnedOn' : 'office.turnedOff', { name: t(`office.${id}`) }));
      } catch (error) { toast(error.message, 'error'); } finally { b.disabled = false; }
    };
    root.querySelector('.office-rooms').addEventListener('click', (e) => {
      const flip = e.target.closest('.office-switch');
      if (flip) { turn(flip); return; }
      const id = e.target.closest('button[data-desk]')?.dataset.desk;
      if (!id) return;
      if (!n) { toast(t('office.lostTip'), 'error'); again(); return; }
      const href = DESKS.find(([desk]) => desk === id)[3];
      const box = openSheet(t(`office.${id}`), html`${n.cats?.[id] && switchRow(id, !isOff(id, n), t('office.working'), t('office.workingNote'))}${SHEETS[id] ? SHEETS[id](n) : !FIXED.includes(id) && html`<p>${lineOf(id, n)}</p>`}${href && html`<a class="btn btn-quiet btn-block" href="${href}" ${href.startsWith('http') ? html`target="_blank" rel="noopener"` : ''}>${t(`office.${id}.open`)}</a>`}${askBox(id)}`);
      if (!talks.has(id)) talks.set(id, []);
      mountAsk(box, id, talks.get(id));
      const run = async (b, work) => { if (b.disabled) return; b.disabled = true; try { await work(); } catch (error) { toast(error.message, 'error'); } finally { b.disabled = false; } };
      box.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => turn(b)));
      box.querySelectorAll('[data-every]').forEach((b) => b.addEventListener('click', () => run(b, async () => { await setCat('press', null, Number(b.dataset.every)); n.cats.press.every = Number(b.dataset.every); box.querySelectorAll('[data-every]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); })));
      box.querySelector('[data-write]')?.addEventListener('click', (ev) => run(ev.currentTarget, async () => { await writeNow(); toast(t('office.press.wait')); }));
      box.querySelector('[data-posts]')?.addEventListener('click', (ev) => run(ev.currentTarget, async () => { const posts = await pressPosts(); box.querySelector('[data-press-list]').innerHTML = String(posts.length ? html`${posts.map(pressCard)}` : html`<p>${t('office.press.none')}</p>`); }));
      box.querySelector('[data-press-list]')?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-press-drop]'); if (b) run(b, async () => { const post = b.closest('[data-press-id]'); await dropPress(post.dataset.pressId); post.remove(); again(); }); });
      box.querySelector('[data-held]')?.addEventListener('click', (ev) => run(ev.currentTarget, async () => { const { held } = await listHeld(); box.querySelector('[data-held-list]').innerHTML = String(held.length ? html`${held.map(heldCard)}` : html`<p>${t('office.held.none')}</p>`); }));
      box.querySelector('[data-held-list]')?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-near-ok]'); if (b) run(b, async () => { const item = b.closest('[data-held-id]'); await reviewNear(item.dataset.heldId, Boolean(b.dataset.nearOk)); item.remove(); again(); }); });
      box.querySelectorAll('[data-fine]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try { await listingOk(b.dataset.fine, b.dataset.mark); closeSheet(); await again(); toast(t('office.fineDone')); } catch (error) { toast(error.message, 'error'); b.disabled = false; }
      }));
    });
    const timer = setInterval(again, EVERY);
    signal.addEventListener('abort', () => clearInterval(timer));
    document.addEventListener('visibilitychange', again, { signal });
  });
}
