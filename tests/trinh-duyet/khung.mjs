// Môi trường của một bài thử: máy chủ tĩnh, trình duyệt bị cắt khỏi mạng, và các chốt chặn áp dụng cho MỌI bài.
import { createServer as createHttp } from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { seed, STAGING, PRODUCTION, PNG } from './may-chu-gia.mjs';

/** Mở bằng địa chỉ web chính: yêu cầu tới database thật cũng do bộ giả trả lời, không có gì đi ra mạng. */
export const LIVE = 'd-n-m-i-tau.vercel.app';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml' };
export const OFFLINE = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--disable-features=WebRtcHideLocalIpsWithMdns']; // cờ cuối: hai trang trong máy thử thấy nhau để gọi điện

/** Tệp thật trong thư mục gốc, hoặc null. */
function fileOf(root, path) {
  let name;
  try { name = normalize(join(root, decodeURIComponent(path === '/' ? '/index.html' : path))); } catch { return null; }
  return name.startsWith(root + sep) && existsSync(name) && statSync(name).isFile() ? name : null;
}
export const serve = (root) => new Promise((done) => {
  const http = createHttp((req, res) => {
    const file = fileOf(root, new URL(req.url, 'http://x').pathname);
    if (!file) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  });
  http.listen(0, '127.0.0.1', () => done(http));
});

/* Các nguồn ngoài database: trả dữ liệu mẫu đúng dạng, thời điểm tính theo lúc chạy. */
const day = (n) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10); // ngày theo giờ Macao
function apiAnswer(url) {
  const readAt = new Date(Date.now() - 60000).toISOString();
  const { pathname, searchParams } = new URL(url);
  if (pathname === '/api/weather') return { observedAt: readAt, temp: 21, humidity: 78, wind: 12, windDir: null, station: 'Taipa Grande', sky: null, warnings: [], unread: [], forecast: { issuedAt: readAt, days: [0, 1, 2, 3, 4].map((n) => ({ date: day(n), temp: { low: 17, high: 23 }, humidity: { low: 60, high: 90 }, code: '03', en: 'Cloudy.', zh: '多雲' })) } };
  if (pathname === '/api/events') return { readAt, months: [], unread: [], items: [{ key: 'su-kien-thu', id: 1, src: 'mgto', url: 'https://www.macaotourism.gov.mo/zh-hant/events/whatson/1', name: { zh: '澳門光影節', cn: '澳门光影节', en: 'Light Up Macao' }, ranges: [[day(0), day(5)]], place: [{ zh: '議事亭前地', cn: '议事亭前地', en: 'Senado Square', lat: 22.1935, lng: 113.5401 }], type: 'show', tags: ['season'], free: true }] };
  if (pathname === '/api/news') return { readAt, unread: [], items: searchParams.get('topic') === 'law' ? [{ id: 1, url: 'https://www.gov.mo/zh-hant/news/1/', title: '治安警察局提醒市民', at: new Date(Date.now() - 3600000).toISOString(), agency: 'CPSP', tag: 'entry' }] : [] };
  return null;
}

let nextUser = 0;
export async function loadApp(root) {
  const at = (file) => pathToFileURL(join(root, file)).href;
  const words = Object.fromEntries(await Promise.all(['vi', 'zh-CN', 'en', 'id', 'tl'].map(async (lang) => [lang, (await import(at(`js/i18n/${lang}.js`))).default])));
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.document ??= { documentElement: {} };
  await (await import(at('js/core/i18n.js'))).loadLanguage?.();
  const { CATEGORIES } = await import(at('js/data/categories.js'));
  const { default: page, KINDS, PAGES } = await import(at('api/page.mjs'));
  /** Địa chỉ thật như trên Vercel (/tin/<mã>, /ty-gia): trả trang do api/page.mjs dựng, không đọc database nào. */
  const pageOf = async (path) => {
    const [, first, second, more] = path.split('/');
    if (more || !(second ? KINDS : PAGES).includes(first)) return null;
    const out = { setHeader() {}, end(body) { this.body = body; } };
    await page({ method: 'GET', url: path, headers: { host: 'localhost' } }, out);
    return out.body;
  };
  return { root, words, pageOf, categories: Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name])) };
}

const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x); // thứ tự khóa không phải là khác nhau
export class Failure extends Error {}
export function createTest({ browser, app, origin }) {
  const s = seed(app.categories);
  const problems = [];
  const allowed = [];
  const contexts = [];
  const seen = new Set();
  const shots = [];
  let handled = 0; let asked = 0;
  const expected = (text) => allowed.some((r) => r.test(text));

  const test = {
    s, app, problems, shots,
    /** Lỗi do chính bài thử gây ra (mất mạng, mật khẩu sai): khai báo trước, còn lại mọi lỗi console đều làm hỏng bài. */
    allow: (...list) => allowed.push(...list),
    t(key, params = {}, lang = 'vi') {
      const text = app.words[lang][key];
      if (text === undefined) throw new Failure(`Từ điển ${lang} không có khóa ${key}`);
      return text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`);
    },
    ok(value, message) { if (!value) throw new Failure(message); },
    same(got, want, message) { const [a, b] = [got, want].map((x) => JSON.stringify(sortKeys(x))); if (a !== b) throw new Failure(`${message}: cần ${b}, nhận được ${a}`); },
    /** Đợi tới khi điều kiện đúng (dữ liệu trên máy chủ giả đổi sau khi mạng chạy xong). */
    async until(check, message, ms = 6000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value) return value; if (Date.now() > end) throw new Failure(`${message} (đợi ${ms} ms)`); await new Promise((r) => { setTimeout(r, 40); }); } },
    // Chỉ còn một giao diện; máy từng chọn Cơ bản có bài riêng ở kich-ban/23-mot-giao-dien.mjs.
    // locale: ngôn ngữ của máy. mayMoi: máy chưa từng mở app, kho lưu trống trơn (chỉ ghi những gì có trong store), để thử việc tự chọn ngôn ngữ theo máy.
    async open(path = '#/', { user = null, lang = 'vi', width = 390, height = 800, store = {}, host = null, agent = null, before = null, hoiLai = false, locale = 'vi-VN', mayMoi = false } = {}) {
      const context = await browser.newContext({  viewport: { width, height }, locale, timezoneId: 'Asia/Macau', serviceWorkers: 'block', reducedMotion: 'reduce', hasTouch: width < 700, ...(agent && { userAgent: agent }), permissions: ['clipboard-read', 'clipboard-write'] });
      contexts.push(context);
      // Các bài chạy song song dùng chung một bộ nhớ tạm: mỗi trang đọc lại đúng chữ chính nó vừa chép.
      await context.addInitScript(() => { const c = navigator.clipboard; if (!c) return; const [write, read] = [c.writeText.bind(c), c.readText.bind(c)]; let mine = null; c.writeText = async (text) => { await write(text); mine = text; }; c.readText = async () => mine ?? read(); });
      // Bảng hỏi lại số điện thoại và vị trí có bài riêng (kich-ban/39-hoi-lai.mjs, hoiLai: true); các bài khác bấm gửi luôn.
      if (!hoiLai) await context.addInitScript(() => { new MutationObserver(() => { const b = document.querySelector('[data-check-send]:not([data-da-bam])'); if (b) { b.dataset.daBam = '1'; b.click(); } }).observe(document, { childList: true, subtree: true }); });
      if (before) await context.addInitScript(before);
      context.setDefaultTimeout(8000);
      const base = host ? `https://${host}` : origin;
      const values = mayMoi ? store : { lang, quiet: Date.now(), mode: 'advanced', theme: 'light', ...(user && { auth: s.storedSession(user) }), ...store };
      // Mỗi khung chỉ ghi một lần, để tải lại trang vẫn giữ những gì ứng dụng tự ghi (hoặc tự xóa).
      await context.addInitScript(([list, mark]) => { if (!location.protocol.startsWith('http') || localStorage.getItem(mark)) return; localStorage.setItem(mark, '1'); for (const [k, v] of Object.entries(list)) localStorage.setItem(`ctm17:${k}`, JSON.stringify(v)); }, [values, `thu:${nextUser += 1}`]);
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin === base) {
          // Giọng của Sen: mặc định như lúc máy chủ chưa sẵn sàng, Sen đọc bằng giọng của máy. Bài thử giọng đặt x.s.state.voice.
          if (url.pathname === '/api/giong') { const { voice, voiced = s.state.voiced = [] } = s.state; const body = route.request().postDataJSON(); if (!voice) { await route.fulfill({ status: 204 }); return; } if (body) voiced.push(body.text); const r = voice(body); if (r) await route.fulfill(r); return; }
          if (url.pathname.startsWith('/api/')) { const body = apiAnswer(url.href); if (body) await route.fulfill({ json: body }); else { problems.push(`Gọi ${url.pathname} mà bộ giả chưa có`); await route.fulfill({ status: 501 }); } return; }
          const file = fileOf(app.root, url.pathname);
          const built = !file && await app.pageOf(url.pathname);
          if (built) { await route.fulfill({ contentType: TYPES['.html'], body: built }); return; }
          if (!file) problems.push(`Thiếu tệp ${url.pathname}`);
          if (host) await route.fulfill(file ? { path: file, contentType: TYPES[extname(file)] } : { status: 404 }); else await route.continue();
          return;
        }
        if (url.protocol === 'data:' || url.protocol === 'blob:') { await route.continue(); return; }
        if (url.host === STAGING || (url.host === PRODUCTION && host === LIVE)) { handled += 1; await s.handle(route); return; }
        if (url.host.endsWith('.r2.cloudflarestorage.com')) { await s.keep(route); return; } // kho video
        if (url.host === 'open.er-api.com') { const now = Math.floor(Date.now() / 1000); await route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { result: 'success', base_code: 'MOP', time_last_update_unix: now - 3600, time_next_update_unix: now + 80000, rates: { MOP: 1, HKD: 0.97, CNY: 0.9, USD: 0.125, VND: 3180, PHP: 7.1, IDR: 2050 } } }); return; }
        if (url.host === 'tiles.openfreemap.org') { // nền pastel: mô tả đúng, mảnh nào cũng trống
          const headers = { 'access-control-allow-origin': '*' };
          if (url.pathname === '/planet') await route.fulfill({ headers, json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } });
          else await route.fulfill({ status: 200, headers, contentType: 'application/x-protobuf', body: '' });
          return;
        }
        if (url.host === 'www.dsat.gov.mo' && url.pathname.startsWith('/bres/bus_stop_img/')) { await route.fulfill({ contentType: 'image/png', body: PNG }); return; } // ảnh trạm xe của Cục Giao thông
        if (url.host === 'tile.openstreetmap.org') { await route.fulfill({ contentType: 'image/png', body: PNG }); return; }
        problems.push(`Gọi ra ngoài: ${route.request().method()} ${url.host}${url.pathname}`);
        await route.abort('blockedbyclient');
      });
      await context.routeWebSocket(/.*/, (ws) => { if (new URL(ws.url()).host === (host === LIVE ? PRODUCTION : STAGING)) s.socket(ws); else { problems.push(`WebSocket ra ngoài: ${ws.url()}`); ws.close(); } });
      context.on('request', (r) => { if ([STAGING, ...(host === LIVE ? [PRODUCTION] : [])].includes(new URL(r.url()).host)) asked += 1; });
      context.on('weberror', (e) => { const text = `Lỗi JS: ${e.error().message}`; if (!expected(text)) problems.push(text); });
      context.on('console', (m) => {
        const text = `${m.text()} ${m.location().url ?? ''}`;
        if (m.type() === 'error' && !expected(text) && !seen.has(text)) { seen.add(text); problems.push(`Lỗi console: ${text.slice(0, 300)}`); }
      });
      const page = await context.newPage();
      await page.goto(`${base}/${path}`);
      await test.ready(page);
      return page;
    },
    /** Trang đã vẽ xong nội dung thật, không còn khung chờ. */
    ready: (page) => page.waitForFunction(() => { const m = document.getElementById('main'); return m && m.innerText.trim().length > 5 && !m.querySelector('.sk, [data-cho]') && document.querySelector('#nav a'); }),
    async go(page, hash) { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForFunction((h) => location.hash === h, hash); await page.waitForTimeout(110); await test.ready(page); },
    /** Mở phần "Thêm chi tiết" của biểu mẫu tin nếu đang thu gọn. */
    async more(form) { const m = form.locator('[data-more-fields]'); if (!(await m.evaluate((d) => d.open))) await m.locator('summary').click(); },
    /** Màn Đăng tin: gõ vài chữ, nhờ Sen viết, dừng ở bước xem lại (điền sẵn số nếu có). Chưa đặt s.state.help thì máy chủ giả báo chưa có AI. */
    async compose(page, body, phone = null) {
      if (!s.state.help) allowed.push(/503.*viet-giup/);
      await page.fill('[data-compose] [name=body]', body);
      await page.click('[data-compose] [type=submit]');
      await page.locator('[data-review]').waitFor();
      if (phone !== null) await page.fill('[data-compose] [name=phone]', phone);
    },
    toast: (page, text) => page.locator('#toast').filter({ hasText: text }).waitFor(),
    async finish(failed, name, folder) {
      if (failed && folder) for (const [i, c] of contexts.entries()) for (const p of c.pages()) { const path = join(folder, `qa-hong-${name.replace(/[^\p{L}\d]+/gu, '-').slice(0, 60)}-${i}.png`); await p.screenshot({ path }).then(() => shots.push(path), () => {}); }
      // Yêu cầu bị trình duyệt chặn trước khi tới bộ giả (CSP) thì asked > handled là đúng; ngược lại là có đường đi vòng.
      if (handled > asked + 5) problems.push(`Đếm yêu cầu lệch: ${handled} xử lý, ${asked} gửi`);
      await Promise.all(contexts.map((c) => c.close().catch(() => {})));
      problems.push(...s.unsupported.map((x) => `Bộ giả chưa hỗ trợ: ${x}`));
    },
  };
  return test;
}
