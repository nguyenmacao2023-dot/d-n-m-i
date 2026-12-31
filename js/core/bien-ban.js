// Biên bản nhận phòng bằng ảnh (#/bien-ban-phong): dữ liệu một biên bản, giới hạn, so lúc nhận với lúc trả, nhãn song ngữ và cách xếp tờ ảnh xuất ra.
// Tệp này không đụng tới trình duyệt (không DOM, không IndexedDB) nên thử được bằng node: tests/bien-ban-phong.test.mjs.
// Ảnh nằm ở js/services/bien-ban.js (IndexedDB); ở đây biên bản chỉ giữ mã ảnh.
import { ITEMS, ITEMS_HANT, LABELS_HANT, CURRENCIES } from '../data/bien-ban.js';

/** records: số biên bản một máy giữ; items: số hạng mục một biên bản; bytes: tổng dung lượng ảnh của mọi biên bản trên máy; side: cạnh dài nhất của ảnh sau khi thu nhỏ. */
export const LIMITS = { records: 10, items: 24, bytes: 100 * 1024 * 1024, side: 1280, note: 120, name: 40, room: 60, person: 40 };
export const PHASES = ['in', 'out'];
/** Số hạng mục trên một tờ ảnh xuất ra: tờ nhận phòng xếp hai cột, tờ so sánh mỗi hạng mục một hàng hai ảnh. Sáu hàng một tờ để ảnh không quá dài với máy yếu. */
export const PER_PAGE = { in: 12, out: 6 };

/** Chữ người dùng gõ: bỏ ký tự điều khiển và ký tự đảo chiều chữ (có thể làm dòng chữ trên ảnh đọc ra nghĩa khác), gộp khoảng trắng, cắt theo số chữ. */
export const cleanText = (text, max) => [...String(text ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();

/** "2.800", "2,800", "2800", "2800,5" đều đọc được; chữ lạ hoặc số âm thì NaN; bỏ trống thì null. */
export function parseMoney(text) {
  const s = String(text ?? '').replace(/\s/g, '');
  if (!s) return null;
  const m = s.match(/^(\d{1,3}(?:[.,]\d{3})+|\d{1,12})(?:[.,](\d{1,2}))?$/);
  if (!m) return NaN;
  const n = Number(`${m[1].replace(/[.,]/g, '')}.${m[2] ?? '0'}`);
  return n > 0 && n <= 1e12 ? n : NaN;
}
export const validDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

const blank = () => ({ photo: null, at: null, bytes: 0, state: '', note: '' });
const cleanState = (s) => (s === 'ok' || s === 'issue' ? s : '');
const cleanPhase = (p) => ({ photo: typeof p?.photo === 'string' && p.photo ? p.photo : null, at: Number.isFinite(p?.at) ? p.at : null, bytes: Number.isFinite(p?.bytes) && p.bytes > 0 ? p.bytes : 0, state: cleanState(p?.state), note: cleanText(p?.note, LIMITS.note) });

/** Biên bản mới từ biểu mẫu. count: số biên bản máy đang giữ. Trả về { record } hoặc { error } với error là 'max', 'room', 'date', 'deposit'. */
export function newRecord(input, { id, now = Date.now(), count = 0 }) {
  if (count >= LIMITS.records) return { error: 'max' };
  const room = cleanText(input.room, LIMITS.room);
  if (!room) return { error: 'room' };
  if (!validDay(input.date)) return { error: 'date' };
  const deposit = parseMoney(input.deposit);
  if (Number.isNaN(deposit)) return { error: 'deposit' };
  return { record: { id, v: 1, room, date: input.date, landlord: cleanText(input.landlord, LIMITS.person), tenant: cleanText(input.tenant, LIMITS.person), deposit,
    currency: CURRENCIES.includes(input.currency) ? input.currency : CURRENCIES[0], outDate: '', createdAt: now, updatedAt: now,
    items: ITEMS.map((key) => ({ id: key, name: '', in: blank(), out: blank() })) } };
}

/** Đọc lại một biên bản từ máy: thiếu trường hay sai kiểu thì sửa cho lành, hỏng hẳn thì null. */
export function normalize(raw) {
  if (!raw || typeof raw.id !== 'string' || !raw.id || !Array.isArray(raw.items)) return null;
  const seen = new Set();
  const items = raw.items.filter((x) => x && typeof x.id === 'string' && x.id && !seen.has(x.id) && seen.add(x.id)).slice(0, LIMITS.items)
    .map((x) => ({ id: x.id, name: ITEMS.includes(x.id) ? '' : cleanText(x.name, LIMITS.name) || '?', in: cleanPhase(x.in), out: cleanPhase(x.out) }));
  const deposit = Number.isFinite(raw.deposit) && raw.deposit > 0 ? raw.deposit : null;
  return { id: raw.id, v: 1, room: cleanText(raw.room, LIMITS.room) || '?', date: validDay(raw.date) ? raw.date : '', landlord: cleanText(raw.landlord, LIMITS.person), tenant: cleanText(raw.tenant, LIMITS.person), deposit,
    currency: CURRENCIES.includes(raw.currency) ? raw.currency : CURRENCIES[0], outDate: validDay(raw.outDate) ? raw.outDate : '', createdAt: Number(raw.createdAt) || 0, updatedAt: Number(raw.updatedAt) || 0, items };
}

/** Thêm hạng mục riêng. Trả về { record } hoặc { error: 'items' | 'name' }. */
export function addItem(record, name, id) {
  if (record.items.length >= LIMITS.items) return { error: 'items' };
  const clean = cleanText(name, LIMITS.name);
  if (!clean) return { error: 'name' };
  return { record: { ...record, items: [...record.items, { id, name: clean, in: blank(), out: blank() }] } };
}
/** Xóa một hạng mục riêng (hạng mục gợi ý thì giữ: chưa chụp thì không in ra). Trả về biên bản mới và mã các ảnh phải xóa theo. */
export function removeItem(record, id) {
  const item = record.items.find((x) => x.id === id);
  if (!item || ITEMS.includes(id)) return { record, photos: [] };
  return { record: { ...record, items: record.items.filter((x) => x !== item) }, photos: PHASES.map((p) => item[p].photo).filter(Boolean) };
}
/** Đổi ảnh, tình trạng hay ghi chú của một hạng mục ở một đợt (in: nhận phòng, out: trả phòng). Có ảnh mà chưa chọn tình trạng thì ghi là tốt. */
export function setPhase(record, id, phase, patch) {
  if (!PHASES.includes(phase)) return record;
  return { ...record, items: record.items.map((x) => {
    if (x.id !== id) return x;
    const next = cleanPhase({ ...x[phase], ...patch });
    if (next.photo && !next.state) next.state = 'ok';
    if (!next.photo) { next.at = null; next.bytes = 0; }
    return { ...x, [phase]: next };
  }) };
}
export const photoIds = (record) => record.items.flatMap((x) => PHASES.map((p) => x[p].photo).filter(Boolean));
export const bytesOf = (record) => record.items.reduce((sum, x) => sum + x.in.bytes + x.out.bytes, 0);
export const progress = (record, phase) => ({ n: record.items.filter((x) => x[phase].photo).length, total: record.items.length });
/** Đã bắt đầu chụp trả phòng chưa. */
export const hasReturn = (record) => record.items.some((x) => x.out.photo);

/** So một hạng mục: 'empty' chưa có ảnh nào; 'missing' chưa chụp lúc trả; 'new' không có ảnh lúc nhận; 'same' như lúc nhận; 'worse' nay có vấn đề; 'better' lúc nhận có vấn đề, nay ghi tốt; 'issue' có vấn đề từ lúc nhận. */
export function compareItem(item) {
  const [a, b] = [item.in, item.out];
  if (!a.photo && !b.photo) return 'empty';
  if (!b.photo) return 'missing';
  if (!a.photo) return 'new';
  const [was, is] = [a.state === 'issue', b.state === 'issue'];
  return was ? (is ? 'issue' : 'better') : (is ? 'worse' : 'same');
}
/** So cả biên bản: từng hạng mục có ảnh, số hạng mục xấu đi và số hạng mục chưa chụp lúc trả. */
export function compare(record) {
  const rows = record.items.map((x) => ({ id: x.id, status: compareItem(x) })).filter((r) => r.status !== 'empty');
  return { rows, changed: rows.filter((r) => r.status === 'worse').length, missing: rows.filter((r) => r.status === 'missing').length };
}

/** Hạng mục được in ra: tờ nhận phòng chỉ in hạng mục có ảnh lúc nhận; tờ so sánh in hạng mục có ảnh ở một trong hai đợt. */
export const exportItems = (record, mode) => record.items.filter((x) => (mode === 'out' ? x.in.photo || x.out.photo : x.in.photo));
export function pagesOf(items, mode) {
  const out = [];
  for (let i = 0; i < items.length; i += PER_PAGE[mode]) out.push(items.slice(i, i + PER_PAGE[mode]));
  return out;
}

/** Ngày giờ đóng lên ảnh, luôn theo giờ Macao: 03/01/2027 14:20. */
export function stampTime(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Macau', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}
export const dayText = (day) => (validDay(day) ? day.split('-').reverse().join('/') : '');
export const moneyText = (record) => (record.deposit ? `${String(Math.trunc(record.deposit)).replace(/\B(?=(\d{3})+$)/g, '.')}${record.deposit % 1 ? `,${String(Math.round((record.deposit % 1) * 100)).padStart(2, '0')}` : ''} ${record.currency}` : '');

const fill = (text, params = {}) => text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '');
/** Ghép cặp chữ: tiếng của người lập · chữ phồn thể. Hai bên giống nhau hoặc thiếu một bên thì chỉ in một. */
export const pair = ([local, hant]) => (hant && hant !== local ? `${local} · ${hant}` : local || hant);
/** Nhãn cố định theo cặp [tiếng của người lập, chữ phồn thể]. Người lập dùng giao diện tiếng Trung thì chỉ in chữ phồn thể, không in hai lần chữ Trung. */
export const labelsFor = (lang, t) => (key, params) => (lang === 'zh-CN' ? [fill(LABELS_HANT[key], params), ''] : [t(`bb.x.${key}`, params), fill(LABELS_HANT[key], params)]);
/** Tên hạng mục theo cặp; hạng mục riêng là chữ người dùng gõ nên không có bản dịch. */
export const itemNamesFor = (lang, t) => (item) => (!ITEMS.includes(item.id) ? [item.name, ''] : lang === 'zh-CN' ? [ITEMS_HANT[item.id], ''] : [t(`bb.item.${item.id}`), ITEMS_HANT[item.id]]);

/** Ngắt dòng theo bề ngang. Từ dài hơn một dòng (chuỗi không dấu cách, chữ Trung) thì ngắt theo từng chữ. measure(chuỗi) trả bề ngang. */
export function wrapText(text, max, measure) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(' ').filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= max) { line = joined; continue; }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (line && measure(line + ch) > max) { lines.push(line); line = ch; } else line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export const SHEET = { W: 1080, M: 48, GAP: 24, PHOTO_H: 360 };
const INK = { dark: '#17233b', soft: '#5b6472', ok: '#0a6b43', bad: '#b3261e', warn: '#8a5a00', paper: '#f6f3ec', card: '#ffffff', box: '#e6e2d8', head: '#0a7a4b' };

/** Xếp một tờ ảnh xuất ra thành danh sách lệnh vẽ (nền, khung, chữ, ảnh), từ trên xuống. Trang gọi hàm này rồi vẽ bằng canvas; mọi chữ chỉ đi qua fillText.
    mode 'in': tờ nhận phòng, lưới hai cột. mode 'out': tờ so sánh, mỗi hạng mục một hàng: ảnh lúc nhận bên trái, lúc trả bên phải.
    label(khóa, tham số) và itemName(hạng mục) trả cặp [tiếng người lập, chữ phồn thể]; measure(chuỗi, độ đậm, cỡ) trả bề ngang. */
export function sheetLayout({ record, mode, items, page = 1, pages = 1, label, itemName, madeAt, measure }) {
  const { W, M, GAP, PHOTO_H } = SHEET;
  const ops = [];
  let y = 0;
  const text = (str, x, size, weight, color, max, gap = 1.32) => {
    for (const line of wrapText(str, max, (s) => measure(s, weight, size))) { ops.push({ k: 'text', text: line, x, y, size, weight, fill: color }); y += Math.round(size * gap); }
  };
  const paper = { k: 'rect', x: 0, y: 0, w: W, h: 0, fill: INK.paper };
  const head = { k: 'rect', x: 0, y: 0, w: W, h: 0, fill: INK.head };
  ops.push(paper, head);
  y = 44;
  const [title, titleHant] = label(mode === 'out' ? 'titleOut' : 'titleIn');
  text(title, M, 50, 700, '#ffffff', W - 2 * M, 1.25);
  if (titleHant) text(titleHant, M, 36, 500, '#e3f3ea', W - 2 * M);
  if (pages > 1) text(pair(label('page', { n: page, total: pages })), M, 26, 500, '#e3f3ea', W - 2 * M);
  y += 30;
  head.h = y;

  // Thẻ thông tin phòng: in ở mọi tờ, để tờ nào đứng riêng cũng biết của phòng nào.
  y += 28;
  const card = { k: 'rect', x: M, y, w: W - 2 * M, h: 0, r: 24, fill: INK.card };
  ops.push(card);
  y += 26;
  const rows = [['room', record.room], ['dateIn', dayText(record.date)], mode === 'out' && ['dateOut', dayText(record.outDate)], ['landlord', record.landlord], ['tenant', record.tenant], ['deposit', moneyText(record)]].filter((r) => r && r[1]);
  for (const [key, value] of rows) {
    text(pair(label(key)), M + 28, 24, 500, INK.soft, W - 2 * M - 56);
    text(value, M + 28, 34, 600, INK.dark, W - 2 * M - 56, 1.3);
    y += 12;
  }
  y += 12;
  card.h = y - card.y;
  y += 32;

  const cw = (W - 2 * M - GAP) / 2;
  const stateInk = { ok: INK.ok, issue: INK.bad };
  /** Một ô ảnh kèm tình trạng và ghi chú, bắt đầu ở (x, top). Trả về mép dưới. */
  const cell = (phase, x, top) => {
    y = top;
    if (phase.photo) ops.push({ k: 'photo', id: phase.photo, x, y, w: cw, h: PHOTO_H });
    else {
      ops.push({ k: 'rect', x, y, w: cw, h: PHOTO_H, r: 16, fill: INK.box });
      const words = pair(label('noPhoto'));
      ops.push({ k: 'text', text: words, x: x + Math.max(0, (cw - measure(words, 500, 24)) / 2), y: y + PHOTO_H / 2 - 14, size: 24, weight: 500, fill: INK.soft });
    }
    y += PHOTO_H + 12;
    if (phase.state) text(pair(label(phase.state)), x, 24, 600, stateInk[phase.state], cw);
    if (phase.note) text(`${pair(label('note'))}: ${phase.note}`, x, 24, 400, INK.dark, cw);
    return y;
  };
  if (mode === 'out') {
    const tag = { same: ['same', INK.ok], issue: ['same', INK.soft], worse: ['changed', INK.bad], better: ['changed', INK.warn] };
    for (const item of items) {
      text(pair(itemName(item)), M, 30, 700, INK.dark, W - 2 * M);
      const [key, color] = tag[compareItem(item)] ?? [];
      if (key) text(pair(label(key)), M, 24, 600, color, W - 2 * M);
      y += 6;
      const top = y;
      text(pair(label('in')), M, 24, 600, INK.soft, cw);
      y = top;
      text(pair(label('out')), M + cw + GAP, 24, 600, INK.soft, cw);
      const under = y + 4;
      y = Math.max(cell(item.in, M, under), cell(item.out, M + cw + GAP, under)) + 30;
    }
  } else {
    for (let i = 0; i < items.length; i += 2) {
      const top = y;
      const ends = items.slice(i, i + 2).map((item, col) => {
        const x = M + col * (cw + GAP);
        const bottom = cell({ ...item.in, state: '', note: '' }, x, top);
        y = bottom;
        text(pair(itemName(item)), x, 28, 700, INK.dark, cw);
        if (item.in.state) text(pair(label(item.in.state)), x, 24, 600, stateInk[item.in.state], cw);
        if (item.in.note) text(`${pair(label('note'))}: ${item.in.note}`, x, 24, 400, INK.dark, cw);
        return y;
      });
      y = Math.max(...ends) + 30;
    }
  }

  // Chân tờ: không phải hợp đồng, lời nhờ bên kia xác nhận, giờ trên ảnh nghĩa là gì, ai lập và lúc nào.
  ops.push({ k: 'rect', x: M, y, w: W - 2 * M, h: 2, fill: '#d9d4c7' });
  y += 24;
  const both = (key, size, weight, color, params) => { const [a, b] = label(key, params); text(a, M, size, weight, color, W - 2 * M); if (b) text(b, M, size, weight, color, W - 2 * M); y += 10; };
  both('disclaimer', 26, 600, INK.dark);
  both('confirm', 24, 400, INK.dark);
  both('stamp', 22, 400, INK.soft);
  both('made', 24, 600, INK.head, { time: stampTime(madeAt) });
  y += 30;
  paper.h = y;
  return { width: W, height: y, ops };
}
