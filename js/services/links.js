// Gắn một mục trong chợ vào bình luận hoặc tin nhắn: mục đi kèm dưới dạng link của chính web, lúc hiện thì thành thẻ.
// Nhờ vậy dán link chia sẻ vào cũng ra thẻ, và database không phải giữ thêm cột nào. Link ngoài luôn chỉ là chữ.
import { HOSTS } from '../core/config.js';

export const KINDS = ['tin', 'cua-hang', 'bai', 'dia-diem', 'co-quan', 'su-kien', 'phap-luat', 'ban-do', 'xe-buyt/tuyen'];
const PATH = new RegExp(`^/(${KINDS.join('|')})/([A-Za-z0-9][A-Za-z0-9._:-]{0,79})/?$`);
const URLS = /https?:\/\/\S+/g;
const TAIL = /[.,;:!?)\]}'"”’»…]+$/; // dấu câu dính sau link không thuộc về link

function parse(token) {
  let url;
  try { url = new URL(token); } catch { return null; }
  if (!Object.hasOwn(HOSTS, url.hostname) || url.username || url.password) return null;
  // Database đếm số lần gắn theo đúng chữ trong bình luận (link_limit_hoa.sql), nên chỉ nhận link viết thẳng:
  // không mã hóa tên máy, không đổi gạch chéo, không đi vòng bằng "..". Viết hoa tên máy thì được.
  const [, host = '', rest = '/'] = /^https?:\/\/([^/?#\\]+)(\/.*)?$/i.exec(token) ?? [];
  const inHash = url.hash.startsWith('#/');
  if (host.toLowerCase().replace(/:\d+$/, '') !== url.hostname || (!inHash && !rest.startsWith(url.pathname))) return null;
  const path = inHash ? url.hash.slice(1).split('?')[0] : url.pathname;
  const m = PATH.exec(path);
  return m && { kind: m[1], id: m[2], hash: `#/${m[1]}/${m[2]}` };
}

/** Mục đầu tiên được gắn trong đoạn chữ, kèm phần chữ còn lại; không có thì null. */
export function findRef(text) {
  for (const found of String(text ?? '').matchAll(URLS)) {
    const token = found[0].replace(TAIL, '');
    const ref = parse(token);
    if (ref) return { ...ref, rest: `${text.slice(0, found.index).trimEnd()}${found.index ? ' ' : ''}${text.slice(found.index + token.length).trimStart()}`.trim() };
  }
  return null;
}

export const withRef = (text, url) => [text.trim(), url].filter(Boolean).join('\n');

/* Một dòng xem trước (hộp thư, câu trả lời dưới bài): đoạn đầu có thể đã cắt ngang link, nên chỉ xét tên máy và đầu đường dẫn. */
const OURS = new RegExp(`https?://(?:${Object.keys(HOSTS).map((h) => h.replace(/[.[\]]/g, '\\$&')).join('|')})(?::\\d+)?/(?:#/)?(?:${KINDS.join('|')})/\\S*`, 'g');
export const plainRef = (text, label) => { const s = String(text ?? ''); return s.search(OURS) < 0 ? s : s.replace(OURS, label).replace(/\s+/g, ' ').trim(); };

/** Cắt đoạn chữ thành các phần: chữ thường và link về chính web này (bấm được, mở ngay trong ứng dụng). Link ngoài vẫn chỉ là chữ. */
export function splitLinks(text) {
  const whole = String(text ?? ''), parts = [];
  let from = 0;
  for (const found of whole.matchAll(URLS)) {
    const token = found[0].replace(TAIL, '');
    let url;
    try { url = new URL(token); } catch { continue; }
    if (!Object.hasOwn(HOSTS, url.hostname) || url.username || url.password || url.port) continue;
    const hash = url.hash.startsWith('#/') ? url.hash : url.pathname === '/' && !url.search && !url.hash ? '#/' : '';
    if (!hash || /[<>"'`\s]/.test(hash)) continue;
    if (found.index > from) parts.push({ text: whole.slice(from, found.index) });
    parts.push({ hash });
    from = found.index + token.length;
  }
  if (from < whole.length) parts.push({ text: whole.slice(from) });
  return parts;
}
