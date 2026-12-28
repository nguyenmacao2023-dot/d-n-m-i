// Kiểm thử thẻ chia sẻ và sơ đồ trang (api/page.mjs). Chạy: node --test tests/chia-se.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { FILE, shareData, write } from '../tools/chia-se.mjs';
import { PROJECTS, PRESS_ID } from '../js/core/config.js';
import { readPress } from '../js/core/bao-meo.js';

process.env.VERCEL_ENV = 'production'; // các bài dưới đây chạy như trên website chính thức; môi trường khác nằm ở moi-truong.test.mjs
const { default: handler, fill, KINDS, PAGES } = await import('../api/page.mjs');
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
test('vercel.json, boot.js và nút chia sẻ cùng một danh sách trang', () => {
  const list = KINDS.slice().sort().join();
  const names = (f, ...all) => all.flatMap((re) => re.exec(read(f))[1].split('|')).sort().join();
  assert.equal(names('vercel.json', /:kind\(([a-z|-]+)\)/), list);
  assert.equal(names('js/boot.js', /\\\/\(([a-z|-]+)\)/), list);
  assert.equal(names('js/ui/actions.js', /\(\?:(tin\|[a-z|-]+)\)/, /\(\?:(danh-muc\|[a-z|-]+)\)/), list);
});
test('trang có địa chỉ một phần: vercel.json, boot.js, nút chia sẻ và sơ đồ trang cùng một danh sách, và trang nào cũng mở được trong ứng dụng', async () => {
  const list = PAGES.slice().sort().join();
  for (const [f, re] of [['vercel.json', /"\/:id\(([a-z|-]+)\)"/], ['js/boot.js', /\?\? \/\^\\\/\(([a-z|-]+)\)/], ['js/ui/actions.js', /\(\?:(phap-luat\|co-quan[a-z|-]+)\)/]]) assert.equal(re.exec(read(f))[1].split('|').sort().join(), list, f);
  const main = read('js/main.js');
  for (const id of PAGES) assert.ok(main.includes(`route('/${id}',`), id);
  for (const id of ['danh-muc', 'phap-luat']) assert.ok(main.includes(`route('/${id}/:`), id);
  const map = (await call('/sitemap.xml')).body;
  for (const path of [...PAGES, 'danh-muc/tim-tro', 'phap-luat/phep-nam-thai-san']) assert.ok(map.includes(`<loc>https://d-n-m-i-tau.vercel.app/${path}</loc>`), path);
});
test('danh mục và công cụ: tên riêng, địa chỉ chuẩn, tên các tin mới nhất; không đọc được tin thì trang vẫn đủ tên', async () => {
  const r = await call('/api/page?kind=danh-muc&id=tim-tro', () => [{ id: ID, title: 'Phòng <b>đẹp</b>' }]);
  assert.match(meta(r.body, 'og:title'), /^Thuê phòng trọ ở Macao/);
  assert.equal(meta(r.body, 'og:url'), 'https://d-n-m-i-tau.vercel.app/danh-muc/tim-tro');
  assert.ok(r.body.includes(`<li><a href="/tin/${ID}">Phòng &lt;b&gt;đẹp&lt;/b&gt;</a></li>`));
  assert.match(r.asked[0], /category_id=eq\.tim-tro&status=eq\.published&is_hidden=eq\.false&select=id,title&/);
  const quiet = console.error; console.error = () => {};
  const lost = await call('/api/page?kind=danh-muc&id=tim-tro', () => new Error('mất mạng')); console.error = quiet;
  assert.deepEqual([lost.statusCode, meta(lost.body, 'og:title')], [200, meta(r.body, 'og:title')]);
  for (const path of ['/ty-gia', '/api/page?kind=trang&id=ty-gia']) { const page = await call(path); assert.deepEqual([page.statusCode, meta(page.body, 'og:url'), page.asked.length], [200, 'https://d-n-m-i-tau.vercel.app/ty-gia', 0], path); }
  for (const path of ['/api/page?kind=trang&id=khong-co', '/api/page?kind=danh-muc&id=constructor', '/phap-luat/khong-co']) assert.deepEqual([(await call(path)).statusCode, meta((await call(path)).body, 'robots')], [404, 'noindex'], path);
});
test('bài pháp luật: đủ phần thay đổi, ai cần biết, việc cần làm và ngày đối chiếu cho nơi không chạy JavaScript; trang chung nối tới từng bài', async () => {
  const { ALL } = await import('../js/data/law.js');
  const a = ALL[0];
  const r = await call(`/phap-luat/${a.id}`);
  assert.equal(r.statusCode, 200);
  const text = /<noscript>([^]*?)<\/noscript>/.exec(r.body)[1];
  for (const part of [a.text.vi.title, a.text.vi.who, ...a.text.vi.todo, 'không phải tư vấn pháp lý']) assert.ok(text.includes(part.replace(/"/g, '&quot;')), part);
  const all = (await call('/phap-luat')).body;
  for (const { id } of ALL) assert.ok(all.includes(`href="/phap-luat/${id}"`), id);
});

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
  assert.equal((r.body.match(/<script/g) ?? []).length, page.match(/<script/g).length);
  assert.ok(r.body.includes('&lt;script&gt;alert(1)&lt;/script&gt;$&amp; $&#39;'));
});
test('không có, đã ẩn: 404, không cho lập chỉ mục, vẫn mở được ứng dụng', async () => { const r = await call(`/api/page?kind=tin&id=${ID}`); assert.equal(r.statusCode, 404); assert.equal(meta(r.body, 'robots'), 'noindex'); assert.ok(r.body.includes('js/boot.js')); assert.equal(r.headers['Cache-Control'], 'no-store'); });
test('máy chủ dữ liệu lỗi: vẫn mở trang, không báo 404', async () => { const e = console.error; console.error = () => {}; const r = await call(`/api/page?kind=tin&id=${ID}`, () => new Error('mất mạng')); console.error = e; assert.equal(r.statusCode, 200); assert.equal(meta(r.body, 'robots'), undefined); assert.ok(r.body.includes('js/boot.js')); });
test('mã sai kiểu không tới được Supabase', async () => { for (const id of ['a', "x'or1", '..%2F..%2Fetc', 'constructor']) assert.equal((await call(`/api/page?kind=tin&id=${id}`)).asked.length, 0, id); assert.equal((await call('/api/page?kind=dia-diem&id=constructor')).statusCode, 404); assert.equal((await call('/api/page?kind=quan-tri&id=1')).statusCode, 302); });
test('địa điểm: đọc cả khi mã còn trên đường dẫn', async () => { const r = await call('/dia-diem/tan-tich-thanh-phaolo'); assert.equal(meta(r.body, 'og:title'), 'Di tích Thánh Phaolô'); assert.match(meta(r.body, 'og:image'), /tan-tich-thanh-phaolo\.webp$/); });
test('sự kiện: tên và ngày', async () => { const r = await call('/api/page?kind=su-kien&id=abc', () => ({ items: [{ key: 'abc', name: { en: 'Light Festival', zh: '光影節' }, ranges: [['2026-12-05', '2027-02-28']] }] })); assert.equal(meta(r.body, 'og:title'), 'Light Festival'); assert.equal(meta(r.body, 'og:description'), '光影節 · 05/12/2026 – 28/02/2027'); });
test('tên miền tự khai bị bỏ qua', async () => { const r = await call('/dia-diem/tan-tich-thanh-phaolo', undefined, 'evil.example'); assert.ok(!r.body.includes('evil')); });
test('sơ đồ trang: có trang công khai, không có trang riêng tư', async () => { const r = await call('/sitemap.xml', (u) => (u.includes('/listings') ? [{ id: ID, published_at: '2026-12-01T00:00:00Z' }] : [])); assert.ok(r.body.includes(`/tin/${ID}</loc><lastmod>2026-12-01`) && r.body.includes('/dia-diem/') && r.body.includes('/co-quan/')); assert.doesNotMatch(r.body, /nguoi-dung|tin-nhan|quan-tri|tai-khoan/); });
const cat = (content) => call(`/api/page?kind=bai&id=${ID}`, () => [{ content, author_id: PRESS_ID, author: { display_name: 'Mèo Phóng viên' } }]);
test('bài của mèo: thẻ lấy tựa bài làm tiêu đề, không lộ đáp án câu đố và đường dẫn trong ứng dụng', async () => {
  const content = 'Gặp chủ nhà là nói gì\n\nĐố bà con câu này nghĩa là gì?\n你好 (nei5 hou2)\nĐáp án: Xin chào\n→ #/cau-noi';
  const r = await cat(content);
  assert.match(r.asked[0], /select=content,author_id,/);
  assert.equal(meta(r.body, 'og:title'), readPress({ author_id: PRESS_ID, content }).title);
  assert.equal(meta(r.body, 'og:description'), 'Đố bà con câu này nghĩa là gì? 你好 (nei5 hou2)');
  assert.doesNotMatch(r.body, /Đáp án|Xin chào|#\/cau-noi/);
});
test('bài của mèo kiểu cũ, chỉ một đoạn: giữ tên người viết làm tiêu đề', async () => { const r = await cat('Mèo ngủ trưa một giấc thật ngon.\n→ #/lich'); assert.deepEqual([meta(r.body, 'og:title'), meta(r.body, 'og:description')], ['Mèo Phóng viên trên Chợ Việt Macao', 'Mèo ngủ trưa một giấc thật ngon.']); });
test('bài của người dùng: chữ giữ nguyên, không đọc như bài của mèo', async () => { const r = await call(`/api/page?kind=bai&id=${ID}`, () => [{ content: 'Hỏi bài này\n\nĐáp án: 42', author_id: ID, author: { display_name: 'Lan' } }]); assert.deepEqual([meta(r.body, 'og:title'), meta(r.body, 'og:description')], ['Lan trên Chợ Việt Macao', 'Hỏi bài này Đáp án: 42']); });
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
