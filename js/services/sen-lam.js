// Sen làm giùm một việc trong ứng dụng: soạn sẵn việc cần làm rồi đưa nút; người dùng bấm nút thì `runAct` mới làm thật.
// Không việc nào ở đây tự chạy, và không có việc xóa: gia hạn tin, đánh dấu tin đã xong, lưu tin, báo khi có tin mới, ghi hạn giấy tờ.
import { t } from '../core/i18n.js';
import { fold, formatDate } from '../core/format.js';
import { getCategory } from '../data/categories.js';
import { readPapers, writePapers, MAX_PAPERS, isSaved, savedSearches, toggleSearch, MAX_SEARCHES } from '../core/mine.js';
import { getUser } from './session.js';
import { listMyListings, renewListing, setListingStatus, toggleFavorite, getListing } from './marketplace.js';

const answer = (content, acts = [], cards = [], more = {}) => ({ content, topic: '', cards, acts, ...more });
const isShown = (l, now) => l.status === 'published' && !l.isHidden && (!l.expiresAt || Date.parse(l.expiresAt) > now);
/** Tin của mình khớp các chữ người ta nói; không nói chữ nào thì mọi tin. */
const match = (all, words) => (words.length ? all.filter((l) => { const title = ` ${fold(l.title).replace(/[^a-z0-9]+/g, ' ')} `; return words.every((w) => title.includes(` ${w} `)); }) : all);

async function mine(words, now, pick) {
  const all = (await listMyListings()).filter(pick);
  const hit = match(all, words);
  return { all, hit: (hit.length ? hit : words.length ? [] : all).slice(0, 3), now };
}
async function renew({ words }, now) {
  // Gia hạn được: tin đang hiện có ngày hết hạn, hoặc tin đã hết hạn (archived).
  const { all, hit } = await mine(words, now, (l) => !l.isHidden && (l.status === 'archived' || (l.status === 'published' && l.expiresAt)));
  const list = { href: '#/tai-khoan/bai-dang', title: t('me.posts') };
  if (!all.length) return answer(t('sen.do.renewNone'), [], [list], { private: true });
  if (!hit.length) return answer(t('sen.do.noMatch'), [], [list], { private: true });
  return answer(t(hit.length > 1 ? 'sen.do.renewWhich' : 'sen.do.renewAsk', { title: hit[0].title }), hit.map((l) => ({ do: 'renew', id: l.id, label: t('sen.do.renewDo', { title: l.title }) })), [], { private: true });
}
async function sold({ words }, now) {
  const { all, hit } = await mine(words, now, (l) => isShown(l, now));
  const list = { href: '#/tai-khoan/bai-dang', title: t('me.posts') };
  if (!all.length) return answer(t('sen.do.soldNone'), [], [list], { private: true });
  if (!hit.length) return answer(t('sen.do.noMatch'), [], [list], { private: true });
  return answer(t(hit.length > 1 ? 'sen.do.soldWhich' : 'sen.do.soldAsk', { title: hit[0].title }), hit.map((l) => ({ do: 'sold', id: l.id, label: t('sen.do.soldDo', { title: l.title }) })), [], { private: true });
}
function save({ pick }, now, shown) {
  const ads = shown.filter((x) => x.href?.startsWith('#/tin/'));
  const chosen = pick ? shown[pick - 1] : ads.length === 1 ? ads[0] : null;
  if (!ads.length) return answer(t('sen.do.saveNone'));
  if (!chosen?.href?.startsWith('#/tin/')) return answer(t('sen.do.saveWhich'), ads.slice(0, 3).map((x) => ({ do: 'save', id: x.href.slice(6), label: t('sen.do.saveDo', { title: x.title }) })));
  return answer(t('sen.do.saveAsk', { title: chosen.title }), [{ do: 'save', id: chosen.href.slice(6), label: t('sen.do.saveDo', { title: chosen.title }) }]);
}
async function watch({ category, q = '', area = '', max = 0 }) {
  const { searchHash, searchName } = await import('../pages/browse.js');
  const hash = searchHash(getCategory(category) ?? null, { ...(q && { q }), ...(max && { max: String(max) }), khu: area || 'all' });
  if (!hash) return null;
  const name = searchName(hash).join(', ');
  if (isSaved(hash)) return answer(t('sen.do.watchHave', { name }), [], [{ href: '#/tim-kiem-da-luu', title: t('saved.title') }]);
  if (savedSearches().length >= MAX_SEARCHES) return answer(t('saved.full', { n: MAX_SEARCHES }), [], [{ href: '#/tim-kiem-da-luu', title: t('saved.title') }]);
  return answer(t('sen.do.watchAsk', { name }), [{ do: 'watch', id: hash, label: t('sen.do.watchDo') }], [{ href: hash, title: t('sen.do.watchSee') }]);
}
function paper({ paper: kind, date }) {
  const name = t(`paper.kind.${kind}`);
  const same = readPapers().find((p) => p.kind === kind);
  return answer(t(same ? 'sen.do.paperChange' : 'sen.do.paperAsk', { name, date: formatDate(date), old: same && formatDate(same.date) }), [{ do: 'paper', id: kind, more: date, label: t('sen.do.paperDo', { name, date: formatDate(date) }) }], [{ href: '#/giay-to', title: t('sen.data.openPapers') }], { private: true });
}
const KINDS = { renew, sold, save, watch, paper };
/** Soạn câu trả lời kèm nút cho một việc nhờ (`asked` từ doAsked). `shown`: danh sách Sen vừa hiện. Chưa đăng nhập hay tải hỏng thì null. */
export async function doAnswer(asked, shown = [], now = Date.now()) {
  if (!getUser()) return null;
  try { return await KINDS[asked.kind](asked, now, shown); } catch { return null; }
}

/** Người dùng đã bấm nút: làm thật. Trả về câu báo đã xong; hỏng thì ném lỗi có lời để hiện. */
export async function runAct({ do: kind, id, more }) {
  if (kind === 'renew') { await renewListing(id); return t('listing.renewed'); }
  if (kind === 'sold') { await setListingStatus(id, 'sold'); return t('listing.now.sold'); }
  if (kind === 'save') {
    const l = await getListing(id).catch(() => null);
    if (!l) throw new Error(t('sen.do.gone'));
    if (!l.isFavorited) await toggleFavorite(id, true);
    return t('sen.do.saveDone');
  }
  if (kind === 'watch') {
    if (!isSaved(id) && savedSearches().length >= MAX_SEARCHES) throw new Error(t('saved.full', { n: MAX_SEARCHES }));
    // Hỏi quyền thông báo ngay trong lúc bấm, vì Safari chỉ cho hỏi lúc đó.
    const [{ pushState, neverAsked, enablePush }, { setTold, toldSearches }, { searchRule }] = await Promise.all([import('./push.js'), import('./searches.js'), import('../pages/browse.js')]);
    const asked = neverAsked() ? enablePush().then(() => true, () => false) : null;
    const can = await toldSearches();
    if (can) await setTold(id, true, await searchRule(id));
    if (!isSaved(id)) { const kept = toggleSearch(id); if (kept !== 'saved') throw new Error(t(`saved.${kept === 'full' ? 'full' : 'failed'}`, { n: MAX_SEARCHES })); }
    if (!can) return t('sen.do.watchSavedOnly');
    return t(await asked || await pushState() === 'on' ? 'saved.tellOn' : 'saved.tellOnApp');
  }
  if (kind === 'paper') {
    const all = readPapers();
    const same = all.find((p) => p.kind === id);
    if (!same && all.length >= MAX_PAPERS) throw new Error(t('paper.full', { n: MAX_PAPERS }));
    if (!writePapers([...all.filter((p) => p.id !== same?.id), { id: same?.id ?? crypto.randomUUID(), kind: id, date: more, name: same?.name ?? '' }])) throw new Error(t('saved.failed'));
    return t('sen.do.paperDone');
  }
  throw new Error(t('error.generic'));
}
