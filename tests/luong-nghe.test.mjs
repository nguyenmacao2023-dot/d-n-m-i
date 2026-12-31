// Lương thật của nghề mình: phép tính gộp (phân vị, ngưỡng 5 người, lùi khu vực, bỏ 5% hai đầu, làm tròn 100 MOP), biểu mẫu không có chữ tự do, số mẫu của chế độ Xem thử.
// Bộ số ở đây trùng với supabase/proposals/luong_nghe_test.sql: JavaScript (Xem thử, bộ giả) và SQL (database thật) phải ra cùng con số.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { JOBS, JOB_AREAS, PAY_RULES, percentile, trimEnds, roundPay, summarize, barOf, versusMid, readReport } = await import('../js/core/luong-nghe.js');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-30T00:00:00Z');
const row = (userId, job, area, pay, fee = null, meals = true, housing = false, overtime = true, accountAt = '2026-01-01T00:00:00Z') => ({ userId, job, area, pay, fee, meals, housing, overtime, accountAt });
const COTAI = [row('a', 'phuc-vu', 'cotai', 8000, 9000, true, true, true), row('b', 'phuc-vu', 'cotai', 8500, 12000, true, true, false), row('c', 'phuc-vu', 'cotai', 9000, 15000, true, false, true), row('d', 'phuc-vu', 'cotai', 9500, 8000, false, true, false),
  row('e', 'phuc-vu', 'cotai', 10450, null, true, true, true), row('f', 'phuc-vu', 'cotai', 12000, 20000, true, false, true)];
const TAIPA = [row('g', 'phuc-vu', 'taipa', 7000, null, false, false, false), row('h', 'phuc-vu', 'taipa', 7200, null, false, false, false)];
const sum = (rows, area = null, me = null) => summarize(rows, { job: 'phuc-vu', area, me, now: NOW });

test('phân vị nội suy thẳng như percentile_cont; làm tròn tới 100 MOP', () => {
  assert.equal(percentile([8000, 8500, 9000, 9500, 10450, 12000], 0.25), 8625);
  assert.equal(percentile([8000, 8500, 9000, 9500, 10450, 12000], 0.5), 9250);
  assert.equal(percentile([8000, 8500, 9000, 9500, 10450, 12000], 0.75), 10212.5);
  assert.equal(percentile([9000], 0.75), 9000);
  assert.equal(percentile([], 0.5), null);
  assert.deepEqual([8625, 9250, 10212.5, 9137, 9150, 9149].map(roundPay), [8600, 9300, 10200, 9100, 9200, 9100]);
});

test('ngưỡng 5: nhóm 0 tới 4 bản chỉ trả về còn thiếu mấy người, không kèm con số lương, tỷ lệ hay lương của ai', () => {
  for (let n = 0; n <= 4; n++) assert.deepEqual(sum(COTAI.slice(0, n), 'cotai', 'a'), { enough: false, job: 'phuc-vu', need: 5 - n }, `${n} bản`);
  assert.equal(sum(COTAI.slice(0, 5)).enough, true);
  assert.equal(PAY_RULES.min, 5);
});

test('đủ người: khoảng 25–75, mức giữa, tỷ lệ, phí môi giới chỉ khi đủ 5 người có ghi (cùng số với bài thử SQL)', () => {
  assert.deepEqual(sum(COTAI.slice(0, 5), 'cotai', 'e'), { enough: true, job: 'phuc-vu', area: 'cotai', fallback: false, count: 5, low: 8500, mid: 9000, high: 9500, meals: null, housing: null, overtime: null, fee: null, mine: 10450 });
  assert.deepEqual(sum(COTAI, 'cotai', 'f'), { enough: true, job: 'phuc-vu', area: 'cotai', fallback: false, count: 6, low: 8600, mid: 9300, high: 10200, meals: null, housing: null, overtime: null, fee: { low: 9000, high: 15000, count: 5 }, mine: 12000 });
  assert.equal(sum(COTAI, 'cotai').mine, null, 'khách không có lương của mình');
  assert.equal(sum(COTAI, 'cotai', 'người lạ').mine, null);
});

test('lùi khu vực: khu chưa đủ 5 bản thì tính cả Macao và nói rõ là đã lùi; khu đủ thì tính riêng', () => {
  const all = [...COTAI, ...TAIPA];
  assert.deepEqual(sum(all, 'taipa', 'h'), { enough: true, job: 'phuc-vu', area: null, fallback: true, count: 8, low: 7800, mid: 8800, high: 9700, meals: null, housing: null, overtime: null, fee: { low: 9000, high: 15000, count: 5 }, mine: 7200 });
  assert.deepEqual({ ...sum(all), mine: 0 }, { ...sum(all, 'taipa'), fallback: false, mine: 0 }, 'không chọn khu: cùng số, không gọi là lùi');
  assert.equal(sum(all, 'cotai', 'h').count, 6);
  assert.equal(sum(all, 'cotai', 'h').mine, 7200, 'lương của mình vẫn hiện dù mình báo ở khu khác');
  assert.deepEqual(sum(TAIPA, 'taipa'), { enough: false, job: 'phuc-vu', need: 3 }, 'cả Macao cũng chưa đủ');
  assert.deepEqual(summarize(all, { job: 'bep', now: NOW }), { enough: false, job: 'bep', need: 5 }, 'nghề khác không bị vạ lây');
});

test('làm tròn: thêm một người có lương lẻ thì không con số nào trả về còn lẻ', () => {
  const more = sum([...COTAI, row('i', 'phuc-vu', 'cotai', 9137)], 'cotai', 'i');
  assert.equal(more.mid, 9100);
  assert.equal(more.mine, 9137, 'chỉ chính người đó thấy lại con số của mình');
  for (const key of ['low', 'mid', 'high']) assert.equal(more[key] % 100, 0, key);
  assert.equal(more.fee.low % 100 + more.fee.high % 100, 0);
});

test('tài khoản tạo chưa đủ 24 giờ: bản báo chưa được tính, nhưng người báo vẫn thấy lương của mình', () => {
  const young = row('n', 'phuc-vu', 'cotai', 59000, null, true, true, true, new Date(NOW - 2 * 3600000).toISOString());
  const r = sum([...COTAI, young], 'cotai', 'n');
  assert.deepEqual([r.count, r.low, r.mid, r.high, r.mine], [6, 8600, 9300, 10200, 59000]);
  assert.equal(sum([...COTAI.slice(0, 4), young], 'cotai').enough, false, 'bản chưa được tính thì không giúp nhóm qua ngưỡng');
  const old = { ...young, accountAt: new Date(NOW - 25 * 3600000).toISOString() };
  assert.equal(sum([...COTAI, old], 'cotai').count, 7);
  assert.equal(sum([...COTAI, { ...young, accountAt: null }], 'cotai').count, 7, 'không có ngày tạo thì coi là tài khoản cũ');
});

test('bỏ 5% hai đầu: 20 bản thì bỏ bản thấp nhất và cao nhất trước khi tính khoảng; dưới 20 bản thì không bỏ', () => {
  const pays = [3000, 5000, 5000, 5000, 5000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 20000, 20000, 20000, 20000, 60000];
  assert.deepEqual(trimEnds(pays), pays.slice(1, 19));
  assert.equal(trimEnds(pays.slice(0, 19)).length, 19);
  assert.equal(trimEnds(Array.from({ length: 47 }, (_, i) => i)).length, 43);
  const guards = pays.map((pay, i) => row(`g${i + 1}`, 'bao-ve', 'peninsula', pay, i < 4 ? 10000 : null, i < 7, true, false));
  assert.deepEqual(summarize(guards, { job: 'bao-ve', now: NOW }), { enough: true, job: 'bao-ve', area: null, fallback: false, count: 20, low: 9000, mid: 9000, high: 9000, meals: 40, housing: 100, overtime: 0, fee: null, mine: null });
  assert.deepEqual([0.25, 0.5, 0.75].map((p) => roundPay(percentile(pays, p))), [8000, 9000, 11800], 'không bỏ hai đầu thì khoảng bị hai con số bịa kéo lệch');
});

test('ba tỷ lệ bao ăn, bao ở, tăng ca: chỉ từ 10 bản, làm tròn 10% (cùng số với bài thử SQL)', () => {
  const rooms = Array.from({ length: 11 }, (_, k) => { const i = k + 1; return i <= 9 ? row(`r${i}`, 'don-phong', 'cotai', 7000 + 100 * i, null, i <= 3, i <= 8, i <= 5) : row(`r${i}`, 'don-phong', 'cotai', 7900 + 100 * (i - 9), null, i === 11, i === 11, i === 11); });
  const of = (n) => (({ count, low, mid, high, meals, housing, overtime }) => ({ count, low, mid, high, meals, housing, overtime }))(summarize(rooms.slice(0, n), { job: 'don-phong', now: NOW }));
  assert.deepEqual(of(9), { count: 9, low: 7300, mid: 7500, high: 7700, meals: null, housing: null, overtime: null });
  assert.deepEqual(of(10), { count: 10, low: 7300, mid: 7600, high: 7800, meals: 30, housing: 80, overtime: 50 });
  assert.deepEqual((({ meals, housing, overtime }) => [meals, housing, overtime])(of(11)), [40, 80, 50]);
  assert.deepEqual([PAY_RULES.perkMin, PAY_RULES.perkRound], [10, 10]);
});

test('thanh ngang: đoạn xanh và chấm đỏ luôn nằm trong thanh; so với mức giữa', () => {
  for (const mine of [null, 3000, 8800, 9500, 10500, 60000]) {
    const b = barOf({ low: 8500, high: 10500, mine });
    assert.ok(b.from > 0 && b.to < 100 && b.from < b.to, JSON.stringify(b));
    if (mine === null) assert.equal(b.mark, null); else assert.ok(b.mark >= 2 && b.mark <= 98, `${mine}: ${b.mark}`);
  }
  assert.ok(barOf({ low: 8500, high: 10500, mine: 8800 }).mark < barOf({ low: 8500, high: 10500, mine: 10000 }).mark);
  assert.ok(barOf({ low: 9000, high: 9000, mine: 9000 }).to > barOf({ low: 9000, high: 9000, mine: 9000 }).from - 1, 'khoảng hẹp vẫn vẽ được');
  assert.deepEqual([versusMid(8800, 9500), versusMid(9500, 9500), versusMid(9600, 9500)], ['below', 'same', 'above']);
});

test('biểu mẫu: chỉ nhận giá trị trong danh sách và con số trong khoảng; chữ tự do không lọt được vào đâu', () => {
  const good = { job: 'bep', area: 'taipa', pay: '12.500', meals: 'co', housing: 'khong', overtime: 'co', fee: '' };
  assert.deepEqual(readReport(good), { data: { job: 'bep', area: 'taipa', pay: 12500, meals: true, housing: false, overtime: true, fee: null }, errors: {} });
  assert.deepEqual(readReport({ ...good, pay: '9,000', fee: '0', nation: 'ph', company: 'Cty ABC' }).data, { job: 'bep', area: 'taipa', pay: 9000, meals: true, housing: false, overtime: true, fee: 0 });
  for (const pay of ['2999', '60001', '0', '-9000', '9000.5', 'chín nghìn', 'Cty ABC', '9000 MOP']) assert.equal(readReport({ ...good, pay }).errors.pay, 'range', pay);
  assert.equal(readReport({ ...good, pay: '' }).errors.pay, 'need');
  for (const pay of ['3000', '60000']) assert.deepEqual(readReport({ ...good, pay }).errors, {}, pay);
  for (const fee of ['150001', '-1', 'ông chủ Trần']) assert.equal(readReport({ ...good, fee }).errors.fee, 'range', fee);
  assert.deepEqual(readReport({ ...good, fee: '150000' }).errors, {});
  assert.deepEqual(readReport({ job: 'Công ty ABC', area: 'Rua 1', pay: '9000', nation: 'Ông Trần' }), { data: { job: null, area: null, pay: 9000, meals: null, housing: null, overtime: null, fee: null }, errors: { job: 'need', area: 'need', meals: 'need', housing: 'need', overtime: 'need' } });
  const page = read('js/pages/luong-nghe.js');
  assert.ok(!/textarea|type="(text|search)"(?! inputmode="numeric")|contenteditable|raw\(/.test(page), 'trang không được có ô chữ tự do, và không dùng raw()');
  assert.ok(!/company|cong-?ty|employer/i.test(read('supabase/proposals/luong_nghe.sql').replace(/--.*$/gm, '')), 'database không có cột tên công ty hay tên chủ');
});

test('SQL và JavaScript dùng cùng danh sách và cùng ngưỡng', () => {
  const sql = read('supabase/proposals/luong_nghe.sql');
  const list = (name) => [...sql.match(new RegExp(`${name} in \\(([^)]+)\\)`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(list('job'), JOBS);
  assert.deepEqual(list('area'), JOB_AREAS);
  assert.ok(!/nation/.test(sql.replace(/--.*$/gm, '')), 'không thu thập quốc tịch');
  assert.ok(sql.includes(`v.n >= ${PAY_RULES.perkMin} then (round(v.meals * ${100 / PAY_RULES.perkRound}.0 / v.n) * ${PAY_RULES.perkRound})`));
  assert.ok(sql.includes(`pay between ${PAY_RULES.pay[0]} and ${PAY_RULES.pay[1]}`) && sql.includes(`fee between ${PAY_RULES.fee[0]} and ${PAY_RULES.fee[1]}`));
  assert.ok(sql.includes(`if v.n < ${PAY_RULES.min} then`) && sql.includes(`if v_n < ${PAY_RULES.min} then`) && sql.includes(`v.fees >= ${PAY_RULES.min}`) && sql.includes(`interval '${PAY_RULES.newHours} hours'`) && sql.includes(`/ ${PAY_RULES.round}) * ${PAY_RULES.round}`) && sql.includes(`n.n / ${1 / PAY_RULES.trim}`));
  assert.ok(/revoke all on private\.luong_nghe from public, anon, authenticated/.test(sql) && /enable row level security/.test(sql) && !/create policy/.test(sql), 'bảng kín: không quy tắc nào mở');
  const { AREAS } = JSON.parse(JSON.stringify({ AREAS: [...read('js/core/config.js').matchAll(/\{ id: '([a-z]+)', name: t\('area\./g)].map((m) => m[1]) }));
  assert.deepEqual(AREAS, JOB_AREAS, 'cùng danh sách khu với cả ứng dụng');
});

test('năm ngôn ngữ đều có tên của mọi nghề, không còn chữ hỏi quốc tịch', async () => {
  for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    const words = (await import(`../js/i18n/${lang}.js`)).default;
    for (const key of [...JOBS.map((j) => `lg.job.${j}`), 'lg.me.below', 'lg.me.same', 'lg.me.above']) assert.ok(words[key], `${lang}: ${key}`);
    assert.ok(!Object.keys(words).some((k) => /^lg\.(nation|skip)/.test(k)), `${lang}: còn chữ hỏi quốc tịch`);
    assert.ok(!/công ty nào|company/i.test(words['lg.about']) || /không nêu|never names|tidak menyebut|hindi binabanggit|不点名/i.test(words['lg.about']), lang);
  }
});

test('Xem thử: số mẫu có nhóm đủ người, nhóm chưa đủ, khu phải lùi; cờ luongNghe chờ database', async () => {
  const { DEMO_PAY } = await import('../js/data/luong-mau.js');
  const of = (job, area = null) => summarize(DEMO_PAY, { job, area, now: NOW });
  assert.deepEqual((({ count, low, mid, high, area }) => ({ count, low, mid, high, area }))(of('phuc-vu', 'cotai')), { count: 47, low: 8500, mid: 9500, high: 10500, area: 'cotai' });
  assert.equal(of('phuc-vu', 'taipa').fallback, true);
  assert.deepEqual(of('bao-ve'), { enough: false, job: 'bao-ve', need: 2 });
  assert.deepEqual(of('xay-dung'), { enough: false, job: 'xay-dung', need: 5 });
  assert.ok(DEMO_PAY.every((r) => r.pay >= PAY_RULES.pay[0] && r.pay <= PAY_RULES.pay[1] && JOBS.includes(r.job) && JOB_AREAS.includes(r.area) && r.userId.startsWith('mau-')));
  const { hasFeature } = await import('../js/core/config.js');
  assert.equal(hasFeature('luongNghe', 'live'), false);
  assert.equal(hasFeature('luongNghe', 'staging'), true);
});
