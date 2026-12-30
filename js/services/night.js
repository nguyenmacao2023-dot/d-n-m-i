// Lọc, sắp xếp và trạng thái giờ mở của "Macao về đêm". Địa điểm du lịch đã có ở places.js được dùng lại, không chép.
import { fold } from '../core/format.js';
import { dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { areaName } from '../core/config.js';
import { isOpen, closingAt } from '../core/hours.js';
import { macaoDay } from '../core/event-time.js';
import { NIGHT, SHARED, CLOSURES } from '../data/night-places.js';
import { PLACES } from '../data/places.js';
import { metres } from './bus.js';
import { directory, inDirectory, toNight } from './noi.js';
import { periodAt } from '../core/theme.js';

/** Nhóm → biểu tượng. 'su-kien' lấy từ lịch sự kiện, không nằm trong danh sách địa điểm. */
export const CATS = [['an', 'utensils'], ['vui', 'sparkles'], ['bar', 'martini'], ['club', 'music'], ['du-lich', 'camera'], ['gia-dinh', 'users'], ['su-kien', 'ticket']];
export const CAT_IDS = CATS.map(([id]) => id);
export const catIcon = (id) => CATS.find(([c]) => c === id)?.[1] ?? 'map-pin';
/** Giờ, giá đọc từ nguồn quá chừng này ngày thì không còn dùng để nói đang mở hay đóng. */
export const HOURS_TTL = 30;

const DAY = 86400000;
const pick = ([vi, zh, en]) => (lang === 'zh-CN' ? zh : lang === 'en' ? en : vi);

const venue = (v) => ({
  ...v, shared: false, status: 'ref', title: lang === 'zh-CN' && v.zh ? v.zh : v.name, sub: lang === 'zh-CN' && v.zh ? v.name : v.zh,
  text: pick(v.about), href: `#/macao-ve-dem/${v.id}`, photo: null,
});
const shared = (p) => ({
  id: p.id, shared: true, status: 'checked', cats: SHARED[p.id] ?? ['du-lich'], kind: 'tham-quan', title: p.name, sub: p.names.zh === p.name ? '' : p.names.zh, name: p.names.en, zh: p.names.zh,
  area: p.area, lat: p.lat, lng: p.lng, text: p.about, address: p.address ?? ['', ''], href: `#/dia-diem/${p.id}`, photo: p.photo?.small ?? null, hours: null, checked: p.checked,
});
/** Mỗi nơi đúng một bản ghi dù thuộc nhiều nhóm. */
export const allNight = () => [...NIGHT.map(venue), ...PLACES.map(shared), ...directory().map(toNight).filter(Boolean)];
export const findNight = (id) => { const v = NIGHT.find((x) => x.id === id); const listed = v ? null : inDirectory(id); return v ? venue(v) : listed && toNight(listed); };

export const closureOf = (id, now = Date.now()) => { const c = CLOSURES[id]; const today = macaoDay(now); return c && today <= c[1] ? { from: c[0], to: c[1], now: today >= c[0] } : null; };
/** 'closed' tạm đóng theo thông báo · 'open'/'shut' theo lịch công bố · 'stale' giờ quá cũ · 'unknown' không có giờ. Không bao giờ khẳng định đang mở thật. */
export function stateOf(v, now = Date.now()) {
  if (closureOf(v.id, now)?.now) return 'closed';
  if (!v.hours) return 'unknown';
  if (now - Date.parse(v.verified ?? v.checked) > HOURS_TTL * DAY) return 'stale';
  return isOpen(v.hours, new Date(now)) ? 'open' : 'shut';
}
export const closesAt = (v, now) => closingAt(v.hours, new Date(now));

/* Thứ tự mặc định theo buổi: sáng và chiều ưu tiên đi chơi, tối ưu tiên ăn và biểu diễn, khuya ưu tiên bar. */
const ORDER = { morning: ['an', 'du-lich', 'gia-dinh', 'vui', 'bar', 'club'], afternoon: ['du-lich', 'gia-dinh', 'an', 'vui', 'bar', 'club'], evening: ['an', 'vui', 'du-lich', 'bar', 'gia-dinh', 'club'], night: ['bar', 'club', 'an', 'vui', 'du-lich', 'gia-dinh'] };
/* Nơi đã có giờ mở và mô tả đứng trước, rồi tới nơi được giải thưởng, rồi tới phần còn lại của danh mục. */
const weight = (v) => (v.shared ? 2 : !v.listed ? 0 : v.award ? 1 : 3);
const rank = (v, order) => Math.min(...v.cats.map((c) => order.indexOf(c)));

export function filterNight(list, { nhom = '', q = '', khu = '', mo = false, khuya = false, xep = '' } = {}, from = null, now = Date.now()) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const out = list.filter((v) => (!nhom || v.cats.includes(nhom)) && (!khu || v.area === khu) && (!mo || stateOf(v, now) === 'open') && (!khuya || v.late || v.cats.includes('bar') || v.cats.includes('club'))
    && (!words.length || words.every((w) => fold([v.title, v.sub, v.name, v.zh, areaName(v.area), ...(v.address ?? [])].join(' ')).includes(w))));
  const byName = (a, b) => a.title.localeCompare(b.title, lang);
  if (xep === 'ten') return out.sort(byName);
  if (xep === 'gan' && from) return out.sort((a, b) => (a.lat ? metres(from, a) : Infinity) - (b.lat ? metres(from, b) : Infinity));
  const order = ORDER[periodAt(new Date(now))];
  const openness = { open: 0, unknown: 1, stale: 1, shut: 2, closed: 3 };
  if (xep === 'mo') return out.sort((a, b) => openness[stateOf(a, now)] - openness[stateOf(b, now)] || byName(a, b));
  const asked = fold(q).trim();
  const named = (v) => (asked && [v.title, v.sub].some((n) => n && fold(n).startsWith(asked)) ? 0 : 1); // gõ tên nơi nào thì nơi đó lên đầu
  return out.sort((a, b) => named(a) - named(b) || rank(a, order) - rank(b, order) || weight(a) - weight(b));
}
