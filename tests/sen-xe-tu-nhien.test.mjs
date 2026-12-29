// Câu hỏi đường đi đúng kiểu người thật nói, không theo khuôn của bộ chấm (tools/sen-xe-100000.mjs).
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/sen-10000.mjs';

boot();
const HERE = { latitude: 22.2066, longitude: 113.5478 };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation: { getCurrentPosition: (ok) => ok({ coords: HERE }) }, permissions: { query: async () => ({ state: 'prompt' }) } } });
const { dataAnswer, forgetPlace, hear } = await import('../js/services/sen-du-lieu.js');
const ask = async (q) => { const a = await dataAnswer(await hear(q)); return { text: a?.content ?? '(AI)', cards: a?.cards ?? [], private: Boolean(a?.private) }; };
const head = (t) => t.split('\n').slice(0, 2).join(' ');
beforeEach(() => forgetPlace());

test('từ đâu tới đâu, nói theo kiểu kể chuyện', async () => {
  const wrong = [];
  for (const [q, from, to] of [
    ['làm ở londoner nhà ở khu iao hon đi làm bằng xe gì tiện nhất', 'Già Hòn', 'Londoner'], ['nhà mình ở gần chợ đỏ, chỗ làm ở morpheus, đi sao', 'Chợ Đỏ', 'Morpheus'], ['em ở hắc sao bản làm ở galaxy đi xe gì', 'Hắc Sao Bản', 'Galaxy'], ['trọ ở toi san đi làm ở wynn palace bắt xe nào', 'Đài Sơn', 'Wynn Palace'],
    ['mới xuống sân bay macao muốn về cam lùng', 'Sân bay', 'Cam Lùng'], ['đang ở khách sạn lisboa giờ muốn ra cửa khẩu gongbei', 'Lisboa', 'Quan Áp'], ['cục di trú pac on đi xe gì từ cam lùng', 'Cam Lùng', 'Xuất nhập cảnh'], ['từ mgm qua wynn palace', 'MGM', 'Wynn Palace'], ['từ trường đại học macao ra taipa', 'Đại học Macao', 'Taipa'],
    ['từ hengqin về macao đi xe gì', 'Hoành Cầm', 'án đảo Macao'], ['ở studio city về đảo macao xe khuya', 'Studio City', 'án đảo Macao'], ['đi từ macau qua taipa có mấy xe', 'án đảo Macao', 'Taipa'], ['từ sòng wynn về hắc sao bản đi xe gì', 'Wynn', 'Hắc Sao Bản'], ['từ cam lùng đi xem gấu trúc bắt xe nào', 'Cam Lùng', 'gấu trúc'],
  ]) { forgetPlace(); const t = (await ask(q)).text; if (!/Đón xe \w+ ở trạm/.test(t) || !t.split('\n')[0].concat(' ', t.split('\n')[1]).includes(from) || !head(t).includes(to)) wrong.push(`${q} → ${head(t).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('chỉ nói nơi tới: chùa A Ma, Senado, nhà thờ đổ, bến phà', async () => {
  const wrong = [];
  for (const [q, to] of [['đi chùa a ma bằng xe bus nào', 'Miếu A-Ma'], ['sen ơi chỉ đường ra bến phà taipa với', 'Bến phà Taipa'], ['ra senado đi xe số mấy', 'Senado'], ['đi nhà thờ đổ bắt xe nào', 'Phaolô'], ['đi làm thẻ ở cục di trú thì đi xe gì', 'Xuất nhập cảnh'], ['đi cod xe gì', 'City of Dreams']]) { forgetPlace(); const t = (await ask(q)).text; if (!/các tuyến dừng gần|Đón xe/.test(t) || !t.includes(to)) wrong.push(`${q} → ${head(t).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  assert.match((await ask('từ senado đi bộ tới lisboa bao xa')).text, /Senado.*Lisboa.*khoảng/);
  assert.match((await ask('đường nào đi bộ từ nhà thờ đổ ra senado')).text, /Phaolô.*Senado.*khoảng/);
  assert.match((await ask('xe 26A có đi qua chùa a ma không')).text, /Miếu A-Ma|A-Ma/);
});
test('trạm gần đây, rồi "bến đấy đi đến kiểu gì", "bến đó có xe gì"', async () => {
  const near = await ask('gần chỗ hiện tại có chỗ nào bên nào có thể bắt xe được');
  const id = /1\. .*\(mã (\w+)\)/.exec(near.text)[1];
  for (const q of ['bến đấy đi đến kiểu gì', 'đi ra trạm đó sao', 'trạm đầu tiên đi hướng nào']) { const way = await ask(q); assert.match(way.text, new RegExp(`đi bộ .*mã ${id}.*khoảng \\d+ m`), q); assert.ok(way.private, 'Tính từ chỗ đang đứng thì không gửi cho AI'); assert.ok(way.cards.some((c) => c.href.includes(id))); }
  const second = /2\. .*\(mã (\w+)\)/.exec(near.text)[1];
  assert.match((await ask('trạm thứ hai thì đi sao')).text, new RegExp(`mã ${second}`));
  assert.match((await ask('bến đó có xe gì')).text, new RegExp(`mã ${id}.*có xe`));
});
test('đi nhầm hướng, xuống nhầm trạm: chỉ cách quay lại, rồi nói "từ đây" là chỉ tiếp', async () => {
  assert.match((await ask('đi nhầm hướng rồi giờ làm sao quay lại')).text, /bên kia đường/);
  forgetPlace(); await ask('từ cam lùng tới venetian đi xe gì');
  assert.match((await ask('lỡ xuống nhầm trạm rồi sao')).text, /Venetian/);
  assert.match((await ask('từ đây')).text, /Đón xe \w+ ở trạm[^]*|đi bộ/);
});
test('đang ngồi trên xe; tàu điện có tới không', async () => {
  const on = await ask('mình đang trên xe 25 tới venetian thì còn mấy trạm'); assert.match(on.text, /xe 25.*\d+ trạm/); assert.ok(on.private);
  forgetPlace();
  assert.match((await ask('tàu điện có tới cotai không')).text, /Ga Cotai|Cotai West|ga /);
});
test('không giành chuyện khác', async () => {
  for (const q of ['đại sứ quán việt nam ở đâu', 'mới tới macao cần làm giấy tờ gì', 'làm ở casino lương bao nhiêu', 'nhà ở khu cam lùng giá thuê sao', 'chỉ em cách làm thẻ xanh', 'chị cho em hỏi tiền tăng ca', 'mới qua macao muốn tìm việc', 'đi nhầm xe có bị phạt không', 'vừa ra viện muốn xin nghỉ bệnh']) { forgetPlace(); const t = (await ask(q)).text; assert.doesNotMatch(t, /Đón xe|các tuyến dừng gần|chưa biết|bên kia đường/, `${q} → ${t}`); }
});
test('cách nói quen miệng khác', async () => {
  assert.match((await ask('quá trạm mất rồi làm sao')).text, /đi bộ ngược lại/);
  const wrong = [];
  for (const [q, to] of [['đường đến nhà thờ đổ đi sao', 'Phaolô'], ['muốn đi taipa mà không biết bắt xe chỗ nào', 'Taipa'], ['đi xe buýt tới tháp macao', 'Tháp Macao'], ['xe nào chạy thẳng từ gongbei tới wynn palace', 'Wynn Palace'], ['từ khách sạn grand lisboa tới city of dreams', 'City of Dreams']]) { forgetPlace(); const t = (await ask(q)).text; if (!/các tuyến dừng gần|Đón xe/.test(t) || !t.includes(to)) wrong.push(`${q} → ${head(t).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace();
  assert.match((await ask('xe 21A dừng ở đâu gần đây')).text, /Trạm gần nhất của xe đó là[^]*mã \w+/);
  for (const q of ['hôm nay đi xe buýt ra chợ gặp bạn', 'đi xe buýt tới trễ bị sếp la', 'mất thẻ trên xe buýt rồi sao', 'mấy giờ xe buýt vắng khách', 'hôm qua em đi nhầm xe trễ làm luôn']) { forgetPlace(); assert.doesNotMatch((await ask(q)).text, /Đón xe|các tuyến dừng gần|chưa biết|bên kia đường/, q); }
});
test('hỏi xe lúc khuya mà chỉ nói nơi tới: chỉ kể xe chạy giờ đó', async () => {
  const late = (await ask('4 giờ sáng ra sân bay đi xe gì')).text; assert.match(late, /N2/); assert.doesNotMatch(late.split('\n')[0], /\b(?:26|51A|AP1|MT4)\b/);
  forgetPlace();
  assert.match((await ask('3 giờ sáng ra bãi biển hac sa đi xe gì')).text, /03:00 không có xe nào/);
});
test('tàu điện có những ga nào, mấy tuyến, ga đó ở đâu', async () => {
  for (const q of ['tàu điện có những ga nào', 'tàu điện có mấy ga', 'tàu điện có mấy tuyến', 'tàu điện chạy từ đâu tới đâu', 'tàu điện chạy những đâu', 'ga cuối tàu điện ở đâu']) { forgetPlace(); assert.match((await ask(q)).text, /15 ga[^]*Barra[^]*Hengqin[^]*Seac Pai Van/, q); }
  forgetPlace(); assert.match((await ask('vé tàu điện bao nhiêu tiền')).text, /6, 8, 10/);
  forgetPlace(); assert.match((await ask('từ ga barra đi quan áp sao')).text, /Quan Áp/);
  forgetPlace(); assert.match((await ask('ga ocean đi ra sao')).text, /ga Ocean/);
  forgetPlace(); assert.match((await ask('tháp macao đi kiểu gì')).text, /các tuyến dừng gần Tháp Macao/);
});
test('khuya không có xe đi thẳng mà có cách đổi xe thì chỉ cách đổi, đừng nói hết xe', async () => {
  const t = (await ask('4h sáng ra sân bay bằng xe gì từ iao hon')).text;
  assert.match(t, /đi xe N2 nè/); assert.doesNotMatch(t, /không chạy/);
  forgetPlace();
  const two = (await ask('3 giờ sáng từ bến phà ngoại cảng về làng coloane đi xe gì')).text;
  assert.match(two, /đi xe N\w+ rồi đổi sang xe N\w+/); assert.doesNotMatch(two, /không chạy/);
  forgetPlace();
  assert.match((await ask('tan ca ở galaxy 2 giờ sáng còn xe về hắc sao bản không')).text, /^Dạ có, lúc 02:00 vẫn có xe N/);
});
/* Một đoạn nói chuyện: [câu, phải có trong câu trả lời]. */
const talk = async (lines) => { forgetPlace(); const wrong = []; for (const [q, want] of lines) { const { text } = await ask(q); if (!want.test(text)) wrong.push(`${q} → ${text.slice(0, 180)}`); } assert.deepEqual(wrong, []); };
test('nói "muốn đi venetian" rồi mới nói mình ở đâu', () => talk([['mình muốn đi venetian', /Venetian[^]*Bạn đang ở đâu/], ['mình ở cam lùng', /từ Khu Cam Lùng tới The Venetian Macao[^]*Đón xe/], ['còn xe nào khác không', /Đón xe/], ['đón bên nào đường', /đứng bên có trạm/], ['trạm đó đi kiểu gì', /từ Khu Cam Lùng đi bộ tới trạm .*mã \w+/], ['mấy giờ hết xe', /chuyến cuối \d/]]));
test('đi bộ ra trạm bao xa, chiều về, lỡ trạm, rồi nói đang ở M8', () => talk([['từ toi san qua cotai đi xe gì', /Đón xe/], ['đi bộ ra trạm bao xa', /đi bộ tới trạm .* khoảng \d+ m/], ['thế về lại thì sao', /từ Khu Sòng Bài Mới tới Đài Sơn/], ['lỡ quá trạm thì sao', /tới Đài Sơn cho/], ['đang ở M8', /từ .*mã M8.* tới Đài Sơn/]]));
test('đang nói về một số xe', () => talk([['xe 33 đi đâu', /xe 33/], ['có qua taipa không', /33 có dừng gần|33.*Taipa/], ['mấy phút một chuyến', /xe 33/], ['mấy giờ hết', /33/], ['trạm gần đây nhất ở đâu', /gần chỗ bạn đang đứng/], ['bến đấy tên gì', /^Dạ trạm .* có mấy xe này/]]));
test('"chỗ mình có xe về … không", rồi hỏi tiếp', () => talk([['chỗ mình có xe về hắc sao bản không', /chỗ bạn đang đứng tới Hắc Sao Bản/], ['đi bộ thì bao xa', /đi bộ từ chỗ bạn đang đứng/], ['mất bao lâu', /đường xe chạy khoảng/]]));
test('đổi sang tàu điện, hỏi giá, hỏi giờ khuya', () => talk([['đi sân bay xe gì', /Sân bay/], ['từ đây', /Đón xe/], ['còn tàu điện thì sao', /không tiện đi tàu điện/], ['giá vé bao nhiêu', /6 MOP/], ['lúc 4 giờ sáng có xe không', /04:00/], ['đổi qua đi wynn palace thì sao', /tới Wynn Palace/]]));
test('hai tên đứng cạnh nhau, tên gọi tắt, giờ tối nay', async () => {
  const wrong = [];
  for (const [q, from, to] of [['cam lùng hắc sao bản xe gì', 'Cam Lùng', 'Hắc Sao Bản'], ['cam lùng - venetian', 'Cam Lùng', 'Venetian'], ['cam lùng taipa đi sao', 'Cam Lùng', 'Taipa'], ['đi từ khu tòa án tới venetian', 'Tòa án', 'Venetian'], ['từ hắc sao bản ra bến phà đi hồng kông xe số mấy', 'Hắc Sao Bản', 'Bến phà Ngoại Cảng'], ['từ taipa bắt xe gì tới bệnh viện đảo', 'Taipa', 'Hiệp Hòa']]) { forgetPlace(); const t = (await ask(q)).text; if (!/Đón xe/.test(t) || !head(t).includes(from) || !head(t).includes(to)) wrong.push(`${q} → ${head(t).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace(); assert.match((await ask('tối nay 11h30 còn xe từ cotai về fai chi kei không')).text, /23:30/);
  forgetPlace(); assert.match((await ask('xe buýt có xuống tới bãi biển hac sa không')).text, /các tuyến dừng gần Bãi biển Hac Sa/);
  forgetPlace(); assert.doesNotMatch((await ask('xe 25 sao lâu tới quá')).text, /chưa biết/);
  forgetPlace(); assert.match((await ask('chợ đỏ fai chi kei có xe gì')).text, /trạm gần/);
});
test('ngày lễ, Chủ nhật xe buýt có chạy không', async () => {
  for (const q of ['ngày lễ xe buýt có chạy không', 'tết xe buýt có chạy không', 'chủ nhật xe buýt có chạy không', 'xe buýt chủ nhật có chạy không']) { forgetPlace(); assert.match((await ask(q)).text, /^Dạ có[^]*(?:Nghỉ hẳn|nghỉ cả ngày).*\d/, q); }
});
test('đang nói chuyện đường đi mà hỏi về một nơi khác thì không tưởng là đang đứng ở đó', async () => {
  forgetPlace(); await ask('mình muốn đi cotai');
  assert.doesNotMatch((await ask('nha tho thanh lorenso co dang di khong')).text, /Đón xe/);
  forgetPlace(); assert.doesNotMatch((await ask('Cảnh sát An ninh Công cộng ở đâu')).text, /[Đđ]ón xe/);
});
