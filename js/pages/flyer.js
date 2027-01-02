// Tờ rơi có mã QR (#/to-roi/tin/:id, #/to-roi/cua-hang/:id, #/to-roi/ung-dung/moi), tem dán cửa (#/to-roi/tem-cua-hang/:id, #/to-roi/tem-ban-do/:id), tờ mời quán (#/to-roi/moi-quan/:id) và trang mời bạn bè (#/moi-ban-be).
// Tờ rơi vẽ ngay trên máy, không gửi gì đi đâu. Trong ảnh không có số điện thoại, tên địa điểm hay vị trí ghim của tin.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { qrPath } from '../core/qr.js';
import { wrap } from '../core/ngat-dong.js';
import { areaName, isDemo } from '../core/config.js';
import { getCategory, isWanted } from '../data/categories.js';
import { getListing, getStore } from '../services/marketplace.js';
import { installState } from '../services/install.js';
import { getPlace, canStick } from '../services/places.js';
import { getUser } from '../services/session.js';
import { canClaim, claimState } from '../services/quan.js';
import { demoPlaces, fromPlace } from '../services/vn-map.js';
import { shareUrl } from '../ui/actions.js';
import { plainPrice } from '../ui/advert.js';
import { icon } from '../ui/icons.js';
import { topBar, notFound } from '../ui/components.js';

const [W, H, PAD] = [1080, 1350, 50];
const FONT = "'Be Vietnam Pro', 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif";
const appUrl = () => location.origin + location.pathname;

/* Mỗi loại trả về { title, price, facts, text, photo, mark, url, scan } hoặc null khi không ai khác xem được. */
const SOURCES = {
  async tin(id) {
    const l = await getListing(id);
    if (!l || l.status !== 'published' || l.isHidden) return null;
    const c = getCategory(l.category);
    const kind = c.fields.find((f) => f.chips)?.key;
    return { title: l.title, price: plainPrice(l), facts: [isWanted(l) && term(l.attributes[c.variant.key]), kind && l.attributes[kind] && term(l.attributes[kind]), l.area && areaName(l.area)], text: l.description, photo: l.images[0], mark: c.icon, url: shareUrl(`#/tin/${id}`), scan: t('flyer.scan'), back: `#/tin/${id}` };
  },
  async 'cua-hang'(id) {
    const s = await getStore(id);
    return s && !s.isHidden ? { title: s.name, facts: [s.storeType && term(s.storeType), s.address || (s.area && areaName(s.area))], text: s.description, photo: s.cover || s.logo, mark: '🛍️', url: shareUrl(`#/cua-hang/${id}`), scan: t('flyer.scanStore'), back: `#/cua-hang/${id}` } : null;
  },
  // Mã QR đặt lên bàn, dẫn tới thực đơn nhiều thứ tiếng của quán (pages/thuc-don.js). Chữ trên tờ cố định ở ba thứ tiếng, không theo giao diện của chủ quán: người quét là khách.
  async 'thuc-don'(id) {
    const { getMenu } = await import('../services/thuc-don.js');
    const [s, menu] = await Promise.all([getStore(id), getMenu(id).catch(() => null)]);
    return s && !s.isHidden && menu ? { title: s.name, facts: [s.storeType && term(s.storeType), s.address || (s.area && areaName(s.area))], text: 'Menu: Tiếng Việt · 中文 · English · Indonesia · Filipino', photo: s.cover || s.logo, mark: '🍜', url: shareUrl(`#/cua-hang/${id}/thuc-don`), scan: 'Scan for menu · 扫码看菜单 · Quét để xem thực đơn', back: `#/cua-hang/${id}/thuc-don`, hint: t('tdon.flyerHint') } : null;
  },
  'ung-dung': async () => ({ title: 'Chợ Việt Macao', facts: [], text: t('flyer.appLine'), url: appUrl(), scan: t('flyer.scanApp'), back: '#/moi-ban-be' }),
};

const loadBitmap = async (src) => { const r = await fetch(src); if (!r.ok) throw new Error(`HTTP ${r.status}`); return createImageBitmap(await r.blob()); };
// Hình vẽ SVG phải ghi rõ bề ngang, bề cao, không thì Firefox không vẽ vào ảnh.
const loadDrawing = async (src, w, h) => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent((await r.text()).replace('<svg ', `<svg width="${w}" height="${h}" `))}`;
  await image.decode();
  return image;
};

async function draw(o) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [W, H];
  const c = canvas.getContext('2d');
  const words = [o.title, o.price, o.text, o.scan, ...o.facts].filter(Boolean).join(' ');
  // Phông chia nhiều tệp theo bộ chữ: phải nạp đúng những chữ sẽ vẽ, không thì chữ có dấu hiện bằng phông khác.
  await Promise.all([400, 500, 700].map((w) => document.fonts.load(`${w} 40px 'Be Vietnam Pro'`, `Chợ Việt Macao ${words}`).catch(() => {})));
  const [photo, logo] = await Promise.all([o.photo ? loadBitmap(o.photo).catch((error) => { console.warn(error); return null; }) : null, loadDrawing('assets/brand/icon.svg', 80, 80).catch(() => null)]);
  const font = (weight, size) => { c.font = `${weight} ${size}px ${FONT}`; };
  const split = (text, width, lines) => wrap(text, width, lines, (x) => c.measureText(x).width);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#08764d'; c.fillRect(0, 0, W, 124);
  if (logo) c.drawImage(logo, PAD, 22, 80, 80);
  font(700, 46); c.fillStyle = '#fff'; c.fillText('Chợ Việt', PAD + 100, 78);
  const at = PAD + 100 + c.measureText('Chợ Việt ').width;
  c.fillStyle = '#ffc93c'; c.fillText('Macao', at, 78);

  // Soạn phần chữ trước để biết còn bao nhiêu chỗ cho ảnh.
  const rows = [];
  const add = (weight, size, color, lines, gap = 0) => lines.forEach((text, i) => rows.push({ weight, size, color, text, step: Math.round(size * 1.28) + (i ? 0 : gap) }));
  const inner = W - PAD * 2;
  font(700, 58); add(700, 58, '#13233a', split(o.title, inner, 3));
  if (o.price) { font(700, 56); add(700, 56, '#c81e2b', split(o.price, inner, 1), 12); }
  const facts = o.facts.filter(Boolean).join(' · ');
  if (facts) { font(500, 40); add(500, 40, '#33445b', split(facts, inner, 2), 14); }
  const bottom = H - 340; // từ đây xuống là mã QR
  const tall = () => rows.reduce((n, r) => n + r.step, 0) + 60;
  // Phần hình cao ít nhất 380 điểm; còn dư mới thêm dòng mô tả.
  font(400, 37); add(400, 37, '#33445b', split(o.text, inner, Math.max(1, Math.min(photo ? 3 : 6, Math.floor((bottom - 124 - 396 - tall()) / 47)))), 16);
  let y = 124;
  const h = bottom - 124 - tall();
  if (!photo) {
    const sky = await loadDrawing('assets/brand/sky-macao.svg', W, h).catch(() => null);
    c.fillStyle = '#e0f4ea'; c.fillRect(0, y, W, h);
    if (sky) c.drawImage(sky, 0, y, W, h);
    if (o.mark) { c.save(); c.font = '230px sans-serif'; c.textAlign = 'center'; c.fillText(o.mark, W / 2, y + h / 2 + 82); c.restore(); }
    y += h;
  } else {
    const scale = Math.max(W / photo.width, h / photo.height);
    c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip();
    c.drawImage(photo, (W - photo.width * scale) / 2, y + (h - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
    c.restore();
    photo.close();
    y += h;
  }
  y += 20;
  for (const r of rows) { font(r.weight, r.size); y += r.step; c.fillStyle = r.color; c.fillText(r.text, PAD, y); }

  c.fillStyle = '#e0f4ea'; c.fillRect(0, H - 320, W, 320);
  const qr = qrPath(o.url);
  const side = 270;
  c.fillStyle = '#fff'; c.fillRect(PAD, H - 295, side, side);
  // Mỗi ô phải là số điểm ảnh nguyên, không thì mép ô bị nhòe và máy khó đọc.
  const cell = Math.floor(side / qr.size);
  const edge = Math.floor((side - cell * qr.size) / 2);
  c.save(); c.translate(PAD + edge, H - 295 + edge); c.scale(cell, cell); c.fillStyle = '#000'; c.fill(new Path2D(qr.d)); c.restore();
  const left = PAD + side + 40;
  font(700, 42); c.fillStyle = '#08764d';
  const scan = split(o.scan, W - left - PAD, 3);
  y = H - 160 - (scan.length * 54 + 40) / 2;
  for (const line of scan) { y += 54; c.fillText(line, left, y - 8); }
  font(500, 28); c.fillStyle = '#33445b'; c.fillText(new URL(o.url).host, left, y + 40);
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.92); });
  if (!blob) throw new Error('toBlob');
  return { blob, noPhoto: Boolean(o.photo) && !photo };
}

/* Tem dán cửa: { url, back } hoặc null khi người này không được in. */
const STICKERS = {
  async 'tem-cua-hang'(id) {
    const s = await getStore(id);
    const me = getUser();
    return s && s.isVerified && !s.isHidden && me && (s.ownerId === me.id || me.role === 'admin') ? { url: shareUrl(`#/cua-hang/${id}`), back: `#/cua-hang/${id}`, isShop: true } : null;
  },
  async 'tem-ban-do'(id) {
    const p = await getPlace(id); // database chỉ trả nơi đã duyệt và chưa ẩn
    return p && await canStick(p) ? { url: shareUrl(`#/ban-do/${id}`), back: `#/ban-do/${id}`, isShop: SHOP_KINDS.includes(p.kind) && !p.is_home } : null;
  },
};
/* Nơi trên bản đồ có cả công viên, nhà thờ, hội nhóm, người làm tại nhà: chỉ các loại dưới đây mới gọi là "quán". Loại khác, kể cả loại thêm sau này, dùng chữ chung. */
const SHOP_KINDS = ['quan-an', 'cho-viet', 'cua-hang', 'rau-thit', 'do-san', 'lam-dep', 'sua-chua'];
const STICKER_WORDS = {
  shop: ['Quán đã có mặt trên', '本店已登上澳門越南人社區網站', 'Quét để xem quán', '掃碼查看本店'],
  place: ['Nơi này đã có mặt trên', '此處已登上澳門越南人社區網站', 'Quét để xem nơi này', '掃碼查看詳情'],
};

/* Chữ trên tem luôn là tiếng Việt và chữ Hán phồn thể, không theo ngôn ngữ đang chọn: người đi ngang cửa là người Việt và người Macao.
   Vẽ bằng HTML và SVG để in ra vẫn nét. Cỡ in 10 × 10 cm, xem .tem trong css/pages.css. */
async function stickerPage(find, id) {
  const o = await find(id);
  const title = t('tem.title');
  if (!o) return { title, nav: null, body: html`${topBar({ title })}${notFound(title, t('tem.gone'))}` };
  const { size, d } = qrPath(o.url);
  const [head, han, scan, scanHan] = STICKER_WORDS[o.isShop ? 'shop' : 'place'];
  return {
    title, nav: null,
    body: html`${topBar({ title, back: o.back })}<div class="flyer tem-trang">
      <div class="tem"><div class="tem-mat">
        <div class="tem-dau" lang="vi"><p>${head}</p><p class="tem-ten"><img src="assets/brand/icon.svg" alt="">Chợ Việt Macao</p></div>
        <p class="tem-han" lang="zh-Hant">${han}</p>
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${t('tem.qr')}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>
        <p class="tem-quet"><span lang="vi">${scan}</span> · <span lang="zh-Hant">${scanHan}</span></p>
      </div></div>
      <button class="btn btn-primary btn-block" data-print>${icon('download')}${t('tem.print')}</button>
      <p class="muted small">${t('tem.hint')}</p>
      <button class="btn btn-quiet btn-block" data-action="copy" data-text="${o.url}">${icon('copy')}${t('share.copy')}</button></div>`,
    mount(root) { root.querySelector('[data-print]').addEventListener('click', () => window.print()); },
  };
}

/* Tờ mời quán: quản trị viên in ra, mang tới một quán đã có trên bản đồ nhưng chưa có chủ trên web. Mã QR dẫn tới trang của quán, ở đó có nút "Đây là quán của tôi".
   Chữ luôn là tiếng Việt và tiếng Trung giản thể, không theo ngôn ngữ đang chọn: chủ quán là người Việt hoặc người Hoa. Chỉ có tên quán và mã QR, không có số điện thoại hay địa chỉ. */
const INVITE_WORDS = {
  vi: ['Quán của anh chị đã có trang trên', 'Quét mã để xem trang của quán.', 'Bấm “Đây là quán của tôi” để nhận quán: sửa thông tin, thêm ảnh, xem bao nhiêu khách ghé. Miễn phí.'],
  zh: ['贵店已登上澳门越南人社区网站', '扫码查看贵店的页面。', '点击“这是我的店”即可免费认领：更新资料、添加照片、查看有多少顾客浏览。'],
};
async function invitePlacePage(id) {
  const title = t('invq.title');
  const gone = (text) => ({ title, nav: null, body: html`${topBar({ title, back: `#/ban-do/${id}` })}${notFound(title, text)}` });
  if (!isDemo && getUser()?.role !== 'admin') return gone(t('invq.only'));
  const row = demoPlaces().find((x) => x.id === id) ?? await getPlace(id).then((x) => x && fromPlace(x));
  if (!row || !canClaim(row)) return gone(t('invq.gone'));
  if ((await claimState(id))?.claimed) return gone(t('invq.taken'));
  const url = shareUrl(`#/ban-do/${id}`);
  const { size, d } = qrPath(url);
  const [vi, zh] = [INVITE_WORDS.vi, INVITE_WORDS.zh];
  return {
    title, nav: null,
    body: html`${topBar({ title, back: `#/ban-do/${id}` })}<div class="flyer to-moi-trang">
      <div class="to-moi"><div class="to-moi-mat">
        <p class="to-moi-dau"><img src="assets/brand/icon.svg" alt="">Chợ Việt Macao</p>
        <p class="to-moi-ten">${row.name}</p>
        <p class="to-moi-loi" lang="vi">${vi[0]} <b>Chợ Việt Macao</b></p>
        <p class="to-moi-loi" lang="zh-Hans">${zh[0]}</p>
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${t('tem.qr')}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>
        <div class="to-moi-cach"><p lang="vi"><b>${vi[1]}</b> ${vi[2]}</p><p lang="zh-Hans"><b>${zh[1]}</b>${zh[2]}</p></div>
        <p class="to-moi-meo"><img src="assets/brand/sen-chao.svg" alt=""><span>${new URL(url).host}</span></p>
      </div></div>
      <button class="btn btn-primary btn-block" data-print>${icon('download')}${t('invq.print')}</button>
      <p class="muted small">${t('invq.hint')}</p>
      <button class="btn btn-quiet btn-block" data-action="copy" data-text="${url}">${icon('copy')}${t('share.copy')}</button></div>`,
    mount(root) { root.querySelector('[data-print]').addEventListener('click', () => window.print()); },
  };
}

let last = '';
export async function flyerPage({ kind, id }) {
  if (kind === 'moi-quan') return invitePlacePage(id);
  if (Object.hasOwn(STICKERS, kind)) return stickerPage(STICKERS[kind], id);
  const o = Object.hasOwn(SOURCES, kind) ? await SOURCES[kind](id) : null;
  if (!o) return { title: t('flyer.title'), nav: null, body: html`${topBar({ title: t('flyer.title') })}${notFound(t('flyer.title'), t(kind === 'thuc-don' ? 'tdon.flyerGone' : 'flyer.gone'))}` };
  return {
    title: t('flyer.title'), nav: null,
    body: html`${topBar({ title: t('flyer.title'), back: o.back })}<div class="flyer"><div class="flyer-box card" data-flyer role="status">${t('flyer.making')}</div>
      <div class="btn-row" data-flyer-do hidden><a class="btn btn-primary" data-save>${icon('download')}${t('flyer.save')}</a><button class="btn btn-quiet" data-send hidden>${icon('share-2')}${t('flyer.send')}</button></div>
      <p class="muted small" data-flyer-note>${o.hint ?? t('flyer.hint')}</p>
      <button class="btn btn-quiet btn-block" data-action="copy" data-text="${o.url}">${icon('copy')}${t('share.copy')}</button></div>`,
    async mount(root) {
      const box = root.querySelector('[data-flyer]');
      try {
        const { blob, noPhoto } = await draw(o);
        if (!box.isConnected) return;
        URL.revokeObjectURL(last);
        last = URL.createObjectURL(blob);
        const file = new File([blob], 'cho-viet-macao.jpg', { type: 'image/jpeg' });
        box.innerHTML = String(html`<img src="${last}" width="${W}" height="${H}" alt="${`${t('flyer.title')}: ${o.title}`}">`);
        const save = root.querySelector('[data-save]');
        Object.assign(save, { href: last, download: file.name });
        const send = root.querySelector('[data-send]');
        send.hidden = !navigator.canShare?.({ files: [file] });
        send.addEventListener('click', () => navigator.share({ files: [file], text: o.url }).catch(() => {}));
        root.querySelector('[data-flyer-do]').hidden = false;
        if (noPhoto) root.querySelector('[data-flyer-note]').prepend(`${t('flyer.noPhoto')} `);
      } catch (error) {
        console.error(error);
        if (box.isConnected) box.textContent = t('flyer.failed');
      }
    },
  };
}

export async function invitePage() {
  const url = appUrl();
  const { size, d } = qrPath(url);
  const friendsOn = (await import('../core/config.js')).hasFeature('banBe');
  const me = getUser();
  let friendQr = '';
  let cardCode = '';
  let cardUrl = '';
  if (friendsOn && me) {
    const { getMyFriendCode } = await import('../services/friends.js');
    const code = await getMyFriendCode().catch(() => '');
    if (code) {
      cardCode = code;
      cardUrl = `${url}#/ket-ban/${code}`;
      const fq = qrPath(cardUrl);
      friendQr = html`<section class="card invite friend-invite">
        <h2>${t('friends.myQr')}</h2>
        <svg viewBox="0 0 ${fq.size} ${fq.size}" role="img" aria-label="${t('friends.myQr')}" shape-rendering="crispEdges"><rect width="${fq.size}" height="${fq.size}" fill="#fff"/><path d="${fq.d}"/></svg>
        <p>${t('friends.myQrText')}</p>
        <p class="friend-code-text"><b>${code}</b></p>
        <p class="share-url">${cardUrl}</p>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="copy" data-text="${cardUrl}">${icon('copy')}${t('share.copy')}</button>
          ${navigator.share && html`<button class="btn btn-quiet" data-action="share" data-path="#/ket-ban/${code}">${icon('share-2')}${t('action.share')}</button>`}
        </div>
        <button type="button" class="btn btn-quiet btn-block" data-friend-card>${icon('download')}${t('friends.cardBtn')}</button>
        <button class="btn btn-quiet btn-block" data-action="friend-code-rotate">${icon('refresh-cw')}${t('friends.rotateCode')}</button>
      </section>`;
    }
  }
  return {
    title: t('invite.title'), nav: 'profile',
    body: html`${topBar({ title: t('invite.title'), back: '#/tai-khoan' })}<div class="flyer">
      ${friendQr}
      <section class="card invite">
        ${friendQr && html`<h2>${t('invite.appTitle')}</h2>`}
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${t('invite.qr')}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}"/></svg>
        <p>${t('invite.text')}</p><p class="share-url">${url}</p>
        <div class="btn-row"><button class="btn btn-primary" data-action="copy" data-text="${`${t('invite.message')} ${url}`}">${icon('copy')}${t('invite.copy')}</button>${navigator.share && html`<button class="btn btn-quiet" data-action="share" data-path="#/">${icon('share-2')}${t('action.share')}</button>`}</div></section>
      <nav class="card menu-list" aria-label="${t('invite.title')}"><a href="#/to-roi/ung-dung/moi">${icon('qr-code')}<span>${t('invite.flyer')}</span>${icon('chevron-right')}</a>
        ${installState() !== 'done' && html`<button data-action="install">${icon('smartphone')}<span>${t('install.title')}<small>${t('install.text')}</small></span>${icon('chevron-right')}</button>`}</nav></div>`,
    mount(root, signal) {
      const btn = root.querySelector('[data-friend-card]');
      if (!btn || !cardCode) return;
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const [{ getMyProfile }, { openFriendCardSheet }] = await Promise.all([
            import('../services/social.js'),
            import('../ui/the-ban-be.js'),
          ]);
          const p = await getMyProfile().catch(() => null);
          const subtitle = [p?.homeArea && areaName(p.homeArea), p?.hometown].filter(Boolean).join(' · ');
          await openFriendCardSheet({
            code: cardCode,
            url: cardUrl,
            displayName: p?.displayName || me?.displayName || '',
            subtitle,
            cover: p?.cover || '',
          });
        } finally {
          btn.disabled = false;
        }
      }, { signal });
    },
  };
}
