// Mở web lần đầu nhanh: khung chờ trong index.html hiện trước css và js. Các phần viết hai nơi thì so ở đây.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('index.html');
const script = read('js/som.js');
const sheets = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);

test('mã chọn nền chạy trước khung chờ, là tệp riêng: trang không có mã viết thẳng', () => {
  assert.ok(page.indexOf('<script src="js/som.js"></script>') > 0 && page.indexOf('js/som.js') < page.indexOf('data-cho'));
  assert.equal([...page.matchAll(/<script(?![^>]*src=)[^>]*>/g)].length, 0);
});

test('khung chờ chọn đúng buổi và nền như js/core/theme.js, cả 24 giờ và ba lựa chọn', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const { looks } = await import('../js/core/theme.js');
  for (const choice of [null, 'auto', 'light', 'dark', 'lạ']) for (let h = 0; h < 24; h++) {
    if (choice) store.set('ctm17:theme', JSON.stringify(choice)); else store.clear();
    const now = new Date(Date.UTC(2026, 11, 26, h, 30));
    const dataset = {};
    class Fixed extends Intl.DateTimeFormat { format() { return super.format(now); } }
    vm.runInNewContext(script, { document: { documentElement: { dataset } }, localStorage: globalThis.localStorage, Intl: { DateTimeFormat: Fixed } });
    const look = looks(now);
    assert.deepEqual([dataset.time, dataset.dark === ''], [look, look === 'evening' || look === 'night'], `${choice} ${h}h UTC`);
  }
});

test('khung chờ đặt cỡ chữ đã chọn như js/core/text-size.js; giá trị lạ thì cỡ thường', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const { textSize, SIZES } = await import('../js/core/text-size.js');
  for (const choice of [null, ...SIZES, 'lạ']) {
    if (choice) store.set('ctm17:textSize', JSON.stringify(choice)); else store.clear();
    const dataset = {};
    vm.runInNewContext(script, { document: { documentElement: { dataset } }, localStorage: globalThis.localStorage, Intl });
    assert.equal(dataset.chu, textSize() === 'thuong' ? undefined : textSize(), String(choice));
  }
  store.clear();
});

test('kho lưu bị chặn thì khung chờ vẫn theo giờ, không lỗi', () => {
  const dataset = {};
  vm.runInNewContext(script, { document: { documentElement: { dataset } }, get localStorage() { throw new Error('chặn'); }, Intl });
  assert.ok(dataset.time);
});

test('lời báo "không tải được ứng dụng" ở js/som.js giống hệt ở js/boot.js', () => {
  const box = (file) => /innerHTML = '(<section class="state" role="alert">.*?<\/section>)';/.exec(read(file))?.[1];
  assert.ok(box('js/boot.js'));
  assert.equal(box('js/som.js'), box('js/boot.js'));
});

test('css nằm sau khung chờ, đủ tệp, và tệp nào cũng được tải trước theo đúng thứ tự', () => {
  assert.ok(page.indexOf('data-cho') > 0 && page.indexOf('data-cho') < page.indexOf('rel="stylesheet"'));
  assert.deepEqual([...page.matchAll(/<link rel="preload" href="([^"]+)" as="style">/g)].map((m) => m[1]), sheets);
  assert.deepEqual([...sheets].sort(), readdirSync(new URL('../css/', import.meta.url)).filter((f) => f !== 'privacy.css').map((f) => `css/${f}`).sort());
  assert.ok(page.lastIndexOf('rel="stylesheet"') < page.indexOf('js/boot.js"></script>'));
});

test('ảnh gọi sớm trong boot.js đúng là ảnh banner của từng buổi', async () => {
  const banner = Object.fromEntries([...(/const BANNER = \{([^}]+)\}/.exec(read('js/boot.js'))[1]).matchAll(/(\w+): '([\w-]+)'/g)].map((m) => [m[1], m[2]]));
  const { slidesFor } = await import('../js/ui/day-banner.js');
  for (const [name, hour] of [['morning', 8], ['afternoon', 14], ['evening', 19], ['night', 23]]) {
    const now = slidesFor(new Date(Date.UTC(2026, 11, 26, hour - 8))).find((x) => x.isNow);
    assert.equal(now.photo().src, `assets/photos/macao/${banner[name]}.webp`, name);
  }
});

test('trang chủ không kéo theo danh sách địa điểm nặng', async () => {
  const { eager } = await import('../tools/tai-truoc.mjs');
  assert.deepEqual(eager().filter((f) => /data\/(places|place-more|night-places|gov-places)\.js|ui\/(call|chat-tools)\.js/.test(f)), []);
});

test('trang nào gắn sự kiện thẳng vào root dùng chung cũng phải kèm signal để tự gỡ khi sang trang', () => {
  for (const file of readdirSync(new URL('../js/pages/', import.meta.url))) {
    const lines = readFileSync(new URL(`../js/pages/${file}`, import.meta.url), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!line.includes('root.addEventListener(')) return;
      const end = lines.slice(i + 1).find((l) => l.startsWith(`${/^ */.exec(line)[0]}}`)) ?? line;
      assert.match(end, /\{ signal \}\);$/, `${file}:${i + 1}`);
    });
  }
});

test('nối sẵn tới máy chủ dữ liệu: mỗi địa chỉ chính thức đúng database của nó như js/core/config.js, địa chỉ khác không nối đâu cả', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { HOSTS, databaseFor } = await import('../js/core/config.js');
  const linked = (hostname) => {
    const added = [];
    vm.runInNewContext(script, { document: { documentElement: { dataset: {} }, head: { append: (l) => added.push(l) }, createElement: () => ({}) }, localStorage: { getItem: () => null }, location: { hostname }, Intl, Object, navigator: { languages: ['vi'] } });
    return added;
  };
  for (const host of [...Object.keys(HOSTS).filter((h) => h.endsWith('.vercel.app')), 'd-n-m-i-git-main-nguyenmacao.vercel.app', 'd-n-m-i-tau.vercel.app.gia-mao.com', 'example.com']) {
    const { url } = databaseFor(host);
    assert.deepEqual(linked(host).map((l) => [l.rel, l.href, l.crossOrigin]), url ? [['preconnect', url, 'anonymous']] : [], host);
  }
  assert.deepEqual(linked('localhost'), [], 'máy lập trình không cần nối sẵn');
});
