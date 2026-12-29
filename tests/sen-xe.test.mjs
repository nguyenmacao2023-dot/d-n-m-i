// Sen hiểu câu hỏi về xe buýt, tàu điện: hỏi điều gì, đi từ đâu tới đâu, xe số mấy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideAsked, guessAgain, HERE } from '../js/core/sen-xe.js';

const place = (x) => (x === HERE ? '*' : x);
/** "off | xe 25 | cam lùng > venetian | @ga" */
const read = (q, options) => {
  const r = rideAsked(q, options);
  if (!r) return 'null';
  const way = r.ways[0];
  return [r.ask[0] ?? '-', r.n && `xe ${r.n}`, way && `${place(way.from) || '?'} > ${place(way.to) || '?'}`, r.at.length && `@${place(r.at[0])}`, r.time && `lúc ${r.time}`].filter(Boolean).join(' | ');
};
const all = (cases, options) => { const wrong = cases.map(([q, want]) => [q, want, read(q, options)]).filter(([, want, got]) => want !== got); assert.deepEqual(wrong.map(([q, want, got]) => `${q}: muốn "${want}", ra "${got}"`), []); };

test('trạm gần đây, trạm gần một nơi', () => all([
  ['gần đây có trạm xe buýt nào', 'near | @*'], ['trạm xe buýt gần nhất ở đâu', 'near | @*'], ['gần chỗ mình có xe gì', 'near | @*'], ['trạm xe gần đây', 'near | @*'],
  ['quanh đây có bến xe nào không', 'near | @*'], ['tram xe buyt gan nhat o dau', 'near | @*'], ['chỗ mình đang đứng bắt xe ở đâu', 'near | @*'], ['bến xe buýt gần chỗ em nhất', 'near | @*'],
  ['ở đây có xe buýt nào', 'near | @*'], ['bắt xe buýt ở đâu', 'near'], ['mình đang ở cam lùng bắt xe ở đâu', 'near | @cam lùng'], ['trạm nào gần venetian nhất', 'near | @venetian'],
  ['gần venetian có trạm nào', 'near | @venetian'], ['gần city of dreams có xe gì', 'near | @city of dreams'], ['trạm quan áp có xe gì', 'near | @quan áp'], ['trạm M8 có những xe nào', 'near | @m8'],
  ['trạm xe buýt nam vang ở đâu', 'near | @nam vang'], ['trạm xe 25 gần nhất ở đâu', 'near | xe 25 | @*'], ['ở chợ đỏ có những tuyến xe nào', 'near | @chợ đỏ'], ['xung quanh hotel lisboa có bến xe nào không', 'near | @hotel lisboa'],
]));

test('đi từ đâu tới đâu', () => all([
  ['đi từ đây tới chợ đỏ bằng xe gì', 'which | * > chợ đỏ'], ['từ chỗ mình tới venetian đi sao', 'how | * > venetian'], ['đi venetian kiểu gì', 'how | ? > venetian'],
  ['đi tới bệnh viện núi bằng xe nào', 'which | ? > bệnh viện núi'], ['từ cam lùng ra sân bay đi xe gì', 'which | cam lùng > sân bay'], ['xe buýt nào ra phà', 'which | ? > phà'], ['đi phà taipa xe nào', 'which | ? > phà taipa'],
  ['xe nào đi cầu hzmb', 'which | ? > cầu hzmb'], ['đi casino lisboa bằng xe gì từ tân kiều', 'which | tân kiều > casino lisboa'], ['từ trạm y tế hắc sa hoàn về quan áp', '- | trạm y tế hắc sa hoàn > quan áp'],
  ['xe nào về cửa khẩu', 'which | ? > cửa khẩu'], ['xe nào ra cửa khẩu quan áp từ taipa', 'which | taipa > cửa khẩu quan áp'], ['mình đang ở cam lùng muốn ra hắc sa thì đi xe nào', 'which | cam lùng > hắc sa'],
  ['em ở tân kiều đi venetian xe số mấy', 'which | tân kiều > venetian'], ['tu cam lung toi venetian di xe gi', 'which | cam lung > venetian'], ['chỉ mình cách đi từ quan áp qua taipa với', 'how | quan áp > taipa'],
  ['từ khách sạn grand lisboa đi xe buýt tới ruins of st paul', '- | khách sạn grand lisboa > ruins of st paul'], ['từ cam lùng đi xe gì tới venetian', 'which | cam lùng > venetian'], ['muốn qua taipa chơi thì đi xe nào', 'which | ? > taipa'],
]));

test('đón xe ở đâu, đứng bên nào đường', () => all([
  ['bắt xe đi venetian ở trạm nào', 'board | ? > venetian'], ['bắt xe bên nào đường để đi taipa', 'side | ? > taipa'], ['đứng bên nào để bắt xe 25 đi cotai', 'side | xe 25 | ? > cotai'],
  ['từ cam lùng đi venetian thì bắt xe bên nào', 'side | cam lùng > venetian'], ['xe 25 đi venetian đón ở đâu', 'board | xe 25 | ? > venetian'], ['ở chợ đỏ muốn đi taipa thì đứng bên này hay bên kia đường', 'side | chợ đỏ > taipa'],
  ['đi hắc sa phải đứng phía nào đón xe', 'side | ? > hắc sa'], ['từ đây ra quan áp đứng chiều nào', 'side | * > quan áp'], ['lên xe ở trạm nào để về quan áp', 'board | ? > quan áp'], ['đợi xe đi sân bay chỗ nào', 'board | ? > sân bay'],
  ['bat xe di venetian o dau', 'board | ? > venetian'], ['gần đây có chỗ nào bắt xe đi taipa', 'board | * > taipa'],
]));

test('mấy bến, xuống trạm nào, có đổi xe không', () => all([
  ['từ cam lùng đi venetian mấy bến', 'count | cam lùng > venetian'], ['từ cửa khẩu quan áp tới venetian đi mấy trạm', 'count | cửa khẩu quan áp > venetian'], ['còn mấy bến nữa tới venetian', 'count | ? > venetian'],
  ['ngồi xe 25 từ chợ đỏ bao nhiêu trạm thì tới venetian', 'count | xe 25 | chợ đỏ > venetian'], ['đi hắc sa bao nhiêu bến', 'count | ? > hắc sa'], ['tu cam lung ra san bay may ben', 'count | cam lung > san bay'],
  ['xuống trạm nào để tới venetian', 'off | ? > venetian'], ['đi venetian xuống trạm nào', 'off | ? > venetian'], ['đi xe 25 tới venetian thì xuống ở đâu', 'off | xe 25 | ? > venetian'], ['từ chợ đỏ đi venetian xuống bến nào', 'off | chợ đỏ > venetian'],
  ['từ sân bay về cam lùng có phải đổi xe không', 'change | sân bay > cam lùng'], ['đổi xe ở đâu để đi từ cam lùng ra hắc sa', 'change | cam lùng > hắc sa'], ['có xe đi thẳng từ cam lùng ra hắc sa không', 'change | cam lùng > hắc sa'],
]));

test('lâu mau, xa gần, đi bộ', () => all([
  ['từ venetian đi hắc sa đi bao lâu', 'long | venetian > hắc sa'], ['xe 25 đi từ venetian tới quan áp mất bao lâu', 'long | xe 25 | venetian > quan áp'], ['từ quan áp tới taipa mất mấy phút', 'long | quan áp > taipa'],
  ['đi bộ từ cam lùng tới chợ đỏ bao xa', 'walk | cam lùng > chợ đỏ'], ['từ cam lùng tới ao tuyết có đi bộ được không', 'walk | cam lùng > ao tuyết'], ['từ venetian tới city of dreams bao xa', 'walk | venetian > city of dreams'],
  ['đi bộ từ đây tới chợ đỏ mất mấy phút', 'walk | * > chợ đỏ'],
]));

test('chuyện của một tuyến', () => all([
  ['xe 26a đi qua những trạm nào', 'stops | xe 26a'], ['xe 26a có bao nhiêu trạm', 'count | xe 26a'], ['tuyến 3 bến đầu ở đâu bến cuối ở đâu', 'ends | xe 3'], ['xe 25 chiều ngược lại đi đâu', 'back | xe 25'],
  ['xe 26a mấy phút một chuyến', 'every | xe 26a'], ['xe 33 còn chạy không', 'now | xe 33'], ['bây giờ xe 17 còn không', 'now | xe 17'], ['chờ xe 25 bao lâu có một chuyến', 'every | xe 25'], ['lộ trình xe 101', 'stops | xe 101'],
  ['chừng nào xe 25 tới', 'live | xe 25'], ['xe 25 còn mấy phút nữa tới', 'live | xe 25'], ['xe 25 chạy lúc 5 giờ sáng chưa', 'now | xe 25 | lúc 05:00'], ['12 giờ đêm còn xe 25 không', 'now | xe 25 | lúc 00:00'],
  ['trạm kế tiếp sau trạm venetian của xe 25 là trạm gì', 'next | xe 25 | @venetian'], ['xe 25 qua khỏi venetian là tới trạm nào', 'next | xe 25 | @venetian'], ['23h30 còn xe từ cam lùng về taipa không', 'now | cam lùng > taipa | lúc 23:30'],
  ['khuya còn xe từ cotai về quan áp không', 'now | cotai > quan áp | lúc 00:30'], ['lên xe 25 ở đâu', 'near | xe 25 | @*'], ['xe 25 đón ở đâu', 'near | xe 25 | @*'],
]));

test('tàu điện', () => all([
  ['tàu điện từ ga barra tới sân bay mấy phút', 'long | barra > sân bay'], ['ga tàu điện gần nhất ở đâu', 'near | @*'], ['đi tàu điện tới venetian xuống ga nào', 'off | ? > venetian'],
]));
test('tàu điện: có nhận ra là hỏi tàu', () => { for (const q of ['tàu điện từ ga barra tới sân bay mấy phút', 'đi lrt tới venetian xuống ga nào']) assert.equal(rideAsked(q).rail, true, q); assert.equal(rideAsked('đi venetian bằng xe gì').rail, false); });

test('câu nối: hỏi thêm về chuyến vừa chỉ', () => {
  all([
    ['vậy xuống ở đâu', 'off'], ['mấy bến', 'count'], ['bắt bên nào', 'side'], ['đi bao lâu', 'long'], ['giờ này còn xe không', 'now'], ['mấy phút một chuyến', 'every'], ['còn xe nào khác không', 'other'], ['đi bộ được không', 'walk'],
    ['chiều về thì sao', 'back'], ['còn từ taipa thì sao', '- | taipa > ?'], ['còn tới venetian thì sao', '- | ? > venetian'], ['mình đang ở cam lùng', '- | @cam lùng'], ['ở taipa', '- | @taipa'], ['có phải đổi xe không', 'change'], ['xe 26 thì sao', '- | xe 26'], ['cam lùng', '- | @cam lùng'],
  ], { follow: true });
  assert.equal(rideAsked('mấy bến'), null, 'không có chuyến nào vừa nói thì để câu khác lo');
});

test('không phải hỏi đường, hỏi xe buýt thì thôi', () => {
  for (const q of ['giá vé xe buýt bao nhiêu', 'đi xe buýt có thối tiền không', 'đi taxi từ quan áp tới venetian bao nhiêu tiền', 'tìm phòng gần trạm xe buýt', 'thuê phòng gần chợ đỏ', 'làm thẻ xanh kiểu gì', 'đổi tiền ở đâu', 'việc làm gần venetian',
    'mấy giờ rồi', 'quán phở gần đây', 'chợ đỏ ở đâu', 'xe 5 có qua bệnh viện kiến giang không', 'xe 3 với 3a khác gì nhau', 'mua macau pass ở đâu', 'nạp thẻ xe buýt ở đâu', 'xe máy bao nhiêu tiền', 'gửi đồ về việt nam mất bao lâu', 'từ sáng tới tối',
    'để quên đồ trên xe buýt', 'thời tiết hôm nay thế nào', 'xuất nhập cảnh ở đâu', 'đăng tin kiểu gì', 'đi vệ sinh ở đâu', 'gần đây có gì ăn không', 'mang bầu mấy tháng thì nghỉ', 'nghỉ việc phải báo trước bao lâu', 'chuyển việc sang chủ khác được không', 'bên nào bán rẻ hơn'])
    assert.equal(rideAsked(q), null, q);
});

test('chuyến đầu, chuyến cuối giữa hai nơi; giờ của một tuyến thì để phần giờ xe lo', () => {
  all([['chuyến cuối từ venetian về quan áp mấy giờ', 'last | venetian > quan áp'], ['từ taipa về cam lùng mấy giờ hết xe', 'last | taipa > cam lùng'], ['sáng sớm nhất mấy giờ có xe từ quan áp ra sân bay', 'last | quan áp > sân bay'], ['xe buýt từ coloane về tân kiều chạy tới mấy giờ', 'last | coloane > tân kiều']]);
  all([['mấy giờ hết xe', 'last'], ['chuyến cuối lúc mấy giờ', 'last']], { follow: true });
  for (const q of ['xe 25 mấy giờ hết', '26a chạy tới mấy giờ', 'tàu lrt mấy giờ bắt đầu chạy', 'xe qua cầu hong kong chạy tới mấy giờ', 'chuyến tàu điện cuối là mấy giờ', 'xe 25 chuyến cuối mấy giờ']) assert.equal(rideAsked(q), null, q);
});
test('vé tàu điện giữa hai ga', () => { all([['vé tàu điện từ barra tới sân bay bao nhiêu tiền', 'fare | barra > sân bay'], ['giá đi tàu điện từ taipa ra sân bay', 'fare | taipa > sân bay']]); for (const q of ['vé tàu điện mấy đồng', 'giá vé xe buýt từ quan áp tới taipa']) assert.equal(rideAsked(q), null, q); });
test('tên chỗ có chữ giống chữ đệm; câu chỉ nhắc tới trạm xe', () => {
  all([['tu phao dai guia ra nha gau truc lon di xe so may', 'which | phao dai guia > nha gau truc lon'], ['từ nhà thờ thánh lôrensô tới nhà cổ trịnh gia đi xe gì', 'which | nhà thờ thánh lôrensô > nhà cổ trịnh gia']]);
  for (const q of ['hút thuốc gần trạm xe buýt có sao không', 'vé xe buýt cho trẻ mình bao nhiêu ạ', 'xem xe buýt ở đâu', 'phòng số 3 có người rồi, phòng số 5 còn, đăng sao', 'nhà số 25 đường nào', 'gần trạm xe có quán nào ngon']) assert.equal(rideAsked(q), null, q);
});
test('tên chỗ có chữ giống chữ hỏi: phần tra dữ liệu báo trước các chữ là tên', () => {
  const kept = (q, ...names) => { const w = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); return { keep: names.map((n) => { const x = n.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); const at = w.findIndex((_, i) => x.every((y, j) => w[i + j] === y)); return [at, at + x.length]; }) }; };
  for (const [q, want, ...names] of [
    ['từ Bãi đỗ xe Pak Kong tới Cục Nhận dạng đi xe gì', 'which | bãi đỗ xe pak kong > cục nhận dạng', 'Bãi đỗ xe Pak Kong', 'Cục Nhận dạng'], ['từ Miếu A-Ma tới Trung tâm học và thi lái xe mấy bến', 'count | miếu a ma > trung tâm học và thi lái xe', 'Miếu A-Ma', 'Trung tâm học và thi lái xe'],
    ['minh o Vong xoay Hoa Sen muon di Triangular da Areia Preta Garden thi bat xe may', 'which | vong xoay hoa sen > triangular da areia preta garden', 'Vong xoay Hoa Sen', 'Triangular da Areia Preta Garden'], ['từ Phố số 2 Iao Hon tới Di tích Thánh Phaolô đi xe số mấy', 'which | phố số 2 iao hon > di tích thánh phaolô', 'Phố số 2 Iao Hon', 'Di tích Thánh Phaolô'],
  ]) assert.equal(read(q, kept(q, ...names)), want, q);
});
test('cách nói khác của cùng một câu', () => all([
  ['từ chỗ hiện tại tới venetian đi thế nào', 'how | * > venetian'], ['xe 7 có đi từ tân kiều tới cam lùng không', '- | xe 7 | tân kiều > cam lùng'], ['tuyen 10 may tram', 'count | xe 10'], ['xe buyt từ quan áp đến taipa số bn', 'which | quan áp > taipa'],
  ['trước trạm M7 xe 3x ghé trạm nào', 'next | xe 3x | @m7'], ['xe 1a qua khỏi M29 là qua trạm nào', 'next | xe 1a | @m29'], ['đường almirante sérgio đi xe số mấy', 'which | ? > đường almirante sérgio'],
]));
test('"xe mấy" không phải xe máy; số xe đứng trước "giờ này"; đi một chuyến', () => {
  all([['mình ở cam lùng muốn đi taipa thì bắt xe mấy', 'which | cam lùng > taipa'], ['từ cam lùng tới taipa đi một chuyến xe được không', 'change | cam lùng > taipa'], ['xe 7 giờ này có chạy không', 'now | xe 7'], ['gần venetian có buýt j', 'near | @venetian']]);
  for (const q of ['mua xe máy ở đâu', 'xe may cu bao nhieu', 'gửi xe máy ở đâu']) assert.equal(rideAsked(q), null, q);
});
test('gõ sai một chữ: đoán lại chữ dùng để hỏi, không đụng tên chỗ', () => {
  const again = (q) => guessAgain(q).map((x) => read(x));
  for (const [q, want] of [['quanhh đây bắt xe ở đâu', 'near | @*'], ['lộ trnh xe 9', 'stops | xe 9'], ['xe 60 giờ này có chy không', 'now | xe 60'], ['từ cam lùng tới venetian kiu gì', 'how | cam lùng > venetian']]) assert.ok(again(q).includes(want), `${q}: ${again(q)}`);
  assert.deepEqual(guessAgain('hôm nay trời đẹp quá'), []);
});
test('gõ không dấu: "ben nao gan", "ben ke tiep", "co ben nao"', () => all([['ben nao gan venetian', 'near | @venetian'], ['ben ke tiep sau M88 cua xe 9 la gi', 'next | xe 9 | @m88'], ['gan cho hien tai co ben nao', 'near | @*'], ['xe mt5 sap qua chua', 'live | xe mt5']]));
test('"tạm", "trạ" nào gần: đoán là trạm', () => { for (const q of ['tạm nào gần venetian', 'trạ nào gần venetian']) assert.ok(guessAgain(q).map((x) => read(x)).includes('near | @venetian'), `${q}: ${guessAgain(q)}`); });
test('"Nhà ở xã hội Toi San" là tên chỗ, không phải "nhà ở Toi San"; bao giờ xe tới', () => all([['từ nhà ở xã hội seac pai van tới taipa đi xe gì', 'which | nhà ở xã hội seac pai van > taipa'], ['từ taipa về nhà em ở seac pai van đi xe gì', 'which | taipa > seac pai van'], ['khi nào xe N1B tới', 'live | xe n1b'], ['khi nào xe 25 tới', 'live | xe 25'], ['xe 33 sắp sang chưa', 'live | xe 33']]));
test('chữ hỏi gõ sai quen thuộc, trước trạm có mã là hỏi trạm kế', () => all([['trước trạm T353 xe mt5 ghé trạ nào', 'next | xe mt5 | @t353'], ['từ cam lùng mun qua taipa đi kiu gì', 'how | cam lùng > taipa'], ['từ cam lùng tới taipa đón xe pía nào', 'side | cam lùng > taipa'], ['từ cam lùng tới taipa xuốn tạm nào', 'off | cam lùng > taipa'], ['khi nào xe 3 sang', 'live | xe 3'], ['minh dang o venetian thi ben gan nhat o dau', 'near | @venetian'], ['bến xe gần nhấ', 'near | @*']]));
