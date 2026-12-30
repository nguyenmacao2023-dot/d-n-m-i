// Biên bản nhận phòng bằng ảnh (#/bien-ban-phong): dữ liệu biên bản, giới hạn, so lúc nhận với lúc trả, nhãn song ngữ, cách xếp tờ ảnh xuất ra, và các chỗ nối vào ứng dụng.
// Phần chạy trong trình duyệt (IndexedDB, canvas, chia sẻ): tests/trinh-duyet/kich-ban/65-bien-ban-phong.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vi from '../js/i18n/vi.js';
import zh from '../js/i18n/zh-CN.js';
import en from '../js/i18n/en.js';
import id from '../js/i18n/id.js';
import tl from '../js/i18n/tl.js';
import { ITEMS, ITEMS_HANT, LABELS_HANT, CURRENCIES } from '../js/data/bien-ban.js';
import { LIMITS, PER_PAGE, SHEET, cleanText, parseMoney, validDay, newRecord, normalize, addItem, removeItem, setPhase, photoIds, bytesOf, progress, hasReturn, compareItem, compare, exportItems, pagesOf, stampTime, dayText, moneyText, pair, labelsFor, itemNamesFor, wrapText, sheetLayout } from '../js/core/bien-ban.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const DICTS = { vi, 'zh-CN': zh, en, id, tl };
const tOf = (lang) => (key, params = {}) => { assert.ok(key in DICTS[lang], `${lang} thiếu ${key}`); return DICTS[lang][key].replace(/\{(\w+)\}/g, (_, k) => params[k] ?? ''); };
const make = (more = {}) => newRecord({ room: 'Phòng đơn Taipa', date: '2027-01-03', landlord: 'chị Lan', tenant: 'Sari', deposit: '2.800', currency: 'MOP', ...more }, { id: 'r1', now: 1000, count: 0 });
const shoot = (r, item, phase, n, more = {}) => setPhase(r, item, phase, { photo: `${phase}-${item}`, at: n, bytes: 1000, ...more });

test('lập biên bản: ô bắt buộc, tiền cọc đọc nhiều cách viết, chín hạng mục gợi ý, giới hạn số biên bản', () => {
  const { record } = make();
  assert.deepEqual([record.room, record.date, record.landlord, record.tenant, record.deposit, record.currency], ['Phòng đơn Taipa', '2027-01-03', 'chị Lan', 'Sari', 2800, 'MOP']);
  assert.deepEqual(record.items.map((x) => x.id), ITEMS);
  assert.equal(ITEMS.length, 9);
  assert.ok(record.items.every((x) => !x.in.photo && !x.out.photo && x.name === ''));
  assert.equal(make({ room: '   ' }).error, 'room');
  assert.equal(make({ date: '' }).error, 'date');
  assert.equal(make({ date: '2027-02-30' }).error, 'date');
  assert.equal(make({ deposit: 'hai nghìn' }).error, 'deposit');
  assert.equal(make({ deposit: '-5' }).error, 'deposit');
  assert.equal(make({ deposit: '' }).record.deposit, null, 'Tiền cọc không bắt buộc');
  assert.equal(make({ landlord: '', tenant: '' }).record.landlord, '', 'Tên hai bên không bắt buộc');
  assert.equal(make({ currency: 'BTC' }).record.currency, CURRENCIES[0]);
  assert.equal(newRecord({ room: 'A', date: '2027-01-03' }, { id: 'x', count: LIMITS.records }).error, 'max');
  for (const [text, n] of [['2800', 2800], ['2.800', 2800], ['2,800', 2800], ['12 000', 12000], ['2800,5', 2800.5], ['1.234.567', 1234567]]) assert.equal(parseMoney(text), n, text);
  for (const text of ['abc', '0', '1e5', '2..800', '9999999999999']) assert.ok(Number.isNaN(parseMoney(text)), text);
  assert.ok(validDay('2028-02-29') && !validDay('2027-02-29') && !validDay('03/01/2027'));
});

test('chữ người dùng gõ: cắt theo giới hạn, bỏ ký tự điều khiển và ký tự đảo chiều chữ; mã HTML giữ nguyên là chữ', () => {
  assert.equal(cleanText('  a \n\t b  ', 10), 'a b');
  assert.equal(cleanText('Tốt\u202euấx', 20), 'Tốt uấx');
  assert.equal([...cleanText('謝'.repeat(200), LIMITS.note)].length, LIMITS.note);
  assert.equal([...cleanText('😀'.repeat(200), LIMITS.name)].length, LIMITS.name, 'Cắt theo chữ, không cắt đôi biểu tượng');
  const { record } = make({ room: '<img src=x onerror=alert(1)>' });
  assert.equal(record.room, '<img src=x onerror=alert(1)>');
  assert.equal(make({ room: 'x'.repeat(500) }).record.room.length, LIMITS.room);
});

test('hạng mục: thêm hạng mục riêng tới giới hạn, xóa hạng mục riêng kéo theo ảnh, hạng mục gợi ý không xóa', () => {
  let { record } = make();
  assert.equal(addItem(record, '   ', 'a').error, 'name');
  for (let i = ITEMS.length; i < LIMITS.items; i += 1) record = addItem(record, `Riêng ${i}`, `rieng-${i}`).record;
  assert.equal(record.items.length, LIMITS.items);
  assert.equal(addItem(record, 'Thừa', 'thua').error, 'items');
  record = shoot(shoot(record, 'rieng-9', 'in', 5), 'rieng-9', 'out', 6);
  const gone = removeItem(record, 'rieng-9');
  assert.deepEqual(gone.photos, ['in-rieng-9', 'out-rieng-9']);
  assert.equal(gone.record.items.length, LIMITS.items - 1);
  assert.equal(removeItem(record, 'cua').record, record, 'Hạng mục gợi ý giữ nguyên');
  assert.equal(removeItem(record, 'khong-co').record, record);
});

test('ảnh, tình trạng, ghi chú của từng đợt: có ảnh mà chưa chọn thì ghi tốt; bỏ ảnh thì bỏ cả giờ chụp; đếm tiến độ và dung lượng', () => {
  let { record } = make();
  record = shoot(record, 'cua', 'in', 111);
  assert.deepEqual(record.items[0].in, { photo: 'in-cua', at: 111, bytes: 1000, state: 'ok', note: '' });
  record = setPhase(record, 'cua', 'in', { state: 'issue', note: `  xước ${'dài '.repeat(100)}` });
  assert.equal(record.items[0].in.state, 'issue');
  assert.equal([...record.items[0].in.note].length <= LIMITS.note, true);
  assert.equal(setPhase(record, 'cua', 'in', { state: 'vỡ' }).items[0].in.state, 'ok', 'Tình trạng lạ thì coi như chưa chọn, có ảnh nên ghi tốt');
  assert.equal(setPhase(record, 'cua', 'giua', { note: 'x' }), record, 'Đợt lạ thì không đổi gì');
  record = shoot(record, 'giuong', 'in', 112);
  assert.deepEqual(progress(record, 'in'), { n: 2, total: 9 });
  assert.deepEqual(progress(record, 'out'), { n: 0, total: 9 });
  assert.equal(hasReturn(record), false);
  record = shoot(record, 'cua', 'out', 200);
  assert.equal(hasReturn(record), true);
  assert.deepEqual(photoIds(record).sort(), ['in-cua', 'in-giuong', 'out-cua']);
  assert.equal(bytesOf(record), 3000);
  const dropped = setPhase(record, 'cua', 'in', { photo: null });
  assert.deepEqual([dropped.items[0].in.photo, dropped.items[0].in.at, dropped.items[0].in.bytes, dropped.items[0].in.state], [null, null, 0, 'issue'], 'Bỏ ảnh vẫn giữ tình trạng và ghi chú');
  assert.equal(record.items[0].in.photo, 'in-cua', 'Biên bản cũ không bị sửa tại chỗ');
});

test('so lúc nhận với lúc trả: sáu trường hợp, và số tổng', () => {
  const item = (a, b) => ({ id: 'x', name: '', in: { photo: a && 'p', state: a ?? '', note: '' }, out: { photo: b && 'q', state: b ?? '', note: '' } });
  assert.equal(compareItem(item(null, null)), 'empty');
  assert.equal(compareItem(item('ok', null)), 'missing');
  assert.equal(compareItem(item(null, 'ok')), 'new');
  assert.equal(compareItem(item('ok', 'ok')), 'same');
  assert.equal(compareItem(item('ok', 'issue')), 'worse');
  assert.equal(compareItem(item('issue', 'ok')), 'better');
  assert.equal(compareItem(item('issue', 'issue')), 'issue');
  let { record } = make();
  record = shoot(shoot(shoot(record, 'cua', 'in', 1), 'giuong', 'in', 2), 'tuong', 'in', 3, { state: 'issue' });
  record = shoot(shoot(record, 'cua', 'out', 9, { state: 'issue' }), 'tu', 'out', 9);
  const got = compare(record);
  assert.deepEqual(got.rows, [{ id: 'cua', status: 'worse' }, { id: 'giuong', status: 'missing' }, { id: 'tuong', status: 'missing' }, { id: 'tu', status: 'new' }]);
  assert.deepEqual([got.changed, got.missing], [1, 2]);
  assert.deepEqual(exportItems(record, 'in').map((x) => x.id), ['cua', 'giuong', 'tuong'], 'Tờ nhận phòng chỉ in hạng mục có ảnh lúc nhận');
  assert.deepEqual(exportItems(record, 'out').map((x) => x.id), ['cua', 'giuong', 'tuong', 'tu']);
  assert.deepEqual(pagesOf(Array.from({ length: 24 }, (_, i) => i), 'in').map((p) => p.length), [12, 12]);
  assert.deepEqual(pagesOf(Array.from({ length: 13 }, (_, i) => i), 'out').map((p) => p.length), [6, 6, 1]);
  assert.deepEqual(pagesOf([], 'in'), []);
});

test('đọc lại biên bản từ máy: dòng hỏng thì bỏ, trường sai thì sửa cho lành', () => {
  assert.equal(normalize(null), null);
  assert.equal(normalize({ id: 'a' }), null);
  assert.equal(normalize({ id: '', items: [] }), null);
  const { record } = make();
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(shoot(record, 'cua', 'in', 5)))), shoot(record, 'cua', 'in', 5), 'Ghi xuống rồi đọc lên phải y nguyên');
  const fixed = normalize({ id: 'a', room: '', date: 'hôm qua', deposit: 'x', currency: '?', outDate: 5, items: [{ id: 'cua', name: 'đổi tên', in: { photo: 7, state: 'vỡ', note: 5 } }, { id: 'cua' }, null, { id: 'rieng-1', name: '' }, ...Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, name: 'x' }))] });
  assert.deepEqual([fixed.room, fixed.date, fixed.deposit, fixed.currency, fixed.outDate], ['?', '', null, 'MOP', '']);
  assert.equal(fixed.items.length, LIMITS.items);
  assert.deepEqual(fixed.items[0], { id: 'cua', name: '', in: { photo: null, at: null, bytes: 0, state: '', note: '5' }, out: { photo: null, at: null, bytes: 0, state: '', note: '' } });
  assert.equal(fixed.items[1].name, '?');
});

test('ngày giờ đóng lên ảnh luôn theo giờ Macao; ngày và tiền cọc in ra dễ đọc', () => {
  assert.equal(stampTime(Date.UTC(2027, 0, 3, 6, 20)), '03/01/2027 14:20');
  assert.equal(stampTime(Date.UTC(2026, 11, 31, 16, 5)), '01/01/2027 00:05', 'Qua nửa đêm theo giờ Macao');
  assert.equal(dayText('2027-01-03'), '03/01/2027');
  assert.equal(dayText(''), '');
  assert.equal(moneyText({ deposit: 2800, currency: 'MOP' }), '2.800 MOP');
  assert.equal(moneyText({ deposit: 1234567.5, currency: 'VND' }), '1.234.567,50 VND');
  assert.equal(moneyText({ deposit: null, currency: 'MOP' }), '');
});

test('nhãn song ngữ: mỗi nhãn cố định có đủ năm ngôn ngữ giao diện và chữ phồn thể, tham số khớp nhau', () => {
  const params = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  const keys = Object.keys(LABELS_HANT);
  assert.ok(keys.length >= 20);
  for (const [lang, dict] of Object.entries(DICTS)) {
    assert.deepEqual(Object.keys(dict).filter((k) => k.startsWith('bb.x.')).map((k) => k.slice(5)).sort(), [...keys].sort(), `${lang}: nhãn in trên ảnh phải khớp LABELS_HANT`);
    assert.deepEqual(Object.keys(dict).filter((k) => k.startsWith('bb.item.')).map((k) => k.slice(8)), ITEMS, `${lang}: tên hạng mục`);
    for (const k of keys) assert.equal(params(dict[`bb.x.${k}`]), params(LABELS_HANT[k]), `${lang} bb.x.${k}`);
  }
  assert.deepEqual(Object.keys(ITEMS_HANT), ITEMS);
  for (const text of [...Object.values(LABELS_HANT), ...Object.values(ITEMS_HANT)]) {
    assert.ok(text.trim() && /\p{Script=Han}/u.test(text), text);
    assert.doesNotMatch(text, /[这个们来时间问题记录东过还没请对应该为产务区头买卖发现无与书长门电话说见车马鸟鱼龙东风飞云华国学会实际体点线网络设备选择确认]/u, `Chữ giản thể lọt vào nhãn phồn thể: ${text}`);
  }
  assert.match(LABELS_HANT.disclaimer, /並非.*公證/, 'Phải nói rõ không phải hợp đồng công chứng');
  for (const dict of Object.values(DICTS)) assert.ok(dict['bb.notContract'] && dict['bb.onlyHere'] && dict['bb.x.disclaimer']);
  assert.match(vi['bb.notContract'], /không phải hợp đồng có công chứng/);
  assert.match(vi['bb.onlyHere'], /chỉ lưu trên máy này.*xuất và gửi ngay/);

  const label = labelsFor('vi', tOf('vi'));
  assert.deepEqual(label('room'), ['Phòng', '房間']);
  assert.deepEqual(label('page', { n: 2, total: 3 }), ['Trang 2/3', '第 2／3 頁']);
  assert.equal(pair(label('deposit')), 'Tiền cọc · 按金');
  assert.deepEqual(labelsFor('zh-CN', tOf('zh-CN'))('room'), ['房間', ''], 'Giao diện tiếng Trung: chỉ in chữ phồn thể, không in hai lần');
  assert.equal(pair(['房間', '']), '房間');
  assert.equal(pair(['Tủ lạnh', '']), 'Tủ lạnh');
  assert.deepEqual(itemNamesFor('id', tOf('id'))({ id: 'may-lanh', name: '' }), ['AC', '冷氣機']);
  assert.deepEqual(itemNamesFor('zh-CN', tOf('zh-CN'))({ id: 'cua', name: '' }), ['房門', '']);
  assert.deepEqual(itemNamesFor('vi', tOf('vi'))({ id: 'rieng-1', name: '<b>Tủ lạnh</b>' }), ['<b>Tủ lạnh</b>', ''], 'Hạng mục riêng là chữ người dùng, không dịch');
});

test('ngắt dòng: không dòng nào rộng quá khung, chuỗi không dấu cách và chữ Trung ngắt theo chữ, không mất chữ nào', () => {
  const measure = (s) => [...s].length * 10;
  for (const text of ['Vết xước dài 10 cm cạnh cửa sổ, sơn tróc một mảng to bằng bàn tay', 'W'.repeat(95), '牆壁有一條十厘米長的刮痕在窗戶旁邊油漆剝落', 'ngắn', `a ${'b'.repeat(40)} c`]) {
    const lines = wrapText(text, 200, measure);
    assert.ok(lines.every((l) => measure(l) <= 200), text);
    assert.equal(lines.join('').replace(/ /g, ''), text.replace(/ /g, ''), text);
  }
  assert.deepEqual(wrapText('', 200, measure), []);
});

test('tờ ảnh xuất ra: mọi chữ nằm trong lề, ảnh không đè nhau, đủ thông tin phòng, lời nói rõ và dòng "Lập bằng"; ghi chú dài nhất không làm vỡ khung', () => {
  const measure = (s, weight, size) => [...s].reduce((sum, ch) => sum + (/\p{Script=Han}|[\u3000-\u303f\uff00-\uffef]/u.test(ch) ? size : size * 0.62), 0);
  let { record } = make({ room: 'Phòng đơn Taipa, tòa Nova, lầu 12 căn B, đường dài thật là dài nhé' });
  for (const [i, key] of ITEMS.entries()) record = shoot(record, key, 'in', 1000 + i, { state: i % 2 ? 'issue' : 'ok', note: i % 3 ? '' : 'W'.repeat(LIMITS.note) });
  record = addItem(record, '謝'.repeat(LIMITS.name), 'rieng-1').record;
  record = shoot(shoot(record, 'rieng-1', 'in', 5), 'cua', 'out', 6, { state: 'issue', note: 'Bản lề lỏng' });
  record = { ...record, outDate: '2027-06-30' };
  const madeAt = Date.UTC(2027, 0, 3, 6, 20);
  for (const lang of Object.keys(DICTS)) {
    for (const mode of ['in', 'out']) {
      const pages = pagesOf(exportItems(record, mode), mode);
      assert.equal(pages.length, mode === 'in' ? 1 : 2, `${lang} ${mode}: số tờ`);
      pages.forEach((items, i) => {
        const sheet = sheetLayout({ record, mode, items, page: i + 1, pages: pages.length, label: labelsFor(lang, tOf(lang)), itemName: itemNamesFor(lang, tOf(lang)), madeAt, measure });
        const where = `${lang} ${mode} tờ ${i + 1}`;
        assert.equal(sheet.width, 1080, where);
        assert.ok(sheet.height > 900 && sheet.height < 7000, `${where}: cao ${sheet.height}`);
        const texts = sheet.ops.filter((o) => o.k === 'text');
        const photos = sheet.ops.filter((o) => o.k === 'photo');
        for (const o of texts) {
          assert.ok(o.x >= SHEET.M && o.x + measure(o.text, o.weight, o.size) <= SHEET.W - SHEET.M + 0.5, `${where}: chữ tràn lề: ${o.text}`);
          assert.ok(o.y >= 0 && o.y + o.size <= sheet.height, `${where}: chữ ra ngoài tờ: ${o.text}`);
          assert.ok(o.size >= 22, `${where}: chữ nhỏ quá: ${o.text}`);
          assert.doesNotMatch(o.text, /bb\.|undefined|\{|\}/, where);
        }
        // Chữ không nằm đè lên ảnh, ảnh không đè ảnh.
        for (const p of photos) {
          assert.ok(p.x >= SHEET.M && p.x + p.w <= SHEET.W - SHEET.M && p.y + p.h < sheet.height, `${where}: ảnh ra ngoài lề`);
          for (const o of texts) assert.ok(!(o.x < p.x + p.w && o.x + 10 > p.x && o.y < p.y + p.h && o.y + o.size > p.y), `${where}: chữ đè ảnh: ${o.text}`);
          for (const q of photos) assert.ok(p === q || p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${where}: ảnh đè ảnh`);
        }
        assert.equal(photos.length, mode === 'in' ? 10 : i === 0 ? 7 : 4, `${where}: số ảnh`);
        const all = texts.map((o) => o.text).join('\n');
        assert.ok(all.includes('03/01/2027') && all.includes('chị Lan') && all.includes('Sari') && all.includes('2.800 MOP'), `${where}: thiếu thông tin phòng`);
        assert.ok(all.includes('並非經公證的合約'), `${where}: thiếu lời nói rõ bằng chữ phồn thể`);
        assert.ok(all.includes('Chợ Việt Macao') && all.includes('03/01/2027 14:20'), `${where}: thiếu dòng Lập bằng và ngày giờ`);
        assert.ok(all.includes('業主') && all.includes('租客') && all.includes('按金'), `${where}: thiếu nhãn phồn thể`);
        if (mode === 'out') assert.ok(all.includes('30/06/2027') && all.includes('退房時') && all.includes('入住時'), where);
        if (mode === 'out' && i === 0) assert.ok(all.includes('與入住時不同') && all.includes('Bản lề lỏng') && all.includes('沒有相片'), where);
        if (pages.length > 1) assert.ok(all.includes(`第 ${i + 1}／${pages.length} 頁`), where);
        if (lang === 'vi') assert.ok(all.replace(/\n/g, ' ').includes('không phải hợp đồng có công chứng'), where);
      });
    }
  }
  assert.ok(PER_PAGE.in === 12 && PER_PAGE.out === 6);
});

test('nối vào ứng dụng: cờ, đường dẫn, lối vào, chữ người dùng không thành HTML, ảnh không lên mạng', () => {
  const config = read('js/core/config.js');
  assert.match(config, /bienBanPhong: true, bienBanChung: false \};/, 'Hai cờ nằm cuối LIVE_READY; mức 2 chưa mở');
  const main = read('js/main.js');
  assert.match(main, /^if \(hasFeature\('bienBanPhong'\)\) route\('\/bien-ban-phong', later\('\.\/pages\/bien-ban\.js', 'bienBanPage'\)\);$/m);
  assert.match(main, /^if \(hasFeature\('bienBanPhong'\)\) route\('\/bien-ban-phong\/:id', later\('\.\/pages\/bien-ban\.js', 'bienBanViewPage'\)\);$/m);
  assert.match(main, /const LIVING = [^\n]*\|bien-ban-phong\)/, 'Thanh dưới đánh dấu Đời sống');
  const functions = read('js/pages/functions.js');
  assert.match(functions, /\['#\/bien-ban-phong', 'm-cam', 'bb\.short', 'g', 'bienBanPhong'\]/, 'Lối vào ở Đời sống, nhóm giấy tờ');
  assert.match(functions, /hasFeature\('bienBanPhong'\) && tile\(\{ href: '#\/bien-ban-phong' \}/, 'Lối vào ở Tất cả chức năng');
  assert.match(read('js/pages/listing.js'), /l\.category === 'tim-tro' && !isWanted\(l\) && hasFeature\('bienBanPhong'\)/, 'Dòng nhỏ ở tin phòng trọ');
  const page = read('js/pages/bien-ban.js');
  assert.doesNotMatch(page, /\braw\(|innerHTML = (?!String\(view\(\)\))|insertAdjacentHTML|strokeText/, 'Chữ người dùng chỉ đi qua html`` và fillText');
  for (const file of ['js/pages/bien-ban.js', 'js/services/bien-ban.js', 'js/core/bien-ban.js']) assert.doesNotMatch(read(file), /\bfetch\(|XMLHttpRequest|services\/(live|demo|api)|core\/api/, `${file}: mức 1 không gọi mạng`);
  assert.doesNotMatch(read('js/services/bien-ban.js'), /localStorage\.|writeStore/, 'Ảnh không nằm trong localStorage');
  assert.match(page, /data-soon/, 'Mức 2 chỉ có một dòng sắp có');
  assert.equal(LIMITS.bytes, 100 * 1024 * 1024);
});
