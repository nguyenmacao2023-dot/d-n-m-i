// Thử app trên máy Android ảo thật: cài, mở, chạm, chụp màn hình. Database là bộ giả của tests/trinh-duyet, không có gì đi ra mạng thật.
// Chạy trong GitHub Actions (.github/workflows/app-android.yml). Tự chạy: mở máy ảo, dựng `assembleDebug -Ptrang=http://localhost:8123/`, rồi `node android/may-ao/chay.mjs <tệp apk> <thư mục ảnh>`.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed, WHO, TIN } from '../../tests/trinh-duyet/may-chu-gia.mjs';
import { loadApp } from '../../tests/trinh-duyet/khung.mjs';

const { _android: android } = createRequire(import.meta.url)('playwright-core');
const ROOT = normalize(fileURLToPath(new URL('../..', import.meta.url))).replace(/\/$/, '');
const [APK, OUT = 'anh'] = process.argv.slice(2);
const APP = 'com.chovietmacao.app';
const ADB = `${process.env.ANDROID_HOME}/platform-tools/adb`;

mkdirSync(OUT, { recursive: true });
const results = [];
const adb = (...a) => execFileSync(ADB, a, { timeout: 60000, maxBuffer: 1e8 });
const sh = (cmd) => { try { return adb('shell', cmd).toString().trim(); } catch (e) { return `${e.stdout ?? ''}`.trim(); } };
const shot = (name) => writeFileSync(join(OUT, `${name}.png`), adb('exec-out', 'screencap', '-p'));
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const top = () => /ResumedActivity:? ?=?.*? (\S+\/\S+)/.exec(sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"'))?.[1] ?? '';
const inApp = () => top().startsWith(APP);
async function until(check, what, ms = 30000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value) return value; if (Date.now() > end) throw new Error(`${what} (đợi ${ms / 1000} giây)`); await wait(400); } }
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: cần ${JSON.stringify(want)}, nhận được ${JSON.stringify(got)}`); };
const screen = () => sh('rm -f /sdcard/man-hinh.xml; uiautomator dump /sdcard/man-hinh.xml >/dev/null 2>&1; cat /sdcard/man-hinh.xml 2>/dev/null');
/** Hỏi thẳng app xem màn hình mất mạng đang hiện (V) hay ẩn (G): uiautomator không trả lời khi con trỏ trong ô đang nhấp nháy. */
const offline = () => /\{\w+ ([VGI])/.exec(sh(`dumpsys activity ${APP}/.MainActivity | grep -m1 "app:id/offline"`))?.[1];
/** Chạm vào nút của máy (không phải của trang) theo mã hoặc chữ. */
async function press(pattern, what) {
  const [, x1, y1, x2, y2] = await until(() => screen().split('<node').find((n) => pattern.test(n))?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]/), what);
  sh(`input tap ${(Number(x1) + Number(x2)) / 2} ${(Number(y1) + Number(y2)) / 2}`);
}
/** Chạm đúng chỗ của một phần tử trong trang bằng thao tác chạm của máy, không qua trình duyệt. */
let corner = null;
async function tap(target) {
  await target.waitFor();
  await target.scrollIntoViewIfNeeded();
  await wait(300);
  corner ??= await until(() => /class="android.webkit.WebView"[^>]*?bounds="\[(\d+),(\d+)\]/.exec(screen())?.slice(1).map(Number), 'Khung trang trên màn hình');
  const [x, y] = await target.evaluate((el) => { const r = el.getBoundingClientRect(); return [(r.left + r.width / 2) * devicePixelRatio, (r.top + r.height / 2) * devicePixelRatio]; });
  sh(`input tap ${Math.round(corner[0] + x)} ${Math.round(corner[1] + y)}`);
}
async function backToApp() {
  for (let i = 0; i < 4 && !inApp(); i++) { sh('input keyevent 4'); await wait(1200); }
  if (!inApp()) sh(`am start -n ${APP}/.MainActivity`);
  await until(inApp, 'Quay về app');
  await wait(800);
}
const step = async (name, run) => {
  try { const note = await Promise.race([run(), new Promise((_, stop) => { setTimeout(() => stop(new Error('Bước này quá 90 giây')), 90000).unref(); })]); results.push({ name, ok: true, note }); console.log(`ĐẠT  ${name}${note ? `: ${JSON.stringify(note)}` : ''}`); } catch (error) {
    results.push({ name, ok: false, note: error.message.slice(0, 500) });
    console.log(`HỎNG ${name}: ${error.message.slice(0, 500)}`);
    try { shot(`hong-${results.length}`); } catch { /* máy ảo đang bận */ }
  }
};

process.on('uncaughtException', (error) => {
  console.log(`HỎNG lúc khởi động: ${error.stack.slice(0, 1500)}`);
  try { shot('hong-khoi-dong'); } catch { /* máy ảo đang bận */ }
  writeFileSync(join(OUT, 'logcat.txt'), sh('logcat -d -t 3000'));
  process.exit(1);
});

// Tiến trình riêng: các lệnh adb ở đây làm đứng tiến trình này, máy chủ nằm chung sẽ không trả lời kịp.
let web;
const serve = async () => { web = spawn(process.execPath, [fileURLToPath(new URL('web.mjs', import.meta.url)), ROOT, '8123'], { stdio: 'inherit' }); await until(() => fetch('http://127.0.0.1:8123/').then((r) => r.ok, () => false), 'Máy chủ trang thử'); };
process.on('exit', () => web?.kill());
await serve();

const app = await loadApp(ROOT);
const server = seed(app.categories);
const drawn = (page) => page.waitForFunction(() => { const m = document.getElementById('main'); return m && m.innerText.trim().length > 5 && !m.querySelector('.sk') && document.querySelector('#nav a'); }, null, { polling: 300, timeout: 40000 }).catch(async (error) => { throw new Error(`${error.message} Còn chờ: ${await page.evaluate(() => document.querySelector('#main .sk')?.parentElement.outerHTML.slice(0, 300) ?? document.readyState).catch((e) => e.message)}`); });
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await wait(400); await drawn(page); };
/** Nút giả nằm đè lên trang, để chạm bằng tay thật vào một địa chỉ bất kỳ. */
const tapLink = async (page, attrs) => {
  await page.evaluate((a) => { document.getElementById('thu')?.remove(); const x = document.createElement('a'); Object.entries({ id: 'thu', style: 'position:fixed;inset:30% 20%;z-index:2147483647;background:#c00', ...a }).forEach(([k, v]) => x.setAttribute(k, v)); document.body.append(x); }, attrs);
  await wait(500); // không dùng locator: sau một liên kết mà app chặn lại, Playwright cứ tưởng trang còn đang chuyển
  sh(`input tap ${sh('wm size').match(/(\d+)x(\d+)/).slice(1).map((n) => Math.round(n / 2)).join(' ')}`);
  await wait(500);
  await page.evaluate(() => document.getElementById('thu')?.remove()).catch(() => {});
};

sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0');
console.log('Máy ảo: Android', sh('getprop ro.build.version.release'), '|', sh('dumpsys webviewupdate | grep -m1 -i "current webview package"'));
adb('install', '-r', '-t', APK);
adb('reverse', 'tcp:8123', 'tcp:8123');
sh(`am start -W -n ${APP}/.MainActivity`);
await until(inApp, 'Mở app');
const pid = await until(() => /^\d+/.exec(sh(`pidof ${APP}`))?.[0], 'App chạy');
const [device] = await android.devices();
const view = await device.webView({ pkg: APP }, { timeout: 60000 });
const page = await view.page();
const context = page.context();
context.setDefaultTimeout(20000);
await until(() => page.url().startsWith('http'), 'Trang trong app').catch(async (error) => { throw new Error(`${error.message}, đang ở ${page.url()} | ${await page.evaluate(() => `${location.href} ${document.readyState} ${document.body?.innerText.slice(0, 200)}`).catch((e) => e.message)}`); });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await context.addInitScript(() => { URL.parse ??= (...a) => { try { return new URL(...a); } catch { return null; } }; }); // đoạn giả WebSocket của Playwright cần, WebView cũ chưa có
await context.route(/supabase\.co/, (r) => server.handle(r));
await context.routeWebSocket(/supabase\.co/, (ws) => server.socket(ws));
const restart = async (values) => { await page.evaluate((v) => { for (const [k, x] of Object.entries(v)) localStorage.setItem(`ctm17:${k}`, JSON.stringify(x)); }, values); await page.reload(); await drawn(page); };
await restart({ quiet: Date.now(), theme: 'light', auth: server.storedSession(WHO.lan) });

await step('Mở app: trang Chợ hiện đủ, không mời cài nữa, trang nhận ra cầu nối', async () => {
  const got = await page.evaluate(() => ({ url: location.href, app: / ChoVietApp\//.test(navigator.userAgent), standalone: navigator.standalone, share: typeof navigator.share, canShare: typeof navigator.canShare, invite: document.querySelectorAll('[data-install-bar]').length, secure: isSecureContext }));
  await wait(1500);
  shot('1-cho');
  same(got, { url: 'http://localhost:8123/', app: true, standalone: true, share: 'function', canShare: 'function', invite: 0, secure: true }, 'Trang trong app');
});
await step('Kiểu Nâng cao và nền tối: thanh trạng thái đổi theo', async () => {
  await restart({ mode: 'advanced', theme: 'dark' });
  await wait(1500);
  shot('2-nang-cao-toi');
  await restart({ mode: 'basic', theme: 'light' });
});
await step('Nút Quay lại: về trang trước, ở trang đầu thì thu app xuống chứ không thoát', async () => {
  await tap(page.locator('#nav a').nth(1));
  await until(() => page.url().includes('#/') && page.evaluate(() => location.hash.length > 3), 'Sang trang khác');
  const away = page.url();
  sh('input keyevent 4');
  await until(() => page.url() !== away, 'Bấm Quay lại');
  for (let i = 0; i < 12 && inApp(); i++) { sh('input keyevent 4'); await wait(900); }
  same(inApp(), false, 'Ở trang đầu bấm Quay lại');
  same(sh(`pidof ${APP}`), pid, 'App phải còn chạy');
  await backToApp();
});
await step('Lưu ảnh tờ rơi vào Thư viện ảnh', async () => {
  await go(page, `#/to-roi/tin/${TIN.nha}`);
  await page.locator('#main [data-flyer] img').waitFor();
  await tap(page.locator('#main [data-save]:visible'));
  const file = await until(() => sh('ls -l "/sdcard/Pictures/Cho Viet Macao/"').split('\n').find((l) => l.includes('.jpg')), 'Ảnh trong máy');
  shot('3-luu-anh');
  return file;
});
await step('Chia sẻ ảnh mở bảng chia sẻ của máy', async () => {
  await tap(page.locator('#main [data-send]:visible'));
  await until(() => !inApp(), 'Bảng chia sẻ');
  await wait(2000);
  shot('4-chia-se');
  const where = top();
  await backToApp();
  return where;
});
await step('Đăng nhanh: bấm chọn ảnh thì mở bảng chọn; hủy thì trang còn nguyên', async () => {
  await go(page, '#/dang-nhanh?cach=chu');
  await page.locator('#main textarea').first().fill('Bán xe đạp, còn mới');
  const label = page.locator('#main label:has(input[type=file]):visible').last();
  await tap(label);
  await until(() => !inApp(), 'Bảng chọn ảnh');
  await wait(2000);
  shot('5-chon-anh');
  const where = top();
  await backToApp();
  same(await page.locator('#main textarea').first().inputValue(), 'Bán xe đạp, còn mới', 'Chữ đang viết');
  return where;
});
await step('Bàn phím hiện lên không che ô đang viết, 5 lần liền', async () => {
  const box = page.locator('#main textarea').first();
  const tall = await until(() => page.evaluate(() => (innerHeight > 600 ? innerHeight : 0)), 'Khung khi chưa có bàn phím');
  const took = [];
  for (let i = 1; i <= 5; i++) {
    const from = Date.now();
    await tap(box);
    await until(() => page.evaluate((h) => innerHeight < h - 100, tall), `Bàn phím lần ${i} (các lần trước: ${took.join(', ')} ms; máy báo ${sh('dumpsys input_method | grep -m1 mInputShown')})`, 12000);
    took.push(Date.now() - from);
    await wait(1000);
    if (i === 1) { await wait(2000); shot('6-ban-phim'); }
    const [height, y] = await box.evaluate((x) => [innerHeight, x.getBoundingClientRect().top]);
    if (!(y >= 0 && y < height)) throw new Error(`Lần ${i}: ô viết ở ${y}, khung còn ${height}`);
    sh('input keyevent 4');
    await until(() => page.evaluate((h) => innerHeight === h, tall), `Bàn phím ẩn lần ${i}`, 12000);
    await wait(500);
  }
  return took;
});
await step('Micro: chỉ hỏi khi cần, cho phép thì ghi được', async () => {
  await page.evaluate(() => { window.mic = null; navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => { window.mic = `được ${s.getAudioTracks().length}`; s.getTracks().forEach((x) => x.stop()); }, (e) => { window.mic = e.name; }); });
  await until(() => !inApp(), 'Hộp hỏi quyền micro');
  await wait(800);
  shot('7-hoi-micro');
  await press(/permission_allow_foreground_only_button/, 'Nút cho phép');
  same(await until(() => page.evaluate(() => window.mic), 'Kết quả'), 'được 1', 'Micro');
});
await step('Vị trí: từ chối thì trang nhận lỗi, app không hỏng', async () => {
  await page.evaluate(() => { window.geo = null; navigator.geolocation.getCurrentPosition(() => { window.geo = 'được'; }, (e) => { window.geo = `lỗi ${e.code}`; }); });
  await until(() => !inApp(), 'Hộp hỏi vị trí');
  await wait(800);
  shot('8-hoi-vi-tri');
  await press(/permission_deny_button/, 'Nút từ chối');
  same(await until(() => page.evaluate(() => window.geo), 'Kết quả'), 'lỗi 1', 'Vị trí');
});
await step('Đọc thành tiếng bằng giọng của máy', async () => {
  const voices = await until(() => page.evaluate(() => { const v = speechSynthesis.getVoices().map((x) => x.lang); return v.length ? v : null; }), 'Danh sách giọng');
  const lang = voices.find((v) => v.startsWith('en')) ?? voices[0];
  await page.evaluate((code) => { window.said = null; const s = new SpeechSynthesisUtterance('Hello Macao'); Object.assign(s, { lang: code, onend: () => { window.said = 'xong'; }, onerror: () => { window.said = 'lỗi'; } }); speechSynthesis.speak(s); }, lang);
  same(await until(() => page.evaluate(() => window.said), 'Đọc xong'), 'xong', `Giọng ${lang}`);
  return `${voices.length} giọng, thử ${lang}`;
});
await step('Bấm số điện thoại thì mở ứng dụng gọi, có sẵn số', async () => {
  await tapLink(page, { href: 'tel:+85366666666' });
  await until(() => !inApp(), 'Ứng dụng gọi điện');
  await wait(1500);
  shot('9-goi-dien');
  const where = top();
  await backToApp();
  return where;
});
await step('Liên kết trang khác mở ra ngoài, trang trong app giữ nguyên', async () => {
  const here = page.url();
  await tapLink(page, { href: 'https://www.gov.mo/', target: '_blank', rel: 'noopener' });
  await until(() => !inApp(), 'Trình duyệt');
  const where = top();
  await wait(1500);
  shot('10-trang-ngoai');
  await backToApp();
  same(page.url(), here, 'Trang trong app');
  return where;
});
await step('Đăng nhập Google mở trình duyệt, không mở trong app', async () => {
  const here = page.url();
  await page.evaluate(() => location.assign('https://orxwmpcytgmdqzpwbwqy.supabase.co/auth/v1/authorize?provider=google&redirect_to=x'));
  await until(() => !inApp(), 'Trình duyệt');
  const where = top();
  await backToApp();
  same(page.url(), here, 'Trang trong app');
  return where;
});
await step('Xong ở trình duyệt thì app mở lại đúng trang đang dở', async () => {
  await page.evaluate(() => { window.old = true; localStorage.setItem('ctm17:oauth', JSON.stringify({ verifier: 'x', back: '#/dang-tin' })); });
  sh(`am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "${APP}://dang-nhap?code=ma-thu"`);
  await until(() => page.evaluate(() => !window.old && location.href).catch(() => ''), 'Trang nạp lại');
  await drawn(page);
  same(page.url(), 'http://localhost:8123/#/dang-tin', 'Trang quay về, mã đã bỏ khỏi địa chỉ');
});
await step('Xoay ngang rồi dọc: chữ đang viết còn nguyên', async () => {
  await go(page, '#/dang-nhanh?cach=chu');
  await page.locator('#main textarea').first().fill('Giữ nguyên');
  sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1');
  await until(() => page.evaluate(() => innerWidth > innerHeight), 'Xoay ngang');
  await wait(3000);
  shot('11-xoay-ngang');
  sh('settings put system user_rotation 0');
  await until(() => page.evaluate(() => innerWidth < innerHeight), 'Xoay dọc');
  same(await page.locator('#main textarea').first().inputValue(), 'Giữ nguyên', 'Chữ đang viết');
});
await step('Không có lỗi JavaScript nào', async () => same(errors, [], 'Lỗi'));
await step('Mất mạng: hiện màn hình của app, có mạng lại bấm Thử lại là vào', async () => {
  web.kill();
  await page.evaluate(() => { setTimeout(() => location.reload(), 50); });
  await until(() => offline() === 'V', 'Màn hình mất mạng');
  await wait(1000);
  shot('12-mat-mang');
  await serve();
  await press(/id\/retry/, 'Nút Thử lại');
  await until(() => page.evaluate(() => document.querySelector('#nav a') && location.host).catch(() => ''), 'Vào lại');
  await until(() => offline() === 'G', 'Màn hình mất mạng phải ẩn');
  await wait(1500);
  shot('13-vao-lai');
});
await device.close();

/* Bản phát hành (đã rút gọn mã) mở web chính: chỉ mở và chụp. */
const release = process.argv[4];
if (release) await step('Bản cài thật mở được web chính', async () => {
  sh(`am force-stop ${APP}`);
  adb('uninstall', APP);
  adb('install', '-r', release);
  sh(`am start -W -n ${APP}/.MainActivity`);
  await until(inApp, 'Mở app');
  await wait(12000);
  shot('14-web-chinh');
  const seen = screen();
  if (/id\/retry/.test(seen)) throw new Error('Màn hình báo chưa mở được chợ');
  const crash = sh(`logcat -d -b crash | grep ${APP} | head -3`);
  same(crash, '', 'Lỗi làm sập app');
});

const bad = results.filter((r) => !r.ok);
writeFileSync(join(OUT, 'ket-qua.json'), JSON.stringify(results, null, 2));
if (bad.length) writeFileSync(join(OUT, 'logcat.txt'), sh('logcat -d -t 1500 | grep -iE "ChoViet|AndroidRuntime|chromium|cr_"'));
console.log(`\n${results.length - bad.length}/${results.length} đạt`);
process.exit(bad.length ? 1 : 0);
