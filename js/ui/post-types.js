// Các loại bài có thể đăng, dùng cho khối "Đăng tin nhanh" ở trang Chợ và đầu trang Đăng tin. Mỗi loại vào đúng biểu mẫu của nó.
import { t } from '../core/i18n.js';
import { hasFeature } from '../core/config.js';
import { html } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { getUser } from '../services/session.js';
import { icon } from './icons.js';
import { categoryIcon } from './components.js';
import { gem } from './sketch.js';

/** [mã, biểu tượng, màu, danh mục mở sẵn hoặc null nếu là trang khác, địa chỉ]. */
const TYPES = [
  ['ban', 'm-bag', 'v', 'thanh-ly'], ['phong', 'm-home', 'b', 'tim-tro'], ['viec', 'm-work', 'g', 'viec-lam'], ['dich-vu', 'm-tool', 'c', 'sua-chuyen-nha'],
  ['bai', 'm-chat', 'o', null, '#/viet-bai'], ['quan', 'm-food', 'r', null, '#/de-xuat-dia-diem'],
];
export const POST_TYPES = TYPES.map(([id, name, tone, category, href]) => ({ id, name, tone, category, href: href ?? `#/dang-tin?category=${category}` }));

/** Thổ địa hoặc chủ chợ hỏi thêm về một chỗ mình vừa thêm. Chỉ hỏi máy chủ khi máy này từng gửi chỗ nào. */
async function askedSpot() {
  if (!hasFeature('banDoViet') || !readStore('da-them-cho', false)) return '';
  try {
    const { myPlaces, askText } = await import('../services/places.js');
    const all = (await myPlaces()) ?? [];
    if (!all.some((p) => p.status === 'pending')) writeStore('da-them-cho', false);
    const p = all.find((x) => x.status === 'pending' && x.ask);
    return p ? html`<a class="notice" data-spot-asks href="#/de-xuat-dia-diem?sua=${p.id}">${icon('map-pin')}<span><b>${t('sug.askedOf', { name: p.name })}</b> ${askText(p.ask)}</span></a>` : '';
  } catch (error) { console.warn(error); return ''; }
}
/** Bot đang chờ câu trả lời thì nhắc ngay chỗ người gửi hay ghé: máy chưa bật thông báo vẫn biết. Phần tin chờ khá nặng nên chỉ tải khi máy này từng gửi tin chờ. */
export async function botAsks() {
  if (!getUser()) return '';
  const land = await askedSpot();
  if (!readStore('cho-bot', false)) return land;
  try {
    const { askedQuick, readQuickDraft } = await import('../services/quick.js');
    const [row, ...more] = await askedQuick();
    return row ? html`<a class="notice" data-bot-asks href="#/dang-nhanh">${icon('message-circle')}<span><b>${t('quick.asked', { title: readQuickDraft(row.draft).values.title })}${more.length ? ` (+${more.length})` : ''}</b></span></a>${land}` : land;
  } catch (error) { console.warn(error); return ''; }
}

const CAT = html`<img src="assets/brand/sen-chao.svg" alt="" width="84" height="84">`;

/** Một dòng ở đầu biểu mẫu tự điền: đổi ý thì vẫn nhờ mèo viết giúp được. Trang của mọi loại đăng đều mở đầu bằng dòng này
    (tests/trinh-duyet/kich-ban/28-mo-ung-dung.mjs kiểm). Database chưa có phần này thì trả về false. */
export const quickCard = () => hasFeature('dangNhanh') && html`<a class="qk is-line" href="#/dang-nhanh">${CAT}<span><b>${t('pw.cat')}</b><small>${t('pw.catText')}</small></span>${icon('chevron-right')}</a>`;

/** Khung đăng tin cùng Sen ở phần đầu trang Chợ: vào trang Đăng tin. */
export const senCard = () => hasFeature('dangNhanh') && html`<section class="qk is-sen" aria-label="${t('sc.title')}"><img src="assets/brand/sen-chao.svg" alt="" width="64" height="64"><div><h2>${t('sc.title')}</h2><p>${t('sc.text')}</p></div><a class="btn btn-primary" href="#/dang-tin">${icon('m-plus')}${t('sc.go')}</a></section>`;

/** Chiều còn lại của chợ: chưa thấy thứ mình cần thì đăng lên cho người có thấy. */
const NEEDS = [['thanh-ly', 'buy'], ['tim-tro', 'room'], ['viec-lam', 'job'], ['sua-chuyen-nha', 'service']];
/** Hai cách đăng: nhờ mèo viết, hoặc tự điền. Dùng cho trang Đăng tin và bảng mở từ nút Đăng. */
export const postWays = () => html`<div class="pw"><section class="pw-card is-on">${CAT}<div><h3>${t('pw.cat')}</h3><p>${t('pw.catText')}</p></div><a class="btn btn-primary" href="#/dang-nhanh">${icon('image-plus')}${t('pw.catGo')}</a></section>
  <section class="pw-card"><i>${icon('pencil')}</i><div><h3>${t('pw.self')}</h3><p>${t('pw.selfText')}</p></div><a class="btn btn-quiet" data-self href="#/dang-tin?cach=tu-dien">${t('pw.selfGo')}</a></section>
  <details class="pw-need"><summary>${t('pw.need')}</summary>${needRow()}</details>
  <p class="pw-also">${t('pw.also')} <a class="text-link" href="#/viet-bai">${t('pw.story')}</a> <a class="text-link" href="#/de-xuat-dia-diem">${t('pw.place')}</a></p></div>`;
const needRow = () => html`<div class="qp-need"><div class="qp-need-head"><b>${t('need.title')}</b><a class="text-link" href="#/kham-pha?tab=mua-ban&can=1">${t('need.see')}</a></div>
  <div class="chips chips-wrap">${NEEDS.map(([slug, key]) => html`<a class="chip" href="#/dang-tin?category=${slug}&can=1">${icon(categoryIcon(slug))}${t(`need.${key}`)}</a>`)}</div></div>`;

/** Khối ở trang Chợ. */
export const quickPost = () => html`<section class="qp" aria-label="${t('qp.title')}"><div class="qp-head"><h2>${t('qp.title')}</h2><a class="qp-go" href="#/dang-tin">${icon('m-plus')}${t('qp.go')}</a></div>
  <nav class="qp-types" aria-label="${t('qp.pick')}">${POST_TYPES.map((p) => html`<a href="${p.href}">${gem(p.name, p.tone)}<b>${t(`qp.${p.id}`)}</b></a>`)}</nav>${needRow()}</section>`;

/** Bảng mở ra từ nút Đăng. Chưa có phần mèo viết giúp thì chọn loại rồi tự điền. */
export const postSheet = () => html`<div class="post-sheet">${hasFeature('dangNhanh') ? postWays() : html`<nav class="qp-types" aria-label="${t('qp.pick')}">${POST_TYPES.map((p) => html`<a href="${p.href}">${gem(p.name, p.tone)}<b>${t(`qp.${p.id}`)}</b></a>`)}</nav>${needRow()}`}</div>`;

/** Hàng chọn loại ở đầu trang Đăng tin. Loại có biểu mẫu tin đăng thì đổi ngay tại chỗ (data-type), loại khác thì sang trang của nó. */
export const typePicker = (category = '') => html`<section class="qp pt" aria-label="${t('qp.title')}"><div class="qp-head"><h2>${t('qp.title')}</h2></div>
  <div class="qp-types">${POST_TYPES.map((p) => (p.category ? html`<button type="button" data-type="${p.category}" aria-pressed="${String(p.category === category)}">${gem(p.name, p.tone)}<b>${t(`qp.${p.id}`)}</b></button>` : html`<a href="${p.href}">${gem(p.name, p.tone)}<b>${t(`qp.${p.id}`)}</b></a>`))}</div></section>`;

/** Tin vừa đăng xong trong lần mở trang này: trang chi tiết hiện lời báo kèm việc làm tiếp. */
export const justPosted = new Set();
/** Tin đăng nhanh vừa duyệt mà người gửi chưa được báo: mã tin → mã người gửi. */
export const toTell = new Map();
/** Tin vừa duyệt xong: mã tin → số tin còn chờ, để trang tin có lối sang tin kế. */
export const leftToReview = new Map();

/** Thẻ Đăng tin nhanh còn trên màn hình, hoặc nút Đăng nổi đè lên khối chọn loại, thì ẩn nút đi: đã có đủ lối vào, che mất chỗ bấm thì khó dùng. */
export function mountQuickPost(root) {
  const box = root.querySelector('.qp');
  if (!box) return;
  const card = root.querySelector('.qk');
  const seen = new Set();
  const mark = (el) => ([e]) => { if (!box.isConnected) return; /* đã sang trang khác: js/main.js tự bỏ fab-away */ if (e.isIntersecting) seen.add(el); else seen.delete(el); document.body.classList.toggle('fab-away', seen.size > 0); };
  let watch = [];
  const look = () => {
    watch.forEach((w) => w.disconnect());
    seen.clear();
    if (!box.isConnected) { window.removeEventListener('resize', look); return; }
    const fab = document.querySelector('#nav .nav-post')?.getBoundingClientRect();
    if (!fab) return;
    // Có thẻ Đăng tin nhanh thì khối này chỉ cần tránh chỗ nút; không có thẻ thì khối này là lối vào chính, còn thấy nó là chưa cần nút.
    watch = [new IntersectionObserver(mark(box), card ? { rootMargin: `${-Math.round(fab.top + 16)}px 0px ${-Math.round(innerHeight - fab.bottom)}px 0px` } : {})];
    watch[0].observe(box);
    if (card) { watch.push(new IntersectionObserver(mark(card))); watch[1].observe(card); }
  };
  requestAnimationFrame(look);
  window.addEventListener('resize', look);
}
