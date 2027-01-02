// Các khối dựng theo bản phác thảo "Đêm Macao" (docs/GIAO-DIEN-DEM.md): cùng một mã cho hai kiểu, css/mau.css lo phần nhìn.
// Cơ bản: biểu tượng nét, thẻ phẳng. Nâng cao: ô đá quý, khung viền vàng, chữ có chân.
import { html } from '../core/html.js';
import { icon } from './icons.js';

/** Biểu tượng 3D bóng thật (.webp trong suốt tại assets/icons-3d/). */
export const ico3d = (name, cls = '') => html`<img class="cvm-ico3d ${cls}" src="assets/icons-3d/${name}.webp" alt="" width="48" height="48" decoding="async">`;
/** Một ô chức năng. tone: g b o v r c y s (bảng màu trong css/mau.css). */
export const gem = (name, tone) => html`<span class="gem is-${tone}">${icon(name)}</span>`;
export const gemLink = ([href, name, label, tone, pic]) => html`<a href="${href}">${pic ? ico3d(pic) : gem(name, tone)}<b>${label}</b></a>`;
export const gemGrid = (items, label) => html`<nav class="gems" aria-label="${label}">${items.map(gemLink)}</nav>`;

/** Đầu trang của năm mục chính: tên trang bên trái, nút bên phải. */
export const pageHead = (title, actions = '') => html`<header class="page-head"><h1>${title}</h1><div class="page-head-actions">${actions}</div></header>`;
/** Tiêu đề khu vực; kiểu Nâng cao có nét vàng trang trí. */
export const secHead = (title, href = '', more = '') => html`<div class="sec-head"><h2>${title}</h2>${href && html`<a href="${href}">${more}${icon('chevron-right')}</a>`}</div>`;
