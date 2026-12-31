// Thiệp của Sen: lời chúc soạn sẵn đủ năm thứ tiếng, đường dẫn chia sẻ không mang lời nhắn, chữ xếp lên thiệp không tràn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OCCASIONS, TONGUES, TONGUE_NAMES, WISHES, THEMES, SAME_TONGUE } from '../js/data/thiep.js';
import { W, H, NOTE_MAX, cleanNote, occasionFor, tongueFor, cardFromQuery, cardHash, wishOf, otherWishes, layout } from '../js/core/thiep.js';
import { LANGS } from '../js/core/i18n.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** Đo giả: mỗi chữ Hán rộng bằng cỡ chữ, chữ khác rộng 0,58 cỡ chữ (rộng hơn phông thật một chút, để bài thử khắt khe hơn). */
const measure = (text, _weight, size) => [...text].reduce((n, ch) => n + (/\p{sc=Han}/u.test(ch) ? size : size * 0.58), 0);
const cards = OCCASIONS.flatMap((dip) => TONGUES.map((tieng) => ({ dip, tieng })));

test('mỗi dịp có một câu chúc ngắn ở đủ năm thứ tiếng, và có màu thiệp', () => {
  assert.deepEqual(OCCASIONS, ['tet', 'nam-moi', 'lebaran', 'giang-sinh', 'sinh-nhat', 'cam-on']);
  assert.deepEqual(TONGUES, ['vi', 'zh-CN', 'zh-TW', 'id', 'tl', 'en'], 'Phồn thể đứng ngay sau giản thể');
  assert.deepEqual(TONGUES.filter((x) => !(x in SAME_TONGUE)).sort(), LANGS.map((l) => l.id).sort(), 'Ngoài chữ phồn thể, tiếng của người nhận trùng năm ngôn ngữ của ứng dụng');
  assert.deepEqual([TONGUE_NAMES['zh-CN'], TONGUE_NAMES['zh-TW']], ['简体中文', '繁體中文']);
  assert.deepEqual(Object.keys(WISHES), OCCASIONS);
  assert.deepEqual(Object.keys(THEMES), OCCASIONS);
  for (const card of cards) {
    const wish = wishOf(card);
    assert.ok(typeof wish === 'string' && wish.trim() === wish && wish.length >= 2, `${card.dip}/${card.tieng}`);
    assert.ok([...wish].length <= 28, `Câu chúc phải ngắn: ${wish}`);
    assert.doesNotMatch(wish, /[<>{}!！]|\d/, `Câu chúc chỉ là chữ: ${wish}`);
  }
  for (const id of TONGUES) assert.ok(TONGUE_NAMES[id]);
  for (const { from, to, ink, dot } of Object.values(THEMES)) for (const c of [from, to, ink, dot]) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('câu chúc tiếng Trung: bản giản thể không lẫn chữ phồn thể, bản phồn thể đúng là dạng phồn thể của chính câu đó; tiếng khác không lẫn chữ Hán', () => {
  const TO_TW = { 乐: '樂', 开: '開', 斋: '齋', 节: '節', 圣: '聖', 诞: '誕', 谢: '謝' };
  assert.deepEqual(OCCASIONS.map((dip) => WISHES[dip]['zh-TW']), ['新春快樂', '新年快樂', '開齋節快樂', '聖誕快樂', '生日快樂', '謝謝']);
  for (const dip of OCCASIONS) {
    assert.match(WISHES[dip]['zh-CN'], /^\p{sc=Han}+$/u, dip);
    assert.doesNotMatch(WISHES[dip]['zh-CN'], /[樂聖誕謝開齋節]/u, `${dip}: chữ phồn thể`);
    assert.equal(WISHES[dip]['zh-TW'], [...WISHES[dip]['zh-CN']].map((ch) => TO_TW[ch] ?? ch).join(''), `${dip}: bản phồn thể phải là đúng câu giản thể`);
    for (const tieng of ['vi', 'id', 'tl', 'en']) assert.doesNotMatch(WISHES[dip][tieng], /\p{sc=Han}/u, `${dip}/${tieng}`);
  }
});

test('nền thiệp đủ đậm để chữ trắng đọc rõ (tương phản từ 4,5)', () => {
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const [dip, { from, to, ink }] of Object.entries(THEMES)) for (const bg of [from, to]) {
    assert.ok(1.05 / (lum(bg) + 0.05) >= 4.5, `${dip}: chữ trắng trên ${bg}`);
    assert.ok((lum(ink) + 0.05) / (lum(bg) + 0.05) >= 3.5, `${dip}: dòng chúc (chữ từ 64 điểm, đậm) trên ${bg}`);
  }
});

test('đường dẫn chia sẻ chỉ có mã dịp và mã tiếng, mở lại ra đúng tấm thiệp', () => {
  for (const card of cards) {
    const hash = cardHash({ ...card, note: 'Gửi mẹ: bí mật của con' });
    assert.equal(hash, `#/thiep?dip=${card.dip}&tieng=${card.tieng}`);
    assert.deepEqual(cardFromQuery(Object.fromEntries(new URLSearchParams(hash.split('?')[1]))), card);
  }
  assert.equal(cardFromQuery({}), null, 'Không có mã dịp thì là trang soạn thiệp');
  assert.equal(cardFromQuery({ dip: 'khong-co', tieng: 'vi' }), null);
  assert.equal(cardFromQuery({ dip: '__proto__' }), null);
  assert.deepEqual(cardFromQuery({ dip: 'tet', tieng: '<b>' }), { dip: 'tet', tieng: 'vi' }, 'Mã tiếng lạ thì về tiếng Việt');
  assert.deepEqual(cardFromQuery({ dip: 'tet', tieng: 'id', loi: 'x', note: 'y' }), { dip: 'tet', tieng: 'id' }, 'Tham số lạ bị bỏ qua');
});

test('lời nhắn: gọn khoảng trắng, cắt đúng giới hạn, không cắt đôi chữ ghép', () => {
  assert.equal(cleanNote('  Gửi mẹ:\n con   khỏe  '), 'Gửi mẹ: con khỏe');
  assert.equal(cleanNote(null), '');
  assert.equal([...cleanNote('ạ'.repeat(500))].length, NOTE_MAX);
  assert.equal(cleanNote('😀'.repeat(NOTE_MAX + 5)), '😀'.repeat(NOTE_MAX));
});

test('dịp mặc định theo ngày ở Macao; tiếng mặc định theo giao diện', () => {
  const on = (iso) => occasionFor(new Date(iso));
  assert.equal(on('2026-12-20T04:00:00Z'), 'giang-sinh');
  assert.equal(on('2026-12-30T04:00:00Z'), 'nam-moi');
  assert.equal(on('2026-12-31T17:00:00Z'), 'nam-moi', '1 giờ sáng 1/1 ở Macao');
  assert.equal(on('2027-01-20T04:00:00Z'), 'tet');
  assert.equal(on('2027-02-05T04:00:00Z'), 'tet');
  assert.equal(on('2027-06-01T04:00:00Z'), 'cam-on');
  assert.equal(tongueFor('zh-CN'), 'zh-CN');
  assert.equal(tongueFor('xx'), 'vi');
});

test('các tiếng còn lại: không lặp câu trùng chữ, không lặp dòng chúc lớn', () => {
  for (const card of cards) {
    const others = otherWishes(card);
    assert.equal(new Set(others).size, others.length);
    assert.ok(!others.includes(wishOf(card)) && others.length >= 3 && others.length <= 4, `${card.dip}/${card.tieng}`);
  }
  assert.equal(otherWishes({ dip: 'nam-moi', tieng: 'vi' }).length, 4);
  for (const dip of OCCASIONS) {
    const [cn, tw] = [WISHES[dip]['zh-CN'], WISHES[dip]['zh-TW']];
    assert.ok(!otherWishes({ dip, tieng: 'zh-TW' }).some((x) => x === cn || x === tw), `${dip}: chọn phồn thể mà dòng nhỏ lặp tiếng Trung`);
    assert.ok(!otherWishes({ dip, tieng: 'zh-CN' }).some((x) => x === cn || x === tw), `${dip}: chọn giản thể mà dòng nhỏ lặp tiếng Trung`);
    assert.deepEqual(otherWishes({ dip, tieng: 'zh-TW' }), otherWishes({ dip, tieng: 'zh-CN' }), dip);
    for (const tieng of ['vi', 'id', 'tl', 'en']) assert.ok(otherWishes({ dip, tieng }).includes(cn) && !otherWishes({ dip, tieng }).includes(tw), `${dip}/${tieng}: tiếng Trung chỉ hiện một lần`);
  }
  assert.equal(cardHash({ dip: 'tet', tieng: 'zh-TW' }), '#/thiep?dip=tet&tieng=zh-TW');
});

test('xếp chữ: dòng nào cũng nằm trong khung, kể cả lời nhắn dài nhất và chuỗi không có dấu cách', () => {
  const notes = ['', 'Gửi mẹ: con ở Macao vẫn khỏe, Tết này con nhớ nhà lắm.', 'Ấ'.repeat(NOTE_MAX), 'W'.repeat(NOTE_MAX), '謝'.repeat(NOTE_MAX), `${'Chúc chị và gia đình luôn mạnh khỏe, bình an, làm ăn thuận lợi. '.repeat(3)}`];
  for (const card of cards) for (const note of notes) {
    const rows = layout(card, note, measure);
    const what = `${card.dip}/${card.tieng}/${note.slice(0, 12)}`;
    assert.ok(rows.length >= 2, what);
    assert.equal(rows.filter((r) => r.kind === 'note').length > 0, note !== '', what);
    assert.ok(rows.filter((r) => r.kind === 'wish').length <= 2, `${what}: dòng chúc quá hai dòng`);
    assert.ok(rows.filter((r) => r.kind === 'note').length <= 5, `${what}: lời nhắn quá năm dòng`);
    let before = 0;
    for (const r of rows) {
      assert.ok(measure(r.text, r.weight, r.size) <= 900, `${what}: "${r.text}" rộng quá khung`);
      assert.ok(r.y - r.size >= 440 && r.y <= 1230, `${what}: dòng ở y=${r.y} ra ngoài phần chữ`);
      assert.ok(r.y > before, `${what}: dòng đè lên nhau`); before = r.y;
      assert.ok(r.size >= 36, `${what}: chữ quá nhỏ`);
    }
    assert.equal(rows.filter((r) => r.kind === 'wish').map((r) => r.text).join(' ').replace(/\s/g, ''), wishOf(card).replace(/\s/g, ''), `${what}: dòng chúc bị cắt`);
  }
  assert.ok(W === 1080 && H === 1350);
});

test('trang thiệp: lời nhắn chỉ đi qua canvas, không chèn HTML thô, không lưu xuống máy, không gọi mạng', () => {
  const page = read('js/pages/thiep.js');
  assert.doesNotMatch(page, /\braw\(|insertAdjacentHTML|localStorage|writeStore|supabase|services\//, 'Trang thiệp phải chạy hoàn toàn trên máy');
  assert.match(page, /fillText\(row\.text/);
  assert.doesNotMatch(read('js/core/thiep.js'), /note[^\n]*cardHash|cardHash[^\n]*note\b(?! riêng)/, 'Đường dẫn không được nhận lời nhắn');
  assert.match(read('js/core/config.js'), /thiepSen: true[ ,]/, 'Cờ thiepSen nằm cuối LIVE_READY');
  assert.match(read('js/main.js'), /^route\('\/thiep', later\('\.\/pages\/thiep\.js', 'thiepPage'\)\);$/m);
  assert.match(read('js/pages/functions.js'), /hasFeature\('thiepSen'\) && tile\(\{ href: '#\/thiep' \}/);
});
