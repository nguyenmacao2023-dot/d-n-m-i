// Câu nào Sen đáp ngay trên máy, câu nào phải để AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { quickTopic, dataKind, parseMoney, filtersOf, pageToOpen, pickNumber, isEmergency, phraseAsked, itemWanted, busAsked, officeAsked, taskAsked, teaseAsked, suggestAsked, saidYes, paperAsked, briefAsked, inboxAsked, spokenNumbers, inDespair, sayAgain, refine, countdownTo, sum } from '../js/core/sen-nhanh.js';


test('câu quen khớp đúng việc, có dấu hay không dấu', () => {
  for (const [q, id] of [['xem xe buyt o dau', 'bus'], ['Xem bản đồ thế nào?', 'map'], ['tìm phòng trọ', 'rent'], ['muốn xin việc', 'job'], ['cho thuê phòng thì làm sao', 'post'], ['tôi muốn bán cái tủ lạnh', 'post'], ['quên mật khẩu rồi', 'pass'], ['đổi ngôn ngữ', 'lang']]) assert.equal(quickTopic(q), id, q);
});
test('câu trục trặc, câu lạ, câu dài: để AI trả lời', () => {
  for (const q of ['tin cho thuê của tôi biến mất', 'xóa tin cho thuê', 'xe buýt không hiện', 'bán đồ', 'đổi tiền', 'app có gửi tiền được không', 'hôm nay ai trúng số', 'tìm phòng trọ gần trạm xe buýt', 'tôi muốn hỏi là nếu mà tôi đi xe buýt thì phải xem ở chỗ nào trong app này vậy']) assert.equal(quickTopic(q), null, q);
});

test('câu hỏi về dữ liệu của ứng dụng: đúng loại; hỏi cách làm thì không tính', () => {
  for (const [q, kind] of [['thời tiết thế nào', 'weather'], ['hôm nay có mưa không', 'weather'], ['nay có lễ tết gì không', 'holiday'], ['ở gần đây có quan ăn nào không', 'food'], ['có trọ gì không', 'room'], ['bạn ơi có việc làm không', 'job'],
    ['có mua được không', null], ['làm sao đăng tin cho thuê phòng', null], ['xem xe buyt o dau', null]]) assert.equal(dataKind(q), kind, q);
});

test('đổi tiền, lọc phòng, mở trang, chọn số, chào hỏi', () => {
  assert.deepEqual(parseMoney('500 pataca bằng bao nhiêu tiền việt'), { amount: 500, from: 'MOP', to: 'VND' });
  assert.deepEqual(parseMoney('2 triệu bằng bao nhiêu mop'), { amount: 2000000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('1.000 tệ đổi ra bao nhiêu'), { amount: 1000, from: 'CNY', to: 'VND' });
  assert.equal(parseMoney('tôi có 100 usd'), null);
  assert.deepEqual(parseMoney('100 usd đổi ra bao nhiêu hkd'), { amount: 100, from: 'USD', to: 'HKD' });
  for (const q of ['phòng 3000 mop', 'tỷ giá bao nhiêu', 'bán 2 cái tủ bao nhiêu']) assert.equal(parseMoney(q), null, q);
  assert.deepEqual(filtersOf('có phòng trọ ở Taipa dưới 3.000 không'), { area: 'taipa', max: 3000 });
  assert.deepEqual(filtersOf('có trọ gì không'), {});
  assert.equal(pageToOpen('mở bản đồ giúp mình'), '#/ban-do');
  assert.equal(pageToOpen('đưa mình tới xe buýt'), '#/xe-buyt');
  for (const q of ['mở cửa hàng', 'làm sao mở bản đồ', 'mở quán phở']) assert.equal(pageToOpen(q), null, q);
  assert.equal(pickNumber('cái thứ hai'), 2);
  assert.equal(pickNumber('mở cái số 3'), 3);
  assert.equal(pickNumber('tôi có hai cái tủ'), null);
  for (const [q, kind] of [['chào sen', 'hello'], ['cảm ơn nha', 'thanks'], ['sen làm được gì', 'who'], ['hôm nay thứ mấy', 'date'], ['còn nữa không', 'more']]) assert.equal(dataKind(q), kind, q);
});

test('khẩn cấp, tiếng Quảng, tìm đồ, xe buýt, cơ quan', () => {
  for (const q of ['gọi cấp cứu số nào', 'số cảnh sát là mấy', 'mình bị mất trộm', 'chay nha']) assert.ok(isEmergency(q), q);
  assert.ok(!isEmergency('cảnh báo mưa'));
  assert.equal(phraseAsked('cảm ơn tiếng Quảng nói sao'), 'cam on');
  assert.equal(phraseAsked('bao nhiêu tiền nói bằng tiếng quảng thế nào'), 'bao nhieu tien');
  assert.equal(phraseAsked('cảm ơn nha'), null);
  assert.equal(itemWanted('Có ai bán tủ lạnh cũ không?'), 'tủ lạnh');
  assert.equal(itemWanted('mình muốn mua xe đạp'), 'xe đạp');
  for (const q of ['mình muốn bán tủ', 'ai bán', 'mở bản đồ']) assert.equal(itemWanted(q), null, q);
  for (const q of ['có ai bán tủ lạnh không', 'cần mua máy lạnh không']) assert.equal(dataKind(q), null, q);
  assert.equal(busAsked('xe buýt 26A đi đâu'), '26a');
  assert.equal(busAsked('tuyến số 3'), '3');
  assert.equal(busAsked('xe 5 chỗ'), null);
  assert.equal(officeAsked('cục lao động ở đâu vậy'), 'cuc lao dong');
  assert.equal(officeAsked('nút đăng ở đâu'), 'nut dang');
  assert.equal(officeAsked('cái đó ở đâu'), null);
});

test('nói lại, hỏi nối, đếm ngày, tính nhẩm', () => {
  assert.equal(sayAgain('nói lại đi'), 'again');
  assert.equal(sayAgain('mình chưa nghe rõ'), null);
  assert.equal(sayAgain('chưa nghe rõ'), 'again');
  assert.equal(sayAgain('Sen ơi nói chậm thôi nha'), 'slow');
  assert.equal(sayAgain('đọc nhanh lên'), 'fast');
  assert.equal(sayAgain('làm ơn nói chậm hơn tiếng quảng'), null);
  assert.deepEqual(refine('còn ở Taipa thì sao'), { area: 'taipa' });
  assert.deepEqual(refine('dưới 3000 thì sao'), { max: 3000 });
  assert.deepEqual(refine('có cái nào rẻ hơn không'), { sort: 'gia_tang' });
  for (const q of ['ở Taipa', 'thời tiết thế nào']) assert.equal(refine(q) && dataKind(q), null, q);
  assert.equal(countdownTo('còn mấy ngày nữa đến Tết'), 'lny-1');
  assert.equal(countdownTo('bao giờ tới trung thu vậy'), 'mid-autumn');
  assert.equal(countdownTo('tết dương lịch còn bao lâu'), null);
  assert.equal(countdownTo('còn bao lâu nữa đến tết dương lịch'), 'new-year');
  assert.equal(countdownTo('tết này đi đâu'), null);
  assert.deepEqual(sum('250 nhân 8 bằng bao nhiêu'), { a: 250, op: '×', b: 8, value: 2000 });
  assert.equal(sum('1.000 chia 3').value, 333.33);
  for (const q of ['5 chia 0', 'phòng 2 người', 'xe 26a', '2 cộng đồng']) assert.equal(sum(q), null, q);
});

// Những câu từng hiểu sai khi thử bằng lời nói đời thường.
test('câu đời thường không bị hiểu lầm', () => {
  for (const q of ['tôi bán áo mưa', 'áo mưa mua ở đâu']) assert.notEqual(dataKind(q), 'weather', q);
  for (const q of ['trời hôm nay thế nào', 'ngoài trời có mưa không sen', 'mai có mưa không']) assert.equal(dataKind(q), 'weather', q);
  assert.notEqual(dataKind('công an ở đâu'), 'food');
  assert.equal(officeAsked('công an ở đâu'), 'canh sat');
  assert.equal(officeAsked('chỗ đó ở đâu'), null);
  assert.equal(officeAsked('thư viện chợ đỏ ở đâu'), 'thu vien cho do');
  assert.equal(phraseAsked('tiếng hoa khó quá'), null);
  for (const q of ['con tôi bị ngất', 'tôi khó thở quá', 'có người đánh tôi', 'nhà tôi bị cháy']) assert.ok(isEmergency(q), q);
  assert.ok(!isEmergency('cơm bị cháy'));
  for (const q of ['tôi không muốn sống nữa', 'mình muốn chết']) assert.ok(inDespair(q), q);
  for (const q of ['nóng muốn chết', 'mệt muốn chết luôn']) assert.ok(!inDespair(q), q);
  for (const [q, kind] of [['kể chuyện cười đi', 'joke'], ['tôi buồn quá', 'sad'], ['sen đẹp quá', 'praise'], ['sen ăn cơm chưa', 'eaten'], ['thế còn chỗ nào nữa không', 'more']]) assert.equal(dataKind(q), kind, q);
});

test('các dạng câu tra cứu dặn AI dùng đều được hiểu', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../supabase/functions/sen/index.ts', import.meta.url), 'utf8');
  const forms = [...source.match(/^look: .*$/m)[0].matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/\[([^\]/]+)[^\]]*\]/g, '$1'));
  assert.ok(forms.length > 12);
  for (const q of forms) assert.ok(isEmergency(q) || suggestAsked(q) || phraseAsked(q) || busAsked(q) || taskAsked(q) || inboxAsked(q) || paperAsked(q) || officeAsked(q) || itemWanted(q) || countdownTo(q) || parseMoney(q) || dataKind(q), q);
  for (const q of forms) assert.ok(!pageToOpen(q) && !pickNumber(q), q);
});

test('câu trên nút gợi ý phải được hiểu đúng', () => {
  assert.equal(dataKind('Thời tiết thế nào'), 'weather');
  assert.equal(dataKind('Mai trời thế nào'), 'weather');
  assert.equal(dataKind('Có phòng trọ không'), 'room');
  assert.equal(dataKind('Sen làm được gì'), 'who');
  assert.equal(dataKind('Còn nữa không'), 'more');
  assert.ok(isEmergency('Số khẩn cấp'));
  assert.ok(parseMoney('500 pataca bằng bao nhiêu tiền Việt'));
  assert.equal(pickNumber('Mở cái đầu tiên'), 1);
  assert.deepEqual(refine('Rẻ hơn không'), { sort: 'gia_tang' });
  assert.deepEqual(refine('Ở Taipa thì sao'), { area: 'taipa' });
  assert.equal(countdownTo('Còn mấy ngày nữa đến Tết'), 'lny-1');
});

test('giấy tờ của mình và bản tin hôm nay', () => {
  assert.deepEqual(paperAsked('Giấy tờ của tôi còn bao lâu'), {});
  assert.deepEqual(paperAsked('thẻ xanh của mình khi nào hết hạn'), { kind: 'the-lao-dong' });
  assert.deepEqual(paperAsked('còn mấy ngày nữa tôi hết hạn visa'), { kind: 'luu-tru' });
  for (const q of ['hết hạn visa thì làm sao', 'gia hạn thẻ xanh ở đâu', 'làm thẻ xanh mất bao lâu', 'tôi bị mất hộ chiếu']) assert.equal(paperAsked(q), null, q);
  for (const q of ['Hôm nay có gì', 'bản tin hôm nay', 'chào buổi sáng sen']) assert.ok(briefAsked(q), q);
  for (const q of ['hôm nay có gì ngon', 'hôm nay trời thế nào']) assert.ok(!briefAsked(q), q);
});

test('số nói bằng chữ và hỏi tin nhắn mới', () => {
  for (const [said, out] of [['năm trăm pataca', '500 pataca'], ['hai triệu rưỡi', '2500000'], ['2 triệu rưỡi', '2500000'], ['một trăm hai mươi lăm', '125'], ['hai trăm hai', '220'], ['ba triệu hai', '3200000'], ['một trăm linh năm', '105'], ['mười lăm nghìn', '15000'], ['ba nhân tám', '3 nhân 8'], ['tuyến số ba', 'tuyến số 3']]) assert.equal(spokenNumbers(said), out, said);
  for (const q of ['năm sau tôi về', 'ba tôi bị ốm', 'một mình buồn quá', 'có ai bán không', 'hai cái tủ']) assert.equal(spokenNumbers(q), q, q);
  assert.deepEqual(parseMoney('năm trăm pataca bằng bao nhiêu tiền Việt'), { amount: 500, from: 'MOP', to: 'VND' });
  assert.equal(sum('hai nhân ba bằng mấy').value, 6);
  assert.equal(busAsked('xe buýt số ba đi đâu'), '3');
  assert.deepEqual(filtersOf('phòng dưới ba nghìn'), { max: 3000 });
  for (const q of ['có tin nhắn mới không', 'ai nhắn cho mình không', 'kiểm tra giúp mình có thông báo mới chưa']) assert.ok(inboxAsked(q), q);
  for (const q of ['mở tin nhắn', 'làm sao gửi tin nhắn', 'tin nhắn không gửi được']) assert.ok(!inboxAsked(q), q);
});

test('hỏi thủ tục thì ra đúng việc', async () => {
  const { TASKS } = await import('../js/data/gov-tasks.js');
  for (const [q, id] of [['gia hạn thẻ xanh cần giấy tờ gì', 'the-xanh-gia-han'], ['thẻ xanh sắp hết hạn thì làm sao', 'the-xanh-gia-han'], ['tôi bị mất thẻ xanh', 'the-xanh-mat'], ['cái thẻ đi làm của mình rớt đâu mất tiêu', 'the-xanh-mat'], ['làm thẻ xanh mất bao lâu', 'the-xanh-moi'],
    ['hộ chiếu của tôi bị mất rồi', 'mat-ho-chieu'], ['hết hạn visa thì làm sao', 'xin-o-them'], ['muốn đưa vợ con sang ở cùng', 'dua-gia-dinh'], ['chủ nợ lương thì tới chỗ nào', 'khieu-nai-lao-dong'], ['chủ không chịu trả lương', 'khieu-nai-lao-dong'],
    ['tôi bị đuổi việc', 'hoi-lao-dong'], ['ở đây có chỗ nào khám bệnh công không', 'kham-tram-y-te'], ['công chứng giấy tờ ở đâu', 'cong-chung'], ['tôi bị lừa mất tiền', 'trinh-bao']]) {
    assert.equal(taskAsked(q), id, q);
    assert.ok(TASKS.some((x) => x.id === id), id);
  }
  for (const q of ['thẻ xanh của tôi khi nào hết hạn', 'còn mấy ngày nữa tôi hết hạn visa', 'lương bao nhiêu', 'bao giờ trả lương', 'bị lừa trên app này thì sao', 'đau bụng uống thuốc gì', 'tôi làm việc mệt quá']) assert.equal(taskAsked(q), null, q);
});

test('trêu Sen, xin gợi ý, đồng ý lời rủ', () => {
  for (const [q, kind] of [['sen có yêu anh không', 'love'], ['Sen ơi, em có người yêu chưa', 'love'], ['làm người yêu anh nha', 'love'], ['anh yêu sen', 'love'], ['sen mấy tuổi rồi', 'age'], ['nhà sen ở đâu', 'home'], ['sen đang làm gì đấy', 'doing'], ['sen là người hay robot', 'human'], ['sen ngu quá', 'scold'], ['con sen này xấu thế', 'scold']]) assert.equal(teaseAsked(q), kind, q);
  for (const q of ['sen ngủ chưa', 'phòng trọ ở đâu', 'mua nhẫn cưới ở đâu', 'em tôi mấy hôm nay bị ốm', 'cục lao động ở đâu', 'người yêu mình thích ăn phở']) assert.equal(teaseAsked(q), null, q);
  for (const q of ['gợi ý cho mình đi', 'chán quá', 'rảnh quá không biết làm gì', 'cuối tuần đi đâu chơi', 'sen gợi ý gì đi']) assert.ok(suggestAsked(q), q);
  for (const q of ['làm gì khi bị nợ lương', 'chán việc này rồi muốn đổi việc', 'đi đâu để gia hạn visa']) assert.ok(!suggestAsked(q), q);
  for (const q of ['ừ', 'ok sen', 'được đi em', 'Ừ tìm đi', 'có']) assert.ok(saidYes(q), q);
  for (const q of ['không', 'có phòng trọ không', 'thôi', 'ừ mà cái này là gì']) assert.ok(!saidYes(q), q);
});

test('đổi tiền: "500k" là tiền Việt, "2tr5" và "2 triệu 5" là hai triệu rưỡi', () => {
  assert.deepEqual(parseMoney('500k bằng bao nhiêu pataca'), { amount: 500000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('2tr5 bằng bao nhiêu pataca'), { amount: 2500000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('3 triệu 250 đổi ra bao nhiêu mop'), { amount: 3250000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('2 triệu 5 bằng bao nhiêu pataca'), { amount: 2500000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('3k5 pataca đổi ra bao nhiêu'), { amount: 3500, from: 'MOP', to: 'VND' });
  assert.deepEqual(parseMoney('2 triệu 5 trăm nghìn bằng bao nhiêu mop'), { amount: 2500000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('1 triệu 200 nghìn đổi ra bao nhiêu mop'), { amount: 1200000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('500k mop đổi ra bao nhiêu'), { amount: 500000, from: 'MOP', to: 'VND' });
});
