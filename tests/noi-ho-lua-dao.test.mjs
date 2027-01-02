// Nói hộ: mọi câu phải lấy từ kho câu đã có (không tự viết thêm tiếng Trung). Kiểm tra lừa đảo: chuẩn hóa số và ngưỡng hiện cảnh báo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { PHRASES } = await import('../js/data/phrases.js');
const { SITUATIONS, ANSWERS, phraseOf } = await import('../js/data/noi-ho.js');
const { normalizePhone, showPhone, scamVerdict, SCAM_MIN, SCAM_KINDS } = await import('../js/core/so-may.js');
const vi = (await import('../js/i18n/vi.js')).default;
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Nói hộ: sáu tình huống, câu nào cũng có sẵn trong kho của trang Câu nói, đủ nghĩa ba ngôn ngữ', () => {
  assert.deepEqual(SITUATIONS.map((s) => s.id), ['kham', 'co-quan', 'chu', 'taxi', 'canh-sat', 'phong']);
  const known = new Set(PHRASES.flatMap((g) => g.list).map((p) => p[0]));
  for (const s of SITUATIONS) {
    assert.ok(s.list.length >= 8, `${s.id} quá ít câu`);
    assert.equal(new Set(s.list.map((x) => x.han)).size, s.list.length, `${s.id} có câu lặp`);
    assert.ok(vi[`nh.tab.${s.id}`], `thiếu tên tình huống ${s.id}`);
    for (const { han, answers } of s.list) {
      assert.ok(known.has(han), `${s.id}: "${han}" không có trong js/data/phrases.js`);
      assert.ok(phraseOf(han).slice(1, 5).every((x) => typeof x === 'string' && x), `"${han}" thiếu phiên âm hoặc nghĩa`);
      assert.ok(answers === '' || ANSWERS[answers], `"${han}": bộ câu trả lời lạ ${answers}`);
    }
  }
  for (const [name, list] of Object.entries(ANSWERS)) for (const han of list) assert.ok(known.has(han), `câu trả lời ${name}: "${han}" không có trong kho`);
});

test('Nói hộ: tệp tình huống không chứa chữ Hán nào ngoài kho', () => {
  const known = PHRASES.flatMap((g) => g.list).map((p) => p[0]);
  const quoted = [...read('js/data/noi-ho.js').matchAll(/'([^']*\p{Script=Han}[^']*)'/gu)].map((m) => m[1]);
  assert.ok(quoted.length > 60);
  assert.deepEqual(quoted.filter((han) => !known.includes(han)), []);
});

test('chuẩn hóa số: Macao, Việt Nam, Trung Quốc, Hồng Kông; cùng một số gõ kiểu nào cũng ra một dạng', () => {
  const same = (list, out) => { for (const typed of list) assert.equal(normalizePhone(typed), out, typed); };
  same(['66123456', '6612 3456', '6612-3456', '+853 6612 3456', '+853(6612)3456', '00853 6612 3456', '853 6612 3456', ' ６６１２３４５６ '], '+85366123456');
  same(['28123456', '+853 2812 3456'], '+85328123456');
  same(['0912345678', '0912 345 678', '+84 912 345 678', '+84 0912 345 678', '84912345678', '0084 912 345 678', '091.234.5678'], '+84912345678');
  same(['13800138000', '+86 138 0013 8000', '0086 13800138000', '86 138-0013-8000'], '+8613800138000');
  same(['+852 5123 4567', '51234567', '00852 51234567', '852 5123 4567'], '+85251234567');
  same(['91234567'], '+85291234567');
  for (const bad of ['', null, undefined, '12345', '6612 345', '6612 34567', '+1 202 555 0100', '+44 20 7946 0958', 'abc', '6612 3456 gọi tôi', '+853 +853 66123456', '66+123456', '+84 12', '0012345', '+852 1123 4567', '+85366123456789']) assert.equal(normalizePhone(bad), null, String(bad));
});

test('chuẩn hóa số: dạng gửi lên khớp đúng mẫu database kiểm (private.scam_phone)', () => {
  const sql = read('supabase/proposals/scam_reports.sql');
  const rule = /v !~ '(\^[^']+\$)'/.exec(sql)[1];
  const server = new RegExp(rule.replace(/\[0-9\]/g, '\\d'));
  for (const typed of ['66123456', '28123456', '0912345678', '+84 2812345678', '13800138000', '+86 1012345678', '51234567', '91234567', '+852 2123 4567']) {
    const phone = normalizePhone(typed);
    assert.ok(phone && server.test(phone), `${typed} ra ${phone}`);
  }
  for (const k of SCAM_KINDS) { assert.ok(sql.includes(`'${k}'`), `database thiếu kiểu ${k}`); assert.ok(vi[`scam.kind.${k}`] && vi[`scam.tip.${k}.a`] && vi[`scam.tip.${k}.b`], `thiếu chữ cho kiểu ${k}`); }
  assert.equal(SCAM_KINDS.length, 6);
  assert.ok(sql.includes(`if v_count >= ${SCAM_MIN} then`), 'ngưỡng trong database và trong giao diện phải bằng nhau');
});

test('hiện số cho người đọc', () => {
  assert.equal(showPhone('+85366123456'), '+853 6612 3456');
  assert.equal(showPhone('+84912345678'), '+84 912 345 678');
  assert.equal(showPhone('+8613800138000'), '+86 138 0013 8000');
  assert.equal(showPhone('+85251234567'), '+852 5123 4567');
  assert.equal(showPhone('lạ'), 'lạ');
});

test('ngưỡng cảnh báo: dưới 3 tài khoản thì không hiện con số, không hiện kiểu lừa', () => {
  assert.equal(SCAM_MIN, 3);
  for (const count of [0, 1, 2]) assert.deepEqual(scamVerdict({ count, kinds: ['coc'], days: 90, mine: false }), { warned: false, count: 0, kinds: [], days: 90, mine: false }, `${count} người`);
  assert.deepEqual(scamVerdict({ count: 3, kinds: ['coc', 'hang'], days: 90, mine: true }), { warned: true, count: 3, kinds: ['coc', 'hang'], days: 90, mine: true });
  assert.deepEqual(scamVerdict({ count: 12, kinds: ['coc', 'kiểu lạ', '<b>'], days: 90 }), { warned: true, count: 12, kinds: ['coc'], days: 90, mine: false });
  for (const odd of [null, undefined, {}, { count: '5', kinds: 'coc' }, { count: 3.5 }, { count: -1 }, []]) assert.equal(scamVerdict(odd).warned, false, JSON.stringify(odd));
});

test('Xem thử: số mẫu rõ ràng là số giả, có cả số dưới ngưỡng', async () => {
  const { DEMO_SCAMS, check } = await import('../js/services/demo/lua-dao.js');
  for (const phone of Object.keys(DEMO_SCAMS)) { assert.equal(normalizePhone(phone), phone); assert.match(phone, /0{6,}\d?$/, `${phone} phải toàn số 0`); }
  assert.equal(scamVerdict(await check('+85360000000')).warned, true);
  assert.equal(scamVerdict(await check('+85360000001')).warned, false);
  assert.equal(scamVerdict(await check('+85366123456')).warned, false);
});

test('cờ: Nói hộ và Kiểm tra lừa đảo đã bật trên web chính', async () => {
  const { hasFeature } = await import('../js/core/config.js');
  assert.equal(hasFeature('phienDich', 'live'), true);
  assert.equal(hasFeature('luaDao', 'live'), true);
  assert.equal(hasFeature('luaDao', 'staging'), true);
});
