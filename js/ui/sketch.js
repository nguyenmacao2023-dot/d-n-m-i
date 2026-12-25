// Các khối dựng theo bản phác thảo "Đêm Macao" (docs/GIAO-DIEN-DEM.md): cùng một mã cho hai kiểu, css/mau.css lo phần nhìn.
// Cơ bản: biểu tượng nét, thẻ phẳng. Nâng cao: ô đá quý, khung viền vàng, chữ có chân.
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { buddyButton } from './buddy.js';

/** Một ô chức năng. tone: g b o v r c y s (bảng màu trong css/mau.css). */
export const gem = (name, tone) => html`<span class="gem is-${tone}">${icon(name)}</span>`;
export const gemLink = ([href, name, label, tone]) => html`<a href="${href}">${gem(name, tone)}<b>${label}</b></a>`;
export const gemGrid = (items, label) => html`<nav class="gems" aria-label="${label}">${items.map(gemLink)}</nav>`;

/** Đầu trang của năm mục chính: tên trang bên trái, nút bên phải. */
export const pageHead = (title, actions = '') => html`<header class="page-head"><h1>${title}</h1><div class="page-head-actions">${buddyButton()}${actions}</div></header>`;
/** Tiêu đề khu vực; kiểu Nâng cao có nét vàng trang trí. */
export const secHead = (title, href = '', more = '') => html`<div class="sec-head"><h2>${title}</h2>${href && html`<a href="${href}">${more}${icon('chevron-right')}</a>`}</div>`;
