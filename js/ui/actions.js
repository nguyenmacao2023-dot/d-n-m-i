// Mọi nút dùng chung khai báo data-action="..." và được xử lý tại đây.
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { goBack, refresh, navigate } from '../core/router.js';
import { AREAS } from '../core/config.js';
import { clearStore, readStore, writeStore } from '../core/storage.js';
import { signInDemo, signOut, AuthRequiredError } from '../services/session.js';
import { toggleFavorite, toggleFollow, getStore, deleteListing, markNotificationsRead, listNotifications } from '../services/marketplace.js';

export const getArea = () => { const a = readStore('area', ''); return AREAS.some((x) => x.id === a) ? a : ''; };

export function openLogin(message = 'Đăng nhập để dùng tính năng này.') {
  openSheet('Đăng nhập', html`<p class="sheet-text">${message}</p>
    <p class="notice">${icon('info')}<span>Đăng ký và đăng nhập bằng email sẽ mở khi dự án kết nối Supabase Auth. Hiện bạn có thể dùng tài khoản mẫu; dữ liệu chỉ lưu trên máy này.</span></p>
    <button class="btn btn-primary btn-block" data-action="login-demo">Dùng tài khoản mẫu</button>`);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Đã sao chép');
  } catch {
    toast(`Không sao chép được. Nội dung: ${text}`, 'error');
  }
}

export function directionsUrl(store) {
  const query = store.hasMap ? `${store.latitude},${store.longitude}` : store.address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function openLocation(store) {
  const { latitude: lat, longitude: lng } = store;
  const d = 0.004;
  const embed = store.hasMap && `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
  openSheet('Vị trí cửa hàng', html`
    ${embed ? html`<iframe class="map" src="${embed}" title="Bản đồ ${store.name}" loading="lazy" referrerpolicy="no-referrer"></iframe>`
      : html`<p class="notice">${icon('info')}<span>Cửa hàng chưa ghim vị trí trên bản đồ. Có thể tìm theo địa chỉ.</span></p>`}
    <p class="sheet-text"><b>${store.name}</b><br>${store.address}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="copy" data-text="${store.address}">${icon('copy')}Sao chép</button>
    <a class="btn btn-primary" href="${directionsUrl(store)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}Chỉ đường</a></div>`);
}

const handlers = {
  back: (el) => goBack(el.dataset.fallback),
  retry: () => refresh(),
  'close-sheet': closeSheet,
  menu: () => openSheet('Menu', html`<nav class="menu-list">${[
    ['#/kham-pha', 'compass', 'Tất cả tin đăng'], ['#/tai-khoan/da-luu', 'heart', 'Tin yêu thích'], ['#/tai-khoan/theo-doi', 'store', 'Cửa hàng đang theo dõi'],
    ['#/tai-khoan/cai-dat', 'settings', 'Cài đặt'], ['#/tai-khoan/tro-giup', 'circle-help', 'Trợ giúp và hỗ trợ'], ['#/gioi-thieu', 'info', 'Giới thiệu Chợ Tốt Macao'],
  ].map(([href, i, label]) => html`<a href="${href}">${icon(i)}<span>${label}</span>${icon('chevron-right')}</a>`)}</nav>`),
  area: () => openSheet('Chọn khu vực', html`<div class="option-list">${[{ id: '', name: 'Toàn Macao' }, ...AREAS].map((a) => html`
    <button data-action="set-area" data-id="${a.id}" aria-pressed="${String(a.id === getArea())}">${icon('map-pin')}<span>${a.name}</span>${a.id === getArea() && icon('check')}</button>`)}</div>`),
  'set-area': (el) => { writeStore('area', el.dataset.id); closeSheet(); refresh(); },
  login: () => openLogin(),
  'login-demo': async () => { await signInDemo(); closeSheet(); toast('Đã vào bằng tài khoản mẫu'); refresh(); },
  logout: async () => { await signOut(); toast('Đã đăng xuất'); navigate('#/tai-khoan'); refresh(); },
  favorite: async (el) => {
    const l = await toggleFavorite(el.dataset.id);
    document.querySelectorAll(`[data-action="favorite"][data-id="${CSS.escape(l.id)}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(l.isFavorited));
      b.setAttribute('aria-label', `${l.isFavorited ? 'Bỏ yêu thích' : 'Yêu thích'} ${l.title}`);
      const count = b.querySelector('[data-count]');
      if (count) count.textContent = l.favoriteCount;
    });
    toast(l.isFavorited ? 'Đã thêm vào tin yêu thích' : 'Đã bỏ yêu thích');
  },
  follow: async (el) => {
    const s = await toggleFollow(el.dataset.id);
    toast(s.isFollowed ? `Đang theo dõi ${s.name}` : `Đã bỏ theo dõi ${s.name}`);
    refresh();
  },
  copy: (el) => copy(el.dataset.text),
  location: async (el) => { const s = await getStore(el.dataset.id); if (s) openLocation(s); },
  share: async () => {
    if (navigator.share) { try { await navigator.share({ title: document.title, url: location.href }); } catch { /* người dùng đóng bảng chia sẻ */ } } else copy(location.href);
  },
  'ask-delete': (el) => openSheet('Xóa tin này?', html`<p class="sheet-text">“${el.dataset.title}” sẽ bị xóa khỏi máy này và không khôi phục được.</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">Giữ lại</button><button class="btn btn-danger" data-action="delete-listing" data-id="${el.dataset.id}">Xóa tin</button></div>`),
  'delete-listing': async (el) => { await deleteListing(el.dataset.id); closeSheet(); toast('Đã xóa tin'); refresh(); },
  'read-all': async () => { await markNotificationsRead((await listNotifications()).map((n) => n.id)); refresh(); },
  'ask-reset': () => openSheet('Xóa dữ liệu trên máy này?', html`<p class="sheet-text">Tin đã đăng thử, tin yêu thích, theo dõi và cài đặt sẽ bị xóa.</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">Giữ lại</button><button class="btn btn-danger" data-action="reset">Xóa dữ liệu</button></div>`),
  reset: () => { clearStore(); location.hash = '#/'; location.reload(); },
};

export function initActions() {
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || !handlers[el.dataset.action]) return;
    e.preventDefault();
    el.disabled = true; // chặn bấm hai lần khi đang gửi
    try {
      await handlers[el.dataset.action](el);
    } catch (error) {
      if (error instanceof AuthRequiredError) openLogin('Đăng nhập để lưu tin yêu thích và theo dõi cửa hàng.');
      else toast(error.message || 'Có lỗi xảy ra, hãy thử lại', 'error');
    } finally {
      el.disabled = false;
    }
  });
}
