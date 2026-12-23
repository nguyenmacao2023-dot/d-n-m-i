// Khu "Khám phá Macao": bốn thẻ dùng chung cho trang chủ và trang tổng hợp, khung tin gov.mo và bản đồ một điểm.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { formatDate, formatDateTime } from '../core/format.js';
import { openSheet, toast } from './overlay.js';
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
export const sectionCards = () => html`<div class="dc-grid">${SECTIONS.map(card)}</div>`;

/** Khu trên trang chủ. Chỉ là phần tóm tắt; nội dung từng mục tải khi mở mục đó. */
export const discoverBlock = () => html`<section class="dc" data-discover aria-labelledby="dc-title"><div class="dc-head"><span class="dc-pin">${icon('map-pin')}</span><h2 id="dc-title">${t('home.explore')}</h2>
  <a href="#/kham-pha-macao" aria-label="${t('list.viewAll')}: ${t('home.explore')}">${t('list.viewAll')}${icon('chevron-right')}</a><p>${t('dc.intro')}</p></div>${sectionCards()}</section>`;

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

/* ---- Tin gov.mo ---- */
const AGENCIES = ['CPSP', 'DSAL', 'DSI', 'PJ', 'DSAT', 'FSS'];
export const agencyName = (id) => (AGENCIES.includes(id) ? t(`agency.${id}`) : id);
const translated = (url) => `https://translate.google.com/translate?sl=zh-TW&tl=${lang === 'en' ? 'en' : 'vi'}&u=${encodeURIComponent(url)}`;
/** Tiêu đề giữ nguyên tiếng Trung của nguồn. extra(n): phần thêm, ví dụ liên kết tới bài tóm tắt. */
export const newsItem = (n, extra = null) => html`<article class="nw"><p class="nw-top"><span class="nw-tag is-${n.tag}">${t(`news.tag.${n.tag}`)}</span><span>${agencyName(n.agency)} · <time datetime="${n.at}">${formatDate(n.at)}</time></span></p>
  <h3 lang="zh-Hant">${n.title}</h3>${extra?.(n)}
  <p class="nw-links"><a href="${n.url}" target="_blank" rel="noopener">${t('news.original')}${icon('external-link')}</a>${lang !== 'zh-CN' && html`<a href="${translated(n.url)}" target="_blank" rel="noopener noreferrer">${t('news.translate')}${icon('languages')}</a>`}</p></article>`;

/** Khung tin tự tải và tự vẽ lại. pick lọc danh sách; none là câu hiện khi nguồn đọc được mà không có tin phù hợp. */
export function newsBox(topic, { limit = 5, title, none }) {
  return html`<section class="nw-box" data-news="${topic}" data-limit="${limit}" data-none="${none}"><div class="block-head"><h2>${title}</h2><button class="icon-btn" data-news-refresh aria-label="${t('news.refresh')}">${icon('refresh-cw')}</button></div><p class="nw-status" role="status" data-news-status></p><div data-news-list></div></section>`;
}
export function mountNews(root, { pick = () => true, extra = null } = {}) {
  root.querySelectorAll('[data-news]').forEach((box) => {
    const { news: topic, limit, none } = box.dataset;
    let all = false;
    const paint = () => {
      if (!box.isConnected) return;
      const { items, readAt, unread, status, old } = getNews(topic);
      const list = items?.filter(pick) ?? [];
      const time = readAt && formatDateTime(readAt);
      const missing = unread.length > 0 && t('news.unread', { list: unread.map(agencyName).join(', ') });
      box.querySelector('[data-news-refresh]').disabled = status === 'loading';
      box.querySelector('[data-news-status]').classList.toggle('is-bad', status === 'failed' || status === 'offline' || old);
      box.querySelector('[data-news-status]').textContent = [status === 'loading' ? t('news.loading') : !items ? t(status === 'offline' ? 'news.offlineNone' : 'news.failedNone') : status === 'ok' ? t(old ? 'news.oldAt' : 'news.readAt', { time }) : t(status === 'offline' ? 'news.offline' : 'news.failed', { time }), missing].filter(Boolean).join(' ');
      const shown = all ? list : list.slice(0, Number(limit));
      box.querySelector('[data-news-list]').innerHTML = String(html`${items && !list.length ? html`<p class="muted nw-none">${none}</p>` : ''}${shown.map((n) => newsItem(n, extra))}${list.length > shown.length && html`<button class="btn btn-quiet btn-block" data-news-all>${t('news.all', { n: list.length })}</button>`}`);
    };
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-news-all]')) { all = true; paint(); return; }
      if (!e.target.closest('[data-news-refresh]')) return;
      const wait = refreshNews(topic);
      paint();
      const said = await wait;
      paint();
      const { status } = getNews(topic);
      toast(t(said === 'fresh' ? 'news.justChecked' : status === 'ok' ? 'news.checked' : status === 'offline' ? 'news.offlineNone' : 'news.failedNone'), status === 'ok' ? 'ok' : 'error');
    });
    box.repaint = paint;
    const wait = checkNews(topic);
    paint();
    wait.then(paint);
  });
}

/* ---- Bản đồ và chỉ đường. Vị trí người dùng không gửi đi đâu: Google Maps tự hỏi quyền riêng của nó. ---- */
export const directionsTo = ({ lat, lng }, mode = 'walking') => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;
export function openMap({ lat, lng, name, text = '', mode }) {
  const d = 0.0035;
  openSheet(name, html`<iframe class="map" src="https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}" title="${t('store.mapOf', { name })}" loading="lazy" referrerpolicy="no-referrer"></iframe>
    <p class="sheet-text">${text && html`${text}<br>`}<small>${t('map.osm')}</small></p>
    <div class="btn-row"><a class="btn btn-quiet" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${t('map.big')}</a><a class="btn btn-primary" href="${directionsTo({ lat, lng }, mode)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a></div>`);
}

/* Nguồn dữ liệu ở cuối mỗi trang. */
export const sources = (lines) => html`<section class="src"><h2>${t('src.title')}</h2><ul>${lines.map(([label, href, note]) => html`<li>${href ? html`<a href="${href}" target="_blank" rel="noopener">${label}${icon('external-link')}</a>` : html`<b>${label}</b>`}${note && html`<span>${note}</span>`}</li>`)}</ul></section>`;
