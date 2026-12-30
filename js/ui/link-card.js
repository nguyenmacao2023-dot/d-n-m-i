// Thẻ của mục được gắn trong bình luận và tin nhắn. Vẽ khung trước (bấm được ngay), tên và ảnh điền sau.
// Mục đã xóa hoặc bị ẩn thì database không trả về nữa: thẻ nói thật là không còn.
import { t, term, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { html } from '../core/html.js';
import { areaName } from '../core/config.js';
import { photo, priceText } from './components.js';
import { getCategory } from '../data/categories.js';
import { tradeOf } from '../data/trades.js';
import { getListing, getStore } from '../services/marketplace.js';

export const KIND_ICON = { tin: '🏷️', 'cua-hang': '🏪', bai: '💬', 'dia-diem': '📍', 'co-quan': '🏛️', 'su-kien': '📅', 'phap-luat': '⚖️', 'ban-do': '🗺️', 'xe-buyt/tuyen': '🚌' };
const kindName = (kind) => t(`attach.kind.${kind.split('/')[0]}`);
const short = (text) => (text.length > 90 ? `${text.slice(0, 89).trimEnd()}…` : text);
const place = (area) => area && areaName(area);
const joined = (...parts) => parts.filter(Boolean).join(' · ');

/* Tuyến vòng tròn đi và về cùng một bến: lấy hai đầu theo tên tuyến. */
export function busEnds(route, readable) {
  const ends = route.loop && route.name.includes(' - ') ? route.name.split(' - ') : [route.dirs[0].from, route.dirs[0].to];
  return ends.map((zh) => readable(zh) || zh).join(' – ');
}

/* Trả về { title, … } để vẽ thẻ; null là mục không còn. Dữ liệu lớn (địa điểm, luật, xe buýt) chỉ tải khi có thẻ cần tới. */
const DESCRIBE = {
  async tin(id) {
    const l = await getListing(id);
    if (!l) return null;
    const base = { title: l.title, price: priceText(l), sub: joined(l.store?.name, place(l.area)), image: l.images[0], icon: getCategory(l.category).icon, kind: getCategory(l.category).name, go: t('attach.go.listing') };
    if (l.category === 'viec-lam') return { ...base, go: t('attach.go.job') };
    if (l.category !== 'tim-tro') return l.category === 'thanh-ly' ? { ...base, go: t('attach.go.goods') } : base;
    // Phòng của một nhà trọ thì mời vào xem cả nhà trọ; bấm vào tên vẫn xem đúng phòng đó.
    const home = l.storeId && await getStore(l.storeId);
    return home && tradeOf(home.storeType) === 'rent' ? { ...base, sub: joined(home.name, place(l.area)), go: t('attach.go.inn'), goHref: `#/cua-hang/${home.id}` } : { ...base, go: t('attach.go.room') };
  },
  async 'cua-hang'(id) {
    const s = await getStore(id);
    return s && { title: s.name, sub: joined(term(s.storeType), place(s.area)), image: s.logo || s.cover, go: t(tradeOf(s.storeType) === 'rent' ? 'attach.go.inn' : 'attach.go.shop') };
  },
  async bai(id) {
    const { getPost } = await import('../services/social.js');
    const p = await getPost(id);
    if (!p) return null;
    return { title: short(p.listing?.title || p.title || p.content || kindName('bai')), sub: p.author.name, image: p.media?.[0]?.url, go: t('attach.go.post') };
  },
  async 'dia-diem'(id) {
    const [{ getPlace }, { photosOf }] = await Promise.all([import('../data/places.js'), import('../data/place-photos.js')]);
    const p = getPlace(id);
    return p && { title: p.names[lang === 'zh-CN' ? 'cn' : lang], sub: place(p.area), image: photosOf(id)[0]?.small, go: t('attach.go.place') };
  },
  async 'co-quan'(id) {
    const { getOffice } = await import('../data/gov-places.js');
    const p = getOffice(id);
    return p && { title: p.name, sub: place(p.area), image: p.photo?.small, go: t('attach.go.office') };
  },
  async 'phap-luat'(id) {
    const { getArticle } = await import('../data/law.js');
    const a = getArticle(id);
    return a && { title: (a.text?.[lang] ?? a.text?.vi ?? a).title, go: t('attach.go.law') };
  },
  async 'su-kien'(id) {
    const [{ findEvent, checkEvents }, { titleOf }] = await Promise.all([import('../services/events.js'), import('../pages/events.js')]);
    if (!findEvent(id)) await checkEvents();
    const e = findEvent(id);
    // Sự kiện đã qua hoặc chưa đọc được nguồn: vẫn để thẻ mở trang, trang đó nói rõ.
    return e ? { title: titleOf(e), go: t('attach.go.event') } : { title: kindName('su-kien'), go: t('attach.go.event') };
  },
  async 'ban-do'(id) {
    const s = await getStore(id);
    if (s) return { title: s.name, sub: joined(term(s.storeType), place(s.area)), image: s.logo || s.cover, go: t('attach.go.map') };
    const { getPlace } = await import('../services/places.js');
    const p = await getPlace(id);
    return { title: p?.name ?? kindName('ban-do'), sub: place(p?.area), go: t('attach.go.map') };
  },
  async 'xe-buyt/tuyen'(id) {
    const { loadBus, readable } = await import('../services/bus.js');
    const route = (await loadBus()).routes.find((r) => r.id === id);
    return route ? { title: t('bus.route', { id }), sub: busEnds(route, readable), go: t('attach.go.bus') } : null;
  },
};

const top = (ref, d) => html`<a class="link-card-top" href="#/${ref}"><span class="link-card-pic">${d.image ? photo(d.image, '') : d.icon ?? KIND_ICON[d.key]}</span>
  <span class="link-card-text"><small>${d.kind}</small><b>${d.title}</b>${d.price}${d.sub && html`<small>${d.sub}</small>`}</span></a>`;
const inside = (ref, d) => html`${top(ref, d)}<a class="btn btn-primary btn-block" href="${d.goHref ?? `#/${ref}`}">${d.go}</a>`;
const bare = (kind) => ({ key: kind, kind: kindName(kind), title: kindName(kind), go: t('attach.go.listing') });

export const linkCard = ({ kind, id }) => html`<div class="link-card" data-link="${kind}/${id}">${inside(`${kind}/${id}`, bare(kind))}</div>`;

const seen = new Map(); // một mục hay được gắn nhiều chỗ: nhớ nửa phút
function load(ref) {
  const old = seen.get(ref);
  if (old && Date.now() - old.at < 30000) return old.found;
  const cut = ref.lastIndexOf('/');
  const found = DESCRIBE[ref.slice(0, cut)](ref.slice(cut + 1));
  seen.set(ref, { found, at: Date.now() });
  found.catch(() => seen.delete(ref));
  return found;
}

/** Điền các thẻ chưa có tên trong một vùng. Mất mạng thì để nguyên khung, vẫn bấm vào xem được. after: gọi sau mỗi thẻ vì chiều cao đổi. */
export function fillLinkCards(root, after) {
  root.querySelectorAll('.link-card:not([data-ready])').forEach((box) => {
    const ref = box.dataset.link;
    const kind = ref.slice(0, ref.lastIndexOf('/'));
    load(ref).then((d) => {
      if (!box.isConnected) return;
      box.dataset.ready = '1';
      box.classList.toggle('is-gone', !d);
      box.innerHTML = String(d ? inside(ref, { ...bare(kind), ...d }) : html`<p class="muted small">${t('attach.gone')}</p>`);
      after?.();
    }, (error) => console.warn(error));
  });
}
