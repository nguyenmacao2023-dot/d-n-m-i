// Nội dung công khai tự hiện bằng ngôn ngữ giao diện của người đọc, bên cạnh có nút xem bản gốc.
// Chỗ vẽ chỉ cần gắn data-dich="loại:mã:phần" lên phần tử chứa chữ của người dùng (xem autoText). Phần: title, text, lead (dòng đầu của bài), rest (phần sau dòng đầu).
// Thêm data-dich-nut vào phần tử nào muốn có nút "Xem bản gốc" ngay sau nó (thẻ tin trong danh sách không có nút: mở tin ra sẽ có).
import { t, lang } from '../core/i18n.js';
import { raw } from '../core/html.js';
import { autoOn, wantsTranslation, translationOf, known } from '../services/dich-cong.js';

const original = new Set(); // 'loại:mã' người đọc đã bấm xem bản gốc
const esc = (s) => String(s).replace(/[^\w:-]/g, '');

/** Thuộc tính gắn vào thẻ chứa chữ: dùng trong html`<p ${autoText('post', p.id, 'text', p.content, true)}>`. Không cần dịch thì trả về chuỗi rỗng. */
export function autoText(kind, id, part, text, button = false) {
  if (!autoOn() || !id || !wantsTranslation(text)) return '';
  return raw(`data-dich="${esc(kind)}:${esc(id)}:${esc(part)}"${button ? ' data-dich-nut' : ''}`);
}

const pick = (done, part) => {
  if (part === 'title') return done.title;
  if (part === 'lead') return done.text.split('\n')[0];
  if (part === 'rest') return done.text.split('\n').slice(1).join('\n').replace(/^\n+/, '');
  return done.text;
};
const itemOf = (el) => el.dataset.dich.split(':').slice(0, 2).join(':');

function show(el, done) {
  const [, , part] = el.dataset.dich.split(':');
  const text = pick(done, part);
  if (!text) return;
  if (el.dataset.goc === undefined) el.dataset.goc = el.textContent;
  const asOriginal = original.has(itemOf(el));
  el.textContent = asOriginal ? el.dataset.goc : text;
  el.dataset.ban = text;
  el.classList.toggle('da-dich', !asOriginal);
  if (asOriginal) el.removeAttribute('lang'); else el.lang = lang;
  if (el.hasAttribute('data-dich-nut') && !el.nextElementSibling?.matches?.('[data-dich-doi]')) {
    const note = document.createElement('p');
    note.className = 'dich-ghi';
    note.dataset.dichDoi = itemOf(el);
    el.after(note);
  }
  paintNotes(itemOf(el));
}
function paintNotes(item) {
  const asOriginal = original.has(item);
  for (const note of document.querySelectorAll(`[data-dich-doi="${item}"]`)) {
    note.replaceChildren();
    const said = document.createElement('span');
    said.textContent = asOriginal ? t('tr.auto.isOriginal') : t('tr.auto.note');
    const button = document.createElement('button');
    Object.assign(button, { type: 'button', className: 'text-btn', textContent: t(asOriginal ? 'tr.auto.translated' : 'tr.auto.original') });
    button.dataset.dichBam = item;
    button.setAttribute('aria-pressed', String(asOriginal));
    note.append(said, ' · ', button);
  }
}
function flip(item) {
  if (original.has(item)) original.delete(item); else original.add(item);
  for (const el of document.querySelectorAll(`[data-dich^="${item}:"]`)) {
    if (el.dataset.ban === undefined) continue;
    const asOriginal = original.has(item);
    el.textContent = asOriginal ? el.dataset.goc : el.dataset.ban;
    el.classList.toggle('da-dich', !asOriginal);
    if (asOriginal) el.removeAttribute('lang'); else el.lang = lang;
  }
  paintNotes(item);
}

async function fill(el) {
  if (el.dataset.ban !== undefined || !el.isConnected) return;
  const [kind, id] = el.dataset.dich.split(':');
  const done = await translationOf(kind, id);
  if (done && el.isConnected) show(el, done);
}

/** Gọi một lần lúc mở ứng dụng. Phần tử có data-dich hiện ra trên màn hình thì được dịch; đã có bản dịch trên máy thì đổi ngay, không chờ cuộn tới. */
export function mountAutoTranslate(root = document.body) {
  if (!autoOn() || !globalThis.IntersectionObserver) return;
  const seen = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); fill(e.target); } }, { rootMargin: '300px' });
  const take = (el) => {
    if (el.dataset.dichXem) return;
    el.dataset.dichXem = '1';
    const [kind, id] = el.dataset.dich.split(':');
    const had = known(kind, id);
    if (had) show(el, had); else if (had === undefined) seen.observe(el);
  };
  const scan = (node) => { if (node.nodeType !== 1) return; if (node.matches('[data-dich]')) take(node); node.querySelectorAll('[data-dich]').forEach(take); };
  new MutationObserver((list) => { for (const m of list) m.addedNodes.forEach(scan); }).observe(root, { childList: true, subtree: true });
  scan(root);
  root.addEventListener('click', (event) => { const button = event.target.closest?.('[data-dich-bam]'); if (button) { event.preventDefault(); event.stopPropagation(); flip(button.dataset.dichBam); } });
}
