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
test('có chữ xe, trạm, tàu nhưng hỏi giá vé, luật, giờ mở cửa: không chỉ đường', async () => {
  const wrong = [];
  const ROAD = /Đón xe|các tuyến dừng gần|trạm gần .* nhất|ga tàu điện gần|chưa biết "/;
  for (const [q, want] of [
    ['thứ bảy Trạm y tế Tap Seac có mở cửa không'], ['luật về bão số 8'], ['treo bão số 10 có phải đi làm không'], ['xe nay co di cua khau quan ap khong? tieng quang noi sao'], ['quan an o hac sa – truc loan'],
    ['lên xe buýt trả mấy đồng ta', /6 MOP/], ['em mới qua macao, cho em hỏi lên xe buýt đưa tờ 20 có được thối không nhỉ', /thối/], ['em mới qua macao, cho em hỏi đi hai chuyến xe buýt có được miễn phí chuyến sau không', /45 phút/],
    ['em mới qua macao, cho em hỏi tàu điện mấy giờ mở ta', /6:30/], ['tư vấn giúp em vé tàu điện mấy đồng vậy ạ em cảm ơn nhiều', /6, 8, 10/], ['11 giờ đêm còn tàu điện hong', /23:15/], ['đi tàu điện từ bên này qua taipa mấy đồng', /6, 8, 10/],
    ['chạy xe trượt điện đi làm có bị phạt không'], ['cho nguoi bang xe dap co bi phat khong'], ['đụng chạm người khác trên xe bị tội gì'], ['đèn đỏ mà đi bộ qua có bị phạt không'], ['mua xe đạp điện đi làm ở đây có được không'],
    ['em mới qua macao, cho em hỏi có người bịa chuyện nói xấu em trên mạng'], ['khuya còn xe qua cầu hồng kông không', /24 giờ/],
  ]) for (const before of ['', 'từ cam lùng tới venetian đi xe gì']) { forgetPlace(); if (before) await ask(before); const { text } = await ask(q); if (ROAD.test(text) || (want && !want.test(text))) wrong.push(`${before && '(nối) '}${q} → ${text.slice(0, 120)}`); }
  assert.deepEqual(wrong, []);
});
test('câu rào trước đón sau không làm Sen hiểu nhầm chỗ', async () => {
  const wrong = [];
  for (const [q, from, to] of [['em mới qua macao, cho em hỏi từ cam lùng tới venetian đi xe gì', 'Cam Lùng', 'Venetian'], ['tư vấn giúp em đi từ hắc sao bản ra sân bay ạ em đang lo quá', 'Hắc Sao Bản', 'Sân bay'], ['mọi người cho em hỏi từ taipa về fai chi kei xe số mấy vậy ạ em cảm ơn nhiều', 'Taipa', 'Fan Chi Kei'], ['làm tạp vụ ở parisian ở trọ gần chợ đỏ đi xe nào về cho nhanh', 'Parisian', 'Chợ Đỏ'], ['con em học trường pui ching đi xe nào từ hắc sao bản', 'Hắc Sao Bản', 'Pui Ching'], ['từ quan áp đi nướng bbq ở hac sa xe nào', 'Quan Áp', 'Sa']]) { forgetPlace(); const { text } = await ask(q); if (!/Đón xe/.test(text) || !head(text).includes(from) || !head(text).includes(to)) wrong.push(`${q} → ${head(text).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('muốn bắt một xe thì ra trạm nào; chỉ nói "muốn ra sân bay"; "xe đi sai van"', async () => {
  const wrong = [];
  for (const [q, want] of [['muốn bắt xe 26A thì ra trạm nào', /trạm có xe 26A gần chỗ bạn đang đứng/], ['đón xe 25 ở trạm nào', /trạm có xe 25 gần chỗ bạn đang đứng/], ['từ chỗ mình ra trạm 25 gần nhất đi sao', /xe 25/], ['trạm nào gần nhất đi được sang cotai', /Đón xe \w+ ở trạm/],
    ['sen ơi em muốn ra sân bay', /Sân bay[^]*Bạn đang ở đâu/], ['sen chỉ em ra sân bay đi', /Sân bay[^]*Bạn đang ở đâu/], ['xe đi sai van', /các tuyến dừng gần/]]) { forgetPlace(); const { text } = await ask(q); if (!want.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace(); assert.doesNotMatch((await ask('xe nào chạy qua cầu macau')).text, /Cửa khẩu/);
});
test('cách biết đứng đúng bên đường', async () => {
  for (const q of ['làm sao biết đứng đúng bên', 'sao biết xe chạy hướng nào', 'trạm nào cũng có mã hả', 'mã trạm xem ở đâu']) { forgetPlace(); assert.match((await ask(q)).text, /mã/, q); }
  forgetPlace(); assert.match((await ask('từ cam lùng về hắc sao bản đứng bên nào')).text, /Đón xe/);
});
test('có câu soạn sẵn dính một hai chữ vẫn chỉ đường khi hỏi mấy trạm, bên nào', async () => {
  forgetPlace(); assert.match((await ask('đi Bệnh viện Hiệp Hòa Macao mấy bến')).text, /các tuyến dừng gần|Đón xe/);
  forgetPlace(); assert.match((await ask('từ chỗ mình qua Đường Lisboa bao nhiêu trạm')).text, /trạm/); 
  forgetPlace(); assert.match((await ask('từ đây tới Trại giá dưỡng thiếu niên đi bộ bao xa')).text, /đi bộ từ|km|Đón xe/); // chữ "giá" trong tên chỗ không phải hỏi tiền
  forgetPlace(); assert.match((await ask('từ quan áp đi cầu hồng kông đón xe ở bến nào')).text, /[Đđ]ón xe/);
});
test('tên khu dễ lẫn: Hac Sa Wan, sân bay, Khu A mới, Hồng Cai Sỉ, Ruins', async () => {
  const wrong = [];
  for (const [q, from, to] of [['ở patane đi sân bay mấy xe', 'Xaly Thấu', 'Sân bay'], ['từ khách sạn emperor về hac sa wan', 'Emperor', 'Hắc Sao Bản'], ['hac sa wan đi hac sa beach xe gì', 'Hắc Sao Bản', 'Hac Sa'], ['từ khu a mới đi quan áp xe gì', 'Khu A mới', 'Quan Áp'], ['chợ hồng cai sỉ đi new yaohan', 'Chợ Đỏ', 'New Yaohan'], ['xuống trạm M172 rồi đi tiếp sang taipa xe gì', 'M172', 'Taipa'], ['từ ruins đi venetian xe gì', 'Phaolô', 'Venetian']]) { forgetPlace(); const { text } = await ask(q); if (!/Đón xe/.test(text) || !head(text).includes(from) || !head(text).includes(to)) wrong.push(`${q} → ${head(text).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace(); assert.match((await ask('đi bãi biển hac sa xe gì')).text, /Bãi biển Hac Sa|Hắc Sa – Trúc Loan|Hac Sa Beach/);
});
test('cách đi xe buýt, xe chữ X, xe đêm, lỡ chuyến cuối', async () => {
  for (const [q, want] of [['lần đầu đi xe buýt cần biết gì', /vẫy tay/], ['đi xe buýt ở macao như thế nào', /vẫy tay/], ['lần đầu đi xe buýt ở bên này', /vẫy tay/], ['chỉ tôi cách đi xe buýt với', /vẫy tay/], ['lên xe cửa trước hay cửa sau', /cửa/], ['xe có chữ X là sao', /nhanh/], ['xe 3X khác xe 3 chỗ nào', /nhanh/], ['có xe buýt nào chạy 24 giờ không', /N1A/], ['xe khuya N1A chạy từ đâu tới đâu', /N1A/], ['em bị lỡ chuyến cuối rồi giờ về cam lùng kiểu gì', /tới Khu Cam Lùng/]]) { forgetPlace(); assert.match((await ask(q)).text, want, q); }
  forgetPlace(); assert.doesNotMatch((await ask('từ sân bay ra taipa ferry đi bộ được không')).text, /\d\d trạm thôi/);
  forgetPlace(); assert.doesNotMatch((await ask('quán ăn việt gần trạm M105')).text, /có mấy xe này/);
  forgetPlace(); assert.doesNotMatch((await ask('lần đầu tới macao nên đi đâu')).text, /Lan ở/);
  forgetPlace(); assert.match((await ask('khách sạn morpheus ở đâu')).text + (await ask('morpheus ở đâu')).text, /Morpheus/);
});
test('nhờ dịch câu có chữ xe, chữ lạc đường: đáp câu tiếng Quảng, không chỉ đường', async () => {
  for (const [q, want] of [['tiếng quảng "xe này có đi cửa khẩu quan áp không?" nói thế nào', /呢架車/], ['dạy mình câu tôi bị lạc đường bằng tiếng quảng', /我蕩失路/], ['nói tôi bị lạc đường với người bản xứ sao', /我蕩失路/]]) { forgetPlace(); assert.match((await ask(q)).text, want, q); }
  forgetPlace(); assert.match((await ask('tim ga lrt o cho gia hon')).text, /ga tàu điện gần Chợ Già Hòn/);
});
test('nơi nổi tiếng gọi tên ngắn hay tên cũ', async () => {
  const wrong = [];
  for (const [name, want] of [['four seasons', 'Four Seasons'], ['sands cotai central', 'Londoner'], ['grand lapa', 'Grand Lapa'], ['trường macau polytechnic', 'Bách khoa'], ['sofitel', 'Sofitel'], ['vườn hoa lou lim ieoc', 'Vườn Lou Lim Ieoc'], ['chợ tam trản đăng', 'Ba Ngọn Đèn'], ['jw marriott', 'JW Marriott'], ['waldo', 'Waldo'], ['pháo đài guia', 'Guia'], ['sở lao động', 'Cục Lao động'], ['cục xã hội', 'Công tác xã hội'], ['taipa village', 'Taipa'], ['fisherman wharf', 'Ngư Phủ'], ['nhà thi đấu đông á', 'Đông Á']])
    for (const q of [`từ hắc sao bản đi ${name} xe gì`, `${name} về quan áp đi xe số mấy`]) { forgetPlace(); const { text } = await ask(q); if (!/Đón xe|đi bộ từ/.test(text) || !head(text).includes(want)) wrong.push(`${q} → ${head(text).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('đi làm giấy tờ: nói việc chứ không nói chỗ', async () => {
  const wrong = [];
  for (const [q, want] of [['đi lấy thẻ xanh xe gì', /Xuất nhập cảnh/], ['làm vân tay đi xe số mấy', /Xuất nhập cảnh/], ['từ hắc sao bản đi gia hạn thẻ xanh bằng xe nào', /Hắc Sao Bản tới Tòa nhà Xuất nhập cảnh/]]) { forgetPlace(); const { text } = await ask(q); if (!want.test(text) || !/xe/.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace(); assert.doesNotMatch((await ask('gia hạn thẻ xanh cần giấy tờ gì')).text, /các tuyến dừng/);
});
test('"bên này đường" là chỗ đang đứng', async () => {
  for (const q of ['bên này đường có xe về quan áp không', 'muốn về taipa thì đứng bên này hay bên kia']) { forgetPlace(); assert.match((await ask(q)).text, /chỗ bạn đang đứng|Đón xe/, q); }
});
test('gõ lệch, nói vấp ngay giữa tên chỗ', async () => {
  const wrong = [];
  for (const [q, from, to] of [['từ Xaly Thuấ ra Hoàng Triều đi xe số mấy', 'Xaly Thấu', 'Hoàng Triều'], ['từ Bến Ngư Phủ ra Cửa khuẩ đi xe số mấy', 'Ngư Phủ', 'Quan Áp'], ['từ Chinh cái Châu tới Miếu Đàm Công đi xe gì', 'Chinh Châu', 'Đàm Công'], ['từ sân cái chẩn tâng qua nhà gấu trúc lớn bằng xe nào', 'Sân Chẩn Tâng', 'gấu trúc'], ['từ miếu ờ na tra ra bảo tàng grand prix macao đi xe số mấy', 'Na Tra', 'Grand Prix'], ['MongHá tới Công viên Seac Pai Van đi xe gì', 'Bạc Cai', 'Seac Pai Van']]) { forgetPlace(); const { text } = await ask(q); if (!/Đón xe/.test(text) || !head(text).includes(from) || !head(text).includes(to)) wrong.push(`${q} → ${head(text).slice(0, 160)}`); }
  for (const q of ['đờng ra khu cam lùng', 'đờng tới cho do', 'mieu na tra co dang di kong', 'trạm y tế tap sac làm gì']) { forgetPlace(); const { text } = await ask(q); if (/Đón xe|Lao động|ga tàu điện gần/.test(text)) wrong.push(`${q} → ${head(text).slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('để quên đồ, khiếu nại, xe đưa đón của sòng: có câu soạn sẵn', async () => {
  const wrong = [];
  for (const q of ['mất đồ trên xe buýt 25', 'để quên điện thoại trên xe buýt', 'em bỏ quên túi trên xe 25 giờ sao', 'rớt ví trên xe bus', 'tài xế xe buýt chửi mình thì báo ở đâu', 'xe buýt không dừng cho mình lên thì khiếu nại ở đâu']) { forgetPlace(); const { text } = await ask(q); if (!/8866 6363/.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  for (const q of ['đi xe free của casino được không', 'xe miễn phí của casino đón ở đâu', 'xe của sòng venetian đón ở đâu', 'xe đưa đón của khách sạn galaxy', 'shuttle bus casino đón chỗ nào']) { forgetPlace(); const { text } = await ask(q); if (!/xe đưa đón/i.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  // Bẫy: không giành câu khác.
  for (const q of ['mất hộ chiếu thì làm sao', 'mất thẻ macau pass', 'từ casino lisboa về quan áp đi xe gì', 'xe 25 đi ngang sòng nào', 'nhặt được điện thoại', 'được cầm bao nhiêu gói thuốc qua cửa khẩu ở đây']) { forgetPlace(); const { text } = await ask(q); if (/8866 6363|xe đưa đón của/i.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('chủ nhật, ngày lễ một tuyến có chạy không', async () => {
  const wrong = [];
  for (const q of ['thứ bảy xe MT2 có chạy không', 'xe 59 chủ nhật chạy không', 'chủ nhật xe 25 có chạy không', 'ngày lễ xe 26A có chạy không', 'xe 3 cuối tuần có chạy không']) { forgetPlace(); const { text } = await ask(q); if (!/chuyến đầu|không chạy|vẫn chạy|có chạy|từ \d/i.test(text)) wrong.push(`${q} → ${text.slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('ghé một chỗ rồi đi tiếp; vừa xuống máy bay; "vô" là vào; ngoài xe 25 còn xe nào', async () => {
  const wrong = [];
  const want = async (q, ...res) => { forgetPlace(); const { text } = await ask(q); for (const re of res) if (!re.test(text)) wrong.push(`${q} [${re}] → ${text.slice(0, 200)}`); return text; };
  await want('đi chợ đỏ mua cá rồi về cotai xe nào', /từ Chợ Đỏ .*tới Khu Sòng Bài Mới/);
  await want('em vừa xuống máy bay xong muốn về khu iao hon', /từ Sân bay Quốc tế Macao tới/);
  await want('sáng mai 5h ra sân bay từ hắc sao bản có xe không', /Hắc Sao Bản/, /Sân bay/);
  await want('xe nào vô bệnh viện công', /Januário|Nhân Bá Tước/);
  await want('từ hắc sao bản vô bệnh viện công xe gì', /Đón xe/);
  const other = await want('ngoài xe 25 còn xe nào từ quan áp đi venetian', /Đón xe/);
  if (/Đón xe 25 /.test(other)) wrong.push(`vẫn chỉ xe 25 → ${other.slice(0, 200)}`);
  assert.deepEqual(wrong, []);
});
test('"khu", "phía", "vùng" đứng trước tên chỗ', async () => {
  const wrong = [];
  for (const name of ['cotai', 'taipa', 'coloane', 'wynn', 'senado', 'zape', 'nam van', 'iao hon', 'toi san', 'fai chi kei'])
    for (const word of ['khu', 'khu vực', 'phía', 'bên']) { forgetPlace(); const { text } = await ask(`từ hắc sao bản đi ${word} ${name} xe gì`); if (!/Đón xe|đi bộ từ/.test(text)) wrong.push(`${word} ${name} → ${text.slice(0, 130)}`); }
  assert.deepEqual(wrong, []);
});
test('ngày khác: nói đúng giờ của hôm đó', async () => {
  const wrong = [];
  for (const [q, re] of [['chủ nhật xe 25 có chạy không', /chủ nhật\) xe 25 chạy từ/], ['xe 25 chủ nhật chạy mấy giờ', /chủ nhật\) xe 25 chạy từ/], ['chủ nhật đi từ quan áp tới venetian xe gì', /chủ nhật\) xe \w+ chạy từ/], ['ngày mai từ cam lùng đi quan áp xe nào', /ngày mai\) xe \w+ chạy từ/], ['chủ nhật 4h sáng xe 25 có chạy không', /04:00 chủ nhật xe 25 không chạy/], ['sáng mai 5h ra sân bay từ hắc sao bản có xe không', /05:00 ngày mai/]]) { forgetPlace(); const { text } = await ask(q); if (!re.test(text)) wrong.push(`${q} → ${text.slice(0, 200)}`); }
  forgetPlace(); assert.doesNotMatch((await ask('trạm thứ hai của xe 25 là trạm nào')).text, /thứ hai\)/);
  assert.deepEqual(wrong, []);
});
test('"khu đó", "bên kia" không phải tên một nơi', async () => {
  for (const q of ['từ khu đó về quan áp xe gì', 'từ cam lùng qua khu đó xe nào', 'từ hắc sao bản đi khu do xe gi']) { forgetPlace(); assert.doesNotMatch((await ask(q)).text, /đô thị mới|Đón xe/, q); }
});
test('ga gần nhất, đi lễ, qua đảo, đất liền, ca sáng', async () => {
  const wrong = [];
  for (const [q, re, not] of [
    ['từ cam lùng ra ga tàu điện gần nhất', /ga tàu điện gần Khu Cam Lùng nhất/], ['ga tàu điện nào gần venetian', /ga tàu điện gần The Venetian Macao nhất/],
    ['sáng chủ nhật đi lễ nhà thờ sao lourenco từ toi san xe gì', /Đài Sơn tới/], ['từ đất liền macau qua taipa đi xe gì', /Đón xe/], ['qua đảo xe nào', /Taipa|đảo/, /chỗ bạn đang đứng/],
    ['đi casino wynn cotai từ chợ đỏ', /Chợ Đỏ .*tới Wynn Palace/], ['mai em đi làm ca sáng 6h ở mgm cotai từ hắc sao bản xe nào', /Hắc Sao Bản tới MGM Cotai/]]) { forgetPlace(); const { text } = await ask(q); if (!re.test(text) || not?.test(text)) wrong.push(`${q} → ${text.slice(0, 180)}`); }
  assert.deepEqual(wrong, []);
});
test('nhà thờ, chùa gọi theo tên bà con hay nói', async () => {
  const wrong = [];
  for (const [name, want] of [['nhà thờ lớn', 'Cathedral'], ['nhà thờ chính tòa', 'Cathedral'], ['nhà thờ thánh dominic', 'Đa Minh'], ['nhà thờ fatima', 'Fátima'], ['nhà thờ thánh antôn', 'Anthony'], ['nhà thờ penha', 'Penha'], ['nhà thờ carmo', 'Camêlô'], ['nhà thờ sao lourenco', 'Lôrensô'], ['chùa na tra', 'Na Tra']]) { forgetPlace(); const { text } = await ask(`${name} đi về quan áp xe gì`); if (!/Đón xe|đi bộ từ/.test(text) || !head(text).includes(want)) wrong.push(`${name} → ${head(text).slice(0, 130)}`); }
  assert.deepEqual(wrong, []);
});
test('trạm này tên tiếng Trung là gì; ứng dụng xem xe tới chưa', async () => {
  forgetPlace(); assert.match((await ask('trạm M1 tên tiếng trung là gì')).text, /M1\).*關閘總站/);
  forgetPlace(); assert.match((await ask('trạm gần venetian ghi tiếng trung là gì')).text, /\p{Script=Han}/u);
  forgetPlace(); const here = await ask('trạm này tên tiếng trung là gì'); assert.match(here.text, /\p{Script=Han}/u); assert.ok(here.private);
  for (const q of ['có app nào coi xe buýt tới chưa', 'làm sao biết xe tới trạm chưa', 'có ứng dụng nào xem xe buýt đang ở đâu không']) { forgetPlace(); assert.match((await ask(q)).text, /巴士報站/, q); }
  forgetPlace(); assert.doesNotMatch((await ask('cảm ơn tiếng quảng là gì')).text, /mã [MTC]\d/);
});
test('hỏi quanh chỗ đang đứng: trạm này, bên kia đường, gần nhất', async () => {
  const wrong = [];
  for (const [q, re] of [['từ đây ra trạm xe gần nhất đi mấy phút', /trạm gần chỗ bạn đang đứng/], ['bên kia đường có trạm không', /trạm gần chỗ bạn đang đứng/], ['trạm này xe nào đi sân bay', /từ chỗ bạn đang đứng tới Sân bay/],
    ['ở trạm amaral đi xe nào ra sân bay', /Amaral.* tới Sân bay/], ['xe nào chạy suốt đêm từ quan áp về taipa', /xe N\w/], ['chuyến đầu từ hắc sao bản ra sân bay', /chuyến đầu \d/], ['đứng đợi lâu quá xe 26 mấy phút có một chuyến', /xe 26 (cứ|không chạy)/]]) { forgetPlace(); const { text } = await ask(q); if (!re.test(text)) wrong.push(`${q} → ${text.slice(0, 180)}`); }
  assert.deepEqual(wrong, []);
});
test('"Đại lộ 1 tháng 5" là tên đường, không phải ngày lễ', async () => {
  forgetPlace(); assert.doesNotMatch((await ask('đi tới Đại lộ 1 tháng 5 làm sao')).text, /[Ll]ương/);
  forgetPlace(); assert.match((await ask('từ quan áp tới đại lộ 1 tháng 5 đi xe gì')).text, /Đón xe|đi bộ từ/);
  forgetPlace(); assert.match((await ask('1 tháng 5 đi làm được tính lương sao')).text, /[Ll]ương/);
});
test('hỏi gọn về một tuyến, số xe đứng trước: giờ, tối khuya, bến đầu cuối, giá vé, lộ trình, qua cầu, đổi đường', async () => {
  const wrong = [];
  for (const [list, want] of [
    [['xe 26A chuyến cuối mấy giờ', 'xe 26A chuyến đầu mấy giờ', 'xe 3 chuyến cuối là mấy giờ vậy', 'xe 25B chuyến sớm nhất mấy giờ', 'số 3 chuyến cuối mấy giờ', '26A chuyến cuối mấy giờ', 'xe 26A hoạt động tới mấy giờ', 'xe 26A bắt đầu mấy giờ', 'xe 26A khi nào hết', 'xe 26A lúc nào hết chuyến', 'chuyen cuoi cua xe 26A la may gio', 'xe buýt số 5 chuyến chót mấy giờ', 'xe 26A chuyến cuối cùng lúc nào ạ', 'sen ơi xe 26A chuyến cuối mấy giờ vậy', 'xe 26A chuyến cuối'], /[Gg]iờ chạy.*\d\d:\d\d – \d\d:\d\d/s],
    [['xe 26A tối nay còn không', 'xe 26A có chạy ban đêm không', 'xe 26A khuya có chạy không', 'xe 26A ban đêm còn chạy không', 'xe 26A buổi tối có chạy không'], /lúc \d\d:\d\d xe 26A (?:có|không) chạy/],
    [['xe 26A bắt đầu từ đâu', 'xe 26A khởi hành ở đâu', 'xe 26A đi vòng hay đi thẳng', 'xe 26A có chạy vòng không', 'xe 26A trạm đầu trạm cuối ở đâu'], /bến đầu/],
    [['xe 25 có chạy vòng không'], /vòng/],
    [['xe 26A có quay lại không', 'xe 26A có chạy ngược lại không'], /chiều ngược lại xe 26A chạy từ/],
    [['xe 26A giá bao nhiêu', 'xe 26A bao nhiêu tiền', 'đi xe 26A hết bao nhiêu', 'đi xe 26A mấy đồng', 'vé xe 26A bao nhiêu', 'xe 26A mấy đồng một lượt'], /6 MOP/],
    [['xe 26A là xe đi đâu', 'xe 26A từ đâu tới đâu', 'xe 26A', '26A', 'xe 26A chạy từ đâu đến đâu', 'xe 26A ngang qua sòng nào', 'xe 26A có qua sòng nào không', 'xe 26A đi ngang khách sạn nào', 'cho mình hỏi xe 26A', 'xe 26A qua khu nào'], /xe 26A chạy từ .* qua \d+ trạm/],
    [['xe 26A có qua cầu không', 'xe 26A có qua biển không', 'xe 26A có chạy qua cầu không'], /^Dạ có, xe 26A chạy từ bán đảo Macao qua/],
    [['xe 5 có qua cầu không'], /^Dạ không, xe 5 chỉ chạy bên/],
    [['xe 26A sao không thấy tới', 'sao xe 26A lâu tới vậy', 'xe 26A tới trễ quá', 'chờ xe 26A hoài không thấy'], /không có vị trí xe thật/],
    [['xe 60 hôm nay có đổi đường không', 'xe 61 có đổi lộ trình không', 'xe 60 có đổi trạm không'], /Khu A đô thị mới/],
    [['xe 5 có đổi lộ trình không', 'xe 5 hôm nay có đổi đường không'], /chưa thấy thông báo/],
    [['xe 26A còn chạy nữa không hay bỏ rồi', 'nghe nói xe 26A bỏ rồi hả', 'xe 26A bỏ chưa'], /xe 26A/],
    [['xe 999 chuyến cuối mấy giờ'], /không thấy tuyến 999/],
  ]) for (const q of list) { forgetPlace(); const t = (await ask(q)).text; if (!want.test(t)) wrong.push(`${q} → ${t.slice(0, 140)}`); }
  assert.deepEqual(wrong, []);
});
test('câu có số nhưng không hỏi về tuyến xe thì để yên', async () => {
  for (const q of ['xe 7 chỗ giá bao nhiêu', '3 giờ chiều', '26', 'phòng 26A bao nhiêu tiền', 'xe 16 chỗ đi tour', 'bán xe 150 cc', 'xe 3 bánh giá bao nhiêu', 'nhà số 5 bao nhiêu tiền', 'visa 26A là gì', 'lầu 3 căn 5B giá bao nhiêu']) {
    forgetPlace(); assert.doesNotMatch((await ask(q)).text, /tuyến|xe (?:7|3|26A?|16|150|5B?) |MOP một lượt/, q);
  }
});
test('thông báo đổi đường chỉ kể trong những ngày còn hiệu lực', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-24T04:00:00Z') });
  assert.match((await ask('xe 26A hôm nay có đổi giờ không')).text, /Đêm 24\/12, chuyến cuối kéo dài/);
  forgetPlace(); t.mock.timers.setTime(Date.parse('2026-12-28T04:00:00Z'));
  assert.match((await ask('xe 26A hôm nay có đổi giờ không')).text, /chưa thấy thông báo/);
});
test('hỏi chung về xe buýt Macao: mấy giờ hết, mấy tuyến, xe nào qua cầu, lỡ chuyến cuối', async () => {
  const wrong = [];
  for (const [list, want] of [
    [['xe buýt mấy giờ hết', 'xe buýt chạy tới mấy giờ', 'xe buýt macao chạy từ mấy giờ tới mấy giờ', 'mấy giờ sáng mới có xe', 'mấy giờ có chuyến xe đầu tiên', 'chuyến xe buýt cuối cùng là mấy giờ', '12 giờ đêm còn xe buýt không', 'mấy giờ hết xe buýt', 'lỡ chuyến cuối rồi làm sao', 'đêm khuya về nhà đi xe gì', 'xe buýt mấy giờ bắt đầu chạy'], /6 giờ sáng.*N1A: /s],
    [['macao có bao nhiêu tuyến xe buýt', 'xe buýt macao có những số nào', 'có bao nhiêu tuyến xe buýt', 'ở macao có mấy tuyến xe bus'], /có 9\d tuyến xe buýt.*N1A/s],
    [['xe nào chạy qua cầu', 'những xe nào qua cầu', 'xe buýt nào qua cầu vậy sen'], /từ bán đảo.*26A/],
  ]) for (const q of list) { forgetPlace(); const t = (await ask(q)).text; if (!want.test(t)) wrong.push(`${q} → ${t.slice(0, 140)}`); }
  assert.deepEqual(wrong, []);
});
test('lời "đa số xe chạy từ khoảng 6 giờ sáng tới nửa đêm" còn đúng với bảng giờ', async () => {
  const { loadBus } = await import('../js/services/bus.js'); const { runsWhen, macaoNow } = await import('../js/services/xe-gio.js');
  const day = (await loadBus()).routes.filter((r) => !/^N\d/.test(r.id)).map((r) => runsWhen(r, { ...macaoNow(), clock: '12:00' })).filter((x) => x?.first);
  assert.ok(day.filter((x) => x.first >= '05:30' && x.first <= '07:00').length / day.length > 0.8);
  assert.ok(day.filter((x) => x.last >= '23:00' || x.last <= '01:30').length / day.length > 0.6);
});
test('so hai xe cùng tới một nơi, "bán đảo" là một phía, tàu điện không tới thì nói không', async () => {
  for (const [q, want] of [['xe 25 với 26 xe nào tới venetian', /tuyến 25 .*Venetian.*tuyến 26 .*Venetian/s], ['xe 3 hay 26A đi venetian nhanh hơn', /tuyến 3 không.*tuyến 26A có/s], ['đi venetian xe 25 hay 26A', /tuyến 25 .*Venetian.*tuyến 26A .*Venetian/s], ['từ hắc sao bản tới venetian đi xe 25 hay 26a', /xe 25 .*xe 26A /s],
    ['xe nào từ bán đảo qua taipa', /Đón xe/], ['có xe nào đi thẳng từ bán đảo ra coloane không', /Đón xe/], ['tàu điện có tới quan áp không', /^Dạ tàu điện không tới/], ['tàu điện có qua bán đảo không', /Barra/],
    ['đi bộ bao xa thì có trạm xe', /trạm gần chỗ bạn/], ['đi galaxy xuống đâu gần nhất', /Trạm gần Galaxy/], ['từ cam lùng đi mgm cotai mất bao nhiêu tiền xe', /6 MOP/], ['đi làm giấy tờ ở pac on xe nào', /gần Bắc An/]]) {
    forgetPlace(); assert.match((await ask(q)).text, want, q);
  }
  forgetPlace(); assert.doesNotMatch((await ask('xe nào đi vòng quanh macao')).text, /chưa biết/);
  forgetPlace(); assert.doesNotMatch((await ask('đi taxi từ cam lùng ra venetian hết bao nhiêu tiền xe')).text, /6 MOP/);
});
test('xe số mấy tới một nơi thắng câu soạn sẵn; bão số 8; đường, đại lộ; ga ở đâu; ứng dụng xem xe; qua cả hai nơi', async () => {
  const wrong = [];
  for (const [list, want] of [
    [['xe 701x đi hoành cầm được không', 'xe 701X có tới hoành cầm không'], /tuyến 701X có dừng gần/],
    [['bão số 8 có xe buýt không', 'bão số 8 xe buýt có chạy không', 'treo bão số 8 thì xe buýt nghỉ hả', 'bão 8 có tàu điện không', 'mưa bão số 8 còn xe về không', 'bão số 8 xe bus ngừng lúc nào'], /ngừng.*30 phút/s],
    [['đường almirante lacerda có xe gì', 'gần đường almirante lacerda có trạm nào'], /Almirante Lacerda/],
    [['ở đại lộ horta e costa đi venetian xe nào', 'từ đường horta e costa về venetian'], /Đón xe/],
    [['mùng 1 tết có xe buýt không', 'ngày lễ có xe buýt không', 'tết có xe buýt chạy không'], /nghỉ|không chạy/],
    [['ga barra ở đâu', 'ga tàu điện cotai west nằm ở đâu'], /trạm gần ga (?:Barra|Cotai West)/],
    [['app xem xe buýt tên gì', 'xem giờ xe tới ở đâu'], /Bus Traveling/],
    [['xe nào đi qua cả lisboa lẫn venetian', 'xe nào ghé cả chợ đỏ và venetian'], /Đón xe/],
    [['mình ở khu công viên iao hon đi bệnh viện kiến giang'], /Đón xe|đi bộ từ/],
  ]) for (const q of list) { forgetPlace(); const t = (await ask(q)).text; if (!want.test(t)) wrong.push(`${q} → ${t.slice(0, 140)}`); }
  assert.deepEqual(wrong, []);
  forgetPlace(); assert.doesNotMatch((await ask('đi xe gì tới wynn palace mà không phải qua quan áp')).text, /gần Cửa khẩu/);
  forgetPlace(); assert.doesNotMatch((await ask('bão số 8 có phải đi làm không')).text, /tàu điện/);
  forgetPlace(); assert.doesNotMatch((await ask('qua hoành cầm cần visa không')).text, /tuyến 701X/);
});
test('"xe 26A có đi từ A tới B không" vẫn chỉ đường đủ, không trả lời nửa câu', async () => {
  assert.match((await ask('xe 26a có đi từ chợ đỏ tới venetian không')).text, /Đón xe 26A ở trạm/);
  forgetPlace(); assert.match((await ask('xe 26a có đi venetian không')).text, /tuyến 26A có dừng gần/);
  forgetPlace(); assert.match((await ask('từ đường 1 tháng 5 về cam lùng')).text, /Đón xe/);
});
test('"xe 33 qua cầu nào": nói có qua cầu và nói thật là bảng trạm không ghi cầu nào; "có qua cầu không" thì khỏi', async () => {
  for (const q of ['xe 33 qua cầu nào', 'xe 26a đi qua cầu nào vậy']) { forgetPlace(); assert.match((await ask(q)).text, /có đi qua cầu.*không ghi xe đi cầu nào/s, q); }
  forgetPlace(); const plainly = (await ask('xe 33 có qua cầu không')).text; assert.match(plainly, /có đi qua cầu/); assert.doesNotMatch(plainly, /cầu nào/);
  forgetPlace(); assert.doesNotMatch((await ask('xe 3 qua cầu nào')).text, /không ghi/);
});
test('một tuyến: bao nhiêu đồng, giá nhiêu, từ đâu sang đâu, có nhiêu trạm, sao không thấy sang', async () => {
  const wrong = [];
  for (const [list, want] of [
    [['xe 2AS bao nhiêu đồng', 'xe N1B bao nhieu dong', 'xe 3A gia nhieu', 'xe 3A giá nhiêu', 'xe 65 nhiêu tiền', 'di xe 18 het nhieu tien', 'đi xe 50B hết nhiêu tiền'], /3 MOP/],
    [['xe 11 từ đâu sang đâu', 'xe 12 tu dau sang dau'], /chạy (?:vòng )?từ/],
    [['xe 101 có nhiêu trạm', 'xe N1A co nhieu tram'], /\d+ trạm/],
    [['xe 8 sao không thấy sang', 'sao xe 17 không thấy qua'], /vị trí xe thật/],
  ]) for (const q of list) { forgetPlace(); const t = (await ask(q)).text; if (!want.test(t)) wrong.push(`${q} → ${t.slice(0, 160)}`); }
  assert.deepEqual(wrong, []);
});
test('"Hoa Sen ở đâu" không phải hỏi Sen ở đâu', async () => {
  const { smallTalk, hear } = await import('../js/services/sen-du-lieu.js');
  const wrong = [];
  for (const q of ['bắt xe đi Vòng xoay Hoa Sen ở đâu', 'co ai biet bat xe di Vong xoay Hoa Sen o dau', 'Quảng trường Hoa Sen ở đâu', 'quang truong hoa sen o dau', 'giúp em với, bắt xe đi Vòng xoay Hoa Sen ở đâu với ạ']) if (smallTalk(q, await hear(q))) wrong.push(q);
  for (const q of ['sen ở đâu', 'sen ơi sen ở đâu vậy', 'em ở đâu vậy sen']) if (!smallTalk(q, await hear(q))) wrong.push(`${q} (phải tán gẫu)`);
  assert.deepEqual(wrong, []);
});
