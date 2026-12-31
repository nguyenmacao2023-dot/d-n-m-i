// Trang quán làm sẵn: phép cộng theo tuần, ngưỡng "số nhỏ thì không khoe", phần trăm ngôn ngữ và luật chọn lời gợi ý (js/core/bao-cao-quan.js);
// số điện thoại của yêu cầu nhận quán; cờ tính năng; hai đề xuất database giữ đúng các điều đã hứa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
const { weekReport, langShares, trend, suggest, dayBefore, MIN_VIEWS, MIN_LANG } = await import('../js/core/bao-cao-quan.js');
const { hasFeature } = await import('../js/core/config.js');
const { claimPhone, canClaim } = await import('../js/services/quan.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const TODAY = '2026-12-30';
const row = (n, more = {}) => ({ day: dayBefore(TODAY, n), views: 0, contacts: 0, directions: 0, ...more });

test('ngày lùi đúng, qua cả tháng và năm', () => {
  assert.equal(dayBefore('2026-12-30', 6), '2026-12-24');
  assert.equal(dayBefore('2027-01-03', 13), '2026-12-21');
  assert.equal(dayBefore('2028-03-01', 1), '2028-02-29');
});

test('7 ngày tính cả hôm nay, 7 ngày liền trước, ngày ngoài khoảng thì bỏ', () => {
  const r = weekReport([row(0, { views: 3, contacts: 1 }), row(6, { views: 4, directions: 2 }), row(7, { views: 10, contacts: 5 }), row(13, { views: 1 }), row(14, { views: 99 }), { day: dayBefore(TODAY, -1), views: 50 }], TODAY);
  assert.deepEqual(r.now, { views: 7, contacts: 1, directions: 2 });
  assert.deepEqual(r.before, { views: 11, contacts: 5, directions: 0 });
  assert.deepEqual(r.days, [4, 0, 0, 0, 0, 0, 3]);
});

test('không có dòng nào, dòng hỏng, số âm hay không phải số: coi như 0, không vỡ', () => {
  for (const rows of [[], null, undefined, [null, {}, { day: 5 }, row(1, { views: -4, contacts: 'ba', directions: NaN })]]) {
    const r = weekReport(rows, TODAY);
    assert.deepEqual(r.now, { views: 0, contacts: 0, directions: 0 });
    assert.equal(r.isSmall, true);
    assert.deepEqual(r.langs, []);
  }
});

test(`dưới ${MIN_VIEWS} lượt xem trong 7 ngày là "số nhỏ": trang không khoe số`, () => {
  assert.equal(MIN_VIEWS, 5);
  assert.equal(weekReport([row(0, { views: 4, contacts: 9 })], TODAY).isSmall, true);
  assert.equal(weekReport([row(0, { views: 2 }), row(3, { views: 3 })], TODAY).isSmall, false);
  assert.equal(weekReport([row(8, { views: 500 })], TODAY).isSmall, true, 'tuần trước đông không cứu được tuần này');
});

test('ngôn ngữ: chỉ đếm tuần này, phần trăm cộng đúng 100, xếp nhiều trước, chữ lạ bỏ qua', () => {
  const r = weekReport([row(0, { views: 9, langs: { vi: 4, id: 2, xx: 50 } }), row(2, { views: 9, langs: { vi: 3, 'zh-CN': 2, tl: 1 } }), row(9, { views: 9, langs: { en: 40 } })], TODAY);
  assert.deepEqual(r.langs.map((l) => l.id), ['vi', 'zh-CN', 'id', 'tl']);
  assert.equal(r.langs.reduce((sum, l) => sum + l.share, 0), 100);
  assert.equal(r.langs[0].share, 58);
  assert.deepEqual(langShares({ vi: 1, id: 1, en: 1, tl: 1, 'zh-CN': 2 }).map((l) => l.share).reduce((a, b) => a + b, 0), 100);
});

test(`dưới ${MIN_LANG} lượt có ghi ngôn ngữ thì không chia phần trăm; chưa có cột langs thì cũng không`, () => {
  assert.deepEqual(langShares({ vi: 2, id: 2 }), []);
  assert.equal(langShares({ vi: 3, id: 2 }).length, 2);
  assert.deepEqual(weekReport([row(0, { views: 80 })], TODAY).langs, []);
  assert.deepEqual(weekReport([row(0, { views: 80, langs: 'vi' }), row(1, { views: 3, langs: null })], TODAY).langs, []);
});

test('so với tuần trước', () => {
  assert.deepEqual([trend(5, 3), trend(3, 5), trend(4, 4), trend(4, 0), trend(0, 0)], ['up', 'down', 'same', 'new', 'same']);
});

const full = { storeType: 'Quán ăn', openingHours: [[], [], [], [], [], [], []], cover: 'a.jpg', logo: null, gallery: [], isVerified: true, hasMap: true, areaOnly: false, boostUntil: '', boostDay: '', prices: [{ n: 'Phở', p: '45' }], todayNote: 'Hôm nay có bún riêu' };
test('Sen gợi ý theo luật: thiếu gì nhắc nấy, việc gấp đứng trước', () => {
  assert.deepEqual(suggest({ storeType: 'Quán ăn' }, TODAY), ['hours', 'photo', 'verify', 'prices', 'today', 'flyer']);
  assert.deepEqual(suggest({ ...full, openingHours: null }, TODAY).slice(0, 2), ['hours', 'boost']);
  assert.deepEqual(suggest({ ...full, cover: null }, TODAY)[0], 'photo');
  assert.deepEqual(suggest({ ...full, cover: null, gallery: ['x.jpg'] }, TODAY)[0], 'boost', 'có ảnh đã làm cũng là có ảnh');
  assert.deepEqual(suggest({ ...full, isVerified: false }, TODAY)[0], 'verify');
  assert.deepEqual(suggest({ ...full, hasMap: false }, TODAY)[0], 'pin');
  assert.deepEqual(suggest(full, TODAY), ['boost', 'flyer']);
});

test('đã cho nổi hôm nay, hoặc đang nổi, thì không nhắc cho nổi nữa; quán đủ hết thì mời làm tờ rơi', () => {
  assert.deepEqual(suggest({ ...full, boostDay: TODAY }, TODAY), ['flyer']);
  assert.deepEqual(suggest({ ...full, boostUntil: '2026-12-30T10:00:00Z' }, TODAY), ['flyer']);
  assert.ok(suggest({ ...full, boostDay: '2026-12-29' }, TODAY).includes('boost'));
});

test('nhà trọ và người tới tận nhà không bị nhắc giờ mở cửa; làm tại nhà chưa tích "chỉ hiện theo khu" thì nhắc chỗ trên bản đồ', () => {
  assert.ok(!suggest({ ...full, storeType: 'Nhà trọ', openingHours: null }, TODAY).includes('hours'));
  assert.ok(!suggest({ ...full, storeType: 'Dịch vụ tại nhà', openingHours: null, areaOnly: true }, TODAY).includes('hours'));
  assert.equal(suggest({ ...full, storeType: 'Dịch vụ tại nhà', areaOnly: false }, TODAY)[0], 'pin');
});

test('gợi ý nào cũng có đủ chữ: tiêu đề, lời giải thích, nút', async () => {
  const vi = (await import('../js/i18n/vi.js')).default;
  for (const id of suggest({ storeType: 'Quán ăn', isVerified: true }, TODAY).concat(['boost', 'verify', 'pin'])) for (const part of ['title', 'text', 'go']) assert.ok(vi[`bq.tip.${id}.${part}`], `thiếu bq.tip.${id}.${part}`);
  const page = read('js/pages/quan.js');
  for (const id of ['hours', 'photo', 'verify', 'pin', 'boost', 'prices', 'today', 'flyer']) assert.match(page, new RegExp(`\\b${id}: \\(id\\) =>`), `gợi ý ${id} chưa có nơi bấm tới`);
});

test('số điện thoại của quán: bỏ dấu cách, chấm, gạch; sai dạng thì trống', () => {
  assert.equal(claimPhone(' +853 6600-0001 '), '+85366000001');
  assert.equal(claimPhone('(0912) 345.678'), '0912345678');
  for (const bad of ['', null, 'abc', '1234567', '+853 6600 000a', '12345678901234567', '++85366000001']) assert.equal(claimPhone(bad), '', String(bad));
});

test('chỉ chỗ làm ăn chưa có chủ mới nhận được: công viên, nhà thờ, bệnh viện, hội nhóm, cửa hàng đã có chủ thì không', () => {
  assert.equal(canClaim({ source: 'place', kind: 'quan-an', owner: null }), true);
  assert.equal(canClaim({ source: 'demo', kind: 'cho-viet' }), true);
  assert.equal(canClaim({ source: 'place', kind: 'quan-an', owner: { id: 'x' } }), false);
  for (const kind of ['cong-vien', 'tam-linh', 'y-te', 'cong-dong', 'the-thao']) assert.equal(canClaim({ source: 'place', kind }), false, kind);
  for (const source of ['store', 'office', 'tour', 'dir', 'night', 'sauna']) assert.equal(canClaim({ source, kind: 'quan-an' }), false, source);
});

test('cờ: báo cáo tuần bật trên web chính; ngôn ngữ của khách và nhận quán còn tắt cho tới khi chạy SQL', () => {
  assert.equal(hasFeature('baoCaoQuan', 'live'), true);
  assert.equal(hasFeature('ngonNguKhach', 'live'), false);
  assert.equal(hasFeature('nhanQuan', 'live'), false);
  for (const flag of ['baoCaoQuan', 'ngonNguKhach', 'nhanQuan']) assert.equal(hasFeature(flag, 'staging'), true);
});

test('báo cáo tuần chỉ dùng bảng và cột đã có trên web chính khi cờ ngôn ngữ còn tắt', () => {
  const live = read('js/services/live/quan.js');
  assert.match(live, /if \(!hasLangs\) return read\(BASE\)/);
  assert.match(live, /const BASE = 'day,views,contacts,directions'/);
  assert.match(live, /let hasLangs = hasFeature\('ngonNguKhach'\)/);
  assert.match(read('supabase/proposals/merchant_pages.sql'), /create table public\.store_stats[\s\S]+views int[\s\S]+contacts int[\s\S]+directions int/);
  assert.match(read('js/services/shops.js'), /let canLang = hasFeature\('ngonNguKhach'\)/);
});

test('đề xuất nhận quán: bảng ở schema private, bật RLS, không cấp quyền; hàm nào cũng kiểm quyền; có giới hạn lượt', () => {
  const sql = read('supabase/proposals/nhan_quan.sql');
  assert.match(sql, /create table private\.place_claims/);
  assert.match(sql, /alter table private\.place_claims enable row level security/);
  assert.match(sql, /revoke all on private\.place_claims from public, anon, authenticated/);
  assert.match(sql, /account_throttle\('claim:' \|\| v_me::text, 3, 86400\)/);
  for (const name of ['admin_claims', 'review_claim']) assert.match(sql, new RegExp(`function public\\.${name}\\([^$]+\\$\\$[^$]+private\\.is_admin\\(\\)`), `${name} phải kiểm quản trị viên`);
  assert.match(sql, /function public\.claim_place\([^$]+\$\$[^$]+if v_me is null then raise exception/);
  const granted = sql.match(/grant execute on function ([^;]+) to anon, authenticated;/)[1];
  assert.equal(granted.trim(), 'public.claim_state(uuid)', 'khách chỉ được hỏi nơi này có chủ chưa');
  assert.ok(!/update public\.places set owner_id/.test(sql), 'không tự ghi chủ vào bảng places');
  for (const part of ['nhan_quan', 'bao_cao_quan']) for (const end of ['', '_test', '_rollback']) assert.ok(fs.existsSync(new URL(`../supabase/proposals/${part}${end}.sql`, import.meta.url)), `${part}${end}.sql`);
  assert.match(read('supabase/tests/run_local.sh'), /for db in nhan_quan bao_cao_quan; do .*try_one/);
});

test('đề xuất ghi ngôn ngữ: chỉ con số gộp theo ngày, không cột nào định danh người xem, không sửa hàm đếm cũ', () => {
  const sql = read('supabase/proposals/bao_cao_quan.sql');
  assert.match(sql, /alter table public\.store_stats add column langs jsonb/);
  assert.match(sql, /p_lang not in \('vi', 'zh-CN', 'en', 'id', 'tl'\)/);
  assert.ok(!/create or replace function public\.log_store_hit|drop function public\.log_store_hit/.test(sql));
  assert.ok(!/add column (user_id|who|ip|viewer)/.test(sql));
});

test('tờ mời quán: tiếng Việt và tiếng Trung giản thể, chỉ quản trị viên, chỉ nơi chưa có chủ', () => {
  const page = read('js/pages/flyer.js');
  assert.match(page, /if \(!isDemo && getUser\(\)\?\.role !== 'admin'\) return gone/);
  assert.match(page, /claimState\(id\)\)\?\.claimed\) return gone/);
  assert.match(page, /贵店已登上澳门越南人社区网站/);
  assert.match(page, /Đây là quán của tôi/);
  assert.ok(!/[門萬區鋪頁過這訊]/.test(page.match(/const INVITE_WORDS = \{[\s\S]+?\};/)[0]), 'tờ mời phải là chữ giản thể');
});
