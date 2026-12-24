// Đọc bộ lọc PostgREST cho máy chủ giả: column=toán tử.giá trị, or=(…), and=(…) lồng nhau, đường dẫn json -> và ->>.
// Theo đúng ngữ nghĩa SQL: so sánh với null cho kết quả "không biết" (null), không phải sai, nên not.eq cũng không khớp dòng trống.
// Cú pháp hoặc kiểu dữ liệu chưa hiểu thì ném Unsupported, không bao giờ đoán.
export class Unsupported extends Error {}

const not = (v) => (v === null ? null : !v);
const any = (list) => (list.includes(true) ? true : list.includes(null) ? null : false);
const all = (list) => (list.includes(false) ? false : list.includes(null) ? null : true);
const isObject = (v) => v !== null && typeof v === 'object';

/** jsonb @> jsonb: mọi phần của b nằm trong a. Mảng còn chứa được một giá trị đơn, chiều ngược lại thì không. */
export function contains(a, b, top = true) {
  if (Array.isArray(b)) return Array.isArray(a) && b.every((x) => a.some((y) => contains(y, x, false)));
  if (isObject(b)) return isObject(a) && !Array.isArray(a) && Object.entries(b).every(([k, v]) => Object.hasOwn(a, k) && contains(a[k], v, false));
  return top && Array.isArray(a) ? a.includes(b) : a === b;
}

/** Cột hoặc đường dẫn json -> { value, kind }. kind: text (->>), json (->), column. */
export function readColumn(row, column, has) {
  const m = /^(\w+)((?:->>?\w+)*)$/.exec(column);
  if (!m || !has(m[1])) throw new Unsupported(`cột ${column}`);
  const steps = [...m[2].matchAll(/->(>?)(\w+)/g)].map(([, text, key]) => ({ text: Boolean(text), key }));
  if (!steps.length) return { value: row[m[1]] ?? null, kind: 'column' };
  if (steps.slice(0, -1).some((s) => s.text)) throw new Unsupported(`đường dẫn ${column}: ->> chỉ được đứng cuối`);
  let v = row[m[1]];
  for (const { key } of steps) v = Array.isArray(v) ? (/^\d+$/.test(key) ? v[key] : undefined) : isObject(v) && Object.hasOwn(v, key) ? v[key] : undefined;
  if (!steps.at(-1).text) return { value: v, kind: 'json' }; // undefined: không có khóa (NULL của SQL); null: giá trị null của JSON
  return { value: v === undefined || v === null ? null : isObject(v) ? JSON.stringify(v) : String(v), kind: 'text' };
}

export const compare = (a, b) => (typeof a === 'number' ? a - Number(b) : /^\d{4}-\d\d-\d\dT/.test(a) ? Date.parse(a) - Date.parse(b) : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
const ORDER = { gt: (n) => n > 0, gte: (n) => n >= 0, lt: (n) => n < 0, lte: (n) => n <= 0 };

/** Danh sách trong ngoặc của in.(…): phần tử có thể nằm trong ngoặc kép, có \" và \\ bên trong. Trả về [danh sách, vị trí sau dấu ngoặc đóng]. */
function readList(text, from) {
  if (text[from] !== '(') throw new Unsupported(`in cần danh sách trong ngoặc: ${text}`);
  const out = [];
  let at = from + 1;
  if (text[at] === ')') return [out, at + 1];
  for (;;) {
    const [value, next] = readWord(text, at);
    out.push(value);
    if (text[next] === ')') return [out, next + 1];
    if (text[next] !== ',') throw new Unsupported(`danh sách chưa đóng ngoặc: ${text}`);
    at = next + 1;
  }
}
/** Một giá trị bên trong ngoặc: "có ngoặc kép" thì được chứa dấu phẩy và ngoặc, không thì dừng ở dấu phẩy hoặc ngoặc đóng. */
function readWord(text, from) {
  if (text[from] === '"') {
    const m = /"((?:[^"\\]|\\.)*)"(?=[,)])/sy;
    m.lastIndex = from;
    const found = m.exec(text);
    if (found) return [found[1].replace(/\\(.)/gs, '$1'), m.lastIndex];
  }
  let end = from;
  while (end < text.length && text[end] !== ',' && text[end] !== ')') end += 1;
  return [text.slice(from, end), end];
}

/** toán tử + giá trị -> hàm({ value, kind }) trả về true, false hoặc null. */
function operator(op, value, where) {
  const wrong = (why = '') => { throw new Unsupported(`bộ lọc ${where}${why && `: ${why}`}`); };
  const typed = ({ value: v, kind }, x) => { // so sánh phải đúng kiểu, như Postgres báo lỗi 22P02
    if (kind === 'json') wrong('-> trả về json, muốn so sánh chữ thì dùng ->>');
    if (typeof v === 'number' && (x.trim() === '' || !Number.isFinite(Number(x)))) wrong(`"${x}" không phải số`);
    if (isObject(v)) wrong('cột json không so sánh trực tiếp');
    return v;
  };
  const same = (cell, x) => { const v = typed(cell, x); return v === null ? null : typeof v === 'number' ? v === Number(x) : String(v) === x; };
  switch (op) {
    case 'eq': return (cell) => same(cell, value);
    case 'neq': return (cell) => not(same(cell, value));
    case 'gt': case 'gte': case 'lt': case 'lte': return (cell) => { const v = typed(cell, value); return v === null ? null : ORDER[op](compare(v, value)); };
    case 'in': return (cell) => (value.length ? any(value.map((x) => same(cell, x))) : false);
    case 'is':
      if (!['null', 'not_null', 'true', 'false'].includes(value)) wrong();
      return ({ value: v, kind }) => {
        const missing = kind === 'json' ? v === undefined : v === null;
        if (value === 'null') return missing;
        if (value === 'not_null') return !missing;
        if (!missing && typeof v !== 'boolean') wrong('chỉ cột đúng/sai mới dùng được');
        return !missing && v === (value === 'true');
      };
    case 'ilike':
      if (!/^\*[^*%_\\]*\*$/.test(value)) wrong();
      return ({ value: v, kind }) => { if (kind === 'json') wrong('ilike cần chữ, dùng ->>'); return v === null ? null : String(v).toLowerCase().includes(value.slice(1, -1).toLowerCase()); };
    case 'match': // chỉ hiểu đúng dạng ứng dụng dùng: trọn một từ, \mtừ\M
      if (!/^\\m[\p{L}\p{N}]+\\M$/u.test(value)) wrong();
      return ({ value: v, kind }) => { if (kind === 'json') wrong('match cần chữ, dùng ->>'); return v === null ? null : new RegExp(`(?<![\\p{L}\\p{N}_])${value.slice(2, -2)}(?![\\p{L}\\p{N}_])`, 'u').test(String(v)); };
    case 'cs': {
      let need;
      try { need = JSON.parse(value); } catch { wrong('giá trị không phải JSON'); }
      return ({ value: v, kind }) => { if (kind === 'text') wrong('cs cần json, dùng -> chứ không phải ->>'); if (v === undefined || (kind === 'column' && v === null)) return null; if (kind === 'column' && !isObject(v)) wrong('cột này không phải json'); return contains(v, need); };
    }
    default: return wrong();
  }
}

/** Bộ lọc ở mức ngoài cùng: column=text. Giá trị lấy nguyên văn, kể cả dấu ngoặc kép; chỉ in.(…) mới đọc danh sách. */
export function parseFilter(column, text) {
  const [, no, op, raw] = /^(not\.)?([a-z]+)\.(.*)$/s.exec(text) ?? [];
  if (!op) throw new Unsupported(`bộ lọc ${column}=${text}`);
  let value = raw;
  if (op === 'in') { const [list, end] = readList(raw, 0); if (end !== raw.length) throw new Unsupported(`bộ lọc ${column}=${text}`); value = list; }
  const check = operator(op, value, `${column}=${text}`);
  return (read) => { const r = check(read(column)); return no ? not(r) : r; };
}

/** or=(…) hoặc and=(…), lồng nhau tùy ý. kind: 'or', 'and', 'not.or', 'not.and'. Trả về hàm(read) -> true | false | null. */
export function parseLogic(kind, text) {
  const bad = (at) => { throw new Unsupported(`${kind}=${text} (từ vị trí ${at})`); };
  let at = 0;
  const take = (r) => { r.lastIndex = at; const m = r.exec(text); if (m) at = r.lastIndex; return m; };
  function group(name) {
    if (text[at] !== '(') bad(at);
    const parts = [];
    do { at += 1; parts.push(item()); } while (text[at] === ',');
    if (text[at] !== ')') bad(at);
    at += 1;
    const join = name.endsWith('or') ? any : all;
    return (read) => { const r = join(parts.map((p) => p(read))); return name.startsWith('not.') ? not(r) : r; };
  }
  function item() {
    const nested = take(/((?:not\.)?(?:and|or))(?=\()/y);
    if (nested) return group(nested[1]);
    const m = take(/(\w+(?:->>?\w+)*)\.(not\.)?([a-z]+)\./y) ?? bad(at);
    const [, column, no, op] = m;
    const [value, end] = (op === 'in' ? readList : readWord)(text, at);
    const check = operator(op, value, `${column}.${op}.${text.slice(at, end)}`);
    at = end;
    return (read) => { const r = check(read(column)); return no ? not(r) : r; };
  }
  const run = group(kind);
  if (at !== text.length) bad(at);
  return run;
}
