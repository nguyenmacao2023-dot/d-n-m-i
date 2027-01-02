import { t } from './core/i18n.js';
import { html } from './core/html.js';
import { route, match, startRouter, navigate, buildHash, replaceRoute, refresh, parseHash } from './core/router.js';
import { version, newVisit, keepShot, recallShot } from './core/fresh.js';
import { CONFIG, ENVIRONMENT, SUPABASE_URL, isDemo, hasFeature } from './core/config.js';
import { readStore, writeStore } from './core/storage.js';
import { applyMode } from './core/mode.js';
import { watchTheme } from './core/theme.js';
import { readEmailLink, finishOAuth } from './services/supabase.js';
import { initBuddy } from './ui/buddy.js';
import { initOverlay, openSheet, closeSheet, toast } from './ui/overlay.js';
import { postSheet } from './ui/post-types.js';
import { initActions, getArea } from './ui/actions.js';
import { initKeyboard } from './ui/keyboard.js';
import { mountAutoTranslate } from './ui/dich-cong.js';
import { icon } from './ui/icons.js';
import { skeleton, errorState, notFound, topBar } from './ui/components.js';
import { getUser, loadProfile, onSessionChange } from './services/session.js';
import { countUnread } from './services/marketplace.js';
import { countMessages, onRead, resendAll } from './services/chat.js';
import { initRealtime, onPing } from './services/realtime.js';
import { initPush } from './services/push.js';
import { startInstall } from './ui/install-bar.js';
import { openGate } from './ui/auth.js';
import { homePage } from './pages/home.js';
import { functionsPage, livingPage, storesPage, ratesPage } from './pages/functions.js';
import { categoryPage } from './pages/browse.js';
import { feedPage } from './pages/feed.js';
import { watchVideos } from './ui/video.js';

// Mã của trang nào chỉ tải khi mở trang đó. Trang chủ, danh mục và cộng đồng luôn có sẵn; các trang hay mở tiếp theo được tải lúc máy rảnh (warm, cuối tệp).
// Tab mở từ trước lần cập nhật website: tệp trang mới đòi một tên mà mã lõi cũ chưa có (SyntaxError), bấm Thử lại mãi cũng vậy. Tải lại cả ứng dụng, đúng một lần.
const RELOADED = 'ctm17:tai-lai';
const flag = (on) => { try { if (on === undefined) return Boolean(sessionStorage.getItem(RELOADED)); if (on) sessionStorage.setItem(RELOADED, '1'); else sessionStorage.removeItem(RELOADED); return true; } catch { return false; } };
// Safari (và một số trình duyệt khác) nhớ luôn lần tải tệp bị hỏng: gọi lại vẫn lỗi dù mạng đã về, chỉ tải lại cả ứng dụng mới được.
const failed = new Set();
const reachable = (file) => fetch(new URL(file, import.meta.url), { cache: 'no-store' }).then((r) => r.ok, () => false);
const restart = () => { location.reload(); return new Promise(() => {}); };
async function load(file) {
  try {
    const page = await import(file);
    if (flag()) flag(false);
    return page;
  } catch (error) {
    if (error instanceof SyntaxError) {
      if (flag() || !flag(true)) throw error; // không ghi được dấu thì thôi, kẻo tải lại mãi
      return restart();
    }
    // Hỏng lần nữa (bấm Thử lại, mở lại trang) mà tệp đã lấy được: trình duyệt đang giữ lỗi cũ. Còn mất mạng thì đừng tải lại, kẻo mất luôn ứng dụng.
    if (failed.has(file) && await reachable(file)) return restart();
    failed.add(file);
    throw error;
  }
}
const later = (file, name) => async (...args) => (await load(file))[name](...args);
route('/', homePage);
route('/gioi-thieu', later('./pages/onboarding.js', 'onboardingPage'));
route('/kham-pha', feedPage);
route('/viet-bai', later('./pages/post-view.js', 'writePage'));
route('/bai/:id', later('./pages/post-view.js', 'postPageView'));
route('/bai/:id/sua', later('./pages/post-view.js', 'editPage'));
route('/nguoi-dung/:id', later('./pages/person.js', 'personPage'));
route('/danh-muc', functionsPage);
route('/song-o-macao', livingPage);
route('/danh-muc/:slug', categoryPage);
route('/ty-gia', ratesPage);
route('/ho-tro', later('./pages/ho-tro.js', 'supportPage'));
route('/tinh-luong', later('./pages/pay.js', 'payPage'));
route('/chia-tien', later('./pages/split.js', 'splitPage'));
route('/giay-to', later('./pages/papers.js', 'papersPage'));
// Bố cục "Sen giúp bạn": lộ trình tuần đầu và lịch ca.
route('/tuan-dau', later('./pages/tuan-dau.js', 'weekPage'));
route('/lich-ca', later('./pages/lich-ca.js', 'shiftsPage'));
route('/so-gui-tien', later('./pages/remit.js', 'remitPage'));
route('/cau-noi', later('./pages/phrases.js', 'phrasesPage'));
route('/lich', later('./pages/calendar.js', 'calendarPage'));
route('/thoi-tiet', later('./pages/weather.js', 'weatherPage'));
route('/kham-pha-macao', later('./pages/discover.js', 'discoverPage'));
route('/xe-buyt', later('./pages/bus.js', 'busPage'));
route('/xe-buyt/tuyen/:id', later('./pages/bus.js', 'busRoutePage'));
route('/xe-buyt/tram/:id', later('./pages/bus.js', 'busStopPage'));
route('/dia-diem', later('./pages/places.js', 'placesPage'));
route('/dia-diem/:id', later('./pages/places.js', 'placePage'));
route('/de-xuat-dia-diem', later('./pages/suggest-place.js', 'suggestPlacePage'));
route('/gop-anh', later('./pages/shot-help.js', 'shotHelpPage'));
route('/macao-theo-gio/:buoi', later('./pages/buoi.js', 'dayPage'));
route('/macao-ve-dem', later('./pages/night.js', 'nightPage'));
route('/macao-ve-dem/ban-do', later('./pages/night.js', 'nightMapPage'));
route('/macao-ve-dem/:id', later('./pages/night.js', 'nightPlacePage'));
route('/quanh-day', later('./pages/near.js', 'nearPage'));
route('/quanh-day/viet', later('./pages/near.js', 'nearNewPage')); // phải đứng trước /quanh-day/:id
route('/quanh-day/:id', later('./pages/near.js', 'nearStoryPage'));
route('/ban-do', later('./pages/vn-map.js', 'mapPage'));
route('/ban-do-macao', later('./pages/vn-map.js', 'mapPage')); // địa chỉ cũ ở bản Preview
route('/ban-do/:id', later('./pages/vn-map.js', 'mapPlacePage'));
route('/goc-anh', later('./pages/snaps.js', 'snapsPage'));
route('/su-kien', later('./pages/events.js', 'eventsPage'));
route('/su-kien/:id', later('./pages/events.js', 'eventPage'));
route('/co-quan', later('./pages/agencies.js', 'agenciesPage'));
route('/co-quan/:id', later('./pages/agencies.js', 'agencyPage'));
route('/phap-luat', later('./pages/law.js', 'lawPage'));
route('/phap-luat/:id', later('./pages/law.js', 'lawArticlePage'));
route('/da-xem', later('./pages/saved.js', 'seenPage'));
route('/to-roi/:kind/:id', later('./pages/flyer.js', 'flyerPage'));
route('/moi-ban-be', later('./pages/flyer.js', 'invitePage'));
route('/so-sanh', later('./pages/compare.js', 'comparePage'));
route('/tim-kiem-da-luu', later('./pages/saved.js', 'searchesPage'));
route('/tin/:id', later('./pages/listing.js', 'listingPage'));
route('/tin/:id/lien-he', later('./pages/store.js', 'listingContactPage'));
route('/tin/:id/sua', later('./pages/post.js', 'editListingPage'));
route('/cua-hang', storesPage);
route('/cua-hang/:id', later('./pages/store.js', 'storePage'));
route('/cua-hang/:id/lien-he', later('./pages/store.js', 'storeContactPage'));
route('/cua-hang/:id/sua', later('./pages/store-form.js', 'editStorePage'));
route('/cua-hang/:id/trang', later('./pages/shop-edit.js', 'shopEditPage'));
route('/cua-hang/:id/nha', later('./pages/shop-map.js', 'shopMapPage'));
route('/mo-cua-hang', later('./pages/store-form.js', 'newStorePage'));
route('/tai-khoan/cua-hang', later('./pages/store-form.js', 'myStoresPage'));
route('/xin-lam-thuong-gia', later('./pages/merchant.js', 'merchantPage'));
route('/dang-tin', later('./pages/post.js', 'postPage'));
route('/thong-bao', later('./pages/account.js', 'notificationsPage'));
route('/tai-khoan', later('./pages/account.js', 'profilePage'));
route('/tai-khoan/bai-dang', later('./pages/account.js', 'myListingsPage'));
route('/tai-khoan/da-luu', later('./pages/account.js', 'favoritesPage'));
route('/tai-khoan/theo-doi', later('./pages/account.js', 'followingPage'));
route('/tai-khoan/bao-cao', later('./pages/account.js', 'reportsPage'));
route('/tai-khoan/tin-nhan', later('./pages/chat.js', 'inboxPage'));
route('/tro-chuyen/:id', later('./pages/chat.js', 'threadPage'));
route('/tai-khoan/cai-dat', later('./pages/account.js', 'settingsPage'));
route('/tro-ly', later('./pages/guide.js', 'guidePage'));
route('/tai-khoan/tro-giup', later('./pages/account.js', 'helpPage'));
route('/tai-khoan/ho-so', later('./pages/account.js', 'editProfilePage'));
route('/mat-khau-moi', later('./pages/account.js', 'passwordPage'));
route('/ma-khoi-phuc', later('./pages/account.js', 'recoveryPage'));
route('/xoa-tai-khoan', later('./pages/delete-account.js', 'deleteAccountPage'));
route('/dang-nhanh', hasFeature('dangNhanh') ? later('./pages/compose.js', 'composePage') : later('./pages/post.js', 'postPage'));
route('/duyet-tin', later('./pages/quick.js', 'reviewQuickPage'));
if (hasFeature('dangNhanh')) route('/nhap-tin', later('./pages/quick.js', 'manyQuickPage'));
route('/van-phong', later('./pages/office.js', 'officePage'));
route('/quan-tri', later('./pages/admin.js', 'adminPage'));
// ---- Chụp là hiểu và Viết giúp thư (docs/CHUP-LA-HIEU.md). Trên web chính chỉ có khi bật cờ chupHieu, vietThu; chế độ xem thử luôn có, vì chỉ là kết quả mẫu. ----
if (isDemo || hasFeature('chupHieu')) route('/chup-la-hieu', later('./pages/chup-hieu.js', 'chupHieuPage'));
if (isDemo || hasFeature('vietThu')) route('/viet-thu', later('./pages/viet-thu.js', 'vietThuPage'));

// Nói hộ và Kiểm tra lừa đảo: theo cờ phienDich, luaDao trong js/core/config.js.
route('/phien-dich', later('./pages/noi-ho.js', 'noiHoPage'));
if (hasFeature('luaDao')) route('/kiem-tra-lua-dao', later('./pages/lua-dao.js', 'scamPage'));

// Tiếng Quảng mỗi ngày: theo cờ quangMoiNgay trong js/core/config.js. Chạy trên máy, tiến độ ở js/core/tieng-quang.js.
if (hasFeature('quangMoiNgay')) route('/tieng-quang-moi-ngay', later('./pages/tieng-quang.js', 'quangPage'));
// Thiệp của Sen: chạy hoàn toàn trên máy; lối vào theo cờ thiepSen trong js/core/config.js.
route('/thiep', later('./pages/thiep.js', 'thiepPage'));
// Biên bản nhận phòng bằng ảnh: chạy hoàn toàn trên máy (IndexedDB), theo cờ bienBanPhong trong js/core/config.js.
if (hasFeature('bienBanPhong')) route('/bien-ban-phong', later('./pages/bien-ban.js', 'bienBanPage'));
if (hasFeature('bienBanPhong')) route('/bien-ban-phong/:id', later('./pages/bien-ban.js', 'bienBanViewPage'));
// Chủ nhật này làm gì và Nơi nói tiếng của bạn: theo cờ cuoiTuan, noiTiengBan trong js/core/config.js. Cả hai chỉ đọc dữ liệu web đã có.
if (hasFeature('cuoiTuan')) route('/cuoi-tuan', later('./pages/cuoi-tuan.js', 'weekendPage'));
if (hasFeature('noiTiengBan')) route('/noi-tieng-ban', later('./pages/noi-tieng.js', 'tonguesPage'));
// Trang quán làm sẵn: báo cáo tuần của chủ cửa hàng (cờ baoCaoQuan) và "Nhận quán" cho nơi trên bản đồ chưa có chủ (cờ nhanQuan). Tờ mời quán nằm ở #/to-roi/moi-quan/:id.
if (hasFeature('baoCaoQuan')) route('/quan-cua-toi/tuan', later('./pages/quan.js', 'weekPage'));
if (hasFeature('nhanQuan')) route('/nhan-quan/:id', later('./pages/quan.js', 'claimPage'));
// Sáng nay ở Macao: theo cờ sangNay trong js/core/config.js. Luật soạn câu ở js/core/sang-nay.js, chạy trên máy.
if (hasFeature('sangNay')) route('/sang-nay', later('./pages/sang-nay.js', 'morningPage'));
// ---- Thực đơn nhiều thứ tiếng: theo cờ thucDon trong js/core/config.js (cần thuc_don.sql và hàm thuc-don); chế độ xem thử luôn có, vì chỉ là dữ liệu mẫu. ----
if (isDemo || hasFeature('thucDon')) route('/thuc-don', later('./pages/thuc-don.js', 'menuHomePage'));
if (isDemo || hasFeature('thucDon')) route('/cua-hang/:id/thuc-don', later('./pages/thuc-don.js', 'menuPage'));
if (isDemo || hasFeature('thucDon')) route('/cua-hang/:id/thuc-don/sua', later('./pages/thuc-don.js', 'menuEditPage'));
// Mục tiêu của tôi và Macao của tôi: chạy hoàn toàn trên máy; theo cờ mucTieu, macaoCuaToi trong js/core/config.js.
if (hasFeature('mucTieu')) route('/muc-tieu', later('./pages/muc-tieu.js', 'goalPage'));
if (hasFeature('macaoCuaToi')) route('/macao-cua-toi', later('./pages/macao-cua-toi.js', 'myMacaoPage'));
// Lương thật của nghề mình: theo cờ luongNghe trong js/core/config.js (cần supabase/proposals/luong_nghe.sql).
if (hasFeature('luongNghe')) route('/luong-nghe', later('./pages/luong-nghe.js', 'payReportPage'));
// Bản đồ cá nhân: tự gắn và lưu điểm cần lưu ý trên máy người dùng; theo cờ banDoCaNhan trong js/core/config.js.
if (hasFeature('banDoCaNhan')) route('/ban-do-cua-toi', later('./pages/ban-do-ca-nhan.js', 'myMapPage'));
// Nhóm tương trợ: nhóm theo chủ đề, bài viết, hẹn gặp và bản đồ nhóm; theo cờ nhom trong js/core/config.js.
if (hasFeature('nhom')) route('/nhom', later('./pages/nhom.js', 'groupsPage'));
if (hasFeature('nhom')) route('/nhom/:id', later('./pages/nhom.js', 'groupDetailPage'));
// Bạn bè 2 chiều và mã QR kết bạn: theo cờ banBe trong js/core/config.js (cần supabase/proposals/ban_be.sql).
if (hasFeature('banBe')) route('/ban-be', later('./pages/ban-be.js', 'friendsPage'));
if (hasFeature('banBe')) route('/ket-ban/:code', later('./pages/ban-be.js', 'friendCodePage'));

// Mở từ liên kết chia sẻ thì api/page.mjs đã ghi mô tả riêng của tin: để yên.
applyMode();
watchTheme();
if (!document.documentElement.dataset.shared) document.querySelector('meta[name=description]').content = t('app.description');
const main = document.getElementById('main');
watchVideos(main);
const nav = document.getElementById('nav');
nav.setAttribute('aria-label', t('nav.label'));
const NAV = [['home', '#/', 'm-bag', t('nav.market')], ['living', '#/song-o-macao', 'm-tool', t('nav.livingShort')], ['explore', '#/kham-pha?tab=cong-dong', 'm-people', t('nav.explore')], ['messages', '#/tai-khoan/tin-nhan', 'm-chat', t('account.messages')], ['profile', '#/tai-khoan', 'm-user', t('nav.me')]];
// Các trang đời sống hằng ngày được đánh dấu ở mục "Sống ở Macao" trên thanh dưới.
const LIVING = /^#\/(song-o-macao|macao-ve-dem|macao-theo-gio|ty-gia|thoi-tiet|lich|xe-buyt|dia-diem|ban-do|ban-do-cua-toi|co-quan|su-kien|phap-luat|giay-to|tinh-luong|chia-tien|so-gui-tien|cau-noi|goc-anh|kham-pha-macao|tuan-dau|lich-ca|phien-dich|chup-la-hieu|viet-thu|tieng-quang-moi-ngay|thiep|sang-nay|muc-tieu|macao-cua-toi|luong-nghe|bien-ban-phong|cuoi-tuan|noi-tieng-ban)(?![a-z-])/;
// Nút Đăng tin nổi ở các trang dạo xem tin (Chợ, danh mục, danh sách Mua bán, trang của mục Cộng đồng). Đời sống, Tôi, Tất cả chức năng và danh sách cửa hàng
// không liên quan tới đăng tin: ở đó nút chỉ che nội dung. Trang có ô nhập hoặc thanh hành động cũng không có nút.
const FAB = ['home', 'explore'];
const NO_FAB = /^#\/(danh-muc|cua-hang)(\?.*)?$/;

// Có Sen viết giúp thì nút Đăng vào thẳng trang Đăng tin; chưa có thì mở bảng chọn loại (mở trong thẻ mới vẫn tới trang Đăng tin).
nav.addEventListener('click', (e) => {
  if (hasFeature('dangNhanh') || !e.target.closest('.nav-post') || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openSheet(t('qp.title'), postSheet(), 'is-post');
});

let unread = 0;
let chats = 0;
const short = (n) => (n > 99 ? '99+' : String(n));
function paintNav(current) {
  const active = current && LIVING.test(hashNow()) ? 'living' : current;
  // Dòng tin Cộng đồng đã có ô viết bài và ô Đăng tin ở đầu: nút nổi chỉ che bài.
  const fab = FAB.includes(active) && !NO_FAB.test(hashNow()) && !(active === 'explore' && /^#\/kham-pha(?![a-z-])/.test(hashNow())) && !/^#\/(macao-ve-dem|macao-theo-gio|ban-do|quanh-day|dia-diem|nhom|viet-bai|de-xuat-dia-diem|van-phong|phien-dich)(?![a-z-])/.test(hashNow()) // trang bản đồ, danh sách địa điểm: nút nổi che thẻ; trang viết bài, đề xuất: che nút của biểu mẫu
    && !main.querySelector('form.form'); // trang có biểu mẫu (sửa tin, hồ sơ, cửa hàng, xóa tài khoản...): che nút Lưu
  document.body.classList.toggle('has-fab', fab);
  nav.innerHTML = String(html`${NAV.map(([key, href, i, label]) => html`<a href="${href}" class="nav-${key}" ${key === active ? html`aria-current="page"` : ''}><span>${icon(i)}${key === 'messages' && chats > 0 && html`<i class="dot">${short(chats)}</i>`}</span>${label}</a>`)}${fab && html`<a href="#/dang-tin" class="nav-post" aria-label="${t('nav.post')}">${icon('m-plus')}${t('nav.postShort')}</a>`}`);
  paintBells();
}
// Số thông báo chưa đọc trên các nút chuông của trang đang mở.
const paintBells = () => main.querySelectorAll('[data-unread]').forEach((el) => {
  el.hidden = !unread;
  el.textContent = short(unread);
});

let shownNav = null;
const countChats = async () => { const before = chats; const n = await countMessages(); if (n !== chats) { chats = n; paintNav(shownNav); } return n > before; };

/* Mở trang nhanh: bắt đầu tải ngay khi ngón tay chạm vào liên kết, và hiện lại bản vừa xem trong lúc tải bản mới. */
const hashNow = () => location.hash || '#/';
const who = () => `${getUser()?.id ?? ''}|${getArea()}`;
// Chỉ các trang đọc. Trang có form, trang bài viết (ô bình luận) và cuộc trò chuyện luôn tải mới.
const KEEP = /^#\/(kham-pha|thong-bao|ban-be|danh-muc|danh-muc\/[^/?]+|cua-hang|cua-hang\/[^/?]+|tin\/[^/?]+|nguoi-dung\/[^/?]+|ty-gia|tai-khoan|tai-khoan\/(bai-dang|da-luu|theo-doi|tin-nhan))?(\?(?!.*\b(q|searching)=).*)?$/;
const AHEAD = /^#\/(kham-pha|danh-muc|danh-muc\/[^/?]+|cua-hang|cua-hang\/[^/?]+|tin\/[^/?]+|bai\/[^/?]+|nguoi-dung\/[^/?]+|tai-khoan)?(\?.*)?$/;
let ahead = null;
let aheadTimer;
const stamp = () => `${version()}|${who()}`;
function loadAhead(hash) {
  const { path, query } = parseHash(hash);
  const found = match(path);
  if (!found || ahead?.hash === hash) return;
  if (path !== shownPath) newVisit();
  ahead = { hash, stamp: stamp(), at: Date.now(), view: found.page(found.params, query) };
  ahead.view.catch(() => {}); // lỗi sẽ được xử lý khi trang thật sự mở
}
document.addEventListener('pointerdown', (e) => {
  const hash = e.button === 0 && e.target.closest?.('a[href^="#/"]')?.getAttribute('href');
  clearTimeout(aheadTimer);
  // Chạm bằng ngón tay có thể là bắt đầu cuộn: đợi một chút mới tải.
  if (hash && hash !== hashNow() && AHEAD.test(hash)) aheadTimer = setTimeout(loadAhead, e.pointerType === 'mouse' ? 0 : 50, hash);
});
['pointercancel', 'scroll'].forEach((name) => document.addEventListener(name, () => clearTimeout(aheadTimer), { passive: true, capture: true }));
// Liên kết vừa bấm mờ đi ngay, để người dùng biết máy đã nhận trong lúc chờ máy chủ ở xa trả lời.
let tapped = null;
document.addEventListener('click', (e) => { tapped = e.target.closest?.('#main a[href^="#/"]') ?? null; }, true);

let run = 0;
let shownPath = null;
let shownAt = ''; // địa chỉ khớp với nội dung đang hiện: khác shown.hash khi trang tự đổi địa chỉ, ví dụ đang gõ tìm
let shown = null; // trang đang hiện: { hash, who, view, body }

// Vẽ lại cùng một trang: dùng lại ảnh đã tải và các phần tải sau, để không nháy và không nhảy chiều cao.
function reuse(next) {
  const images = new Map([...main.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth).map((img) => [img.outerHTML, img]));
  next.querySelectorAll('img').forEach((img) => {
    const old = images.get(img.outerHTML);
    if (old) { images.delete(img.outerHTML); img.replaceWith(old); }
  });
  next.querySelectorAll('[data-later]:empty').forEach((box) => box.append(...main.querySelector(`[data-later=${box.dataset.later}]`)?.childNodes ?? []));
}

/** Các dải vuốt ngang (cửa hàng, banner, ảnh của tin…) đang ở đâu thì vẽ lại vẫn ở đó. */
function rememberStrips() {
  const same = (el) => [...main.getElementsByClassName(el.className)];
  const at = [...main.querySelectorAll('[class]')].filter((el) => el.scrollLeft > 0 && typeof el.className === 'string').map((el) => [el, same(el).indexOf(el), el.scrollLeft]);
  return () => at.forEach(([el, nth, left]) => { const next = same(el)[nth]; if (next) next.scrollLeft = left; });
}

// Vẽ lại cùng một trang thì phần tử đang được chọn bằng bàn phím bị thay mới: tìm lại đúng nút đó, để người dùng bàn phím và trình đọc màn hình không bị đưa về đầu trang.
const FOCUSABLE = 'a, button, input, select, textarea, summary';
const sameAs = (el) => (x) => x.tagName === el.tagName && x.name === el.name && ['href', 'data-action', 'data-id', 'data-sort'].every((k) => x.getAttribute(k) === el.getAttribute(k)) && (x.hasAttribute('href') || x.hasAttribute('data-action') || Boolean(x.name) || x.textContent === el.textContent);
function rememberFocus() {
  const el = document.activeElement;
  if (!main.contains(el) || el === main || !el.matches(FOCUSABLE)) return null;
  const nth = [...main.querySelectorAll(FOCUSABLE)].filter(sameAs(el)).indexOf(el);
  const { selectionStart: from, selectionEnd: to } = el.matches('textarea, [type=search], [type=text]') ? el : {};
  return () => {
    if (main.contains(document.activeElement)) return; // trang đã tự chọn chỗ
    const next = [...main.querySelectorAll(FOCUSABLE)].filter(sameAs(el))[nth];
    (next ?? main).focus({ preventScroll: true });
    if (next && from !== undefined) next.setSelectionRange(from, to);
  };
}

let leaving = null;
let settledSearch = null; // chữ trong ô tìm lúc bắt đầu tải, nếu đúng là từ khóa đang hiện (không phải đang gõ dở)
const searchInHand = () => (document.activeElement?.matches('#main [data-search] input') ? document.activeElement.value : null);
function paint(view, body, { hash, path, content = body, samePage, scrollTo = 0 }) {
  const typing = samePage ? main.querySelector('.comment-bar textarea')?.value : ''; // đang gõ bình luận thì giữ chữ
  const finding = samePage ? searchInHand() : null; // đang gõ tìm cũng vậy
  const next = document.createElement('template');
  next.innerHTML = content;
  const refocus = samePage ? rememberFocus() : null;
  const strips = samePage ? rememberStrips() : null;
  if (samePage && shown?.who === who()) reuse(next.content);
  main.replaceChildren(next.content);
  strips?.();
  shownPath = path;
  shownAt = hash;
  shown = { hash, who: who(), view, body };
  document.title = view.title === CONFIG.appName ? CONFIG.appName : `${view.title} | ${CONFIG.appName}`;
  document.body.classList.toggle('bare', Boolean(view.bare));
  document.body.classList.toggle('has-action-bar', Boolean(main.querySelector('.action-bar')));
  document.body.classList.toggle('has-comment-bar', Boolean(main.querySelector('.comment-bar')));
  if (!main.querySelector('.qp')) document.body.classList.remove('fab-away'); // rời trang Chợ thì nút Đăng nổi phải trở lại, không chờ bộ theo dõi báo
  // main dùng chung cho mọi trang: trang nào gắn sự kiện thẳng vào nó thì gắn kèm signal, sang trang khác là tự gỡ. Không thì vào lại trang, một lần bấm chạy hai lượt.
  leaving?.abort();
  leaving = new AbortController();
  view.mount?.(main, leaving.signal);
  if (typing && main.querySelector('.comment-bar textarea')) main.querySelector('.comment-bar textarea').value = typing;
  const search = finding === null ? null : main.querySelector('[data-search] input');
  if (search && search.value !== finding) {
    if (search.value === finding.trim()) search.value = finding; // chỉ khác dấu cách đang gõ
    else if (finding !== settledSearch) { search.value = finding; search.dispatchEvent(new Event('input', { bubbles: true })); } // kết quả vừa vẽ là của chữ cũ: tìm lại
  }
  paintNav(view.nav);
  shownNav = view.nav;
  if (!view.atEnd) window.scrollTo({ top: scrollTo, behavior: 'instant' }); // trang chat tự cuộn xuống tin mới nhất
  const auto = main.querySelector('[autofocus]');
  if (auto && samePage) { auto.focus(); auto.setSelectionRange(auto.value.length, auto.value.length); } else if (!samePage) main.focus({ preventScroll: true }); else refocus?.();
}

function paintSkeleton(path) {
  shown = null;
  shownPath = null; // trang cũ không còn trên màn hình: bấm Quay lại phải vẽ lại từ bản giữ sẵn
  main.innerHTML = String(skeleton(path));
  document.body.classList.remove('bare', 'has-action-bar', 'has-comment-bar', 'fab-away');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function render({ path, query, scrollTo, isRefresh = false }) {
  // Kết quả về muộn không được vẽ đè lên form người dùng đang viết.
  let samePage = path === shownPath;
  if (isRefresh && samePage && main.querySelector('form.form, form.compose')) return;
  const mine = ++run;
  const hash = hashNow();
  const held = searchInHand();
  settledSearch = held !== null && shownAt && held.trim() === (parseHash(shownAt).query.q ?? '').trim() ? held : null; // bấm Quay lại hay mở từ khóa khác thì địa chỉ thắng
  clearTimeout(aheadTimer);
  const early = ahead?.hash === hash && ahead.stamp === stamp() && Date.now() - ahead.at < 5000 ? ahead.view : null;
  ahead = null;
  if (!samePage && !early) newVisit(); // tải trước thì lượt xem đã bắt đầu từ lúc chạm
  if (!isRefresh) closeSheet(); // kể cả khi chỉ đổi phần sau dấu hỏi, ví dụ Menu sang tab Mua bán
  if (shown && !shown.view.failed && shown.hash !== hash && KEEP.test(shown.hash)) keepShot(shown.hash, { ...shown, content: main.innerHTML });
  const shot = isRefresh || samePage ? null : recallShot(hash, who());
  const again = samePage;
  if (shot) { paint(shot.view, shot.body, { hash, path, content: shot.content, samePage: false, scrollTo }); samePage = true; }
  else if (!samePage) { const tab = NAV.find((x) => x[1].split('?')[0] === `#${path}`); if (tab) paintNav(tab[0]); }
  const pressed = !shot && !samePage && tapped?.isConnected && tapped.getAttribute('href') === hash ? tapped : null;
  pressed?.classList.add('dang-mo');
  const slow = setTimeout(() => { if (mine !== run) return; if (!samePage) paintSkeleton(path); else if (again) main.setAttribute('aria-busy', 'true'); }, samePage ? 150 : 90); // trang đang xem thì chỉ làm mờ danh sách
  let view;
  const wasIn = Boolean(getUser());
  try {
    const found = match(path);
    // Phiên bị máy chủ hủy giữa lúc đang tải trang (ví dụ vừa đổi mật khẩu trên máy khác): tải lại một lần như khách.
    const build = () => found.page(found.params, query);
    view = found ? await (early?.catch(build) ?? build()).catch((error) => { if (wasIn && !getUser()) return null; throw error; }) : { title: t('page.notFound'), nav: null, body: html`${topBar({ title: t('page.notFound') })}${notFound(t('page.notFoundTitle'), t('page.linkChanged'))}` };
    if (mine !== run) return;
    if (found && wasIn && !getUser() && !/<form class="(form|compose)/.test(view?.body ?? '')) view = await build(); // form đang mở thì để yên, bấm gửi sẽ được mời đăng nhập lại
  } catch (error) {
    console.error(error);
    if (mine !== run) return;
    // Còn bản vừa xem, hoặc chỉ vẽ lại trang đang mở (Tải thêm, đổi tab, vừa theo dõi xong): giữ lại và nói rõ là chưa tải được bản mới.
    // Phải đúng người và khu vực: đăng xuất lúc mất mạng không được để lại nội dung riêng tư.
    // Trang vừa gỡ form đã gửi thì không còn gì để giữ: hiện trang lỗi có nút Thử lại.
    const isEmptied = shown && /<form class="form/.test(shown.body) && !main.querySelector('form.form');
    const keep = shot || (isRefresh && samePage && shown && !shown.view.failed && !isEmptied && shown.who === who());
    if (keep) {
      if (!shot && shownAt !== hash) replaceRoute(shownAt);
      if (!shot) main.querySelectorAll('select[data-sort]').forEach((s) => { s.selectedIndex = Math.max(0, [...s.options].findIndex((o) => o.defaultSelected)); });
      const done = document.querySelector('#toast.show[data-kind=ok]')?.textContent.trim(); // việc vừa bấm đã xong thì đừng để lời báo lỗi che mất
      toast([done, t('error.stale')].filter(Boolean).join('. '), 'error');
      return;
    }
    view = { title: t('page.error'), nav: NAV.find((x) => x[1] === `#${path}`)?.[0] ?? null, body: html`${topBar({ title: t('page.error') })}${errorState(error)}`, failed: true };
  } finally {
    clearTimeout(slow);
    pressed?.classList.remove('dang-mo');
    if (mine === run) main.removeAttribute('aria-busy');
  }
  if (mine !== run) return; // người dùng đã chuyển sang trang khác
  const body = String(view.body);
  // Bản giữ lại vẫn đúng, hoặc người dùng đã bắt đầu gõ vào đó: để yên.
  const settled = shot && (body === shot.body || (main.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')));
  if (!settled) paint(view, body, { hash, path, samePage, scrollTo: shot ? window.scrollY : scrollTo ?? 0 });
  // Đếm thông báo cần gọi mạng: vẽ mục đang mở ngay, số chưa đọc cập nhật sau, không bắt trang phải chờ.
  countUnread().then((n) => { unread = n; if (mine === run) paintBells(); }).catch(() => {});
  countChats();
}

// Ảnh hỏng: gỡ ảnh để lộ placeholder phía sau. Sự kiện error không nổi bọt nên nghe ở pha capture.
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);

// Bộ lọc và "Tải thêm" thay URL hiện tại, không thêm bước vào lịch sử.
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-replace]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  replaceRoute(link.getAttribute('href'));
  refresh();
});
// Khách bấm Tin nhắn: hỏi ngay trên trang đang xem, "Để sau" thì không mất chỗ. Đăng nhập xong mới đi tiếp.
const NEEDS_ACCOUNT = [['#/tai-khoan/tin-nhan', 'messages.guest']]; // Đăng tin và Viết bài mở biểu mẫu ngay, bấm gửi mới hỏi tài khoản (pages/post.js, post-view.js)
document.addEventListener('click', (e) => {
  const href = e.target.closest('a[href^="#/"]')?.getAttribute('href');
  const gate = !isDemo && !getUser() && href && NEEDS_ACCOUNT.find(([path]) => href.split('?')[0] === path);
  if (!gate || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openGate(t(gate[1]), () => navigate(href), href);
});
// Bấm một tab ở thanh dưới: tô mục đó ngay trong chính lượt bấm, trước khi trang mới (có khi nặng, máy yếu vẽ mất cả trăm mili giây) kịp vẽ. Đứng sau đoạn hỏi tài khoản ở trên: khách bị hỏi thì không tô.
document.addEventListener('click', (e) => {
  const tab = e.target.closest?.('#nav a:not(.nav-post)');
  if (!tab || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  tab.setAttribute('aria-current', 'page');
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-search]')) return;
  e.preventDefault();
  navigate(buildHash('/kham-pha', { q: new FormData(e.target).get('q').trim() }));
});

if (!isDemo && !ENVIRONMENT) document.body.insertAdjacentHTML('afterbegin', String(html`<aside class="demo-bar" role="alert"><span>${t('error.noDatabase')}</span><a class="text-btn" href="https://d-n-m-i-tau.vercel.app/">${t('env.official')}</a></aside>`));
if (isDemo) {
  document.body.insertAdjacentHTML('afterbegin', String(html`<aside class="demo-bar"><span>${t('demo.bar')}</span><button class="text-btn" data-action="exit-demo">${t('demo.exit')}</button></aside>`));
}
// Phiên hết hạn hoặc đăng xuất ở tab khác: vẽ lại trang như khách. Đang viết dở thì để yên, bấm gửi sẽ được mời đăng nhập lại.
onSessionChange((user, elsewhere) => { if (!user || elsewhere) closeSheet(); if ((!user || elsewhere) && run) refresh(); });
initOverlay();
initBuddy();
initActions();
initKeyboard();
mountAutoTranslate(); // nội dung công khai tự hiện bằng ngôn ngữ giao diện của người đọc
// Quay về từ Google hoặc Facebook.
const oauth = isDemo ? null : await finishOAuth();
if (oauth) {
  if (!oauth.error) await loadProfile().catch(() => {});
  toast(oauth.error ?? t('auth.signedIn'), oauth.error ? 'error' : 'ok');
}
// Bấm liên kết trong email (xác nhận tài khoản, đặt lại mật khẩu) thì quay về đây kèm phiên đăng nhập.
startInstall(); // trước mọi việc phải đợi: trình duyệt chỉ báo cho cài một lần
const isEmailLink = /^#(access_token|error)=/.test(location.hash);
if (isEmailLink && isDemo) { writeStore('demo', false); location.reload(); await new Promise(() => {}); }
// Đang ở tài khoản khác hay chưa đăng nhập thì đều phải hỏi. Đóng bảng bằng cách nào khác nút đồng ý cũng là không đổi.
const askSwitch = (from, to) => new Promise((done) => {
  const el = openSheet(from ? t('auth.switchQ') : t('auth.linkQ', { name: to }), html`<p class="sheet-text">${from ? t('auth.switchText', { from, to }) : t('auth.linkText')}</p><div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${from ? t('auth.switchNo', { name: from }) : t('auth.linkNo')}</button><button class="btn ${from ? 'btn-danger' : 'btn-primary'}" data-switch>${t(from ? 'auth.switchYes' : 'auth.linkYes')}</button></div>`);
  el.addEventListener('close', () => done(false), { once: true });
  el.querySelector('[data-switch]').addEventListener('click', () => { done(true); closeSheet(); });
});
const emailHash = location.hash;
if (isEmailLink) replaceRoute('#/'); // bỏ mã phiên khỏi địa chỉ trước khi hỏi
const link = isEmailLink ? await readEmailLink(emailHash, askSwitch) : null;
if (link?.kept) toast(t(getUser() ? 'auth.switchKept' : 'auth.linkKept'));
else if (link) {
  replaceRoute(link.type === 'recovery' ? '#/mat-khau-moi' : '#/tai-khoan');
  await loadProfile().catch(() => {});
  toast(link.error ?? t(link.type === 'recovery' ? 'auth.chooseNew' : 'auth.confirmed'), link.error ? 'error' : 'ok');
}
startRouter(render, (hash) => { shownAt = hash; }); // khách vào thẳng trang chủ, không phải qua màn hình giới thiệu hay đăng ký
initRealtime();
initPush(navigate);
// Phần gọi thoại tải sau để không làm chậm lúc mở. Khách chưa gọi được nên chờ tới khi đăng nhập, hoặc khi máy rảnh.
let calls = null;
const readyCalls = () => { if (!isDemo) calls ??= import('./ui/call.js').then((m) => m.initCalls()).catch((error) => { calls = null; console.warn('Gọi thoại', error.message); }); return calls; };
if (getUser()) readyCalls();
onSessionChange((user) => { if (user) readyCalls(); });
// Còn đang "Đi theo mình" thì chạy tiếp và hiện thanh báo ở mọi trang.
const readyLive = () => { if (!isDemo && getUser() && readStore('near-live', null)) import('./ui/live-bar.js').then((m) => m.initLiveBar()).catch((error) => console.warn(error)); };
readyLive();
onSessionChange((user) => { if (user) readyLive(); else import('./services/near-live.js').then((m) => m.quietLive()).catch(() => {}); });
onRead(countChats);
// Tin nhắn còn kẹt vì mạng: gửi lại khi mở ứng dụng, khi có mạng lại, và khi kênh báo tức thì nối lại được.
resendAll();
window.addEventListener('online', resendAll);
onPing(async ({ event, conversationId }) => {
  if (event === 'sync') resendAll();
  const more = await countChats();
  if (event === 'message' && more && ![`#/tro-chuyen/${conversationId}`, '#/tai-khoan/tin-nhan'].includes(location.hash)) toast(t('chat.newMessage'));
});

// Trang chủ hiện xong và máy rảnh mới tải sẵn các trang hay mở tiếp: bấm vào là có ngay, kể cả khi mạng vừa rớt. Người bật tiết kiệm dữ liệu thì thôi.
// Máy chủ dữ liệu ở xa, mỗi lượt hỏi mất cả nhịp: lúc máy rảnh, hỏi sẵn các tab của thanh dưới và giữ như một bản vừa xem (core/fresh.js).
// Bấm vào là hiện ngay rồi mới làm mới, theo đúng luật của bản giữ lại: đúng người, đúng khu vực, chưa có lượt ghi nào chen vào. "Sống ở Macao" không hỏi máy chủ nên bỏ qua.
async function readyTabs() {
  for (const [key, href] of NAV) {
    const mark = stamp();
    if (key === 'living' || document.visibilityState !== 'visible' || !run || hashNow() === href || recallShot(href, who())) continue;
    const { path, query } = parseHash(href);
    const found = match(path);
    const view = await Promise.resolve().then(() => found.page(found.params, query)).catch(() => null);
    const body = view && !view.failed && mark === stamp() ? String(view.body) : '';
    if (body) keepShot(href, { hash: href, who: who(), view, body, content: body });
  }
}
const idle = (fn) => (window.requestIdleCallback ?? setTimeout)(fn);
const warm = () => ['listing', 'store', 'post-view', 'person', 'account', 'chat', 'post'].reduce((before, name) => before.then(() => import(`./pages/${name}.js`)).catch(() => {}), Promise.resolve()).then(readyCalls).then(readyTabs);
const isSaving = () => navigator.connection?.saveData;
if (!isSaving()) setTimeout(() => idle(warm), document.readyState === 'complete' ? 1500 : 3000);
// Để app dưới nền một lúc thì đường nối tới máy chủ đã đóng và các bản giữ đã cũ: vừa quay lại là bắt tay nối sẵn (không gửi dữ liệu gì) và hỏi lại các tab đã hết hạn.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); return; }
  if (!SUPABASE_URL || isDemo || Date.now() - hiddenAt < 60000) return;
  document.querySelector('link[rel=preconnect]')?.remove();
  document.head.append(Object.assign(document.createElement('link'), { rel: 'preconnect', href: SUPABASE_URL, crossOrigin: 'anonymous' }));
  if (!isSaving()) idle(readyTabs);
});
