// "Sen giúp bạn": một danh sách việc Sen làm được, dùng chung cho bảng mở từ mèo nổi, khối ở trang Chợ, nhóm ở Đời sống và Tất cả chức năng.
// Việc nào database hoặc trang chưa sẵn trên web chính thì ẩn ở đó; bản thử và chế độ Xem thử thấy đủ để soát giao diện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { icon } from './icons.js';
import { gem } from './sketch.js';

/** [mã, cờ hoặc '', địa chỉ hoặc '' nếu là việc mèo tự làm (data-sen-do), biểu tượng nét, biểu tượng trong Tất cả chức năng]. */
const HELP = [
  ['chup', 'chupHieu', '#/chup-la-hieu', 'm-cam', 'camera'],
  ['thu', 'vietThu', '#/viet-thu', 'm-pen', 'pencil'],
  ['dich', 'phienDich', '#/phien-dich', 'm-speak', 'languages'],
  ['talk', '', '', 'm-chat', 'message-circle'],
  ['post', 'dangNhanh', '#/dang-tin', 'm-news', 'file-text'],
];
const isOn = (flag) => !flag || isDemo || hasFeature(flag);
/** Các việc đang mở: { id, href, name (biểu tượng nét), badge }. only: chỉ lấy những mã này, theo đúng thứ tự của danh sách. */
export const senHelp = (only) => HELP.filter(([id, flag]) => isOn(flag) && (!only || only.includes(id))).map(([id, , href, name, badge]) => ({ id, href, name, badge }));

const CAT = html`<img src="assets/brand/sen-chao.svg" alt="" width="56" height="56">`;
/** Một ô có biểu tượng đá quý: liên kết, hoặc nút cho việc mèo tự làm (bấm ở đâu cũng được, ui/buddy.js nghe data-sen-do). */
export const senTile = ({ id, href, name }, tone) => (href
  ? html`<a href="${href}" data-sen-tile="${id}">${gem(name, tone)}<b>${t(`sg.${id}`)}</b></a>`
  : html`<button type="button" data-sen-do="${id}" data-sen-tile="${id}">${gem(name, tone)}<b>${t(`sg.${id}`)}</b></button>`);

/** Khối ở trang Chợ, ngay dưới ba ô lớn. Còn dưới hai ô thì chưa đáng một khối riêng. */
const HOME = ['chup', 'thu', 'dich', 'talk'];
export function senBlock() {
  let items = senHelp(HOME);
  // Web chính lúc các việc mới còn chờ bật: ô "Sen viết tin" vào thế chỗ trống, để lối đăng tin cùng Sen của thẻ cũ không mất.
  if (items.length < HOME.length) items = [...items, ...senHelp(['post'])];
  if (items.length < 2 && !isDemo) return '';
  return html`<section class="sen-giup" aria-label="${t('sg.title')}"><h2>${CAT}${t('sg.title')}</h2><nav class="gems" aria-label="${t('sg.title')}">${items.map((x) => senTile(x, 'o'))}</nav></section>`;
}

/** Thân của bảng "Sen giúp gì cho bạn?". Ba việc cũ của mèo (hướng dẫn, chơi, cho nghỉ) nằm ở hàng cuối. */
const row = ({ id, href, name }) => {
  const inner = html`${gem(name, 'o')}<span><b>${t(`sg.${id}Long`)}</b><small>${t(`sg.${id}Text`)}</small></span>${icon('chevron-right')}`;
  return href ? html`<a class="sen-row" href="${href}" data-sen="${id}">${inner}</a>` : html`<button type="button" class="sen-row" data-sen="${id}">${inner}</button>`;
};
const MORE = [['help', 'circle-help'], ['play', 'smile'], ['rest', 'clock']];
export const senSheetTitle = () => html`${CAT}<span>${t('sg.ask')}</span>`;
// Lớp sen-menu là tên cũ của bảng này: giữ lại để các bài thử và mã viết theo tên cũ vẫn tìm thấy.
export const senSheet = () => html`<div class="sen-rows sen-menu">${senHelp().map(row)}</div>
  <div class="sen-more" role="group" aria-label="${t('sg.more')}">${MORE.map(([id, name]) => html`<button type="button" class="chip" data-sen="${id}">${icon(name)}${t(`sen.menu.${id}`)}</button>`)}</div>`;
