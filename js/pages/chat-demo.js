// Tin nhắn và cuộc gọi MẪU cho chế độ Xem thử: chỉ nằm trong bộ nhớ, không gửi đi đâu, không xin micro. Trò chuyện thật ở pages/chat.js và ui/call.js.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar, avatar, photo, notFound } from '../ui/components.js';

const TALKS = [
  { id: 'mau-1', who: 'A', about: 'room', unread: 2, lines: [[true, 'hi'], [false, 'yes'], [false, 'photo'], [true, 'visit']] },
  { id: 'mau-2', who: 'B', about: 'food', unread: 1, lines: [[true, 'order'], [false, 'ready']] },
  { id: 'mau-3', who: 'C', about: 'job', unread: 0, lines: [[true, 'job'], [false, 'jobYes']] },
];
const sent = new Map(); // tin người xem gõ thử, mất khi tải lại trang
const name = (c) => t('demoChat.user', { n: c.who });
const linesOf = (c) => [...c.lines.map(([mine, key]) => ({ mine, text: key === 'photo' ? '' : t(`demoChat.${key}`), image: key === 'photo' ? 'assets/photos/phong-tro.jpg' : '' })), ...(sent.get(c.id) ?? [])];

export function demoInbox() {
  return html`<p class="notice">${icon('info')}<span>${t('demoChat.note')}</span></p>
    <div class="chat-rows">${TALKS.map((c) => html`<article class="chat-row ${c.unread ? 'is-unread' : ''}">${avatar(name(c))}
      <div><h3><a class="stretched" href="#/tro-chuyen/${c.id}">${name(c)}</a></h3><p class="chat-last">${linesOf(c).at(-1).text || t('chat.photo')}</p><p class="chat-about">${t(`demoChat.about.${c.about}`)}</p></div>${c.unread > 0 && html`<b class="badge" aria-label="${t('chat.unreadN', { n: c.unread })}">${c.unread}</b>`}</article>`)}</div>`;
}

const bubble = (m) => html`<li class="bubble ${m.mine ? 'is-mine' : ''}">${m.image ? html`<span class="bubble-photo">${photo(m.image, '')}</span>` : html`<p>${m.text}</p>`}</li>`;

export function demoThread(id) {
  const c = TALKS.find((x) => x.id === id);
  if (!c) return { title: t('account.messages'), nav: 'messages', body: html`${topBar({ title: t('account.messages'), back: '#/tai-khoan/tin-nhan' })}${notFound(t('chat.notFound'), t('chat.notFoundText'))}` };
  c.unread = 0;
  return {
    title: name(c), nav: 'messages', atEnd: true,
    body: html`<div class="thread"><header class="chat-head"><button class="chat-back" data-action="back" data-fallback="#/tai-khoan/tin-nhan" aria-label="${t('action.back')}">${icon('m-back')}</button><span class="chat-who">${avatar(name(c))}<span><h1>${name(c)}</h1></span></span><button class="icon-btn call-btn" data-demo-call aria-label="${t('call.start', { name: name(c) })}">${icon('m-phone')}</button></header>
      <p class="notice">${icon('info')}<span>${t('demoChat.note')}</span></p>
      <div role="log" aria-label="${t('account.messages')}"><ul class="chat-list">${linesOf(c).map(bubble)}</ul></div>
      <div class="comment-bar"><form data-demo-chat><div class="chat-write"><textarea name="body" rows="1" maxlength="500" placeholder="${t('chat.placeholder')}" aria-label="${t('chat.placeholder')}"></textarea><button class="send" aria-label="${t('chat.send')}">${icon('m-send')}</button></div></form></div></div>`,
    mount(root) {
      root.querySelector('[data-demo-chat]').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = e.target.elements.body.value.trim();
        if (!text) return;
        const line = { mine: true, text };
        sent.set(c.id, [...(sent.get(c.id) ?? []), line]);
        root.querySelector('.chat-list').insertAdjacentHTML('beforeend', String(bubble(line)));
        e.target.reset();
        window.scrollTo({ top: document.body.scrollHeight });
      });
      root.querySelector('[data-demo-call]').addEventListener('click', () => demoCall(name(c)));
      window.scrollTo({ top: document.body.scrollHeight });
    },
  };
}

// Màn hình gọi mẫu, cùng hình dáng với cuộc gọi thật (css/call.css).
function demoCall(who) {
  const box = document.createElement('dialog');
  box.className = 'call';
  box.setAttribute('aria-labelledby', 'demoCallName');
  const key = (act, label, name, cls = '') => html`<div class="call-key"><button type="button" class="${cls}" data-act="${act}" aria-label="${label}">${icon(name)}</button><span aria-hidden="true">${label}</span></div>`;
  box.innerHTML = String(html`<div class="call-inner"><div class="call-top"></div><div class="call-who"><span class="call-face">${avatar(who, 'is-large')}</span><h2 id="demoCallName">${who}</h2><p data-status role="status">${t('call.ringing')}</p><p class="call-tip">${t('demoChat.callNote')}</p></div>
    <div class="call-keys">${key('mute', t('call.mute'), 'm-micoff')}${key('speaker', t('call.speaker'), 'm-spk')}${key('end', t('call.end'), 'm-end', 'is-end')}</div></div>`);
  const close = () => { window.removeEventListener('hashchange', close); box.close(); box.remove(); };
  box.addEventListener('click', (e) => {
    const button = e.target.closest('[data-act]');
    if (!button) return;
    if (button.dataset.act === 'end') close(); else button.classList.toggle('is-on');
  });
  box.addEventListener('close', () => box.remove());
  window.addEventListener('hashchange', close);
  document.body.append(box);
  box.showModal();
}
