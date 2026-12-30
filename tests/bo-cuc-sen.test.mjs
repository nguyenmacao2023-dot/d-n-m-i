// Bố cục "Sen giúp bạn": phép tính của Lịch ca, tiến độ Tuần đầu, và dữ liệu Tuần đầu chỉ dẫn tới trang, bài có thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };

const { cleanDay, cleanBook, monthTotals, estimatePay } = await import('../js/core/ca.js');
const { WEEK_TASKS, WEEKS } = await import('../js/data/tuan-dau.js');
const vi = (await import('../js/i18n/vi.js')).default;

test('lịch ca: ngày ghi sai bị bỏ, số giờ nằm trong 0 tới 24', () => {
  assert.deepEqual(cleanDay({ k: 'ngay', h: 8, ot: 0 }), { k: 'ngay', h: 8, ot: 0 });
  assert.deepEqual(cleanDay({ k: 'nghi', h: 8, ot: 3 }), { k: 'nghi', h: 0, ot: 0 }, 'ngày nghỉ không có giờ');
  for (const bad of [null, {}, { k: 'la' }, { k: 'gio', h: -1 }, { k: 'gio', h: 25 }, { k: 'gio', h: 'x' }, { k: 'gio', h: 8, ot: 30 }]) assert.equal(cleanDay(bad), null, JSON.stringify(bad));
  assert.deepEqual(Object.keys(cleanBook({ '2026-12-01': { k: 'dem', h: 8, ot: 1 }, 'x': { k: 'ngay', h: 8 }, '2026-13-41': { k: 'ngay', h: 8 }, '2026-12-02': { k: 'sai' } })), ['2026-12-01']);
  assert.deepEqual(cleanBook(null), {});
});

test('lịch ca: tổng của tháng chỉ đếm ngày trong tháng đó', () => {
  const days = { '2026-12-01': { k: 'ngay', h: 8, ot: 0 }, '2026-12-02': { k: 'dem', h: 8, ot: 2 }, '2026-12-03': { k: 'nghi', h: 0, ot: 0 }, '2026-12-04': { k: 'gio', h: 5.5, ot: 0.5 }, '2026-11-30': { k: 'ngay', h: 8, ot: 4 } };
  assert.deepEqual(monthTotals(days, '2026-12'), { worked: 3, off: 1, day: 1, night: 1, hours: 21.5, ot: 2.5 });
  assert.deepEqual(monthTotals(days, '2027-01'), { worked: 0, off: 0, day: 0, night: 0, hours: 0, ot: 0 });
});

test('lương tạm tính: theo giờ, theo tháng; không có hệ số tăng ca thì không tự đặt hệ số nào', () => {
  const sum = { hours: 18, ot: 2.5 };
  assert.deepEqual(estimatePay({ per: 'giờ', rate: 50, times: 1.5 }, sum), { base: 900, hourly: 50, otPay: 187.5, total: 1087.5, needsRate: false });
  const none = estimatePay({ per: 'giờ', rate: 50, times: null }, sum);
  assert.deepEqual([none.otPay, none.total, none.needsRate], [null, 900, true]);
  assert.equal(estimatePay({ per: 'giờ', rate: 50, times: null }, { hours: 8, ot: 0 }).needsRate, false, 'không tăng ca thì không cần hệ số');
  const month = estimatePay({ per: 'tháng', rate: 10400, times: 1.5, hours: 8, days: 6 }, { hours: 8, ot: 2 });
  assert.deepEqual([month.base, month.hourly, month.otPay, month.total], [10400, 50, 150, 10550]);
  assert.equal(estimatePay({ per: 'giờ', rate: null, times: 2 }, sum), null);
  assert.equal(estimatePay({ per: 'giờ', rate: 0, times: 2 }, sum), null);
  // Mã không được chứa sẵn mức lương hay hệ số nào của luật.
  const code = readFileSync(new URL('../js/core/ca.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/pages/lich-ca.js', import.meta.url), 'utf8');
  assert.ok(!/1[.,]2\b|\b(?:34|36|7072|7\.072)\b/.test(code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'có vẻ có số của luật viết sẵn');
});

test('tuần đầu: tiến độ, việc tiếp theo, lúc nào hiện thẻ', async () => {
  const W = await import('../js/core/tuan-dau.js');
  assert.deepEqual(W.readWeek(), { done: [], hidden: false });
  assert.deepEqual([W.weekProgress().n, W.weekProgress().total, W.weekProgress().next.id], [0, WEEK_TASKS.length, WEEK_TASKS[0].id]);
  assert.equal(W.showsWeekCard(), true);
  W.markTask(WEEK_TASKS[0].id, true); W.markTask('khong-co', true); W.markTask(WEEK_TASKS[0].id, true);
  assert.deepEqual([W.readWeek().done, W.weekProgress().next.id], [[WEEK_TASKS[0].id], WEEK_TASKS[1].id]);
  W.hideWeekCard(true);
  assert.equal(W.showsWeekCard(), false);
  W.hideWeekCard(false);
  for (const task of WEEK_TASKS) W.markTask(task.id, true);
  assert.deepEqual([W.weekProgress().n, W.weekProgress().next, W.showsWeekCard()], [WEEK_TASKS.length, null, false], 'xong hết thì thẻ tự ẩn');
  W.markTask(WEEK_TASKS[3].id, false);
  assert.deepEqual([W.weekProgress().next.id, W.showsWeekCard()], [WEEK_TASKS[3].id, true]);
  store.set('ctm17:tuan-dau', '{"done":"hỏng"}');
  assert.deepEqual(W.readWeek(), { done: [], hidden: false }, 'dữ liệu hỏng trên máy');
});

test('tuần đầu: việc nào cũng có chữ, có liên kết; liên kết chỉ tới trang, bài luật, cơ quan có thật', async () => {
  const routes = [...readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').matchAll(/^route\('([^']+)'/gm)].map((m) => m[1]);
  const laws = new Set((await import('../js/data/law.js')).ALL.map((a) => a.id));
  const places = new Set((await import('../js/data/gov-places.js')).OFFICES.map((p) => p.id));
  const tasks = new Set((await import('../js/data/gov-tasks.js')).TASKS.map((x) => x.id));
  assert.deepEqual(new Set(WEEK_TASKS.map((x) => x.week)), new Set(WEEKS));
  assert.equal(new Set(WEEK_TASKS.map((x) => x.id)).size, WEEK_TASKS.length);
  for (const task of WEEK_TASKS) {
    assert.ok(vi[`td.${task.id}.t`] && vi[`td.${task.id}.d`], task.id);
    assert.ok(task.links.length > 0, task.id);
    for (const [href, key] of task.links) {
      assert.ok(vi[key], `${task.id}: thiếu chữ ${key}`);
      const [path, query = ''] = href.slice(1).split('?');
      const law = /^\/phap-luat\/(.+)$/.exec(path)?.[1];
      const place = /^\/co-quan\/(.+)$/.exec(path)?.[1];
      if (law) assert.ok(laws.has(law), `${task.id}: không có bài luật ${law}`);
      else if (place) assert.ok(places.has(place), `${task.id}: không có cơ quan ${place}`);
      else assert.ok(routes.includes(path), `${task.id}: không có trang ${path}`);
      const viec = new URLSearchParams(query).get('viec');
      if (viec) assert.ok(tasks.has(viec), `${task.id}: không có việc ${viec}`);
    }
  }
});

test('cờ của bố cục mới: phiên dịch và băng báo bão chưa bật trên web chính', async () => {
  const { hasFeature } = await import('../js/core/config.js');
  assert.deepEqual([hasFeature('phienDich', 'live'), hasFeature('baoBao', 'live'), hasFeature('phienDich', 'staging')], [false, false, true]);
});
