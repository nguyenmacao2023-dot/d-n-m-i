// Sen trả lời câu hỏi về xe buýt bằng dữ liệu thật: đón ở đâu, bên nào, mấy trạm, xuống đâu. Đối chiếu lại với assets/data/bus.json.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot } from '../tools/sen-10000.mjs';

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T10:00:00+08:00') }); // thứ Ba, 10 giờ sáng ở Macao
boot();
const HERE = { latitude: 22.2066, longitude: 113.5478 }; // gần Cam Lùng
let gps = HERE;
let asks = 0;
let allowed = 'prompt';
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation: { getCurrentPosition: (ok, no) => { asks++; if (gps) ok({ coords: gps }); else no(new Error('denied')); } }, permissions: { query: async () => ({ state: allowed }) } } });
const { dataAnswer, forgetPlace, hear } = await import('../js/services/sen-du-lieu.js');
const { loadSpots } = await import('../js/services/sen-cho-nao.js');
await loadSpots();
const raw = JSON.parse(readFileSync(new URL('../assets/data/bus.json', import.meta.url)));
const code = (i) => raw.stops[i][0].split('/')[0];
const ask = async (q) => dataAnswer(await hear(q));
const text = async (q) => (await ask(q))?.content ?? '(AI)';
beforeEach(() => { forgetPlace(); gps = HERE; asks = 0; allowed = 'prompt'; });

/** Đi thẳng xe `n` từ trạm `a` tới trạm `b` đúng `count` trạm thật không. */
const real = (n, a, b, count) => raw.routes.filter((r) => r.id === n).some((r) => r.dirs.some((d) => d.stops.some((s, i) => code(s) === a && d.stops[i + count] !== undefined && code(d.stops[i + count]) === b)));
const step = (t) => { const on = /Đón xe (\w+) ở trạm .*? \(mã (\w+)\)/.exec(t); const off = /Ngồi (\d+) trạm, xuống ở .*? \(mã (\w+)\)/.exec(t); return on && off && [on[1], on[2], off[2], Number(off[1])]; };

test('đi từ đâu tới đâu: đủ chỗ đón, hướng xe, số trạm, chỗ xuống, và đúng với dữ liệu', async () => {
  for (const q of ['từ cam lùng tới venetian bằng xe gì', 'từ cam lùng đi venetian mấy bến', 'từ quan áp ra bến phà ngoại cảng thì xuống trạm nào', 'từ chợ đỏ tới taipa thì bắt xe bên nào', 'từ cửa khẩu quan áp đi sân bay bắt xe ở đâu', 'từ venetian về quan áp có phải đổi xe không', 'từ hắc sao bản đi venetian mất bao lâu']) {
    forgetPlace();
    const t = await text(q);
    assert.ok(step(t), `${q} → ${t}`);
    assert.ok(real(...step(t)), `${q}: ${step(t)} không có trong dữ liệu`);
    assert.match(t, /hướng về/, q);
  }
});
test('hỏi điều gì thì câu đầu đáp đúng điều đó', async () => {
  for (const [q, want] of [['từ cam lùng đi venetian mấy bến', /^Dạ đi xe \w+ từ .* là \d+ trạm/], ['từ chợ đỏ đi venetian xuống trạm nào', /^Dạ xuống ở trạm .* \(mã \w+\), trạm thứ \d+/], ['từ chợ đỏ đi taipa đứng bên nào đường', /^Dạ đứng bên có trạm .* \(mã \w+\).*hướng về/],
    ['từ cam lùng đi venetian đón xe ở đâu', /^Dạ đón xe \w+ ở trạm .* \(mã \w+\)/], ['từ cam lùng đi venetian có phải đổi xe không', /^Dạ khỏi đổi xe/], ['từ cam lùng đi hắc sa đổi xe ở đâu', /^Dạ (khỏi đổi xe|phải đổi xe một lần, ở trạm)/],
    ['từ cam lùng đi venetian mất bao lâu', /^Dạ .*\d+ trạm.*km/], ['từ cam lùng đi venetian mấy phút một chuyến', /^Dạ giờ này xe \w+ .*\d+ tới \d+ phút/], ['giờ này còn xe từ cam lùng đi venetian không', /^Dạ còn, /]]) { forgetPlace(); assert.match(await text(q), want, q); }
});
test('đứng bên nào: nhắc trạm chiều ngược lại và mẹo nhìn hướng xe', async () => {
  const t = await text('từ chợ đỏ đi bến phà ngoại cảng bắt xe bên nào đường');
  assert.match(t, /tay trái/);
  assert.match(t, /Đừng đứng nhầm trạm .* \(mã \w+\)/);
});
test('trạm gần chỗ đang đứng: lấy định vị trên máy, xếp gần trước, câu trả lời ở lại máy', async () => {
  const a = await ask('gần đây có trạm xe buýt nào');
  assert.equal(asks, 1);
  assert.equal(a.private, true, 'khoảng cách tính từ chỗ người dùng: không gửi đi');
  const far = [...a.content.matchAll(/khoảng (\d+) m/g)].map((m) => Number(m[1]));
  assert.ok(far.length >= 2 && far.every((x, i) => !i || x >= far[i - 1]), a.content);
  assert.match(a.content, /\(mã M\d+\).*xe .*hướng về/);
  assert.ok(a.cards.some((c) => /^#\/xe-buyt\/tram\/M\d+$/.test(c.href)));
  assert.equal((await ask('từ đây tới venetian đi xe gì')).private, true);
  assert.ok(real(...step(await text('từ chỗ mình đi venetian xuống trạm nào'))));
});
test('máy không cho định vị: hỏi đang ở đâu, nói tên chỗ thì chỉ đường luôn', async () => {
  gps = null;
  assert.match(await text('từ chỗ mình tới venetian đi sao'), /chưa lấy được vị trí.*đang ở đâu/i);
  const t = await text('cam lùng');
  assert.ok(step(t) && real(...step(t)), t);
  assert.match(t, /Cam Lùng/);
  assert.match(await text('trạm xe buýt gần nhất ở đâu'), /chưa lấy được vị trí/);
  assert.match(await text('mình đang ở chợ đỏ'), /mã M\d+/);
});
test('chỉ nói nơi tới: hỏi đang ở đâu, không tự bật định vị; đã cho phép sẵn thì dùng luôn', async () => {
  assert.match(await text('đi venetian bằng xe gì'), /đang ở đâu/);
  assert.equal(asks, 0);
  assert.ok(step(await text('mình ở cam lùng')));
  forgetPlace(); allowed = 'granted';
  const a = await ask('đi venetian bằng xe gì');
  assert.ok(step(a.content), a.content); assert.equal(a.private, true);
});
test('hỏi nối chuyến vừa chỉ', async () => {
  await text('từ cam lùng tới venetian bằng xe gì');
  assert.match(await text('vậy xuống ở đâu'), /^Dạ xuống ở trạm/);
  assert.match(await text('mấy bến'), /là \d+ trạm/);
  assert.match(await text('bắt bên nào'), /^Dạ đứng bên có trạm/);
  assert.match(await text('còn xe nào khác không'), /Đón xe \w+/);
  const back = await text('chiều về thì sao');
  assert.match(back, /^Dạ từ .*Venetian.* tới .*Cam Lùng/i);
  assert.match(await text('còn từ quan áp thì sao'), /từ .*Quan Áp/i);
  assert.match(await text('còn tới sân bay thì sao'), /từ .*Quan Áp.* tới .*bay/i);
});
test('chuyện của một tuyến', async () => {
  const n = raw.routes.find((r) => r.id === '26A');
  const t = await text('xe 26a có bao nhiêu trạm');
  for (const d of n.dirs) assert.ok(t.includes(String(d.stops.length)), t);
  assert.match(await text('xe 26a đi qua những trạm nào'), /ghé .*,.*,.*,/);
  assert.match(await text('xe 26a mấy phút một chuyến'), /giờ này xe 26A .*phút/i);
  assert.match(await text('xe n1a còn chạy không'), /không chạy.*00:00/);
  assert.match(await text('xe 25 chạy lúc 4 giờ sáng không'), /04:00.*không chạy/);
  assert.match(await text('xe 26a chiều ngược lại đi đâu'), /26A/);
  assert.match(await text('xe 25 còn mấy phút nữa tới'), /không có vị trí xe thật|không biết xe đang ở đâu/);
  assert.match(await text('bến cuối xe 26a ở đâu'), /26A/);
  assert.match(await text('xe 999 còn chạy không'), /999/);
});
test('trạm kế tiếp', async () => {
  const r = raw.routes.find((x) => x.id === '5'); const d = r.dirs[0];
  const t = await text(`sau trạm ${code(d.stops[3])} xe 5 tới trạm nào`);
  assert.ok(t.includes(`mã ${code(d.stops[4])}`), t);
});
test('một trạm có xe gì; gần một nơi có trạm nào', async () => {
  const i = raw.stops.findIndex((s) => s[0] === 'M8'); const ids = raw.routes.filter((r) => r.dirs.some((d) => d.stops.some((s, k) => s === i && k < d.stops.length - 1))).map((r) => r.id);
  const t = await text('trạm M8 có những xe nào');
  for (const id of ids.slice(0, 6)) assert.match(t, new RegExp(`(^|[ ,])${id}([ ,.]|$)`, 'm'), t);
  assert.match(await text('gần venetian có trạm nào'), /Venetian.*\n.*mã T\d+/s);
  assert.match(await text('gần city of dreams có xe gì'), /mã T\d+/);
});
test('đi bộ và tàu điện', async () => {
  assert.match(await text('đi bộ từ cam lùng tới chợ đỏ bao xa'), /đi bộ .*khoảng .*(m|km).*phút/i);
  assert.match(await text('tàu điện từ ga barra tới sân bay mấy phút'), /25 phút.*12 pataca/s);
  assert.match(await text('đi tàu điện từ ga barra tới venetian xuống ga nào'), /Cotai West/);
});
test('xe không đi thẳng, chỗ không biết: nói thật, không bịa', async () => {
  assert.match(await text('xe 3 đi từ venetian tới sân bay xuống trạm nào'), /xe 3 không đi thẳng/);
  assert.match(await text('từ cam lùng tới xyzabc quán bắt xe ở đâu'), /chưa biết .*xyzabc/i);
});
test('chỗ gần quá thì khuyên đi bộ', async () => { assert.match(await text('từ venetian tới the parisian đi xe gì'), /đi bộ/i); });
test('chuyến cuối, chuyến đầu giữa hai nơi: giờ lấy đúng từ bảng giờ của tuyến', async () => {
  const t = await text('chuyến cuối từ quan áp về venetian mấy giờ');
  const [, n, first, last] = /xe (\w+) chạy trễ nhất.*chuyến đầu (\d\d:\d\d), chuyến cuối (\d\d:\d\d)/.exec(t) ?? assert.fail(t);
  const rows = raw.routes.find((r) => r.id === n).times.filter(([period]) => /一至/.test(period)); // hôm giả định là thứ Ba
  assert.ok(rows.some((r) => r[1] === first) && rows.some((r) => r[2] === last), t); assert.match(t, /rời bến/);
  forgetPlace(); await text('từ cam lùng tới venetian bằng xe gì');
  assert.match(await text('mấy giờ hết xe'), /chuyến cuối.*\d\d:\d\d/);
});
test('vé tàu điện giữa hai ga', async () => { assert.match(await text('vé tàu điện từ barra tới sân bay bao nhiêu tiền'), /^Dạ .*12 pataca/); });
test('gọi đúng tên thì ra đúng chỗ, dù tên có chữ "xe", chữ số hay là tên khu tiếng Bồ', async () => {
  for (const [q, from, to] of [['từ Bãi đỗ xe Pak Kong tới Cục Nhận dạng đi xe gì', /Pak Kong/, /Nhận dạng/], ['từ ZAPE tới Ká Hó mấy bến', /Cam Lùng/, /Khu Nhà Tù/], ['từ Toi San về phố cổ taipa đi xe gì', /Đài Sơn|Toi San/, /Taipa/], ['từ bai do xe pak koong toi mieu a-ma di xe gi', /Pak Kong/, /A-Ma/]]) {
    const t = await text(q); assert.ok(step(t) && real(...step(t)), t); const head = t.split('\n')[0]; assert.match(head, from, q); assert.match(head, to, q);
  }
});
test('gõ sai chữ hỏi vẫn chỉ được', async () => { gps = HERE; assert.match(await text('quanhh đây bắt xe ở đâu'), /mã M\d+/); gps = null; assert.match(await text('lộ trnh xe 9'), /ghé/); });
test('"chạy nha" không phải cháy nhà', async () => {
  for (const q of ['xe 25BS mấy giờ bắt đầu chạy nha', 'xe 25 mấy giờ chạy nha sen', 'xe 3 con chay nha']) assert.doesNotMatch(await text(q), /999/, q);
  for (const q of ['cháy nhà rồi', 'chay nha roi', 'nhà em đang cháy']) assert.match(await text(q), /119|999/, q);
});
test('tên khu ngắn gõ thừa hay thiếu một chữ, Chợ Đỏ không dấu, bãi đỗ xe gõ sai', async () => {
  for (const [q, from, to] of [['từ taiipa tới NAPEE đi xe gì', /Taipa/, /Hoàng Triều|NAPE/], ['tu Cho Do di cottai di xe gi', /Chợ Đỏ/, /Sòng Bài Mới/], ['từ tapa về colone mấy bến', /Taipa/, /Coloane/]]) { const t = await text(q); assert.ok(step(t) && real(...step(t)), `${q}: ${t}`); const head = t.split('\n')[0]; assert.match(head, from, q); assert.match(head, to, q); }
  for (const q of ['từ Bãi đỗ xe đườn Hoa Sen đến Nhà hát Dom Pedro V đi thế nào', 'từ venetian về Bãi đỗ xe Pak Kng đi xe gì']) assert.doesNotMatch(await text(q), /phố Malaca/, q);
});
test('nơi không có trạm trong 550 m thì chỉ trạm xa hơn và nói rõ phải đi bộ bao nhiêu', async () => {
  const t = await text('từ cam lùng tới làng văn hóa A-Ma đi xe gì');
  assert.ok(step(t) && real(...step(t)), t); assert.match(t, /đi bộ khoảng [\d.,]+ k?m[^]*không có trạm xe buýt sát bên/i);
});
test('tuyến ngắn thì kể đủ trạm; xe sắp qua chưa', async () => {
  assert.match(await text('lộ trình xe 701XS'), /Hoành Cầm.*,|,.*Hoành Cầm/);
  assert.match(await text('xe mt5 sap qua chua'), /không (?:xem|biết|có)|theo giờ/i);
});
test('còn chữ thừa dính vào tên chỗ thì đọc lại cho hết chữ gõ sai rồi mới đáp', async () => {
  for (const [q, want] of [['xe 2a từ Đại lộ 1 tháng 5 tới Đại lộ Tai On mấy tạm', /Đại lộ Tai On .*\d+ trạm/], ['từ taipa đi Trạm y tế Fai Chi Kei xuốn trạm nào', /^Dạ xuống ở/], ['từ taipa đi bến phà xống trạm nào', /^Dạ xuống ở/], ['xe 5 cạy từ mấy giờ tới mấy giờ', /\d\d:\d\d/], ['tàu điện từ ga Lotu tới ga Barra mấy phút', /Lotus.*phút/]]) { forgetPlace(); assert.match((await text(q)).split('\n').slice(0, 2).join(' '), want, q); }
});
test('chỉ đầu nào không có trạm ở gần mới phải đi bộ xa', async () => {
  const t = await text('từ Làng văn hóa A-Ma qua Tượng Quan Âm bằng xe nào');
  const off = [...t.matchAll(/^\d\. Đi bộ khoảng ([\d.,]+) (k?m) nữa/gm)][0];
  assert.ok(step(t) && real(...step(t)), t); assert.ok(!off || (off[2] === 'm' && Number(off[1]) <= 560), t);
});

test('đứng ở trạm nào thì chỉ xe ở trạm đó trước; "nhà ở Toi San" là Toi San; "xe đêm" là hỏi ban đêm', async () => {
  assert.match(await text('đứng ở trạm M8 đi taipa bắt xe nào'), /Trạm M8 không có xe đi thẳng/);
  assert.match(await text('đứng ở trạm M16 đi bến phà ngoại cảng bắt xe nào'), /^1\. Đón xe \w+ ở trạm .*\(mã M16\)/m);
  assert.match(await text('đứng ở trạm M109 đi bến phà ngoại cảng bắt xe nào'), /\(mã M109\)|Trạm M109 không có xe đi thẳng/);
  const home = await text('tôi đang ở lisboa làm sao về nhà ở toi san'); assert.ok(step(home) && real(...step(home)), home); assert.match(home, /Đài Sơn|Toi San/);
  const night = await text('xe đêm đi từ taipa về cam lùng'); assert.match(night, /00:30/, night);
  for (const q of ['tìm phòng trọ ở toi san', 'thuê nhà gần trạm xe buýt', 'gần đây có xe nào ra casino không']) assert.doesNotMatch(await text(q), /Đón xe|chưa biết/, q);
});
test('"di Di tich", "toi Toi San": không bỏ mất chữ đầu của tên; nói Venetian là chỗ Venetian, không phải cái trạm', async () => {
  const { hear } = await import('../js/services/sen-du-lieu.js');
  for (const [q, name] of [['di Di tich Thanh Phaolo xuong o dau', /Phaolô/], ['muon toi Toi San phai bat xe ben nao', /Đài Sơn|Toi San/], ['từ cam lùng đi venetian xe gì', /tới The Venetian Macao/]]) { forgetPlace(); assert.match(await text(await hear(q)), name, q); }
});
