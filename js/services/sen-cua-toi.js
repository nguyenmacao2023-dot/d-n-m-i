// Sen trả lời về đồ của chính người hỏi: tin đã đăng, tin đã lưu, tìm kiếm đã lưu, cửa hàng, gợi ý nhận được, và điều họ dặn Sen nhớ.
// Mọi câu ở đây là `private`: đáp ngay trên máy, không gửi cho AI, không gửi đi tạo tiếng.
import { t } from '../core/i18n.js';
import { hasFeature, hasShops, areaName } from '../core/config.js';
import { formatDate, macaoToday } from '../core/format.js';
import { hideNumbers } from '../core/che-so.js';
import { isWanted } from '../data/categories.js';
import { upcomingReminders } from '../core/ban-do-ca-nhan.js';
import { recommendGroups } from '../core/nhom.js';
import { savedSearches, readSenNotes, addSenNote, clearSenNotes, MAX_SEN_NOTES } from '../core/mine.js';
import { getUser } from './session.js';
import { listMyListings, listFavorites, listMyStores } from './marketplace.js';

const DAY = 86400000;
const SOON = 7 * DAY;
const answer = (lines, cards) => ({ content: lines.filter(Boolean).join('\n'), topic: '', cards, private: true });
const rows = (items) => items.map((x, i) => `${i + 1}. ${x}`);
const ad = (l) => ({ href: `#/tin/${l.id}`, title: l.title });
const isShown = (l, now) => l.status === 'published' && !l.isHidden && (!l.expiresAt || Date.parse(l.expiresAt) > now);

async function ads(now) {
  const all = await listMyListings();
  const more = { href: '#/tai-khoan/bai-dang', title: t('me.posts') };
  if (!all.length) return answer([t('sen.mine.noAds')], [{ href: '#/dang-tin', title: t('sen.mine.post') }]);
  const shown = all.filter((l) => isShown(l, now));
  const soon = shown.filter((l) => l.expiresAt && Date.parse(l.expiresAt) - now < SOON).sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt)).slice(0, 3);
  const days = (l) => Math.max(1, Math.ceil((Date.parse(l.expiresAt) - now) / DAY));
  return answer([t('sen.mine.ads', { shown: shown.length, off: all.length - shown.length }), ...(soon.length ? [t('sen.mine.adsSoon'), ...rows(soon.map((l) => t('sen.mine.adLeft', { title: l.title, n: days(l) })))] : shown.length ? [t('sen.mine.adsFine')] : [])],
    [...(soon.length ? soon : shown.slice(0, 3)).map(ad), more]);
}
async function saved() {
  const { items, gone } = await listFavorites(1);
  const more = { href: '#/tai-khoan/da-luu', title: t('me.saved') };
  if (!items.length && !gone.length) return answer([t('sen.mine.noSaved')], [more]);
  return answer([t('sen.mine.saved', { n: items.length }), ...rows(items.slice(0, 3).map((l) => l.title)), gone.length && t('sen.mine.savedGone', { n: gone.length })], [...items.slice(0, 3).map(ad), more]);
}
async function searches() {
  const all = savedSearches();
  const more = { href: '#/tim-kiem-da-luu', title: t('saved.title') };
  if (!all.length) return answer([t('sen.mine.noSearches')], [more]);
  const [{ searchName, openHash }, told] = await Promise.all([import('../pages/browse.js'), import('./searches.js').then((m) => m.toldSearches()).catch(() => null)]);
  const named = all.slice(0, 3).map((s) => ({ href: openHash(s.hash), title: searchName(s.hash).join(', ') }));
  return answer([t('sen.mine.searches', { n: all.length }), ...rows(named.map((x) => x.title)), told && t('sen.mine.searchBells', { n: all.filter((s) => told.has(s.hash)).length })], [...named, more]);
}
async function shop() {
  const stores = await listMyStores();
  const more = { href: '#/tai-khoan/cua-hang', title: t('store.mine') };
  if (!stores.length) return answer([t('sen.mine.noShop')], [more]);
  const lines = await Promise.all(stores.slice(0, 2).map(async (s) => {
    const week = hasShops ? await import('./shops.js').then((m) => m.weekStats(s.id)).catch(() => null) : null;
    return [t('sen.mine.shop', { name: s.name, n: s.followerCount }), week && t('sen.mine.shopWeek', week), s.isHidden && t('sen.mine.shopHidden')].filter(Boolean).join(' ');
  }));
  return answer(lines, [...stores.slice(0, 2).map((s) => ({ href: `#/cua-hang/${s.id}`, title: s.name })), more]);
}
async function offers(now) {
  if (!hasFeature('goiY')) return null;
  const wanted = (await listMyListings()).filter((l) => isShown(l, now) && isWanted(l)).slice(0, 5);
  if (!wanted.length) return answer([t('sen.mine.noWanted')], [{ href: '#/dang-tin', title: t('sen.mine.post') }]);
  const { offerState } = await import('./offers.js');
  const counts = await Promise.all(wanted.map((l) => offerState(l.id).then((s) => s.total, () => 0)));
  const got = wanted.map((l, i) => ({ l, n: counts[i] })).filter((x) => x.n);
  return answer(got.length ? [t('sen.mine.offers'), ...rows(got.map(({ l, n }) => t('sen.mine.offerLine', { title: l.title, n })))] : [t('sen.mine.noOffers', { n: wanted.length })], (got.length ? got.map((x) => x.l) : wanted).slice(0, 3).map(ad));
}
async function pins(now) {
  if (!hasFeature('banDoCaNhan')) return null;
  const { loadPins } = await import('./personal-map.js');
  const { pins: all } = await loadPins();
  const more = { href: '#/ban-do-cua-toi', title: t('pm.title') };
  if (!all.length) return answer([t('sen.mine.noPins')], [more]);
  const due = upcomingReminders(all, macaoToday(now), 7).slice(0, 3);
  if (due.length) {
    return answer(
      [t('sen.mine.pinsRemind', { n: due.length }), ...rows(due.map((p) => t('sen.mine.pinsRemindLine', { title: p.title, date: formatDate(p.remindOn) })))],
      [...due.map((p) => ({ href: `#/ban-do-cua-toi?chon=${p.id}`, title: p.title })), more],
    );
  }
  const top = all.slice(0, 3);
  return answer([t('sen.mine.pins', { n: all.length }), ...rows(top.map((p) => p.title))], [...top.map((p) => ({ href: `#/ban-do-cua-toi?chon=${p.id}`, title: p.title })), more]);
}
async function myGroups() {
  if (!hasFeature('nhom')) return null;
  const { listGroups } = await import('./groups.js');
  const { items } = await listGroups({ mine: true });
  const more = { href: '#/nhom', title: t('sen.grp.open') };
  if (!items.length) return answer([t('sen.mine.noGroups')], [more]);
  const top = items.slice(0, 3);
  return answer([t('sen.mine.groups', { n: items.length }), ...rows(top.map((g) => g.name))], [...top.map((g) => ({ href: `#/nhom/${g.id}`, title: g.name })), more]);
}
const KINDS = { ads, saved, searches, shop, offers, pins, my_groups: myGroups };
/** Trả lời một câu hỏi về đồ của mình (`kind` từ mineAsked). Riêng `pins` chạy được cả khi chưa đăng nhập (lưu cục bộ trên máy). */
export const mineAnswer = async (kind, now = Date.now()) => ((kind === 'pins' || getUser()) && KINDS[kind] ? KINDS[kind](now).catch(() => null) : null);

/** Trả lời câu hỏi tìm nhóm tương trợ công khai (dùng được cho cả khách). */
export async function groupsAnswer(asked, now = Date.now()) {
  if (!hasFeature('nhom') || !asked) return null;
  try {
    const { listGroups } = await import('./groups.js');
    const { items } = await listGroups();
    const filtered = items.filter((g) => (!asked.category || g.category === asked.category) && (!asked.area || g.area === asked.area));
    const chosen = recommendGroups(filtered.length ? filtered : items, {
      area: asked.area,
      preferredCats: asked.category ? [asked.category] : [],
      excludeJoined: false,
      now,
      limit: 3,
    });
    const more = { href: `#/nhom${asked.category ? `?loai=${asked.category}` : ''}`, title: t('sen.grp.open') };
    if (!chosen.length) return answer([t('sen.grp.none')], [more]);
    const intro = asked.area ? t('sen.grp.foundArea', { n: chosen.length, area: areaName(asked.area) }) : t('sen.grp.found', { n: chosen.length });
    return answer([intro, ...rows(chosen.map((g) => g.name))], [...chosen.map((g) => ({ href: `#/nhom/${g.id}`, title: g.name })), more]);
  } catch { return null; }
}

/* ----- điều người dùng dặn Sen nhớ: chỉ nằm trên máy này, họ nói ra thì mới ghi ----- */
export function remember(note) {
  const kept = addSenNote(hideNumbers(note, '(số)'));
  return answer([kept ? t('sen.mine.kept', { note: kept }) : t('sen.mine.keepFull', { n: MAX_SEN_NOTES })], []);
}
export function recall() {
  const all = readSenNotes();
  return answer(all.length ? [t('sen.mine.notes'), ...rows(all.map((n) => `${n.text} (${formatDate(n.at)})`)), t('sen.mine.notesHow')] : [t('sen.mine.noNotes')], []);
}
export function forget() { clearSenNotes(); return answer([t('sen.mine.forgot')], []); }
/** Dòng gửi kèm cho AI để trả lời cho hợp với người hỏi; chưa dặn gì thì rỗng. */
export const notesLine = () => { const all = readSenNotes(); return all.length ? `NGƯỜI HỎI ĐÃ DẶN SEN NHỚ: ${all.map((n) => n.text).join('; ').slice(0, 300)}.` : ''; };
