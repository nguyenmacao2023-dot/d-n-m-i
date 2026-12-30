// Câu máy nghe giọng nói chép lại: tên chỗ, số xe hay bị viết theo âm tiếng Việt. Các câu sai ở đây lấy từ lần cho máy nghe thử 240 câu ngày 30/12/2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot } from '../tools/sen-10000.mjs';
import { fromVoice, wholeText, pickHeard, LINES } from '../js/core/sen-nghe.js';

const same = (pairs) => { for (const [heard, meant] of pairs) assert.equal(fromVoice(heard), meant, heard); };

test('tên chỗ nước ngoài bị chép theo âm Việt', () => same([
  ['từ phai chi cây tới bệnh viện nhân bá tước', 'từ Fai Chi Kei tới bệnh viện nhân bá tước'],
  ['từ phải chi cây đi quan áp', 'từ Fai Chi Kei đi quan áp'],
  ['từ file chi cai tới taipa', 'từ Fai Chi Kei tới taipa'],
  ['đi bến phà tay ba xe nào', 'đi bến phà Taipa xe nào'],
  ['đi bến phà thái pa xe nào', 'đi bến phà Taipa xe nào'],
  ['đi từ thái ba qua có loan xe gì', 'đi từ Taipa qua Coloane xe gì'],
  ['đi từ tay ba qua cô lô an xe gì', 'đi từ Taipa qua Coloane xe gì'],
  ['từ yêu hon đi cô tai xe nào', 'từ Iao Hon đi Cotai xe nào'],
  ['từ iao hon đi cô ta xe nào', 'từ iao hon đi Cotai xe nào'],
  ['từ cam lùng đi venezia xe nào', 'từ cam lùng đi Venetian xe nào'],
  ['từ cam lùng đi vê nê xi an xe nào', 'từ cam lùng đi Venetian xe nào'],
  ['đi ga la xi xe nào', 'đi Galaxy xe nào'],
  ['đi hát sau bàn bắt xe bên nào', 'đi Hắc Sao Bản bắt xe bên nào'],
  ['đi hack sao bàn bắt xe bên nào', 'đi Hắc Sao Bản bắt xe bên nào'],
  ['từ quan app đi sân bay xe gì', 'từ Quan Áp đi sân bay xe gì'],
  ['tìm phòng ở kem lùng', 'tìm phòng ở Cam Lùng'],
  ['muốn về tòi sàn', 'muốn về Toi San'],
  ['nhà thờ đỗ ở đâu', 'nhà thờ đổ ở đâu'],
  ['nhà thờ đồ đi xe nào', 'nhà thờ đổ đi xe nào'],
  ['đổi một ngàn ptaka ra tiền việt', 'đổi một ngàn pataca ra tiền việt'],
]));

test('số xe đọc bằng lời: có chữ cái ở sau thì ghép lại, đúng tuyến có thật', () => same([
  ['xe hai mươi sáu a đi đâu', 'xe 26A đi đâu'],
  ['xe hai mươi sáu hoa đi đâu', 'xe 26A đi đâu'],
  ['xe 26 à đi đâu', 'xe 26A đi đâu'],
  ['xe 25 bê đi đâu', 'xe 25B đi đâu'],
  ['xe hai mươi lăm b mấy giờ hết', 'xe 25B mấy giờ hết'],
  ['xe em tê một đi đâu', 'xe MT1 đi đâu'],
  ['xe mt 1 đi đâu', 'xe MT1 đi đâu'],
  ['xe a pê một đi đâu', 'xe AP1 đi đâu'],
  ['tuyến năm mốt a đi đâu', 'tuyến 51A đi đâu'],
  ['xe hai mươi lăm mấy giờ hết', 'xe 25 mấy giờ hết'],
  ['xe ba mươi ba qua quan áp không', 'xe 33 qua quan áp không'],
  ['xe số mười đi đâu', 'xe số 10 đi đâu'],
  ['đi quan áp bằng xe 3 a', 'đi quan áp bằng xe 3A'],
]));

test('danh sách tuyến để ghép số khớp với bảng xe buýt', () => {
  assert.deepEqual([...LINES].sort(), JSON.parse(readFileSync(new URL('../assets/data/bus.json', import.meta.url))).routes.map((r) => r.id).sort());
});

test('chữ hay lẫn: chạm, trạm; máy giờ, mấy giờ', () => same([
  ['chạm gần nhất ở đâu', 'trạm gần nhất ở đâu'],
  ['gần đây có chạm xe buýt nào', 'gần đây có trạm xe buýt nào'],
  ['từ chợ đỏ về quan áp mấy chảm', 'từ chợ đỏ về quan áp mấy trạm'],
  ['xe buýt chạy tới máy giờ', 'xe buýt chạy tới mấy giờ'],
]));

test('câu bình thường thì giữ nguyên, không bẻ thành tên chỗ', () => {
  for (const q of ['cô ta nói xấu mình', 'mình ghét cô ta quá', 'chuyện tình tay ba', 'phải chi mình biết sớm', 'có loa bluetooth nào rẻ không', 'gọi điện cho cô loan giùm mình', 'yêu hơn hôm qua', 'bar patá mấy giờ đóng cửa', 'giờ chạy xe 4???',
    'xe đạp cũ bao nhiêu tiền', 'mua xe ba bánh ở đâu', 'xe một trăm triệu', 'có hai mươi sáu người', 'chạm vào đâu để xóa tin', 'máy giặt cũ', 'hát sau bạn', 'lấy từ tay bà chủ', 'xe 26 qua quan áp không', 'xe 3 ạ', 'xe 3 đi đâu ạ',
    'kem lạnh ở đâu ngon', 'tối sang nhà bạn', 'đi tới sân bay', 'hôm nay thời tiết thế nào', 'thuê xe năm chỗ', 'từ quan áp về cam lùng xe nào', '']) assert.equal(fromVoice(q), q);
});

test('Chrome chia câu đang nghe thành nhiều khúc: phải ghép đủ, không lấy mỗi khúc cuối', () => {
  const part = (text, isFinal = false) => Object.assign([{ transcript: text }], { isFinal });
  assert.equal(wholeText([part('từ cam lùng đi '), part('venetian xe nào')]), 'từ cam lùng đi venetian xe nào');
  assert.equal(wholeText([part('một câu', true)]), 'một câu');
  assert.equal(wholeText([]), '');
  assert.equal(wholeText([part('từ cam lùng'), part('từ cam lùng đi venetian')]), 'từ cam lùng đi venetian', 'Chrome trên Android có khi đưa khúc sau gồm cả khúc trước');
});

test('máy đưa vài cách nghe: chọn cách có tên chỗ quen, không có thì giữ cách đầu', async () => {
  const known = async (text) => (/Taipa|Cam Lùng/i.test(text) ? 1 : 0);
  assert.equal(await pickHeard(['đi hai ba xe nào', 'đi taipa xe nào'], known), 'đi taipa xe nào');
  assert.equal(await pickHeard(['đi taipa xe nào', 'đi cam lùng xe nào'], known), 'đi taipa xe nào');
  assert.equal(await pickHeard(['hôm nay mưa không', 'hôm nay mua không'], known), 'hôm nay mưa không');
  assert.equal(await pickHeard(['a b', 'c d'], async () => { throw new Error('hỏng'); }), 'a b');
  assert.equal(await pickHeard(['đi tay ba xe nào'], known), 'đi Taipa xe nào');
});

test('chọn cách nghe theo tên chỗ thật trong ứng dụng, không đổi câu đang đúng', async () => {
  boot();
  const { namesHeard } = await import('../js/services/sen-du-lieu.js');
  for (const [ways, want] of [
    [['xe nào đi sen nát', 'xe nào đi senado'], 1], [['đi vân nam xe nào', 'đi nam vân xe nào'], 1], [['đi lên đờ nơ', 'đi londoner'], 1],
    [['lần đầu qua đây', 'lan đầu qua đây'], 0], [['tối sang nhà bạn chơi', 'toi san nhà bạn chơi'], 0], [['chỗ đó ở đâu', 'chợ đỏ ở đâu'], 0], [['đổi tiền ở đâu', 'đài sơn ở đâu'], 0], [['quán ăn ngon', 'quan âm ngon'], 0],
  ]) assert.equal(await pickHeard(ways, namesHeard), ways[want]);
});
