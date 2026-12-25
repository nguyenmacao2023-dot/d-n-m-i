// Khu "Khám phá Macao": hai thẻ lớn và bốn thẻ nhỏ dùng chung cho trang chủ và trang tổng hợp, và khung tin gov.mo.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { formatDate, formatDateTime } from '../core/format.js';
import { toast } from './overlay.js';
import { getNews, checkNews, refreshNews, freshest } from '../services/news.js';

/* Nguồn ảnh: assets/photos/CREDITS.md và cuối trang tổng hợp. Ảnh hỏng thì thẻ vẫn còn biểu tượng. news: [chủ đề, số ngày được coi là mới]. */
export const SECTIONS = [
  { id: 'bus', href: '#/xe-buyt', icon: 'bus', photo: 'assets/photos/macao/xe-buyt.webp', news: ['bus', 2] },
  { id: 'places', href: '#/dia-diem', icon: 'landmark', photo: 'assets/photos/macao/dia-diem.webp' },
  { id: 'photos', href: '#/goc-anh', icon: 'camera', photo: 'assets/photos/macao/goc-anh.webp' },
  { id: 'law', href: '#/phap-luat', icon: 'scale', photo: 'assets/photos/macao/phap-luat.webp', news: ['law', 7] },
];

const card = (s) => html`<a class="dc-card is-${s.id}" href="${s.href}"><span class="dc-photo">${icon(s.icon)}${s.photo && html`<img src="${s.photo}" alt="" loading="lazy" decoding="async">`}</span>
  <span class="dc-text"><b>${t(`dc.${s.id}.title`)}</b><small>${t(`dc.${s.id}.text`)}</small></span>
  ${s.news && html`<i class="dc-new" data-new="${s.id}" hidden>${t('dc.new')}</i>`}<span class="dc-go" aria-hidden="true">${icon('arrow-right')}</span></a>`;
/* Hai thẻ lớn. Ảnh: Bệnh viện Conde S. Januário và Trung tâm Văn hóa Macao; ghi thẳng đường dẫn để trang chủ không phải tải danh mục ảnh. */
const BIG = [
  { id: 'offices', href: '#/co-quan', icon: 'landmark', photo: 'assets/photos/macao/bv-nhan-ba-tuoc.webp' },
  { id: 'events', href: '#/su-kien', icon: 'calendar', photo: 'assets/photos/macao/dd-trung-tam-van-hoa.webp' },
];
export const bigCards = () => html`<div class="dc-top">${BIG.map((s) => html`<a class="dc-big is-${s.id}" href="${s.href}"><span class="dc-photo">${icon(s.icon)}<img src="${s.photo}" srcset="${s.photo.replace('.webp', '-nho.webp')} 360w, ${s.photo} 880w" sizes="(min-width: 700px) 320px, 120px" alt="" loading="lazy" decoding="async"></span><span class="dc-text"><b>${t(`dc.${s.id}.title`)}</b><small>${t(`dc.${s.id}.text`)}</small></span><span class="dc-go" aria-hidden="true">${icon('arrow-right')}</span></a>`)}</div>`;
export const sectionCards = () => html`<div class="dc-grid">${SECTIONS.map(card)}</div>`;

/** Khu trên trang chủ. Chỉ là phần tóm tắt; nội dung từng mục tải khi mở mục đó. */
export const discoverBlock = () => html`<section class="dc" data-discover aria-labelledby="dc-title"><div class="dc-head"><span class="dc-pin">${icon('map-pin')}</span><h2 id="dc-title">${t('home.explore')}</h2>
  <a href="#/kham-pha-macao" aria-label="${t('list.viewAll')}: ${t('home.explore')}">${t('list.viewAll')}${icon('chevron-right')}</a><p>${t('dc.intro')}</p></div>${bigCards()}${sectionCards()}</section>`;

/** Nhãn "Tin mới" chỉ hiện khi gov.mo thật sự vừa đăng tin liên quan. Chỉ hỏi khi khu này sắp vào màn hình. */
export function mountDiscover(root) {
  const box = root.querySelector('.dc-grid');
  if (!box) return;
  const mark = () => SECTIONS.forEach(({ id, news }) => { const el = news && box.querySelector(`[data-new=${id}]`); if (el) el.hidden = !freshest(getNews(news[0]).items, news[1]); });
  mark();
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    SECTIONS.filter((s) => s.news).forEach((s) => checkNews(s.news[0]).then(() => { if (box.isConnected) mark(); }));
  }, { rootMargin: '300px' });
  watch.observe(box);
}

/* ---- Khung tin tự đọc: gov.mo và cơ quan Việt Nam ---- */
const AGENCIES = ['CPSP', 'DSAL', 'DSI', 'PJ', 'DSAT', 'FSS', 'DSF', 'VN-CP', 'VN-BCA', 'VN-BNV', 'VN-BTC', 'VN-BHXH', 'VN-QH', 'VN-BNG', 'VN-BTP', 'VB', 'XD', 'BCP', 'BCA'];
export const agencyName = (id) => (AGENCIES.includes(id) ? t(`agency.${id}`) : id);
export const translated = (url, from = 'zh-TW') => `https://translate.google.com/translate?sl=${from}&tl=${lang === 'en' ? 'en' : 'vi'}&u=${encodeURIComponent(url)}`;
/** Tiêu đề giữ nguyên tiếng Trung của nguồn. extra(n): phần thêm, ví dụ liên kết tới bài tóm tắt. place: nhãn nơi áp dụng. */
export const newsItem = (n, extra = null, place = '') => html`<article class="nw"><p class="nw-top">${place}<span class="nw-tag is-${n.tag}">${t(`news.tag.${n.tag}`)}</span><span>${agencyName(n.agency)} · <time datetime="${n.at}">${formatDate(n.at)}</time></span></p>
  <h3 lang="zh-Hant">${n.title}</h3>${extra?.(n)}
  <p class="nw-links"><a href="${n.url}" target="_blank" rel="noopener">${t('news.original')}${icon('external-link')}</a>${lang !== 'zh-CN' && html`<a href="${translated(n.url)}" target="_blank" rel="noopener noreferrer">${t('news.translate')}${icon('languages')}</a>`}</p></article>`;

/* Máy chủ của ứng dụng không đọc được nguồn thì người dùng vẫn mở thẳng được trang chính thức. Mã cơ quan như trong api/news.mjs. */
const govMo = { CPSP: 424, DSAL: 301, DSI: 129, PJ: 475, DSAT: 991 };
const DIRECT = {
  law: Object.keys(govMo), bus: ['DSAT'],
  vn: [['VB', 'https://vanban.chinhphu.vn/'], ['XD', 'https://xaydungchinhsach.chinhphu.vn/'], ['BCA', 'https://bocongan.gov.vn/']],
};
const direct = (topic) => html`<div class="nw-direct"><p>${t('news.direct')}</p><p class="nw-links">${DIRECT[topic].map((x) => (Array.isArray(x) ? x : [x, `https://www.gov.mo/zh-hant/news-search/?category_id=&entity_id=${govMo[x]}`])).map(([id, href]) => html`<a href="${href}" target="_blank" rel="noopener">${agencyName(id)}${icon('external-link')}</a>`)}</p></div>`;

/** Khung tin tự tải và tự vẽ lại, hỏi lại theo chu kỳ khi trang còn mở. pick lọc danh sách; none là câu hiện khi nguồn đọc được mà không có tin phù hợp. */
export function newsBox(topic, { limit = 5, title, none }) {
  return html`<section class="nw-box" data-news="${topic}" data-limit="${limit}" data-none="${none}"><div class="block-head"><h2>${title}</h2><button class="icon-btn" data-news-refresh aria-label="${t('news.refresh')}">${icon('refresh-cw')}</button></div><p class="nw-status" role="status" data-news-status></p><div data-news-list></div></section>`;
}
/** topic: chỉ gắn khung của chủ đề này. item: cách vẽ một tin. lead(danh sách): câu nói về độ mới. split: tách nhóm ít liên quan (near = false) xuống sau. */
export function mountNews(root, { topic: only = null, pick = () => true, extra = null, place = '', item = (n) => newsItem(n, extra, place), lead = null, split = false } = {}) {
  root.querySelectorAll(only ? `[data-news=${only}]` : '[data-news]').forEach((box) => {
    const { news: topic, limit, none } = box.dataset;
    const site = t(topic === 'vn' ? 'news.site.vn' : 'news.site.mo');
    let all = false;
    const paint = () => {
      if (!box.isConnected) return;
      const { items, readAt, unread, status, old } = getNews(topic);
      const list = items?.filter(pick) ?? [];
      const time = readAt && formatDateTime(readAt);
      const missing = unread.length > 0 && t('news.unread', { list: unread.map(agencyName).join(', ') });
      box.querySelector('[data-news-refresh]').disabled = status === 'loading';
      box.querySelector('[data-news-status]').classList.toggle('is-bad', status === 'failed' || status === 'offline' || old);
      box.querySelector('[data-news-status]').textContent = [status === 'loading' ? t('news.loading', { site }) : !items ? t(status === 'offline' ? 'news.offlineNone' : 'news.failedNone', { site }) : status === 'ok' ? t(old ? 'news.oldAt' : 'news.readAt', { time, site }) : t(status === 'offline' ? 'news.offline' : 'news.failed', { time }), missing].filter(Boolean).join(' ');
      const far = split ? list.findIndex((n) => !n.near) : -1; // danh sách đã xếp nhóm liên quan trực tiếp lên trước
      const shown = all ? list : list.slice(0, Math.min(Number(limit), far > 0 ? far : Infinity));
      box.querySelector('[data-news-list]').innerHTML = String(html`${!items && status === 'failed' ? direct(topic) : ''}${items && !list.length ? html`<p class="muted nw-none">${none}</p>` : ''}${items && list.length > 0 && lead && html`<p class="nw-lead">${lead(list)}</p>`}${shown.map((n, i) => html`${i === far && html`<h3 class="nw-far">${t('news.far')}</h3>`}${item(n)}`)}${list.length > shown.length && html`<button class="btn btn-quiet btn-block" data-news-all>${t('news.all', { n: list.length })}</button>`}`);
    };
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-news-all]')) { all = true; paint(); return; }
      if (!e.target.closest('[data-news-refresh]')) return;
      const wait = refreshNews(topic);
      paint();
      const said = await wait;
      paint();
      const { status } = getNews(topic);
      toast(t(said === 'fresh' ? 'news.justChecked' : status === 'ok' ? 'news.checked' : status === 'offline' ? 'news.offlineNone' : 'news.failedNone', { site }), status === 'ok' ? 'ok' : 'error');
    });
    box.repaint = paint;
    const wait = checkNews(topic);
    paint();
    wait.then(paint);
    const timer = setInterval(() => { if (!box.isConnected) clearInterval(timer); else if (!document.hidden) checkNews(topic).then(paint); }, 60000); // checkNews tự bỏ qua khi chưa đủ 15 phút
  });
}

/* Nguồn dữ liệu ở cuối mỗi trang. */
export const sources = (lines) => html`<section class="src"><h2>${t('src.title')}</h2><ul>${lines.map(([label, href, note]) => html`<li>${href ? html`<a href="${href}" target="_blank" rel="noopener">${label}${icon('external-link')}</a>` : html`<b>${label}</b>`}${note && html`<span>${note}</span>`}</li>`)}</ul></section>`;
