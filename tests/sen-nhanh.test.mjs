// Câu nào Sen đáp ngay trên máy, câu nào phải để AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newsAbout, ratesAsked, quickTopic, dataKind, parseMoney, filtersOf, pageToOpen, pickNumber, postsAsked, isEmergency, phraseAsked, itemWanted, nightBusAsked, busAsked, officeAsked, taskAsked, teaseAsked, suggestAsked, saidYes, paperAsked, briefAsked, inboxAsked, spokenNumbers, inDespair, sayAgain, refine, countdownTo, sum } from '../js/core/sen-nhanh.js';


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
  assert.equal(itemWanted('mình muốn mua nồi cơm điện cũ, có ai bán không'), 'nồi cơm điện');
  assert.equal(itemWanted('cần mua tủ lạnh cũ có ai bán không'), 'tủ lạnh');
  assert.equal(itemWanted('mình mới qua cần mua tủ lạnh nhỏ, có ai bán không'), 'tủ lạnh');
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
  for (const q of forms) assert.ok(postsAsked(q) || newsAbout(q) || ratesAsked(q) || isEmergency(q) || suggestAsked(q) || phraseAsked(q) || busAsked(q) || nightBusAsked(q) || taskAsked(q) || inboxAsked(q) || paperAsked(q) || officeAsked(q) || itemWanted(q) || countdownTo(q) || parseMoney(q) || dataKind(q) || wantedPlace(q) || tripAsked(q) || eventsAsked(q) || newsAsked(q), q);
  for (const [q, known] of [['quán phở ở đâu', wantedPlace], ['đi từ cửa khẩu tới Venetian bằng xe gì', tripAsked], ['xe buýt số 26A mấy giờ hết', busHoursAsked], ['sự kiện sắp tới', eventsAsked], ['báo mèo có gì mới', newsAsked]]) assert.ok(forms.includes(q) && known(q), `AI chưa được dặn nhờ tra: ${q}`);
  for (const q of ['cuối tuần trời thế nào', 'có bão không', 'việc làm phụ bếp']) assert.ok(forms.includes(q), `AI chưa được dặn nhờ tra: ${q}`);
  assert.deepEqual([weatherWhen('cuối tuần trời thế nào'), weatherWhen('có bão không')], ['weekend', 'storm']);
  for (const q of forms) assert.ok(!pageToOpen(q) && !pickNumber(q), q);
});

test('hỏi tin tức về một chuyện: lấy đúng chữ để tìm trong Báo Mèo', () => {
  for (const [q, want] of [['có tin gì về bão không', ['bão']], ['báo mèo viết gì về lương tối thiểu', ['lương', 'tối', 'thiểu']], ['tin về thẻ xanh', ['thẻ', 'xanh']], ['nghe nói gì về tăng giá xe buýt chưa', ['tăng', 'giá', 'xe', 'buýt']], ['tin về bão', ['bão']]]) assert.deepEqual(newsAbout(q), want, q);
  for (const q of ['báo mèo có gì mới', 'tin của mình đâu', 'đăng tin về đâu', 'có tin gì mới không', 'gửi tiền về nhà', 'tin nhắn về chưa']) assert.equal(newsAbout(q), null, q);
});

test('đổi tiền ra peso Philippines, rupiah Indonesia', () => {
  assert.deepEqual(parseMoney('500 pataca bằng bao nhiêu peso'), { amount: 500, from: 'MOP', to: 'PHP' });
  assert.deepEqual(parseMoney('1000 pataca bằng bao nhiêu rupiah'), { amount: 1000, from: 'MOP', to: 'IDR' });
  assert.deepEqual(parseMoney('1 pataca bằng bao nhiêu rupiah'), { amount: 1, from: 'MOP', to: 'IDR' });
  assert.deepEqual(parseMoney('đổi 2000 mop ra php'), { amount: 2000, from: 'MOP', to: 'PHP' });
  assert.deepEqual(parseMoney('500 pataca bằng bao nhiêu tiền Việt'), { amount: 500, from: 'MOP', to: 'VND' });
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

// Những câu Sen từng đáp lạc khi thử 161 câu (28/12/2026).
const { isSure, wantedPlace, tripAsked, busHoursAsked, weatherWhen, eventsAsked, newsAsked, timeInVietnam, jobWanted } = await import('../js/core/sen-nhanh.js');

test('câu có thêm chuyện khác thì không đáp vội: để AI đọc', () => {
  for (const q of ['thời tiết hà nội hôm nay', 'hồng kông có mưa không', 'có việc phục vụ nhà hàng không', 'tìm việc dọn dẹp khách sạn', 'quán ăn nào cho nợ tiền', 'phòng trọ bị dột thì sao', 'thời tiết này nên mặc gì', 'nghỉ lễ có được trả lương gấp đôi không']) {
    const kind = dataKind(q);
    assert.ok(!kind || !isSure(q, kind), `${q} (${kind})`);
  }
  for (const q of ['thời tiết thế nào', 'trời hôm nay thế nào', 'hôm nay có mưa không', 'mai có mưa không', 'nay có lễ tết gì không', 'ở gần đây có quan ăn nào không', 'có trọ gì không', 'bạn ơi có việc làm không', 'kiếm phòng trọ rẻ rẻ', 'có phòng trọ ở Taipa dưới 3.000 không', 'đói quá ăn gì giờ', 'hôm nay âm lịch ngày mấy', 'muốn ở ghép', 'kiem viec lam them', 'chào sen', 'mấy giờ rồi', 'còn nữa không']) {
    const kind = dataKind(q);
    assert.ok(kind && isSure(q, kind), `${q} (${kind})`);
  }
});
test('việc làm có chữ "nhà hàng" vẫn là hỏi việc, không phải hỏi quán ăn', () => {
  for (const q of ['có việc phục vụ nhà hàng không', 'tìm việc phụ bếp quán ăn', 'xin việc nhà hàng']) assert.equal(dataKind(q), 'job', q);
  assert.equal(dataKind('nhà hàng nào ngon'), 'food');
});
test('hỏi một loại nơi chốn: ra đúng loại, không ra danh sách quán chung chung', () => {
  for (const [q, id] of [['quán phở ở đâu ngon', 'viet'], ['bún bò huế ở đâu', 'viet'], ['quán việt nam gần đây', 'viet'], ['trà sữa ở đâu', 'cafe'], ['quán cà phê nào đẹp', 'cafe'], ['chùa nào gần đây', 'temple'], ['nhà thờ ở đâu', 'church'], ['siêu thị ở đâu', 'market'], ['đi chợ ở đâu', 'market'],
    ['bệnh viện nào gần đây', 'hospital'], ['trạm y tế ở đâu', 'hospital'], ['công viên gần đây', 'park'], ['rạp phim ở đâu', 'cinema'], ['chỗ nào chụp hình đẹp', 'view'], ['dẫn con đi chơi đâu', 'family'], ['bảo tàng nào hay', 'museum'], ['cắt tóc nam ở đâu', 'beauty'], ['sửa điện thoại ở đâu', 'repair']]) assert.equal(wantedPlace(q)?.id, id, q);
  for (const q of ['cách nấu phở bò', 'mình thích ăn phở', 'tôi chưa ăn cơm', 'bạn chưa đi đâu', 'phố nào đẹp', 'đi chùa có cần mặc áo dài không', 'bán quán phở', 'quán phở nào tuyển người', 'công viên mấy giờ đóng cửa', 'bị bệnh viện tính tiền sai thì đi đâu']) assert.equal(wantedPlace(q), null, q);
});
test('hỏi đường đi xe: nhận ra nơi đi, nơi đến', () => {
  assert.deepEqual(tripAsked('đi từ cam lùng tới venetian bằng xe gì'), { from: 'cam lùng', to: 'venetian' });
  assert.deepEqual(tripAsked('bus nào đi từ cửa khẩu ra taipa'), { from: 'cửa khẩu', to: 'taipa' });
  assert.deepEqual(tripAsked('từ hắc sao bản đi cotai xe số mấy'), { from: 'hắc sao bản', to: 'cotai' });
  assert.deepEqual(tripAsked('đi sân bay bằng xe gì'), { from: '', to: 'sân bay' });
  assert.deepEqual(tripAsked('sân bay đi xe gì'), { from: '', to: 'sân bay' });
  assert.deepEqual(tripAsked('ra bến phà taipa đi xe buýt số mấy'), { from: '', to: 'bến phà taipa' });
  for (const q of ['đi xe buýt trả tiền sao', 'xe buýt 26A đi đâu', 'mua xe đạp ở đâu', 'từ mai mình nghỉ', 'đi làm bằng xe máy có cần bằng không']) assert.equal(tripAsked(q), null, q);
});
test('giờ chạy của tuyến, thời tiết đúng ngày được hỏi, bão, giờ Việt Nam', () => {
  for (const q of ['tuyến 26a mấy giờ hết xe', 'xe buýt 3 chạy tới mấy giờ', 'chuyến cuối của tuyến 25 mấy giờ', 'tuyến 33 mấy giờ có xe']) assert.ok(busHoursAsked(q), q);
  for (const q of ['tuyến 26a đi đâu', 'xe buyt 3 co chay khong']) assert.ok(!busHoursAsked(q), q);
  for (const [q, when] of [['thời tiết thế nào', 'now'], ['mai có mưa không', 'tomorrow'], ['ngày mai trời thế nào', 'tomorrow'], ['cuối tuần này trời thế nào', 'weekend'], ['mấy ngày tới có mưa không', 'days'], ['tuần này thời tiết sao', 'days'], ['bão số mấy rồi', 'storm'], ['hôm nay có bão không', 'storm']]) {
    assert.equal(weatherWhen(q), when, q);
    assert.equal(dataKind(q), 'weather', q);
    assert.ok(isSure(q, 'weather'), q);
  }
  for (const q of ['việt nam mấy giờ', 'bây giờ ở việt nam là mấy giờ rồi']) assert.ok(timeInVietnam(q), q);
  assert.ok(!timeInVietnam('mấy giờ rồi'));
});
test('đếm ngày: "ngày nào", "ngày mấy" cũng được', () => {
  assert.equal(countdownTo('tết năm nay ngày nào'), 'lny-1');
  assert.equal(countdownTo('trung thu ngày mấy'), 'mid-autumn');
  assert.equal(countdownTo('giỗ tổ hùng vương là ngày nào'), 'hung-kings');
});
test('hỏi sự kiện, hỏi tin mới', () => {
  for (const q of ['sự kiện sắp tới', 'hôm nay macau có gì vui', 'cuối tuần có sự kiện gì không', 'macao có lễ hội gì']) assert.ok(eventsAsked(q), q);
  for (const q of ['có tin gì mới không', 'báo mèo hôm nay có gì', 'tin tức hôm nay', 'đọc báo mèo đi']) assert.ok(newsAsked(q), q);
  for (const q of ['có tin nhắn mới không', 'tin của mình đâu', 'hôm nay có gì', 'pháo hoa mấy giờ']) assert.ok(!eventsAsked(q) && !newsAsked(q), q);
});
test('sen kể chuyện ma thì không lấy chuyện cười soạn sẵn', () => {
  assert.equal(dataKind('kể chuyện ma đi'), null);
  assert.equal(dataKind('kể chuyện vui đi'), 'joke');
});

test('hỏi việc có nói nghề: lấy đúng tên nghề, còn dấu', () => {
  for (const [q, want] of [['việc làm phụ bếp', 'phụ bếp'], ['việc làm lái máy bay', 'lái máy bay'], ['có việc phục vụ nhà hàng không', 'phục vụ nhà hàng'], ['tìm việc dọn dẹp khách sạn ở cotai', 'dọn dẹp khách sạn'], ['có việc bảo vệ lương cao không', 'bảo vệ'], ['kiếm việc làm thêm', ''], ['có việc làm gì không', '']]) assert.equal(jobWanted(q), want, q);
});

test('câu hay gặp mà trước đây trả lời lạc', () => {
  assert.deepEqual(parseMoney('đổi 5000 đô macau ra tiền việt'), { amount: 5000, from: 'MOP', to: 'VND' });
  assert.deepEqual(parseMoney('hôm nay tiền đô bao nhiêu'), { amount: 1, from: 'USD', to: 'VND' });
  assert.deepEqual(parseMoney('tỷ giá pataca hôm nay bao nhiêu'), { amount: 1, from: 'MOP', to: 'VND' });
  for (const q of ['gửi tiền về nhà phí bao nhiêu', 'bao nhiêu tiền một đô', 'tủ lạnh này bao nhiêu tiền']) assert.equal(parseMoney(q)?.amount === 1 && parseMoney(q).from !== 'USD', false, q);
  for (const q of ['đi xe buýt trả tiền sao', 'tim viec dọn dẹp khách sạn', 'cái này bao nhiêu tiền dịch sang tiếng quảng']) assert.equal(quickTopic(q), null, q);
  assert.equal(quickTopic('xem xe buýt ở đâu'), 'bus');
  assert.equal(phraseAsked('cái này bao nhiêu tiền dịch sang tiếng quảng'), 'cai nay bao nhieu tien');
  for (const q of ['co phong nao o taipa khong', 'phòng dưới 2500 có không']) { assert.equal(dataKind(q), 'room', q); assert.ok(isSure(q, 'room'), q); }
  for (const q of ['phòng khám nào gần đây', 'có phòng gym không']) assert.ok(!(dataKind(q) === 'room' && isSure(q, 'room')), q);
  for (const q of ['đi chơi đâu cuối tuần', 'ở macau có chỗ nào chơi vui', 'cuối tuần đi đâu chơi']) assert.equal(wantedPlace(q)?.id, 'fun', q);
  assert.equal(wantedPlace('dẫn con đi chơi đâu')?.id, 'family');
  assert.equal(wantedPlace('đi chơi với bạn vui quá'), null);
});

test('loại chỗ kèm tên khu, không có chữ "đâu": vẫn là hỏi chỗ; kể chuyện thì không', () => {
  assert.equal(wantedPlace('quán phở ở coloane')?.id, 'viet');
  assert.equal(wantedPlace('nhà thờ ở taipa')?.id, 'church');
  for (const q of ['mẹ mình mở quán phở ở coloane', 'mình ở coloane', 'hôm qua đi nhà thờ ở coloane về mệt quá', 'bán quán phở ở coloane']) assert.equal(wantedPlace(q), null, q);
  assert.equal(wantedPlace('quán phở ở'), null);
});

test('tỷ giá hôm nay, chỗ bán món gì', async () => {
  const { ratesAsked } = await import('../js/core/sen-nhanh.js');
  for (const q of ['tỷ giá hôm nay', 'ty gia hnay', 'tỷ giá tiền việt', 'tỉ giá mop bữa nay sao']) assert.ok(ratesAsked(q), q);
  for (const q of ['xem tỷ giá ở đâu', 'tỷ giá là gì', 'tỷ giá có lên nữa không', 'app có tỷ giá không']) assert.ok(!ratesAsked(q), q);
  for (const [q, id] of [['bánh mì việt nam bán ở đâu', 'viet'], ['chỗ nào bán rau việt nam', 'grocer'], ['ở đâu có bán bún', 'viet']]) assert.equal(wantedPlace(q)?.id, id, q);
  for (const q of ['mình bán phở ở taipa', 'bán xe ở đâu cho lẹ', 'muốn bán bún thì đăng chỗ nào']) assert.equal(wantedPlace(q), null, q);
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
