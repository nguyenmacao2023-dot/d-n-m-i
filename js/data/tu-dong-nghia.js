// Từ điển đồng nghĩa 4 ngôn ngữ (Việt – Trung – Anh – Bồ) và sửa lỗi gõ nhẹ cho Macao.
// Quy tắc an toàn: chỉ gom các từ THẬT SỰ đồng nghĩa; không bao giờ gộp các từ có dấu khác nghĩa (ví dụ "phở" ≠ "phòng", "bàn" ≠ "bán").
import { fold } from '../core/format.js';

const norm = (s) => fold(String(s ?? '')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Tên gọi tương đương của 4 khu vực lớn ở Macao. */
export const AREA_ALIASES = {
  taipa: ['taipa', 'dang tu', 'đãng tử', '氹仔', 'tipa'],
  cotai: ['cotai', 'lo dang', 'lộ đãng', '路氹', 'lộ đầm', 'cotai strip'],
  coloane: ['coloane', 'lo hoan', 'lộ hoàn', '路環', 'hac sa'],
  peninsula: ['peninsula', 'ban dao', 'bán đảo', 'macau', 'ao men', '澳門', '澳门', '半島', '半岛'],
};

/** Tên gọi tương đương của các khu vực/điểm mốc quen thuộc trên bản đồ Macao. */
export const ZONE_SYNONYMS = [
  ['cho do', 'red market', 'mercado vermelho', '紅街市', '红街市'],
  ['ba den', '3 den', 'tam tran', 'rotunda de carlos da maia', 'three lamps', '三盞燈', '三盏灯'],
  ['quan ap', 'cua khau', 'border gate', 'portas do cerco', 'gongbei', '關閘', '关闸', '拱北'],
  ['huu han', 'iao hon', 'gia hon', '祐漢', '祐汉'],
  ['hac sa hoan', 'areia preta', '黑沙環', '黑沙环'],
  ['san ma lo', 'senado', 'senado square', 'leal senado', '新馬路', '新马路', '議事亭', '议事亭'],
  ['pho co taipa', 'quan da', 'rua do cunha', 'cunha', '官也街'],
];

/** Các cụm từ đồng nghĩa trên chợ (việc làm, nhà trọ, mua bán, dịch vụ). */
export const MARKET_SYNONYMS = [
  ['phuc vu', 'boi ban', 'waiter', 'waitress', 'server', '服務員', '服务员'],
  ['phu bep', 'dau bep', 'kitchen', 'chef', 'cook', '廚師', '厨师'],
  ['giup viec', 'tap vu', 'housekeeping', 'cleaner', '清潔', '清洁'],
  ['lam mong', 'nail', 'noi mi', 'manicure', '美甲'],
  ['thanh ly', 'pass', 'do cu', 'secondhand', 'second hand', '二手'],
  ['phong tro', 'nha tro', 'o ghep', 'share phong', 'room', 'rent', '租房'],
  ['dien thoai', 'iphone', 'smartphone', '手機', '手机'],
  ['may tinh', 'laptop', 'macbook', '電腦', '电脑'],
  ['gui do', 'gui hang', 'van chuyen', 'shipping', 'express'],
  ['gui tien', 'chuyen tien', 'remittance', '匯款', '汇款'],
  ['ve may bay', 've bay', 'flight', 'ticket', '機票', '机票'],
];

/** Danh mục gắn với các từ đồng nghĩa ngoại ngữ để tìm kiếm trên chợ hiểu cả tiếng Anh/Trung. */
export const SYNONYM_CATS = [
  [['waiter', 'waitress', 'server', 'kitchen', 'chef', 'cook', 'housekeeping', 'cleaner', '服務員', '服务员', '廚師', '厨师', '清潔', '清洁'], ['viec-lam']],
  [['nail', 'manicure', '美甲'], ['lam-dep']],
  [['room', 'rent', '租房'], ['tim-tro']],
  [['iphone', 'smartphone', 'laptop', 'macbook', '手機', '手机', '電腦', '电脑'], ['cong-nghe']],
  [['secondhand', '二手'], ['thanh-ly']],
  [['flight', '機票', '机票'], ['ve-may-bay']],
  [['remittance', '匯款', '汇款'], ['gui-tien']],
  [['shipping'], ['gui-do']],
];

const AREA_INDEX = Object.entries(AREA_ALIASES).map(([id, list]) => [id, list.map(norm)]);
const ALL_GROUPS = [
  ...AREA_INDEX.map(([, list]) => list),
  ...ZONE_SYNONYMS.map((list) => list.map(norm)),
  ...MARKET_SYNONYMS.map((list) => list.map(norm)),
];

/** Trả về mã khu vực lớn khớp với một từ hoặc cụm ngắn (ví dụ "đãng tử", "氹仔" -> ['taipa']). */
export function synonymAreaFor(word) {
  const n = norm(word);
  if (!n) return [];
  const hits = [];
  for (const [id, list] of AREA_INDEX) {
    if (list.some((a) => a === n || (n.length >= 4 && a.startsWith(n) && a.split(' ').length === 1))) hits.push(id);
  }
  return hits;
}

/** Danh mục gợi ý khi người dùng gõ từ khóa ngoại ngữ (ví dụ "waiter" -> ['viec-lam']). */
export function synonymCatsFor(word) {
  const n = norm(word);
  if (!n) return [];
  const out = new Set();
  for (const [words, cats] of SYNONYM_CATS) {
    if (words.map(norm).includes(n)) cats.forEach((c) => out.add(c));
  }
  return [...out];
}

/** Mở rộng một từ đơn sang các từ tương đương an toàn (không chứa dấu phẩy, không vượt quá max). */
export function expandQueryTerms(word, { max = 5, mode = 'all' } = {}) {
  const n = norm(word);
  if (!n) return [];
  const out = [n];
  const seen = new Set(out);
  const pools = mode === 'place' ? [...AREA_INDEX.map(([, l]) => l), ...ZONE_SYNONYMS.map((l) => l.map(norm))] : ALL_GROUPS;
  for (const group of pools) {
    if (!group.includes(n)) continue;
    for (const alt of group) {
      if (!alt || seen.has(alt) || /[,()]/.test(alt)) continue;
      if (mode !== 'phrase' && alt.includes(' ')) continue;
      seen.add(alt);
      out.push(alt);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** Mở rộng cả cụm từ (kể cả cụm nhiều từ như "red market" <-> "cho do" <-> "紅街市"). */
export function expandPhrase(phraseText) {
  const n = norm(phraseText);
  if (!n) return [];
  const out = [n];
  const seen = new Set(out);
  for (const group of ALL_GROUPS) {
    if (!group.some((g) => g === n || ` ${n} `.includes(` ${g} `))) continue;
    for (const matched of group) {
      if (matched === n) {
        for (const alt of group) {
          if (!seen.has(alt)) { seen.add(alt); out.push(alt); }
        }
      } else if (` ${n} `.includes(` ${matched} `)) {
        for (const alt of group) {
          const next = ` ${n} `.replace(` ${matched} `, ` ${alt} `).trim();
          if (!seen.has(next)) { seen.add(next); out.push(next); }
        }
      }
    }
  }
  return out;
}

/** Kiểm tra hai chuỗi có cách nhau đúng 1 thao tác Damerau-Levenshtein (thêm/xóa/thay/đổi chỗ kề nhau) hay không. Chỉ áp dụng cho chuỗi >= 5 ký tự. */
export function editDistance1(a, b) {
  const x = norm(a).replace(/\s+/g, '');
  const y = norm(b).replace(/\s+/g, '');
  if (!x || !y || x === y || Math.min(x.length, y.length) < 5) return false;
  if (Math.abs(x.length - y.length) > 1) return false;
  if (x.length === y.length) {
    const diffs = [];
    for (let i = 0; i < x.length; i += 1) {
      if (x[i] !== y[i]) diffs.push(i);
      if (diffs.length > 2) return false;
    }
    if (diffs.length === 1) return true;
    return diffs.length === 2 && diffs[1] === diffs[0] + 1 && x[diffs[0]] === y[diffs[1]] && x[diffs[1]] === y[diffs[0]];
  }
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) { i += 1; j += 1; }
    else {
      if (skipped) return false;
      skipped = true;
      j += 1;
    }
  }
  return true;
}

/** Đoán lại từ bị gõ sai khi từ dài >= 5 ký tự và khớp duy nhất 1 từ trong từ vựng. */
export function correctTypo(word, vocabulary = []) {
  const n = norm(word);
  if (n.length < 5 || n.includes(' ')) return word;
  const list = [...new Set(vocabulary.map(norm).filter(Boolean))];
  if (list.includes(n)) return word;
  const hits = list.filter((cand) => editDistance1(n, cand));
  return hits.length === 1 ? hits[0] : word;
}
