// Nút Dịch dưới tin nhắn. Bản dịch chỉ nằm trong bộ nhớ của trang đang mở, không ghi vào máy hay database.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { getUser, onSessionChange } from '../services/session.js';
import { serverOn, SOURCES, targetOf, hasWords, canTranslateHere, translateHere, closeModels, hasConsent, setConsent, translateOnServer } from '../services/translate.js';

/** Tên ngôn ngữ theo giao diện đang chọn. */
function nameOf(code) {
  const tag = code === 'zh' ? 'zh-Hans' : code;
  try { return new Intl.DisplayNames([lang], { type: 'language' }).of(tag) ?? tag; } catch { return tag; }
}
export const canTranslate = (m) => !m.isMine && !m.call && hasWords(m.body);
/* Hai chỗ trống trong bong bóng: bản dịch nằm ngay dưới bản gốc, nút nằm cạnh giờ gửi. */
export const translationSlot = (m) => canTranslate(m) && html`<div class="bubble-tr" id="tr-${m.id}" data-tr-out hidden></div>`;
const VIET = /[ăâđêôơưàảãạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵá]/i;
/** Tin viết bằng đúng ngôn ngữ đang dùng: nút Dịch chỉ hiện khi chạm vào tin. */
const isSame = (text) => (lang === 'vi' ? VIET.test(text) : lang === 'zh-CN' && /\p{Script=Han}/u.test(text));
export const translateButton = (m) => canTranslate(m) && html`<button type="button" class="text-btn ${isSame(m.body) ? 'is-same' : ''}" data-tr="${m.id}" aria-expanded="false" aria-controls="tr-${m.id}">${t('chat.trDo')}</button>`;

const button = (name, label, attrs = '') => html`<button type="button" class="btn btn-small btn-quiet" data-tr-${name}${attrs && html`="${attrs}"`}>${label}</button>`;
const other = () => html`<button type="button" class="text-btn" data-tr-other>${t('chat.trChange')}</button>`;
const copyButton = (text) => html`<button type="button" class="btn btn-small btn-quiet" data-action="copy" data-text="${text}">${icon('copy')}${t('action.copy')}</button>`;
const PANEL = {
  work: (s) => (s.load === null ? html`<p class="tr-note">${t('chat.trWork')}</p>`
    : html`<p class="tr-note">${t('chat.trLoad')} <span aria-hidden="true" data-tr-n>${Math.round(s.load * 100)}%</span></p><progress max="1" value="${s.load}" aria-label="${t('chat.trLoad')}"></progress><div class="btn-row">${button('stop', t('chat.trStop'))}</div>`),
  done: (s) => html`<p class="tr-text" lang="${lang}">${s.text}</p><p class="tr-note">${t('chat.trMachine')}${s.from && ` · ${t('chat.trFrom', { from: nameOf(s.from) })}`}</p>
    ${s.isRemote ? button('revoke', t('chat.trRevoke')) : other()}`,
  same: (s) => html`<p class="tr-note">${t('chat.trSame', { name: nameOf(s.from) })}</p>${!s.isRemote && other()}`,
  pick: () => html`<p class="tr-note">${t('chat.trPick')}</p><div class="btn-row">${SOURCES.filter((code) => code !== targetOf(lang)).map((code) => button('from', nameOf(code), code))}</div>`,
  tap: (s) => html`<p class="tr-note">${t('chat.trTap', { from: nameOf(s.from) })}</p>${button('from', t('chat.trTapDo'), s.from)}`,
  pair: (s, text) => html`<p class="tr-note">${t('chat.trPair', { from: nameOf(s.from), to: nameOf(targetOf(lang)) })}</p><div class="btn-row">${copyButton(text)}${other()}</div>`,
  none: (s, text) => html`<p class="tr-note">${t('chat.trNone')}</p>${copyButton(text)}`,
  error: (s) => html`<p class="tr-note">${t(s.isBusy ? 'chat.trLimit' : 'chat.trError')}</p>${button('again', t('action.retry'))}`,
  ask: () => html`<p class="tr-note">${t('chat.trAsk')}</p>${button('agree', t('chat.trAgree'))}`, // chỉ khi serverOn()
};

let current = null; // mỗi lúc chỉ mở một cuộc trò chuyện
onSessionChange(() => current?.stop()); // đăng xuất hay đổi người: bỏ hết bản dịch ngay
/** textOf(mã tin) trả về chữ gốc; around(fn) giữ khung ở cuối khi chiều cao đổi. Trả về { fill, stop }. */
export function mountTranslate(list, { textOf, around }) {
  current?.stop();
  const items = new Map(); // mã tin -> { status, isOpen, from, text, load, job, at }
  let isStopped = false;
  const boxOf = (id) => list.querySelector(`[data-message="${CSS.escape(id)}"]`);

  /** Vẽ trạng thái của một tin vào bong bóng. Chỉ đụng hai chỗ của phần dịch, video và tin thoại cùng tin không bị ngắt. */
  function fill(el) {
    const id = el?.dataset.message;
    const main = el?.querySelector('[data-tr]');
    if (!main) return;
    const s = items.get(id);
    const out = el.querySelector('[data-tr-out]');
    const isOpen = Boolean(s?.isOpen);
    const hadFocus = out.contains(document.activeElement);
    out.hidden = !isOpen;
    out.innerHTML = isOpen ? String(PANEL[s.status](s, textOf(id))) : '';
    main.textContent = t(!s ? 'chat.trDo' : s.status === 'done' ? (isOpen ? 'chat.trHide' : 'chat.trShow') : s.status === 'work' ? 'chat.trDo' : 'action.close');
    main.setAttribute('aria-expanded', String(isOpen));
    main.setAttribute('aria-disabled', String(s?.status === 'work'));
    if (hadFocus) main.focus({ preventScroll: true }); // nút vừa bấm đã mất, đừng để tiêu điểm rơi về đầu trang
  }
  const show = (id) => { const el = boxOf(id); if (el) around(() => fill(el)); };
  const set = (id, state) => { if (state) items.set(id, { isOpen: true, ...state }); else items.delete(id); show(id); };

  async function run(id, from = null) {
    if (isStopped || items.get(id)?.status === 'work') return;
    const text = textOf(id);
    if (!text) return;
    const job = new AbortController();
    const mine = () => !isStopped && items.get(id)?.job === job;
    const onStep = (n) => {
      if (!mine()) return;
      const s = items.get(id);
      const wasLoading = s.load !== null;
      s.load = n < 1 ? n : null;
      const el = boxOf(id);
      const bar = el?.querySelector('[data-tr-out] progress');
      if (wasLoading && s.load !== null && bar) { bar.value = n; el.querySelector('[data-tr-n]').textContent = `${Math.round(n * 100)}%`; } else if (wasLoading || s.load !== null) show(id); // chỉ đổi con số, trình đọc màn hình không đọc lại từng phần trăm
    };
    set(id, { status: 'work', load: null, job, at: Date.now() });
    let next;
    try {
      next = canTranslateHere() ? await translateHere(text, targetOf(lang), { from, signal: job.signal, onStep }) : { status: 'none' };
      if (serverOn() && ['none', 'pair'].includes(next.status) && mine()) {
        const userId = getUser()?.id;
        next = hasConsent(userId) ? await translateOnServer(id, lang, { userId, signal: job.signal }) : { status: 'ask' };
      }
    } catch (error) {
      if (!job.signal.aborted) console.warn('Không dịch được', error.name); // không ghi nội dung tin
      next = job.signal.aborted ? null : { status: 'error', from, isBusy: error.status === 429 };
    }
    if (mine()) set(id, next);
  }

  function onClick(e) {
    const id = e.target.closest('[data-message]')?.dataset.message;
    const hit = (name) => e.target.closest(`[data-tr-${name}]`);
    if (!id) return;
    const s = items.get(id);
    if (e.target.closest('[data-tr]')) {
      if (!s) run(id);
      else if (s.status === 'done') { s.isOpen = !s.isOpen; show(id); } else if (s.status !== 'work') set(id, null);
    } else if (!s) return;
    else if (hit('from')) run(id, hit('from').dataset.trFrom);
    else if (hit('other')) set(id, { status: 'pick' });
    else if (hit('again')) run(id, s.from);
    else if (hit('stop')) { if (Date.now() - s.at > 600) { s.job.abort(); set(id, null); } } // bấm đúp nút Dịch thì lần hai có thể rơi trúng nút Hủy vừa hiện ra
    else if (hit('agree')) { setConsent(getUser()?.id ?? null); run(id); } else if (hit('revoke')) { setConsent(null); for (const [key, x] of [...items]) if (x.isRemote) set(key, null); }
  }
  list.addEventListener('click', onClick);

  function stop() {
    if (isStopped) return;
    isStopped = true;
    if (current === self) current = null;
    list.removeEventListener('click', onClick);
    for (const s of items.values()) s.job?.abort();
    items.clear();
    list.querySelectorAll('[data-message]').forEach(fill);
    closeModels();
  }
  const self = { fill, stop };
  current = self;
  return self;
}
