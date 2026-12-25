// Kiểm thử thẻ chia sẻ và sơ đồ trang (api/page.mjs). Chạy: node --test tests/chia-se.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { FILE, shareData, write } from '../tools/chia-se.mjs';
import { PROJECTS } from '../js/core/config.js';

process.env.VERCEL_ENV = 'production'; // các bài dưới đây chạy như trên website chính thức; môi trường khác nằm ở moi-truong.test.mjs
const { default: handler, fill, KINDS } = await import('../api/page.mjs');
const [SUPABASE_URL] = PROJECTS.live;

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const page = read('index.html');
const ID = '11111111-1111-4111-8111-111111111111';

async function call(path, answer = () => [], host = 'd-n-m-i-tau.vercel.app', method = 'GET') {
  const asked = [];
  const old = globalThis.fetch;
  globalThis.fetch = async (url) => { asked.push(String(url)); const body = answer(String(url)); if (body instanceof Error) throw body; return { ok: true, json: async () => body }; };
  const out = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  try { await handler({ method, url: path, headers: { host } }, out); } finally { globalThis.fetch = old; }
  return { ...out, asked };
}
const meta = (body, name) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(body)?.[1];

test('dữ liệu chia sẻ khớp với trang Địa điểm và Cơ quan', async () => assert.equal(readFileSync(FILE, 'utf8'), write(await shareData())));
test('ảnh trong dữ liệu chia sẻ đều có thật', () => { for (const kind of Object.values(JSON.parse(readFileSync(FILE, 'utf8')))) for (const [id, [, , image]] of Object.entries(kind)) if (image) assert.ok(existsSync(new URL(image, root)), id); });
test('cùng dự án và khóa công khai với ứng dụng', () => { const s = read('api/page.mjs'); for (const [url, key] of Object.values(PROJECTS)) { assert.ok(s.includes(`['${url}', '${key}']`)); assert.ok(key.startsWith('sb_publishable_')); } });
test('vercel.json, boot.js và nút chia sẻ cùng một danh sách trang', () => { const list = KINDS.slice().sort().join(); for (const [f, re] of [['vercel.json', /:kind\(([a-z|-]+)\)/], ['js/boot.js', /\\\/\(([a-z|-]+)\)/], ['js/ui/actions.js', /\(\?:(tin\|[a-z|-]+)\)/]]) assert.equal(re.exec(read(f))[1].split('|').sort().join(), list, f); });

test('tin: tên, giá, ảnh riêng; chỉ hỏi tin đang đăng và không ẩn', async () => {
  const r = await call(`/api/page?kind=tin&id=${ID}`, () => [{ title: 'Phòng trọ', description: 'Gần chợ', price: 3500, currency: 'MOP', area: 'taipa', listing_images: [{ storage_path: 'u/2.jpg', sort_order: 1 }, { storage_path: 'u/1.jpg', sort_order: 0 }] }]);
  assert.equal(r.statusCode, 200);
  assert.equal(meta(r.body, 'og:title'), 'Phòng trọ');
  assert.equal(meta(r.body, 'og:description'), '3.500 MOP · Taipa · Gần chợ');
  assert.equal(meta(r.body, 'og:image'), `${SUPABASE_URL}/storage/v1/object/public/listing-images/u/1.jpg`);
  assert.equal(meta(r.body, 'og:url'), `https://d-n-m-i-tau.vercel.app/tin/${ID}`);
  assert.match(r.asked[0], /status=eq\.published&is_hidden=eq\.false/);
  assert.doesNotMatch(r.asked[0], /phone|zalo|owner_id/);
});
test('bài: chỉ hỏi bài công khai', async () => { const r = await call(`/api/page?kind=bai&id=${ID}`, () => [{ content: 'Xin chào', author: { display_name: 'Lan' } }]); assert.match(r.asked[0], /visibility=eq\.public/); assert.equal(meta(r.body, 'og:title'), 'Lan trên Chợ Việt Macao'); });
test('chữ của người dùng không chen được mã vào trang', async () => {
  const bad = '"><script>alert(1)</script>$& $\'';
  const r = await call(`/api/page?kind=tin&id=${ID}`, () => [{ title: bad, description: bad, price: null, currency: 'MOP', area: 'x', listing_images: [] }]);
  assert.equal((r.body.match(/<script/g) ?? []).length, 1);
  assert.ok(r.body.includes('&lt;script&gt;alert(1)&lt;/script&gt;$&amp; $&#39;'));
});
test('không có, đã ẩn: 404, không cho lập chỉ mục, vẫn mở được ứng dụng', async () => { const r = await call(`/api/page?kind=tin&id=${ID}`); assert.equal(r.statusCode, 404); assert.equal(meta(r.body, 'robots'), 'noindex'); assert.ok(r.body.includes('js/boot.js')); assert.equal(r.headers['Cache-Control'], 'no-store'); });
test('máy chủ dữ liệu lỗi: vẫn mở trang, không báo 404', async () => { const e = console.error; console.error = () => {}; const r = await call(`/api/page?kind=tin&id=${ID}`, () => new Error('mất mạng')); console.error = e; assert.equal(r.statusCode, 200); assert.equal(meta(r.body, 'robots'), undefined); assert.ok(r.body.includes('js/boot.js')); });
test('mã sai kiểu không tới được Supabase', async () => { for (const id of ['a', "x'or1", '..%2F..%2Fetc', 'constructor']) assert.equal((await call(`/api/page?kind=tin&id=${id}`)).asked.length, 0, id); assert.equal((await call('/api/page?kind=dia-diem&id=constructor')).statusCode, 404); assert.equal((await call('/api/page?kind=quan-tri&id=1')).statusCode, 302); });
test('địa điểm: đọc cả khi mã còn trên đường dẫn', async () => { const r = await call('/dia-diem/tan-tich-thanh-phaolo'); assert.equal(meta(r.body, 'og:title'), 'Di tích Thánh Phaolô'); assert.match(meta(r.body, 'og:image'), /tan-tich-thanh-phaolo\.webp$/); });
test('sự kiện: tên và ngày', async () => { const r = await call('/api/page?kind=su-kien&id=abc', () => ({ items: [{ key: 'abc', name: { en: 'Light Festival', zh: '光影節' }, ranges: [['2026-12-05', '2027-02-28']] }] })); assert.equal(meta(r.body, 'og:title'), 'Light Festival'); assert.equal(meta(r.body, 'og:description'), '光影節 · 05/12/2026 – 28/02/2027'); });
test('tên miền tự khai bị bỏ qua', async () => { const r = await call('/dia-diem/tan-tich-thanh-phaolo', undefined, 'evil.example'); assert.ok(!r.body.includes('evil')); });
test('sơ đồ trang: có trang công khai, không có trang riêng tư', async () => { const r = await call('/sitemap.xml', (u) => (u.includes('/listings') ? [{ id: ID, published_at: '2026-12-01T00:00:00Z' }] : [])); assert.ok(r.body.includes(`/tin/${ID}</loc><lastmod>2026-12-01`) && r.body.includes('/dia-diem/') && r.body.includes('/co-quan/')); assert.doesNotMatch(r.body, /nguoi-dung|tin-nhan|quan-tri|tai-khoan/); });
test('mỗi thẻ chỉ có một', () => { const out = fill(page, { site: 'https://x', path: '/tin/1', found: { title: 'A', text: 'B' }, isSure: true }); for (const re of [/<title>/g, /name="description"/g, /og:title"/g, /og:image"/g, /rel="canonical"/g, /<base /g, /charset=/g]) assert.equal(out.match(re).length, 1, String(re)); assert.ok(out.indexOf('<base') < out.indexOf('href="assets')); });
test('index.html tải trước đúng những tệp cần ngay', async () => { const { eager, withList } = await import('../tools/tai-truoc.mjs'); assert.equal(page, withList(page, eager())); });

test('sơ đồ trang: database lỗi thì báo 503 và không lưu đệm, không trả một sơ đồ thiếu hết tin (10-8)', async () => {
  const quiet = console.error; console.error = () => {};
  try {
    const r = await call('/sitemap.xml', (u) => (u.includes('/stores') ? new Error('mất mạng') : [{ id: ID }]));
    assert.deepEqual([r.statusCode, r.headers['Cache-Control'], r.body], [503, 'no-store', '']);
  } finally { console.error = quiet; }
});
test('cửa hàng và sơ đồ trang: chỉ hỏi cửa hàng và tin không bị ẩn (10-3)', async () => {
  const shop = await call(`/api/page?kind=cua-hang&id=${ID}`, () => [{ name: 'Quán Phở' }]);
  const map = await call('/sitemap.xml');
  const asked = [...shop.asked, ...map.asked];
  assert.equal(asked.length, 3);
  for (const url of asked) assert.match(url, /[?&]is_hidden=eq\.false/);
  assert.match(map.asked.find((u) => u.includes('/listings')), /status=eq\.published/);
});
