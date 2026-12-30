// Việc làm: xếp và lọc theo lương quy về một tháng (supabase/proposals/salary_unit.sql, cờ luongThang trong js/core/config.js).
// Web chính chưa có cột pay_month nên phải hỏi database y như trước; bản thử đã bật thì hỏi cột mới. Môi trường chốt lúc nạp ứng dụng, nên mỗi tên máy chạy một tiến trình riêng.
// Chạy: node --test tests/luong-thang.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HOST = process.env.LUONG_THANG_MAY;
if (HOST) {
  const saved = new Map();
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('location', { hostname: HOST, host: HOST, origin: `https://${HOST}`, pathname: '/', hash: '', search: '' });
  set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) });
  set('window', Object.assign(new EventTarget(), { localStorage: globalThis.localStorage }));
  set('document', Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } }));
  set('navigator', { onLine: true, language: 'vi' });
  const asked = [];
  set('fetch', async (url) => { asked.push(decodeURIComponent(String(url).split('?')[1] ?? '')); return new Response('[]', { headers: { 'content-range': '*/0', 'content-type': 'application/json' } }); });
  console.warn = () => {};
  const { searchListings } = await import('../js/services/live/marketplace.js');
  const { ruleOf } = await import('../js/services/search-rule.js');
  const { paysByMonth } = await import('../js/core/config.js');
  const ask = async (o) => { asked.length = 0; await searchListings(o); const q = new URLSearchParams(asked.find((a) => a.includes('category_id=')) ?? asked[0]); return { order: q.get('order'), price: q.getAll('price'), month: q.getAll('pay_month') }; };
  const out = {
    on: [paysByMonth('viec-lam'), paysByMonth('tim-tro'), paysByMonth(undefined)],
    up: await ask({ category: 'viec-lam', sort: 'gia_tang' }),
    down: await ask({ category: 'viec-lam', sort: 'gia_giam' }),
    newest: await ask({ category: 'viec-lam' }),
    liked: await ask({ category: 'viec-lam', sort: 'yeu_thich' }),
    range: await ask({ category: 'viec-lam', min: '9200', max: '12000' }),
    rangeHour: await ask({ category: 'viec-lam', min: '40', sort: 'gia_giam', attributes: { payPer: 'giờ' } }),
    room: await ask({ category: 'tim-tro', min: '2000', sort: 'gia_tang' }),
    all: await ask({ min: '2000', sort: 'gia_giam' }),
    rules: [ruleOf({ category: 'viec-lam', min: '9200' }), ruleOf({ category: 'viec-lam', min: '40', attributes: { payPer: 'giờ' } }), ruleOf({ category: 'viec-lam' }), ruleOf({ category: 'tim-tro', max: '3000' })],
  };
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const run = (host) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, LUONG_THANG_MAY: host }, encoding: 'utf8' }));
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { PAY_MONTH, payMonth, convertPay, PERS } = await import('../js/core/pay.js');
const OLD = { up: 'price_group.asc,price.asc,published_at.desc,id', down: 'price_group.asc,price.desc,published_at.desc,id' };

test('hệ số quy về tháng: đúng số mặc định của trang Tính lương (8 giờ một ngày, 6 ngày một tuần); 45 MOP mỗi giờ lớn hơn 9.000 MOP mỗi tháng', () => {
  assert.deepEqual(Object.keys(PAY_MONTH), PERS);
  for (const per of PERS) assert.ok(Math.abs(PAY_MONTH[per] - convertPay({ amount: 1, per, hours: 8, days: 6 })['tháng']) < 1e-9, per);
  assert.deepEqual([payMonth(45, 'giờ'), payMonth(400, 'ngày'), payMonth(2200, 'tuần'), payMonth(9000, 'tháng'), payMonth(8000, undefined), payMonth(null, 'giờ'), payMonth(0, 'giờ')], [9360, 10400, 9533.33, 9000, 8000, null, 0]);
  assert.ok(payMonth(45, 'giờ') > payMonth(9000, 'tháng'));
});
test('ba nơi ghi hệ số phải khớp nhau: js/core/pay.js, tệp SQL đề xuất, máy chủ giả', () => {
  const sql = read('../supabase/proposals/salary_unit.sql');
  assert.match(sql, /when 'giờ' then 208 when 'ngày' then 26 when 'tuần' then 52\.0 \/ 12 else 1 end/);
  assert.match(sql, /category_id <> 'viec-lam' or price is null then null/);
  assert.match(read('./trinh-duyet/may-chu-gia.mjs'), /\{ 'giờ': 208, 'ngày': 26, 'tuần': 52 \/ 12 \}\[r\.category_data\?\.payPer\] \?\? 1/);
  assert.deepEqual([PAY_MONTH['giờ'], PAY_MONTH['ngày'], PAY_MONTH['tuần'], PAY_MONTH['tháng']], [208, 26, 52 / 12, 1]);
});
test('web chính chưa chạy salary_unit.sql: cờ luongThang đang tắt, không hỏi cột pay_month ở đâu cả, sắp xếp và lọc y như trước', () => {
  assert.match(read('../js/core/config.js'), /luongThang: false/, 'chạy SQL trên Production rồi mới đổi cờ; khi đó sửa bài thử này theo');
  const r = run('d-n-m-i-tau.vercel.app');
  assert.deepEqual(r.on, [false, false, false]);
  assert.deepEqual([r.up.order, r.down.order], [OLD.up, OLD.down]);
  assert.deepEqual([r.range.price, r.range.month], [['gte.9200', 'lte.12000'], []]);
  assert.ok(!JSON.stringify(r).includes('pay_month') && !JSON.stringify(r).includes('payMonth'), JSON.stringify(r));
});
test('bản thử (cờ bật): Việc làm xếp theo pay_month; khoảng lương so theo tháng, trừ khi đã chọn "Lương tính theo"; danh mục khác không đổi', () => {
  const r = run('localhost');
  assert.deepEqual(r.on, [true, false, false]);
  assert.deepEqual([r.up.order, r.down.order], ['price_group.asc,pay_month.asc,published_at.desc,id', 'price_group.asc,pay_month.desc,published_at.desc,id']);
  assert.deepEqual([r.newest.order, r.liked.order], ['published_at.desc,id', 'favorite_count.desc,published_at.desc,id']);
  assert.deepEqual([r.range.price, r.range.month], [[], ['gte.9200', 'lte.12000']]);
  assert.deepEqual([r.rangeHour.price, r.rangeHour.month], [['gte.40'], []], 'đã chọn đơn vị thì so đúng số người đăng ghi');
  assert.deepEqual([r.room.order, r.room.price, r.room.month], [OLD.up, ['gte.2000'], []]);
  assert.deepEqual([r.all.order, r.all.price, r.all.month], [OLD.down, ['gte.2000'], []]);
  assert.deepEqual(r.rules.map((x) => x.payMonth ?? null), [true, null, null, null], 'điều kiện gửi cho chuông báo tin');
  assert.deepEqual([r.rules[0].min, r.rules[1].min], [9200, 40]);
});
