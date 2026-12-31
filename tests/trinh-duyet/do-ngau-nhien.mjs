// Đi dạo ngẫu nhiên ("khỉ") trên Supabase giả để tìm lỗi sập. Không thuộc bộ thử, không gọi mạng.
// NODE_PATH=$(npm root -g) node tests/trinh-duyet/do-ngau-nhien.mjs [--tu=1] [--so=40] [--buoc=60] [--luong=4]
// Quét mọi route (không ngẫu nhiên): ... do-ngau-nhien.mjs --quet [--gui]
// Chạy lại đúng một chuyến, in từng bước: ... do-ngau-nhien.mjs --hat=17 [--buoc=60] [--ke]
// Hạt quyết định vai, bề rộng, ngôn ngữ và mọi lựa chọn. Máy nhanh chậm khác nhau có thể làm một chuyến lệch đôi chút.
// Nhóm "may-gia" là bộ giả chưa làm được, không phải lỗi ứng dụng.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { serve, loadApp, createTest, OFFLINE } from './khung.mjs';
import { WHO, TIN, STORE, POST, LONG, PNG, STAGING } from './may-chu-gia.mjs';
import { sideways } from './do-trang.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const arg = (name, fallback) => { const a = process.argv.find((x) => x.startsWith(`--${name}=`)); return a ? Number(a.split('=')[1]) : fallback; };
const only = arg('hat', null);
const FIRST = only ?? arg('tu', process.argv.includes('--quet') ? 0 : 1);
const COUNT = only === null ? (process.argv.includes('--quet') ? 24 : arg('so', 40)) : 1;
const STEPS = arg('buoc', 60);
const TELL = process.argv.includes('--ke');
const SEND = process.argv.includes('--gui'); // cùng với --quet: trang nào có biểu mẫu thì điền hợp lệ và bấm gửi đúp
const SWEEP = process.argv.includes('--quet'); // đi hết mọi route một lượt: 4 vai x 2 bề rộng x 3 ngôn ngữ = 24 chuyến

const ROLES = [['khach', null], ['thanh-vien', WHO.lan], ['chu-quan', WHO.quan], ['quan-tri', WHO.sep]];
const WIDTHS = [320, 390];
const LANGS = ['vi', 'en', 'zh-CN'];

const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const HTML_BAIT = '<img src=x data-tiem onerror="window.__xss=1"><b data-tiem>đậm</b>';
const AWKWARD = ['', '   ', HTML_BAIT, `"'><script>window.__xss=1</script>`, '😀🎉👨‍👩‍👧‍👦 🇻🇳 đồ cũ', LONG.repeat(6), 'x'.repeat(3000), 'Dòng một\n\n\n\n\nDòng hai', '%E0%A4%A', 'javascript:window.__xss=1', '-1', '0', '1e309', '999999999999999999999', '1.234.567,89', '+853 6200 0000', '6200 0000', '‮ngược‬', 'Tin thử bình thường đủ dài để gửi được', 'https://zalo.me/85362000000', '2026-13-45', '{0}', '$&', '\\'];

/* Địa chỉ của mọi route trong main.js, kèm vài tham số xấu. */
function routes(extra) {
  const bad = ['khong-co', '%E0%A4%A', encodeURIComponent(HTML_BAIT), '0', LONG];
  const ids = {
    tin: [...Object.values(TIN), ...bad], bai: [POST.hoi, POST.rieng, ...bad], nguoi: [...Object.values(WHO), ...bad], quan: [STORE, extra.store, ...bad],
    chat: [extra.chat, ...bad], slug: [...extra.categories, ...bad.slice(0, 2)], xe: ['1', '25B', 'AP1', ...bad.slice(0, 2)], tram: ['M1', 'M172', ...bad.slice(0, 2)],
    diadiem: [...extra.places, ...bad.slice(0, 2)], dem: [...extra.night, ...bad.slice(0, 2)], buoi: ['sang', 'trua', 'chieu', 'toi', 'khong-co'], near: [extra.near, ...bad.slice(0, 2)],
    map: [extra.place, ...bad.slice(0, 2)], sukien: ['su-kien-thu', ...extra.events, ...bad.slice(0, 2)], coquan: [...extra.agencies, ...bad.slice(0, 2)], luat: [...extra.laws, ...bad.slice(0, 2)],
  };
  const list = `/ /gioi-thieu /kham-pha /viet-bai /bai/:bai /bai/:bai/sua /nguoi-dung/:nguoi /danh-muc /song-o-macao /danh-muc/:slug /ho-tro /ty-gia /tinh-luong /chia-tien /giay-to /so-gui-tien /cau-noi /lich /thoi-tiet /kham-pha-macao /xe-buyt /xe-buyt/tuyen/:xe /xe-buyt/tram/:tram /dia-diem /dia-diem/:diadiem /de-xuat-dia-diem /macao-theo-gio/:buoi /macao-ve-dem /macao-ve-dem/ban-do /macao-ve-dem/:dem /quanh-day /quanh-day/viet /quanh-day/:near /ban-do /ban-do-macao /ban-do/:map /goc-anh /su-kien /su-kien/:sukien /co-quan /co-quan/:coquan /phap-luat /phap-luat/:luat /da-xem /to-roi/tin/:tin /to-roi/cua-hang/:quan /moi-ban-be /so-sanh /tim-kiem-da-luu /tin/:tin /tin/:tin/lien-he /tin/:tin/sua /cua-hang /cua-hang/:quan /cua-hang/:quan/lien-he /cua-hang/:quan/sua /cua-hang/:quan/trang /cua-hang/:quan/nha /mo-cua-hang /tai-khoan/cua-hang /xin-lam-thuong-gia /dang-tin /thong-bao /tai-khoan /tai-khoan/bai-dang /tai-khoan/da-luu /tai-khoan/theo-doi /tai-khoan/bao-cao /tai-khoan/tin-nhan /tro-chuyen/:chat /tai-khoan/cai-dat /tro-ly /tai-khoan/tro-giup /tai-khoan/ho-so /mat-khau-moi /ma-khoi-phuc /xoa-tai-khoan /dang-nhanh /duyet-tin /nhap-tin /van-phong /quan-tri /khong-co-trang-nay`.split(' ');
  const queries = ['', '', '', '', `?q=${encodeURIComponent(HTML_BAIT)}`, `?q=${LONG}`, '?page=-1', '?page=999', '?tab=cong-dong', '?tab=mua-ban', '?sort=khong-co&khu=khong-co', '?category=thanh-ly', '?category=khong-co', `?tu=${TIN.xe}`, '?cach=tu-dien', `?soan=${encodeURIComponent(HTML_BAIT)}`, '?min=-5&max=abc', '?ids=khong-co,khong-co', `?ids=${TIN.xe},${TIN.ban},${TIN.dai}`];
  /* Mọi route với từng id, rồi các trang có tìm kiếm với từ khóa xấu: cho lượt quét. */
  const every = () => [...list.flatMap((path) => { const k = /:(\w+)/.exec(path)?.[1]; return k ? [...new Set([...ids[k].slice(0, 3), ids[k].at(-1), ids[k].at(-3)])].map((id) => `#${path.replace(`:${k}`, id)}`) : [`#${path}`]; }),
    ...['/kham-pha', '/kham-pha?tab=cong-dong', '/danh-muc/thanh-ly', '/xe-buyt', '/dia-diem', '/co-quan', '/su-kien', '/ban-do', '/macao-ve-dem', '/macao-theo-gio/sang', '/phap-luat', '/tai-khoan/tin-nhan', '/quan-tri'].flatMap((p) => [LONG, HTML_BAIT].map((q) => `#${p}${p.includes('?') ? '&' : '?'}q=${encodeURIComponent(q)}`))];
  return { list, every, hash(pick) { const path = pick(list).replace(/:(\w+)/g, (_, k) => pick(ids[k])); return `#${path}${pick(queries)}`; } };
}

/* Thêm dữ liệu khó chịu: tên dài, biểu tượng cảm xúc, thẻ HTML ở mọi nơi người dùng được gõ. */
async function furnish(s) {
  const extra = {};
  const emoji = '😀🎉👨‍👩‍👧‍👦🇻🇳';
  const rude = s.addUser({ username: 'ten_la', name: `${emoji} ${HTML_BAIT}`.slice(0, 80), bio: `${LONG}${HTML_BAIT}` });
  extra.store = s.addStore({ owner_id: WHO.quan, name: `${LONG} ${emoji}`, description: HTML_BAIT, address: `${HTML_BAIT} ${LONG}`, area: 'cotai', price_list: [{ n: LONG.slice(0, 60), p: '999999999999' }, { n: HTML_BAIT.slice(0, 60), p: emoji }], today_note: HTML_BAIT.slice(0, 120) });
  s.addPost({ author_id: rude, topic: 'share', content: `${HTML_BAIT}\n${LONG}\n${emoji}` });
  try { s.insert('post_comments', { post_id: POST.hoi, author_id: rude, content: `${HTML_BAIT} ${LONG}`, parent_id: null, client_id: 'x1' }, rude); } catch { /* không sao */ }
  extra.chat = s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  s.rpc('send_message', { p_conversation: extra.chat, p_body: `${HTML_BAIT} ${LONG}`, p_client_id: 'k1' }, WHO.minh);
  s.rpc('send_message', { p_conversation: extra.chat, p_body: emoji, p_client_id: 'k2' }, WHO.lan);
  const other = s.rpc('start_direct_conversation', { p_user: WHO.lan }, rude);
  s.rpc('send_message', { p_conversation: other, p_body: LONG, p_client_id: 'k3' }, rude);
  extra.place = '00000000-0000-4000-8000-000000000901';
  const place = (id, more) => s.db.places.push({ id, user_id: WHO.lan, name: `${LONG} ${emoji}`, kind: 'cho-viet', about: HTML_BAIT, area: 'taipa', address: LONG, latitude: 22.1545, longitude: 113.5569, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', is_hidden: false, created_at: new Date().toISOString(), ...more });
  place(extra.place);
  place('00000000-0000-4000-8000-000000000902', { status: 'pending', user_id: rude, name: HTML_BAIT });
  s.db.merchant_requests.push({ id: '00000000-0000-4000-8000-000000000903', user_id: WHO.minh, shop_name: `${LONG} ${HTML_BAIT}`, about: LONG.repeat(3), status: 'pending', reply: '', created_at: new Date().toISOString() });
  s.db.reports.push({ id: '00000000-0000-4000-8000-000000000904', reporter_id: rude, target_type: 'listing', target_id: TIN.xe, reason: 'other', details: `${HTML_BAIT} ${LONG}`, status: 'open', created_at: new Date().toISOString() });
  s.rpc('submit_quick_post', { p_body: `Bán ${HTML_BAIT} ${LONG}`, p_phone: '+853 6200 0000', p_images: [], p_shots: [], p_seller: HTML_BAIT, p_source: LONG }, WHO.minh);
  try { extra.near = s.rpc('near_put', { p: { mood: 'nhau', body: HTML_BAIT.slice(0, 80), lat: 22.1973, lng: 113.5425, all: true, hours: 2 } }, WHO.lan); } catch { extra.near = 'khong-co'; }
  s.notify(WHO.lan, rude, 'follow');
  s.notify(WHO.quan, rude, 'follow');
  s.notify(WHO.sep, rude, 'follow');
  return extra;
}

/* Id thật của dữ liệu có sẵn trong mã. */
async function staticIds() {
  const load = (f) => import(new URL(`../../js/data/${f}.js`, import.meta.url).href).catch(() => ({}));
  const ids = async (file) => Object.values(await load(file)).filter(Array.isArray).flat().map((x) => x?.id).filter((x) => typeof x === 'string').slice(0, 40);
  return { places: await ids('places'), night: await ids('night-places'), agencies: await ids('gov-places'), laws: await ids('law'), events: await ids('holidays') };
}

/** Trong trang: những gì đang bấm được. Trả về số phần tử, đánh dấu bằng data-khi. */
const markClickable = () => {
  document.querySelectorAll('[data-khi]').forEach((e) => e.removeAttribute('data-khi'));
  const sheet = document.querySelector('#sheet[open]');
  const scope = sheet ?? document.body;
  const out = [];
  for (const e of scope.querySelectorAll('button, a[href], summary, [data-action], input[type=radio], input[type=checkbox], [role=button], [role=tab], [role=switch], label, canvas, [data-person], .near-bubble, article')) {
    if (!e.checkVisibility({ visibilityProperty: true }) || e.disabled) continue;
    const href = e.getAttribute('href') ?? e.closest('a[href]')?.getAttribute('href');
    if (href && !href.startsWith('#')) continue; // ra ngoài ứng dụng
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    e.dataset.khi = out.length;
    out.push((e.dataset.action ?? href ?? e.getAttribute('name') ?? e.textContent.trim().slice(0, 24)) || e.tagName);
  }
  return out;
};
const markFields = () => {
  document.querySelectorAll('[data-khi]').forEach((e) => e.removeAttribute('data-khi'));
  const scope = document.querySelector('#sheet[open]') ?? document.body;
  const out = [];
  for (const e of scope.querySelectorAll('input:not([type=hidden]), textarea, select, [contenteditable=true]')) {
    if (e.disabled || e.readOnly || (e.type !== 'file' && !e.checkVisibility({ visibilityProperty: true }))) continue;
    e.dataset.khi = out.length;
    out.push({ tag: e.tagName, type: e.type, name: e.name || e.id || e.placeholder || '' });
  }
  return out;
};

/* Giá trị hợp lệ, để biểu mẫu gửi được thật và lộ chuyện gửi trùng. */
const good = (field) => (field.type === 'number' ? '120' : field.type === 'date' ? new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) : field.type === 'time' ? '10:00' : field.type === 'url' ? 'https://zalo.me/85362000000'
  : /phone|whatsapp|sdt/i.test(field.name) ? '+853 6200 0000' : /password/i.test(field.type) ? 'mat-khau-lan_banhang' : /user/i.test(field.name) ? 'lan_banhang' : /price|amount|size|salary/i.test(field.name) ? '120' : field.tag === 'TEXTAREA' ? 'Mô tả đủ dài để gửi được, giao ở Taipa.' : 'Đồ dùng còn tốt');

async function fillOne(page, rand, pick, i, field, valid = false) {
  const box = page.locator(`[data-khi="${i}"]`);
  const opts = { timeout: 700 };
  if (field.tag === 'SELECT') { const values = await box.locator('option').evaluateAll((o) => o.map((e) => e.value)); if (values.length) await box.selectOption(pick(valid && values.some(Boolean) ? values.filter(Boolean) : values), opts); return `chọn ${field.name}`; }
  if (['checkbox', 'radio'].includes(field.type)) { await box.evaluate((e) => e.click()); return `đánh dấu ${field.name}`; }
  if (field.type === 'file') {
    const kind = pick(['png', 'png', 'nhieu', 'rac', 'chu']);
    const png = { name: 'anh.png', mimeType: 'image/png', buffer: PNG };
    const multiple = await box.evaluate((e) => e.multiple);
    const files = valid || kind === 'png' ? [png] : kind === 'nhieu' && multiple ? Array.from({ length: 12 }, (_, n) => ({ ...png, name: `a${n}.png` })) : kind === 'rac' ? [{ name: 'hong.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('không phải ảnh') }] : [{ name: 'ghi-chu.txt', mimeType: 'text/plain', buffer: Buffer.from('chữ') }];
    await box.setInputFiles(files, opts);
    return `tệp ${valid ? 'png' : kind} vào ${field.name}`;
  }
  if (valid && !['file', 'range', 'color'].includes(field.type)) { await box.fill(good(field), opts); return `gõ đúng ${field.name}`; }
  let value = pick(AWKWARD);
  if (['date', 'time', 'datetime-local', 'month'].includes(field.type)) value = { date: pick(['', '2026-12-31', '1900-01-01', '9999-12-31']), time: pick(['', '00:00', '23:59']), 'datetime-local': pick(['', '2026-12-31T23:59']), month: pick(['', '2026-12']) }[field.type];
  else if (field.type === 'number') value = pick(['', '0', '-1', '1', '99999999999', '0.000001', '1e300']);
  else if (field.type === 'range') return `bỏ qua ${field.name}`;
  else if (field.type === 'color') value = '#000000';
  else if (/phone|sdt|whatsapp/i.test(field.name) && rand() < 0.7) value = '+853 6200 0000';
  else if (/password|mat-khau/i.test(field.type + field.name) && rand() < 0.5) value = 'mat-khau-lan_banhang';
  else if (/user|username/i.test(field.name) && rand() < 0.5) value = pick(['lan_banhang', 'minh_mua', 'ten_moi_toanh']);
  else if (field.tag === 'INPUT' && value.includes('\n')) value = value.replace(/\n/g, ' ');
  await box.fill(value, opts);
  return `gõ ${field.name}=${JSON.stringify(value.slice(0, 30))}`;
}

const inspect = () => {
  const main = document.getElementById('main');
  const out = [];
  const text = `${main?.innerText ?? ''}\n${document.querySelector('#sheet[open]')?.innerText ?? ''}\n${document.querySelector('#toast.show')?.innerText ?? ''}`;
  if (!main || (main.innerText.trim().length < 3 && !main.querySelector('canvas, img, iframe, .maplibregl-map, video'))) out.push(['trang-trang', 'main trống']);
  if (window.__xss) out.push(['tiem-html', 'mã chèn đã chạy']);
  const tag = document.querySelector('[data-tiem]');
  if (tag) out.push(['tiem-html', `thẻ chèn hiện thành phần tử trong ${tag.parentElement?.className}`]);
  const odd = text.match(/.{0,30}(\[object \w+\]|\bundefined\b|\bNaN\b|Invalid Date|&lt;|&gt;|&amp;|&#39;|&quot;|\{(?:n|name|title|price|date|time|count)\}).{0,30}/);
  if (odd) out.push(['chu-la', odd[0]]);
  const raw = text.match(/.{0,40}(TypeError|ReferenceError|Failed to fetch|NetworkError|lỗi giả|permission denied|violates |PGRST\d|\bJWT\b|Unexpected token|is not a function|Cannot read|Load failed|AbortError).{0,40}/);
  if (raw) out.push(['loi-tho', raw[0]]);
  // Có thuộc tính hidden mà vẫn hiện: CSS của lớp đè mất.
  for (const e of document.querySelectorAll('#main [hidden], #sheet[open] [hidden], #nav [hidden]')) if (e.getClientRects().length && e.getBoundingClientRect().height > 1 && getComputedStyle(e).visibility !== 'hidden') out.push(['an-ma-van-hien', `${e.outerHTML.replace(/\s+/g, ' ').slice(0, 140)}`]);
  return out;
};
/* Trang rộng ra mà không phần tử nào lòi: chữ tràn khỏi khung của nó. Kể khung sâu nhất có chữ tràn quá mép. */
const spill = () => {
  const w = document.documentElement.clientWidth;
  const over = [...document.querySelectorAll('#main *, #nav *')].filter((e) => getComputedStyle(e).overflowX === 'visible' && e.scrollWidth > e.clientWidth + 1 && e.getBoundingClientRect().left + e.scrollWidth > w + 1 && !e.closest('svg'));
  return over.filter((e) => !over.some((o) => o !== e && e.contains(o))).slice(0, 3).map((e) => `tràn chữ: ${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} "${e.textContent.trim().slice(0, 30)}"`);
};
const spinning = () => [...document.querySelectorAll('#main [aria-busy=true], #main[aria-busy=true], #main .sk, #main [data-cho], #sheet[open] [aria-busy=true], #sheet[open] .sk')].filter((e) => e.checkVisibility()).map((e) => e.outerHTML.replace(/\s+/g, ' ').slice(0, 120));
const sheetWide = () => { const s = document.querySelector('#sheet[open] .sheet-inner'); return s && s.scrollWidth > s.clientWidth + 1 ? [`bảng rộng ${s.scrollWidth}/${s.clientWidth}px: ${s.querySelector('h2')?.textContent}`] : []; };

const WRITES = /\/rest\/v1\/rpc\/(save_|send_|submit_|add_|request_|offer_|suggest_|near_say|near_put|start_call)|\/functions\/v1\/(account|viet-tin|viet-giup|sen)|^\/rest\/v1\/(post_comments|reports|posts|listings|user_blocks)|\/storage\/v1\/object\//;

const stats = { sent: 0 };
const found = new Map(); // chữ ký -> { kind, detail, seed, step, role, width, lang, trail, times }

async function walk(browser, app, origin, seed) {
  const rand = mulberry(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const [role, user] = ROLES[seed % 4];
  const width = WIDTHS[Math.floor(seed / 4) % 2];
  const lang = LANGS[Math.floor(seed / 8) % 3];
  const test = createTest({ browser, app, origin });
  const s = test.s;
  const extra = { ...await furnish(s), ...await staticIds(), categories: Object.keys(app.categories) };
  const map = routes(extra);
  const trail = [];
  let step = 0;
  let faulted = false;
  let apiFault = null;
  const add = (kind, detail, key = detail) => {
    const sig = `${kind}|${String(key).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').replace(/\d+/g, 'N').replace(/127\.0\.0\.1:N/g, '').slice(0, 160)}`;
    const old = found.get(sig);
    if (old) { old.times += 1; if (step < old.step) Object.assign(old, { seed, step, trail: trail.slice(-8), detail }); return; }
    found.set(sig, { kind, detail, seed, step, role, width, lang, trail: trail.slice(-8), times: 1 });
    console.log(`>>> [${kind}] hạt ${seed} bước ${step} (${role}, ${width}px, ${lang}): ${detail.slice(0, 300)}`);
  };
  const page = await test.open(pick(['#/', '#/kham-pha', map.hash(pick)]), { user, lang, width, height: pick([568, 700, 844]) }).catch((e) => { add('mo-khong-duoc', e.message); return null; });
  if (!page) { await test.finish(false, '', null); return; }
  const context = page.context();
  context.setDefaultTimeout(1500);
  const pending = new Set(); // yêu cầu tới database và tệp của ứng dụng còn đang chạy
  context.on('request', (r) => { if ([STAGING, new URL(origin).host].includes(new URL(r.url()).host)) pending.add(r); });
  const done = (r) => { pending.delete(r); };
  context.on('requestfinished', done);
  context.on('requestfailed', done);
  context.on('page', (p) => { if (p !== page) p.close().catch(() => {}); });
  page.on('dialog', (d) => (rand() < 0.7 ? d.accept() : d.dismiss()).catch(() => {}));
  // Bộ giả WebSocket của Playwright ném lỗi khi gửi vào kênh đã đóng; trình duyệt thật chỉ cảnh báo.
  page.on('pageerror', (e) => !/already in CLOSING or CLOSED/.test(e.message) && add('loi-js', `${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`, e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    const bug = /TypeError|ReferenceError|RangeError|SyntaxError|DOMException|InvalidStateError|InvalidCharacterError|URIError|Cannot read|is not a function|is not defined|is not iterable|Maximum call stack/.test(text) && !/Failed to fetch|Load failed/.test(text);
    if (bug) add('loi-console', `${text.slice(0, 400)} (${m.location().url?.split('/js/')[1] ?? ''}:${m.location().lineNumber})`, text);
    else if (!faulted && !/Failed to load resource|WebSocket|ERR_|net::/.test(text)) add('loi-console-khi-mang-tot', text.slice(0, 300));
  });
  await context.route((u) => u.host === 'www.openstreetmap.org', (route) => route.fulfill({ contentType: 'text/html', body: '<p>bản đồ</p>' }));
  await context.route((u) => u.pathname.startsWith('/api/'), async (route) => {
    if (!apiFault) { await route.fallback(); return; }
    const kind = apiFault;
    if (kind === 'cut') await route.abort('connectionreset'); else if (kind === 'junk') await route.fulfill({ json: {} }); else await route.fulfill({ status: kind, json: {} });
  });
  const settle = async (ms = 5000) => { const end = Date.now() + ms; let calm = 0; while (Date.now() < end && calm < 3) { await page.waitForTimeout(60); calm = pending.size ? 0 : calm + 1; } await page.waitForTimeout(80); };

  let stuck = '';
  const check = async (what) => {
    await page.waitForFunction(() => !document.querySelector('#main .sk'), null, { timeout: 6000 }).catch(() => {});
    let seen = await page.evaluate(inspect);
    if (seen.some(([kind]) => kind === 'trang-trang')) { // đợi thêm: chỉ tính trang trắng đứng yên, kèm những gì đang nằm trong đó
      await settle(6000); await page.waitForTimeout(1500);
      const inside = await page.evaluate(() => document.getElementById('main')?.innerHTML.replace(/\s+/g, ' ').slice(0, 200));
      seen = (await page.evaluate(inspect)).map(([kind, detail]) => [kind, kind === 'trang-trang' ? `${detail}: ${inside}` : detail]);
    }
    for (const [kind, detail] of seen) add(kind, `${detail}  @ ${await page.evaluate(() => location.hash)}`, `${detail.slice(0, 60)}|${(await page.evaluate(() => location.hash)).split(/[/?]/)[1]}`);
    let busy = await page.evaluate(spinning);
    if (busy.length) { await settle(6000); await page.waitForTimeout(1200); busy = await page.evaluate(spinning); }
    const hash = await page.evaluate(() => location.hash);
    if (busy.length && !pending.size && busy[0] !== stuck) { stuck = busy[0]; add('quay-mai', `${busy[0]} @ ${hash}`, busy[0].slice(0, 60)); }
    const wide = [...await page.evaluate(sideways), ...await page.evaluate(sheetWide)];
    if (wide.length && wide[0].startsWith('trang rộng')) wide.push(...await page.evaluate(spill));
    if (wide.length) add('tran-ngang', `${wide.slice(0, 3).join(' | ')} @ ${hash} (${width}px ${lang})`, `${wide[0].split(' "')[0]}|${hash.split(/[/?]/)[1]}`);
    const inapp = await page.evaluate(() => location.protocol.startsWith('http'));
    if (!inapp) add('ra-khoi-ung-dung', what);
  };

  // Điền cả biểu mẫu (đúng hay khó chịu) rồi bấm gửi hai lần liền; hai lần ghi giống nhau lên máy chủ là gửi trùng.
  const submit = async (valid) => {
    const fields = await page.evaluate(markFields);
    const some = [];
    for (const [i, f] of fields.entries()) if (rand() < (valid ? 0.95 : 0.75)) some.push(await fillOne(page, rand, pick, i, f, valid && rand() < 0.93).catch(() => ''));
    const before = s.log.length;
    const sent = await page.evaluate((n) => {
      const scope = document.querySelector('#sheet[open]') ?? document.getElementById('main');
      const list = [...scope.querySelectorAll('form button:not([type=button]):not([type=reset]), form [type=submit], .action-bar button[form], .comment-bar button')].filter((b) => b.checkVisibility() && !b.disabled);
      if (!list.length) return null;
      const b = list[Math.floor(n * list.length)];
      b.scrollIntoView({ block: 'center' }); b.click(); b.click();
      return b.textContent.trim().slice(0, 30) || b.getAttribute('aria-label') || 'gửi';
    }, rand());
    if (sent === null) return '';
    await settle();
    if (s.log.slice(before).some((c) => c.method === 'POST' && WRITES.test(c.path.split('?')[0]) && (c.status ?? 200) < 400)) stats.sent += 1;
    const seen = new Map();
    for (const c of s.log.slice(before)) {
      const path = c.path.split('?')[0];
      if (c.method !== 'POST' || !WRITES.test(path) || (c.status ?? 200) >= 400 || c.fault) continue;
      // Chỉ bỏ mã mới sinh mỗi lần gửi; đường dẫn ảnh giữ nguyên (mỗi ảnh chọn là một tin riêng).
      const key = `${path} ${JSON.stringify(c.body, (k, v) => (/^(p_id|p_client|p_client_id|client_id|id)$/.test(k) ? undefined : v))}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    for (const [key, n] of seen) if (n > 1) add('gui-trung', `${n} lần: ${key.slice(0, 220)} @ ${await page.evaluate(() => location.hash)}`, key.split(' ')[0]);
    return `điền ${some.filter(Boolean).length} ô, bấm đúp "${sent}"`;
  };

  const tour = SWEEP ? map.every() : [];
  for (const [i, hash] of tour.entries()) {
    step = i + 1;
    if (i % 100 === 99) console.log(`   hạt ${seed}: ${i + 1}/${tour.length}`);
    trail.length = 0;
    trail.push(`tới ${hash}`);
    await page.evaluate((h) => { location.hash = h; }, hash).catch(() => {});
    await settle();
    await check(hash).catch((e) => add('buoc-hong', `${hash}: ${e.message.split('\n')[0]}`));
    if (SEND && !/xoa-tai-khoan|mat-khau/.test(hash)) {
      const what = await submit(true).catch(() => '');
      if (what) { trail.push(what); await check(what).catch(() => {}); await page.keyboard.press('Escape').catch(() => {}); }
    }
  }
  for (step = 1; !SWEEP && step <= STEPS; step += 1) {
    let what = '';
    try {
      const dice = rand();
      if (dice < 0.2) {
        what = `tới ${map.hash(pick)}`;
        await page.evaluate((h) => { location.hash = h; }, what.slice(4));
      } else if (dice < 0.5) {
        const names = await page.evaluate(markClickable);
        if (names.length) {
          const i = Math.floor(rand() * names.length);
          const twice = rand() < 0.15;
          what = `bấm${twice ? ' đúp' : ''} ${names[i]}`;
          await page.locator(`[data-khi="${i}"]`).evaluate((e, two) => { e.scrollIntoView({ block: 'center' }); e.click(); if (two) e.click(); }, twice);
        }
      } else if (dice < 0.64) {
        const fields = await page.evaluate(markFields);
        if (fields.length) { const i = Math.floor(rand() * fields.length); what = await fillOne(page, rand, pick, i, fields[i]); }
      } else if (dice < 0.8) {
        what = await submit(rand() < 0.6);
      } else if (dice < 0.86) {
        const way = rand() < 0.65 ? 'back' : 'forward';
        what = way === 'back' ? 'quay lại' : 'tiến tới';
        await page.evaluate((w) => { if (w === 'forward' || history.state?.depth > 0) history[w](); }, way);
        if (rand() < 0.3) { await page.waitForTimeout(30); await page.evaluate(() => { if (history.state?.depth > 0) history.back(); }); what += ' rồi lại quay'; }
      } else if (dice < 0.93) {
        const kind = pick([500, 503, 401, 409, 'cut-before', 'cut-after', 'slow', 'slow']);
        const match = pick([/./, /./, /POST/, /GET/, /rpc\//, /auth\/v1/, /storage\/v1/, /functions\/v1/]);
        faulted = true;
        if (rand() < 0.2) { apiFault = pick([500, 'cut', 'junk', null]); what = `api ${apiFault}`; } else { s.fail(match, kind, pick([1, 1, 3]), 1800); what = `hỏng ${kind} ở ${match}`; }
        if (rand() < 0.6) {
          const hash = map.hash(pick);
          await page.evaluate((h) => { location.hash = h; }, hash);
          what += `, tới ${hash}`;
          if (rand() < 0.3) { await page.waitForTimeout(120); const next = map.hash(pick); await page.evaluate((h) => { location.hash = h; }, next); what += `, đổi ngay sang ${next}`; }
        }
      } else if (dice < 0.96) {
        what = 'Escape';
        await page.keyboard.press('Escape');
      } else if (dice < 0.98) {
        what = 'tải lại';
        await page.reload();
      } else {
        // Bấm một nút rồi đổi trang ngay, khi việc còn đang chạy.
        const names = await page.evaluate(markClickable);
        if (names.length) {
          const i = Math.floor(rand() * names.length);
          s.fail(/./, 'slow', 2, 900);
          const hash = map.hash(pick);
          what = `bấm ${names[i]} rồi đi ngay tới ${hash}`;
          await page.locator(`[data-khi="${i}"]`).evaluate((e) => e.click());
          await page.waitForTimeout(150);
          await page.evaluate((h) => { location.hash = h; }, hash);
        }
      }
      if (!what) continue;
      trail.push(`${step}. ${what}`);
      if (TELL) console.log(`${step}. ${what}`);
      await settle();
      if (page.url().startsWith(origin) === false) { add('ra-khoi-ung-dung', `${what} → ${page.url()}`); await page.goto(`${origin}/#/`); await settle(); }
      await check(what);
    } catch (error) {
      const line = String(error.message).split('\n')[0];
      if (/Target closed|has been closed/.test(line)) break;
      if (/Execution context was destroyed|navigation|Timeout|not attached|detached/.test(line)) { await page.waitForTimeout(400); continue; }
      add('buoc-hong', `${what}: ${line}`, line);
    }
  }
  await test.finish(false, '', null);
  for (const p of test.problems) if (/Bộ giả|bộ giả/.test(p)) add('may-gia', p); else if (/Gọi ra ngoài|WebSocket ra|Thiếu tệp/.test(p)) add('goi-ngoai', p);
}

const app = await loadApp(root);
const http = await serve(root);
const origin = `http://127.0.0.1:${http.address().port}`;
const browser = await chromium.launch({ args: OFFLINE });
const queue = Array.from({ length: COUNT }, (_, i) => FIRST + i);
const started = Date.now();
await Promise.all(Array.from({ length: Math.min(arg('luong', 4), COUNT) }, async () => {
  for (let seed = queue.shift(); seed !== undefined; seed = queue.shift()) {
    let timer;
    await Promise.race([walk(browser, app, origin, seed), new Promise((done) => { timer = setTimeout(() => { console.log(`hạt ${seed}: quá giờ`); done(); }, SWEEP ? 900000 : 30000 + STEPS * 5000); })]).catch((e) => console.log(`hạt ${seed} hỏng: ${e.stack}`));
    clearTimeout(timer);
  }
}));
await browser.close();
http.close();
const list = [...found.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.times - a.times);
console.log(`\n${COUNT} chuyến × ${STEPS} bước, ${((Date.now() - started) / 1000).toFixed(0)} giây, ${list.length} loại phát hiện, ${stats.sent} lần gửi biểu mẫu tới được máy chủ`);
for (const f of list) console.log(`\n[${f.kind}] ×${f.times}  hạt ${f.seed} bước ${f.step} (${f.role}, ${f.width}px, ${f.lang})\n  ${f.detail}\n  ${f.trail.join('\n  ')}`);
process.exit(0);
