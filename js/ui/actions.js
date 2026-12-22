// Mọi nút dùng chung khai báo data-action="..." và được xử lý tại đây.
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { goBack, refresh, navigate } from '../core/router.js';
import { AREAS } from '../core/config.js';
import { clearStore, readStore, writeStore } from '../core/storage.js';
import { signInDemo, signOut, requireUser, AuthRequiredError } from '../services/session.js';
import { deletePost, deleteComment, toggleLike, toggleFollowUser, setProfilePublic, reportContent, getPerson, getPost, REPORT_REASONS, LIMITS } from '../services/social.js';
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

// Trong dòng tin chỉ đổi nút tại chỗ: tải lại sẽ xếp hạng lại và làm bài viết nhảy vị trí.
function afterFollow(action, id, isFollowed) {
  closeSheet();
  if (!document.querySelector('#main .feed')) { refresh(); return; }
  document.querySelectorAll(`[data-action="${action}"][data-id="${CSS.escape(id)}"]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(isFollowed));
    b.textContent = isFollowed ? 'Đang theo dõi' : 'Theo dõi';
  });
}

async function openPostMenu({ id, mine, type, listing }) {
  const author = type === 'listing' ? (await getPost(id))?.author : null;
  const row = (attrs, i, label) => html`<button ${attrs}>${icon(i)}<span>${label}</span></button>`;
  const path = type === 'listing' ? `#/tin/${listing}` : `#/bai/${id}`;
  openSheet('Tùy chọn', html`<div class="menu-list">
    ${mine === 'true' && type === 'community' && html`<a href="#/bai/${id}/sua">${icon('pencil')}<span>Sửa bài viết</span></a>
      ${row(html`data-action="ask-delete-post" data-id="${id}"`, 'trash-2', 'Xóa bài viết')}`}
    ${mine === 'true' && type === 'listing' && html`<a href="#/tai-khoan/bai-dang">${icon('settings')}<span>Quản lý tin đăng</span></a>`}
    ${author?.canFollow && !author.isMe && row(html`data-action="${author.kind === 'store' ? 'follow' : 'follow-user'}" data-id="${author.id}"`, author.isFollowed ? 'check' : 'user-plus', `${author.isFollowed ? 'Bỏ theo dõi' : 'Theo dõi'} ${author.name}`)}
    ${row(html`data-action="copy" data-text="${new URL(path, location.href).href}"`, 'copy', 'Sao chép liên kết')}
    ${mine !== 'true' && row(html`data-action="report" data-type="${type === 'listing' ? 'listing' : 'post'}" data-id="${type === 'listing' ? listing : id}"`, 'flag', type === 'listing' ? 'Báo cáo tin' : 'Báo cáo bài viết')}</div>`);
}

function openReport({ type, id }) {
  requireUser();
  const el = openSheet('Báo cáo nội dung', html`<form class="form"><fieldset class="radios"><legend>Có vấn đề gì?</legend>
      ${Object.entries(REPORT_REASONS).map(([k, label]) => html`<label><input type="radio" name="reason" value="${k}" required><span>${label}</span></label>`)}</fieldset>
    <label class="field"><span>Chi tiết (bắt buộc nếu chọn lý do khác)</span><textarea name="details" rows="3" maxlength="${LIMITS.report}"></textarea><em class="error"></em></label>
    <p class="notice">${icon('info')}<span>Báo cáo không tự xóa nội dung. Bản demo chỉ lưu báo cáo trên máy này, chưa gửi tới quản trị viên.</span></p>
    <button class="btn btn-primary btn-block">Lưu báo cáo</button></form>`);
  el.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { reason, details } = Object.fromEntries(new FormData(e.target));
    try {
      await reportContent({ targetType: type, targetId: id, reason, details });
      closeSheet();
      toast('Đã lưu báo cáo trên máy này');
    } catch (error) { e.target.querySelector('.error').textContent = error.message; }
  });
}

const handlers = {
  back: (el) => goBack(el.dataset.fallback),
  retry: () => refresh(),
  'close-sheet': closeSheet,
  menu: () => openSheet('Menu', html`<nav class="menu-list">${[
    ['#/kham-pha?tab=mua-ban', 'tag', 'Tất cả tin rao vặt'], ['#/tai-khoan/da-luu', 'heart', 'Tin yêu thích'], ['#/tai-khoan/theo-doi', 'store', 'Cửa hàng đang theo dõi'],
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
    afterFollow('follow', s.id, s.isFollowed);
  },
  'follow-user': async (el) => {
    const p = await toggleFollowUser(el.dataset.id);
    toast(p.isFollowed ? `Đang theo dõi ${p.displayName}` : `Đã bỏ theo dõi ${p.displayName}`);
    afterFollow('follow-user', p.id, p.isFollowed);
  },
  like: async (el) => {
    const p = await toggleLike(el.dataset.id);
    document.querySelectorAll(`[data-action="like"][data-id="${CSS.escape(p.id)}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(p.isLiked));
      b.querySelector('[data-count]').textContent = p.likeCount || '';
    });
  },
  'post-menu': (el) => openPostMenu(el.dataset),
  'ask-delete-post': (el) => openSheet('Xóa bài viết?', html`<p class="sheet-text">Bài viết và bình luận của bạn trong bài sẽ bị xóa, không khôi phục được.</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">Giữ lại</button><button class="btn btn-danger" data-action="delete-post" data-id="${el.dataset.id}">Xóa bài</button></div>`),
  'delete-post': async (el) => { await deletePost(el.dataset.id); closeSheet(); toast('Đã xóa bài viết'); if (location.hash.startsWith('#/bai/')) goBack('#/kham-pha'); else refresh(); },
  'delete-comment': async (el) => { await deleteComment(el.dataset.id); toast('Đã xóa bình luận'); refresh(); },
  report: (el) => openReport(el.dataset),
  privacy: async () => { const me = requireUser(); const p = await getPerson(me.id); await setProfilePublic(!p.isPublic); toast(p.isPublic ? 'Hồ sơ đã chuyển sang riêng tư' : 'Hồ sơ đã công khai'); refresh(); },
  copy: (el) => copy(el.dataset.text),
  location: async (el) => { const s = await getStore(el.dataset.id); if (s) openLocation(s); },
  share: async (el) => {
    const url = el.dataset.path ? new URL(el.dataset.path, location.href).href : location.href;
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); } catch { /* người dùng đóng bảng chia sẻ */ } } else copy(url);
  },
  'ask-delete': (el) => openSheet('Xóa tin này?', html`<p class="sheet-text">“${el.dataset.title}” sẽ bị xóa khỏi máy này và không khôi phục được.</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">Giữ lại</button><button class="btn btn-danger" data-action="delete-listing" data-id="${el.dataset.id}">Xóa tin</button></div>`),
  'delete-listing': async (el) => { await deleteListing(el.dataset.id); closeSheet(); toast('Đã xóa tin'); refresh(); },
  'read-all': async () => { await markNotificationsRead((await listNotifications()).map((n) => n.id)); refresh(); },
  'ask-reset': () => openSheet('Xóa dữ liệu trên máy này?', html`<p class="sheet-text">Bài viết, bình luận, tin đã đăng thử, tin yêu thích, theo dõi và cài đặt sẽ bị xóa.</p>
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
      if (error instanceof AuthRequiredError) openLogin('Đăng nhập để thích, bình luận, theo dõi và báo cáo.');
      else toast(error.message || 'Có lỗi xảy ra, hãy thử lại', 'error');
    } finally {
      el.disabled = false;
    }
  });
}
