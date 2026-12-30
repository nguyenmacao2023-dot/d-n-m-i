// Bảng "Bạn muốn giới thiệu gì?": chọn một mục trong chợ để gắn vào bình luận hoặc tin nhắn. Gắn được của mình và của người khác.
import { t, term, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { html } from '../core/html.js';
import { areaName } from '../core/config.js';
import { fold, wordsOf } from '../core/format.js';
import { photo } from './components.js';
import { openSheet, closeSheet } from './overlay.js';
import { shareUrl } from './actions.js';
import { KIND_ICON, busEnds } from './link-card.js';
import { searchListings, listStores, listMyListings, listMyStores } from '../services/marketplace.js';

const SHOWN = 30; // tin và bài nhiều dần: database trả chừng này mỗi lần
const shopItem = (s) => ({ path: `cua-hang/${s.id}`, title: s.name, sub: [term(s.storeType), s.area && areaName(s.area)].filter(Boolean).join(' · '), image: s.logo || s.cover, words: `${s.name} ${s.storeType} ${term(s.storeType)}` });
const adItem = (l) => ({ path: `tin/${l.id}`, title: l.title, sub: l.area && areaName(l.area), image: l.images[0], words: l.title });

/* Đã chọn loại thì liệt kê đủ; gõ chữ khi chưa chọn loại thì mỗi loại vài mục.
   Mỗi nguồn: tải một lần rồi lọc trên máy. Riêng tin rao quá nhiều nên để database tìm theo chữ đang gõ. */
const SOURCES = {
  async mine() {
    const [ads, shops] = await Promise.all([listMyListings(), listMyStores()]);
    return [...shops.filter((s) => !s.isHidden).map(shopItem), ...ads.filter((l) => l.status === 'published' && !l.isHidden).map(adItem)];
  },
  ads: async (q) => (await searchListings({ q, pageSize: SHOWN })).items.map(adItem),
  shops: async () => (await listStores()).map(shopItem),
  async places() {
    const { PLACES } = await import('../data/places.js');
    return PLACES.map((p) => ({ path: `dia-diem/${p.id}`, title: p.names[lang === 'zh-CN' ? 'cn' : lang], sub: areaName(p.area), words: Object.values(p.names).join(' ') }));
  },
  async bus() {
    const { loadBus, readable } = await import('../services/bus.js');
    return (await loadBus()).routes.map((r) => { const sub = busEnds(r, readable); return { path: `xe-buyt/tuyen/${r.id}`, title: t('bus.route', { id: r.id }), sub, words: `${r.id} ${sub} ${r.name}` }; });
  },
  async law() {
    const { listArticles } = await import('../data/law.js');
    return listArticles().map((a) => { const title = (a.text?.[lang] ?? a.text?.vi ?? a).title; return { path: `phap-luat/${a.id}`, title, words: title }; });
  },
  async offices() {
    const { OFFICES, officeWords, getOffice } = await import('../data/gov-places.js');
    return OFFICES.map((o) => getOffice(o.id)).filter(Boolean).map((p) => ( { path: `co-quan/${p.id}`, title: p.name, sub: areaName(p.area), image: p.photo?.small, words: `${p.name} ${officeWords(p)}` }));
  },
  async events() {
    const [{ getEvents, checkEvents }, { titleOf }] = await Promise.all([import('../services/events.js'), import('../pages/events.js')]);
    await checkEvents();
    return (getEvents().items ?? []).map((e) => ({ path: `su-kien/${e.key}`, title: titleOf(e), words: `${titleOf(e)} ${e.name.zh} ${e.name.en}` }));
  },
  async posts() {
    const { listFeed } = await import('../services/social.js');
    return (await listFeed({ tab: 'community', pageSize: SHOWN })).items.map((p) => ({ path: `bai/${p.id}`, title: p.title || p.content.slice(0, 90), sub: p.author.name, words: `${p.title ?? ''} ${p.content} ${p.author.name}` }));
  },
};
const CATS = [['mine', '⭐', 'cua-hang'], ['ads', '🏠', 'tin'], ['shops', '🏪', 'cua-hang'], ['places', '📍', 'dia-diem'], ['bus', '🚌', 'xe-buyt/tuyen'], ['law', '⚖️', 'phap-luat'], ['offices', '🏛️', 'co-quan'], ['events', '📅', 'su-kien'], ['posts', '💬', 'bai']];
const matches = (q) => { const words = wordsOf(q); return (item) => { const text = fold(item.words); return words.every((w) => text.includes(w)); }; };

const row = (item, cat) => html`<button type="button" class="attach-item" data-pick="${item.path}" data-cat-of="${cat}"><span class="link-card-pic">${item.image ? photo(item.image, '') : KIND_ICON[item.path.slice(0, item.path.lastIndexOf('/'))]}</span><span><b>${item.title}</b>${item.sub && html`<small>${item.sub}</small>`}</span></button>`;

/** mine: false khi đang bình luận ẩn danh (mục của chính mình sẽ lộ tên). onPick({ url, title, mine }). */
export function openLinkPicker({ mine = true, onPick }) {
  const sheet = openSheet(t('attach.title'), html`<div data-picker-attach class="attach"><label class="field"><span class="sr-only">${t('attach.search')}</span><input type="search" data-attach-q placeholder="${t('attach.search')}" autocomplete="off"></label><div data-attach-list></div></div>`);
  const root = sheet.querySelector('[data-picker-attach]');
  const list = root.querySelector('[data-attach-list]');
  const input = root.querySelector('[data-attach-q]');
  const cache = new Map();
  let cat = ''; let turn = 0; let timer = 0; let titles = new Map();
  const get = (name, q) => {
    const key = name === 'ads' ? `ads:${q}` : name;
    if (!cache.has(key)) cache.set(key, SOURCES[name](q).catch((error) => { cache.delete(key); throw error; }));
    return cache.get(key).then((items) => (name === 'ads' ? items : items.filter(matches(q))));
  };
  const show = (content) => { list.innerHTML = String(content); };
  const menu = () => show(html`<div class="attach-list">${CATS.filter(([id]) => mine || id !== 'mine').map(([id, mark]) => html`<button type="button" class="attach-item" data-cat="${id}"><span class="link-card-pic">${mark}</span><span><b>${t(`attach.cat.${id}`)}</b><small>${t(`attach.hint.${id}`)}</small></span></button>`)}</div>`);
  async function draw() {
    const q = input.value.trim();
    const now = ++turn;
    if (!cat && !q) { menu(); return; }
    // Chưa chọn loại mà đã gõ: tìm khắp các loại hay dùng, mỗi loại vài mục.
    const wanted = cat ? [cat] : ['shops', 'ads', 'places', 'bus', 'law', 'offices'];
    const back = cat && html`<button type="button" class="text-btn" data-attach-back>‹ ${t('attach.back')}</button>`;
    if (cat) show(html`${back}<p class="muted" role="status">${t('state.loading')}</p>`);
    const found = await Promise.all(wanted.map((name) => get(name, q).then((items) => (cat ? items : items.slice(0, 4)).map((item) => [item, name]), (error) => { console.warn(error); return null; })));
    if (now !== turn || !list.isConnected) return;
    const rows = found.filter(Boolean).flat();
    titles = new Map(rows.map(([item]) => [item.path, item.title]));
    show(html`${back}${rows.length ? html`<div class="attach-list">${rows.map(([item, name]) => row(item, name))}</div>` : html`<p class="muted">${found.includes(null) ? t('error.network') : t('attach.none')}</p>`}`);
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
  list.addEventListener('click', (e) => {
    const open = e.target.closest('[data-cat]');
    if (open) { cat = open.dataset.cat; input.value = ''; draw(); return; }
    if (e.target.closest('[data-attach-back]')) { cat = ''; input.value = ''; draw(); return; }
    const picked = e.target.closest('[data-pick]');
    if (!picked) return;
    closeSheet();
    onPick({ url: shareUrl(`#/${picked.dataset.pick}`), title: titles.get(picked.dataset.pick), mine: picked.dataset.catOf === 'mine' });
  });
  draw();
}

/** Ô nhỏ trên khung viết: tên mục đã chọn và nút bỏ; chưa chọn thì trống. */
export const attachedChip = (picked) => (picked ? html`<span>📎 ${picked.title}</span><button type="button" class="post-more" data-attach-remove aria-label="${t('attach.remove')}">✕</button>` : '');
