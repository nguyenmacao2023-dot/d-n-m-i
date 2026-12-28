// Góc ảnh đẹp & trải nghiệm (#/goc-anh) có hai phần tách rời:
// - Địa điểm gợi ý: ban biên tập chọn từ js/data/places.js, ảnh có tác giả và giấy phép, không có lượt thích hay bình luận.
// - Ảnh cộng đồng (?muc=cong-dong): bài cộng đồng có ảnh, dùng đúng hệ thống bài viết, thích, bình luận và báo cáo đang có.
// Không có bảng riêng, không có lượt xem. Thứ tự "Được quan tâm" chỉ tính từ lượt thích và bình luận thật.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { fold, timeAgo } from '../core/format.js';
import { topBar, photo, emptyState } from '../ui/components.js';
import { authorName } from '../ui/social.js';
import { buildHash, parseHash, openedCount, keepCount } from '../core/router.js';
import { listFeed } from '../services/social.js';
import { PLACES } from '../data/places.js';
import { TYPES } from '../data/place-more.js';
import { TOPICS, interest, isTrending } from '../services/rules.js';

const PATH = '/goc-anh';
const READ = 100; // chỉ xét 100 bài cộng đồng mới nhất
const SHOW = 24;
const TIMES = [['', 0], ['7', 7], ['30', 30]];
/* Khu vực không phải là trường của bài viết: chỉ nhận ra khi người viết có nhắc tên nơi đó. */
const WORDS = { peninsula: ['senado', 'ruins', 'thanh phaolo', 'st paul', 'guia', 'penha', 'nape', 'fai chi kei', 'san ma lou', 'ban dao', '半岛', '半島', '大三巴', '新馬路', '新马路'], taipa: ['taipa', 'cunha', '氹仔', '官也街'], cotai: ['cotai', 'venetian', 'parisian', 'londoner', 'galaxy', '路氹'], coloane: ['coloane', 'hac sa', 'cheoc van', '路环', '路環', '黑沙'] };
const inArea = (p, area) => { const text = fold(p.content); return WORDS[area].some((w) => text.includes(w)); };
const readPosts = async () => (await listFeed({ tab: 'community', page: 1, pageSize: READ })).items.filter((p) => p.type === 'community' && p.media.length);
const tile = (p) => html`<article class="snap"><a class="stretched" href="#/bai/${p.id}" aria-label="${p.content.slice(0, 80) || TOPICS[p.topic]}"></a>${photo(p.media[0], '')}${p.media.length > 1 && html`<span class="snap-count">${icon('camera')}${p.media.length}</span>`}
  <div><p>${p.content}</p><small>${authorName(p.author)} · ${timeAgo(p.createdAt)}</small><span class="snap-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></div></article>`;

const tabs = (now) => html`<nav class="law-tabs snap-tabs" aria-label="${t('dc.photos.title')}">${[['', 'snap.tabPicks'], ['cong-dong', 'snap.tabPeople']].map(([muc, label]) => html`<a class="law-tab" data-replace href="${buildHash(PATH, { muc })}" ${now === muc ? raw('aria-current="page"') : ''}>${t(label)}</a>`)}</nav>`;
const frame = (muc, inner) => html`${topBar({ title: t('dc.photos.title'), back: '#/kham-pha-macao' })}<div class="dp is-wide">${tabs(muc)}${inner}</div>`;

/* Địa điểm gợi ý: chỉ những nơi được đánh dấu "chụp ảnh đẹp" và có ảnh thật. */
const STEP = 12;
const pickTile = (p) => html`<article class="snap is-pick"><a class="stretched" href="#/dia-diem/${p.id}" aria-label="${p.name}"></a>${photo(p.photo.small, p.name)}<span class="snap-count">${icon('camera')}${p.photos.length}</span>
  <div><b>${p.name}</b><p>${p.tips}</p><small class="snap-by">${t('snap.pickLabel')} · ${AREAS.find((a) => a.id === p.area).short ?? areaName(p.area)}</small><small class="snap-by">${t('place.photoBy', { by: p.photo.by })} · ${p.photo.license}</small></div></article>`;
function picksPage({ khu, loai }) {
  const state = { khu: AREAS.some((a) => a.id === khu) ? khu : '', loai: TYPES.includes(loai) && loai !== 'photo' ? loai : '' };
  const list = PLACES.filter((p) => p.photo && p.types.includes('photo') && (!state.khu || p.area === state.khu) && (!state.loai || p.types.includes(state.loai)));
  const chip = (key, value, label) => html`<a class="chip" data-replace href="${buildHash(PATH, { ...state, [key]: value })}" ${state[key] === value ? raw('aria-current="true"') : ''}>${label}</a>`;
  let shown = openedCount(STEP);
  return {
    title: t('dc.photos.title'), nav: 'home',
    body: frame('', html`<p class="bus-hint">${t('snap.pickNote')}</p>
      <nav class="chips" aria-label="${t('field.area')}">${chip('khu', '', t('area.all'))}${AREAS.map((a) => chip('khu', a.id, a.short ?? a.name))}</nav>
      <nav class="chips place-types" aria-label="${t('place.type')}">${chip('loai', '', t('place.anyType'))}${TYPES.filter((k) => k !== 'photo').map((k) => chip('loai', k, t(`place.type.${k}`)))}</nav>
      ${list.length ? html`<div class="snap-grid" data-picks>${list.slice(0, shown).map(pickTile)}</div>${list.length > shown && html`<button class="btn btn-quiet btn-block" data-more>${t('snap.more', { n: list.length - shown })}</button>`}`
      : emptyState({ iconName: 'camera', title: t('place.noMatch'), text: t('filter.tryOther'), action: html`<a class="btn btn-quiet" data-replace href="${buildHash(PATH, {})}">${t('filter.clear')}</a>` })}`),
    mount(root) {
      const more = root.querySelector('[data-more]');
      more?.addEventListener('click', () => {
        const grid = root.querySelector('[data-picks]');
        grid.insertAdjacentHTML('beforeend', list.slice(shown, shown + STEP).map((p) => String(pickTile(p))).join(''));
        const first = grid.children[shown];
        shown += STEP;
        keepCount(shown);
        if (shown >= list.length) more.remove(); else more.textContent = t('snap.more', { n: list.length - shown });
        first?.querySelector('a')?.focus({ preventScroll: true });
      });
    },
  };
}

export async function snapsPage() {
  const query = parseHash().query;
  // liên kết cũ tới bộ lọc bài cộng đồng (xem, chude, ngay) vẫn mở đúng phần cộng đồng
  if (query.muc !== 'cong-dong' && !query.xem && !query.chude && !query.ngay) return picksPage(query);
  const { xem, chude, khu, ngay } = query;
  const state = { muc: 'cong-dong', xem: xem === 'quan-tam' ? xem : '', chude: Object.hasOwn(TOPICS, chude ?? '') ? chude : '', khu: Object.hasOwn(WORDS, khu ?? '') ? khu : '', ngay: TIMES.some(([k]) => k === ngay) ? ngay : '' };
  const all = await readPosts();
  const days = Number(state.ngay);
  const list = all.filter((p) => (!state.chude || p.topic === state.chude) && (!state.khu || inArea(p, state.khu)) && (!days || Date.now() - Date.parse(p.createdAt) <= days * 86400000));
  if (state.xem) list.sort((a, b) => interest(b) - interest(a) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const trending = isTrending(all);
  const chip = (key, value, label) => html`<a class="chip" data-replace href="${buildHash(PATH, { ...state, [key]: value })}" ${state[key] === value ? raw('aria-current="true"') : ''}>${label}</a>`;
  const filtered = state.chude || state.khu || state.ngay;
  return {
    title: t('dc.photos.title'), nav: 'home',
    body: frame('cong-dong', html`<p class="bus-hint">${t('snap.peopleNote')}</p>
      <a class="btn btn-primary btn-block" href="#/viet-bai">${icon('image-plus')}${t('snap.share')}</a>
      <nav class="chips chips-fit" aria-label="${t('snap.order')}">${chip('xem', '', t('snap.latest'))}${chip('xem', 'quan-tam', t(trending ? 'snap.trending' : 'snap.liked'))}</nav>
      ${state.xem && html`<p class="bus-hint">${t('snap.rule')}</p>`}
      <details class="snap-filter" ${filtered ? 'open' : ''}><summary>${icon('sliders-horizontal')}${t('snap.filter')}</summary>
        <nav class="chips" aria-label="${t('snap.topic')}">${chip('chude', '', t('snap.anyTopic'))}${Object.entries(TOPICS).map(([k, name]) => chip('chude', k, name))}</nav>
        <nav class="chips" aria-label="${t('field.area')}">${chip('khu', '', t('area.all'))}${AREAS.map((a) => chip('khu', a.id, a.short ?? a.name))}</nav>
        <nav class="chips" aria-label="${t('snap.time')}">${TIMES.map(([k, n]) => chip('ngay', k, n ? t('snap.days', { n }) : t('snap.anyTime')))}</nav>
        <p class="bus-hint">${t('snap.areaHint')}</p></details>
      ${list.length ? html`<div class="snap-grid">${list.slice(0, SHOW).map(tile)}</div>${list.length > SHOW && html`<a class="btn btn-quiet btn-block" href="#/kham-pha?tab=cong-dong">${t('all.posts')}</a>`}`
      : emptyState({ iconName: 'camera', title: t(filtered ? 'snap.noMatch' : 'snap.empty'), text: t(filtered ? 'filter.tryOther' : 'snap.emptyText'), action: filtered ? html`<a class="btn btn-quiet" data-replace href="${buildHash(PATH, { muc: state.muc, xem: state.xem })}">${t('filter.clear')}</a>` : '' })}
      <p class="bus-hint">${t('snap.note')}</p>`),
  };
}
