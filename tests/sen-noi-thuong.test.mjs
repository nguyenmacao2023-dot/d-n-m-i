// Người ta gõ tắt, gõ sai, chào hỏi dài dòng, hỏi nối tiếp: Sen vẫn phải hiểu. Rút ra từ lượt hỏi thứ hai (tools/sen-10000-2.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/sen-10000.mjs';

boot();
const { tidy } = await import('../js/core/sen-noi-thuong.js');
const { dataAnswer, forgetPlace, hear } = await import('../js/services/sen-du-lieu.js');
const ask = async (q) => { const a = await dataAnswer(await hear(q)); return { text: a?.content ?? '', to: (a?.cards ?? []).map((c) => c.href).join(' '), ai: !a }; };

test('chữ viết tắt đổi ra chữ đủ, số tiền và tên riêng để yên', () => {
  for (const [a, b] of [
    ['quán đó mở cửa mấy h z', 'quán đó mở cửa mấy giờ'], ['có bán nồi cơm điện ko', 'có bán nồi cơm điện không'], ['có nồi chiên hk dầu cũ hk', 'có nồi chiên không dầu cũ không'], ['đi dc hok', 'đi được không'], ['100 mop bằng bn tiền vn', '100 mop bằng bao nhiêu tiền việt nam'],
    ['sđt cục lao động', 'số điện thoại cục lao động'], ['trạm y tế tap seac làm j', 'trạm y tế tap seac làm gì'], ['mún mua xe đạp', 'muốn mua xe đạp'], ['xe bít 26A đi đâu', 'xe buýt 26A đi đâu'], ['cn có mở cửa k', 'chủ nhật có mở cửa không'],
    ['500k bằng bao nhiêu mop', '500k bằng bao nhiêu mop'], ['5 k tiền việt', '5 k tiền việt'], ['đi hồng kông bằng gì', 'đi hồng kông bằng gì'], ['hong kong có gì vui', 'hong kong có gì vui'], ['không sao đâu', 'không sao đâu'], ['K11 ở đâu', 'K11 ở đâu'],
    ['co ban gao ko', 'co ban gao khong'], ['mấy giờ dậy', 'mấy giờ dậy'], ['thứ 7 có mở cửa kông', 'thứ bảy có mở cửa không'], ['cách xem bus', 'cách xem xe buýt'], ['7 giờ sáng', '7 giờ sáng'],
  ]) assert.equal(tidy(a), b, a);
});

test('bỏ lời chào hỏi hai đầu, giữ nguyên điều người ta hỏi', () => {
  for (const [a, b] of [
    ['mọi người ơi cho em hỏi xíu chợ đỏ ở đâu với ạ', 'chợ đỏ ở đâu'], ['dạ em chào sen, cho em hỏi xe 3 đi đâu ạ em cảm ơn', 'xe 3 đi đâu'], ['nè sen xe nào tới Unique á sen', 'xe nào tới Unique'], ['trời ơi Miếu A-Ma ở đâu đi sen', 'Miếu A-Ma ở đâu'],
    ['có ai biết chợ đỏ ở đâu hông biết nữa', 'chợ đỏ ở đâu'], ['làm ơn chỉ giùm đường ra chợ già hòn gấp gấp', 'đường ra chợ già hòn'], ['làm ơn chỉ giùm có phòng nào ở cam lùng không nè', 'có phòng nào ở cam lùng không'], ['xin hỏi thư viện coloane làm gì hả bé', 'thư viện coloane làm gì'],
    ['có ai biết đường tới A Lorcha ạ em cảm ơn', 'đường tới A Lorcha'], ['có ai biết có quạt cũ không gấp gấp', 'có quạt cũ không'], ['ở macao có quán việt không hông biết nữa', 'ở macao có quán việt không'], ['có ai biết từ Nhà cổ Lou Kau ra Suẩy Hàng Mẩy đi xe số mấy 🙏', 'từ Nhà cổ Lou Kau ra Suẩy Hàng Mẩy đi xe số mấy'], ['xe nào đi Nhà thờ Thánh Đa Minh cảm ơn sen nha', 'xe nào đi Nhà thờ Thánh Đa Minh'], ['tìm phòng gần chinh châu ạ em cảm ơn', 'tìm phòng gần chinh châu'], ['dạy mình câu rẽ phải bằng tiếng quảng ạ em cảm ơn', 'dạy mình câu rẽ phải bằng tiếng quảng'], ['dạy mình câu cảm ơn', 'dạy mình câu cảm ơn'], ['mọi người ơi cho em hỏi xíu tiếng quảng "9" nói thế nào giúp em với', 'tiếng quảng "9" nói thế nào'], ['sen ơi giúp chị với, giờ chạy xe 28A dị', 'giờ chạy xe 28A'], ['cho em hỏi tiếng quảng nói sao', 'cho em hỏi tiếng quảng nói sao'],
    ['sen là ai', 'sen là ai'], ['chào sen', 'chào sen'], ['sen ơi', 'sen ơi'], ['cảm ơn sen nha', 'cảm ơn sen nha'], ['có ai biết sửa máy lạnh không', 'có ai biết sửa máy lạnh không'], ['xe nào tới chỗ đó', 'xe nào tới chỗ đó'], ['trạm Mong-Há có xe gì', 'trạm Mong-Há có xe gì'], ['ừ', 'ừ'], ['em ơi', 'em ơi'],
  ]) assert.equal(tidy(a), b, a);
});

test('gõ sai một chữ, dính chữ, quên bật bộ gõ, nói vấp', () => {
  for (const [a, b] of [
    ['ai bán máy sấy tóc khnôg', 'ai bán máy sấy tóc không'], ['số điện thạoi trạm y tế khu a', 'số điện thoại trạm y tế khu a'], ['trạạm hồ bơi cheoc van có xe gì', 'trạm hồ bơi cheoc van có xe gì'], ['Mnùg 2 tết là ngày mấy', 'mùng 2 tết là ngày mấy'],
    ['ai bán nồi cơm điệnkhông', 'ai bán nồi cơm điện không'], ['miếu na tra nằm ở khunào', 'miếu na tra nằm ở khu nào'], ['chowj ddor owr ddaau', 'chợ đỏ ở đâu'], ['xe naof tới galaxy', 'xe nào tới galaxy'],
    ['xe nào nào tới thư viện', 'xe nào tới thư viện'], ['bảo tàng ờ grand prix ở đâu', 'bảo tàng grand prix ở đâu'], ['  CHỢ   ĐỎ Ở ĐÂU??? 🙏', 'CHỢ ĐỎ Ở ĐÂU???'],
    ['tripodking ởđâu', 'tripodking ở đâu'], ['tyến 19', 'tuyến 19'], ['số đện thoại', 'số điện thoại'], ['thư viện viện coloane', 'thư viện coloane'], ['thứ bảy có mở cửa khôn', 'thứ bảy có mở cửa không'], ['sen khôn', 'sen khôn'], ['có ai cho share phòng nữ không', 'có ai cho share phòng nữ không'], ['bị chủ quỵt lương làm sao', 'bị chủ quỵt lương làm sao'],
    ['Broadway Hotel ở đâu', 'Broadway Hotel ở đâu'], ['Hong Kung Temple ở đâu', 'Hong Kung Temple ở đâu'], ['coffee ở đâu ngon', 'coffee ở đâu ngon'], ['món nào ngon ngon', 'món nào ngon ngon'],
  ]) assert.equal(tidy(a), b, a);
});

test('hỏi nối tiếp thì hiểu là đang nói nơi vừa nhắc', async () => {
  for (const [q, text, to] of [
    ['chỗ đó mở cửa mấy giờ', /9:00|10:00|\d+:\d\d/, 'mieu-a-ma'], ['mấy giờ mở cửa', /\d+:\d\d/, 'mieu-a-ma'], ['số điện thoại chỗ đó', /Miếu A-Ma/, ''], ['cho xin số', /Miếu A-Ma/, ''], ['đi xe gì tới đó', /Miếu A-Ma/, 'xe-buyt'], ['xe nào ra đó', /Miếu A-Ma/, 'xe-buyt'], ['nó nằm ở đâu', /Miếu A-Ma/, 'mieu-a-ma'], ['chỗ đó ở đâu', /Miếu A-Ma/, 'mieu-a-ma'],
  ]) { forgetPlace(); await ask('Miếu A-Ma ở đâu'); const a = await ask(q); assert.match(a.text, text, `${q} → ${a.text}`); assert.ok(a.to.includes(to), `${q} → ${a.to}`); }
  await ask('Miếu A-Ma ở đâu'); assert.match((await ask('thu vien cho do o dau')).text, /Thư viện Chợ Đỏ/); assert.match((await ask('cho do mo cua may gio')).text, /Miếu A-Ma|Thư viện Chợ Đỏ/);
  await ask('Miếu A-Ma ở đâu'); assert.match((await ask('tram khu do thi moi cotai co xe gi')).text, /^(?!.*Miếu A-Ma)/s);
  await ask('cam lùng ở đâu'); assert.match((await ask('ở đó có phòng trọ không')).text, /Cam Lùng/);
  forgetPlace(); assert.ok((await ask('mấy giờ mở cửa')).ai, 'chưa nhắc nơi nào'); assert.ok((await ask('chỗ đó ở đâu')).ai, '"chỗ đó" không phải "Chợ Đỏ"');
  assert.match((await ask('cho do o dau')).text, /Chợ Đỏ/);
});

test('kể chuyện có nhắc tên nơi, tên việc thì không đáp như đang hỏi', async () => {
  for (const q of ['em với bạn cãi nhau ở Miếu A-Ma', 'em bị lạc ở Trạm y tế Fai Chi Kei hết nửa tiếng', 'Trạm y tế Carmo – Lago chán òm', 'trời lạnh không muốn ra khỏi giường', 'nay em nói tiếng quảng dở lắm', 'em đi khám bác sĩ nói không sao', 'em bị lừa một lần rồi nên sợ']) { forgetPlace(); assert.ok((await ask(q)).ai, `${q} → ${(await ask(q)).text}`); }
  for (const [q, re] of [['quán nhậu gần cam lùng', /nè|chưa có/], ['trời lạnh không', /./], ['em mới bị lừa', /lừa/], ['trạm y tế tap seac làm gì', /Trạm y tế Tap Seac/i]]) assert.match((await ask(q)).text, re, q);
});

test('tên chỗ gõ sai một chữ vẫn ra đúng chỗ, tên đúng thì để yên', async () => {
  for (const [q, want] of [['số điện thoại Lodnoner Macao', /Londoner Macao/], ['giờ này Wynn Plaace còn mở không', /Wynn Palace/], ['Di tch Thánh Phaolô ở đâu', /Di tích Thánh Phaolô/], ['có ai tuyển người ở Làng Coloan không', /^Dạ|^(?!Chắc)/]]) assert.match((await ask(q)).text, want, q);
  for (const q of ['Pho Mak Mak ở đâu', 'quán Zuzu Lala Lala ở đâu', 'Lisboa ở đâu', 'Portas do Entendimento là chỗ gì']) assert.equal(await hear(q), q);
});

test('câu đời thường hỏi kiểu miền Nam: ngày mai, ngày âm, thời tiết, giờ xe, quán còn mở', async () => {
  for (const [q, want] of [
    ['mai mùng mấy', /ngày mai/i], ['mai là thứ mấy', /ngày mai/i], ['mốt ngày mấy âm', /ngày mốt/i], ['hôm qua là ngày mấy', /hôm qua/i], ['bữa nay ngày mấy âm', /âm lịch/], ['nay mùng mấy', /âm lịch/], ['rằm tháng này rớt vô thứ mấy', /15 tháng/],
    ['cuối tuần này trời sao', /thời tiết|dự báo|Thứ/i], ['nay lạnh cỡ nào', /thời tiết/i], ['26a mấy giờ hết', /giờ chạy của tuyến 26A/], ['25b đi đâu', /(tuyến|xe) 25B/i],
    ['giờ này còn quán nào mở không', /mở/], ['quán nào mở khuya', /mở/], ['chỗ nào bán đồ ăn việt mình', /Quán Việt|chưa có tin nào đang mở/], // bản nào chưa hiện quán Việt trên bản đồ thì xem tin rao
    ['đổi tiếng trung sao', /ngôn ngữ/i], ['chuyển app qua tiếng trung', /ngôn ngữ/i],
  ]) { const a = await ask(q); assert.match(a.text, want, `${q} → ${a.ai ? 'AI' : a.text}`); }
  assert.match((await ask('mang bầu bị đuổi việc được không')).text, /90 ngày/, 'đáp thẳng điều luật, không đưa bài khám thai');
  for (const q of ['mai em đi làm', 'hôm qua em mệt quá', '100 mấy giờ hết', '18 đi đâu']) assert.ok(!/Dạ (ngày mai|hôm qua)|giờ chạy/.test((await ask(q)).text), q);
});

const { forgetOffer } = await import('../js/services/sen-du-lieu.js');
/** Hỏi lần lượt như đang trò chuyện, trả câu đáp cuối. */
const talk = async (...list) => { forgetPlace(); forgetOffer(); let a; for (const q of list) a = await ask(q); return a; };
test('hỏi nối tiếp chuyện vừa hỏi: xe, giấy tờ, ngày âm, nơi khác, cái đầu tiên', async () => {
  for (const [list, want] of [
    [['xe 26a đi đâu', 'mấy giờ hết xe'], /giờ chạy của tuyến 26A/], [['xe 26a mấy giờ hết xe', 'còn xe 25 thì sao'], /giờ chạy của tuyến 25 /], [['xe 26a đi đâu', 'còn 25 thì sao'], /tuyến 25 /], [['xe 26a đi đâu', 'chuyến cuối mấy giờ'], /giờ chạy của tuyến 26A/],
    [['mất hộ chiếu làm sao', 'làm ở đâu'], /Xuất nhập cảnh/], [['mất hộ chiếu làm sao', 'làm ở đâu', 'tốn bao nhiêu'], /Miễn phí/], [['mất hộ chiếu làm sao', 'bao lâu có'], /Trong ngày/], [['mất hộ chiếu làm sao', 'cần giấy tờ gì'], /DARP/],
    [['rằm tháng này ngày mấy', 'còn mùng 1'], /1 tháng \d+ âm lịch/],
    [['số điện thoại bệnh viện kiến giang', 'còn bệnh viện công thì sao'], /số điện thoại của Bệnh viện Conde/], [['bệnh viện kiến giang ở đâu', 'còn bệnh viện công thì sao'], /Bệnh viện Conde.* ở/],
    [['Miếu A-Ma ở đâu', 'gần đó có gì ăn không', 'từ đó về cửa khẩu đi xe gì'], /từ Miếu A-Ma/], [['cục lao động ở đâu', 'thứ bảy có làm không'], /giờ mở cửa của Cục Lao động/],
    [['bảo tàng nào gần cam lùng', 'cái đầu tiên mở mấy giờ'], /giờ mở cửa/], [['100 mop bằng bao nhiêu tiền việt', 'còn 500 thì sao'], /tỷ giá|500/],
  ]) { const a = await talk(...list); assert.match(a.text, want, `${list.join(' > ')} → ${a.ai ? 'AI' : a.text}`); }
  const near = await talk('Miếu A-Ma ở đâu', 'gần đó có gì ăn không');
  assert.match(near.text, /quán|món/i); assert.doesNotMatch(near.text, /1\. Miếu A-Ma/);
  assert.match((await talk('mấy giờ hết xe')).text, /tùy xe.*Bạn nói đi từ đâu tới đâu/s); // chưa nói xe nào thì nói chung rồi hỏi lại
  for (const list of [['làm ở đâu'], ['tốn bao nhiêu'], ['mất hộ chiếu làm sao', 'hôm nay thứ mấy', 'tốn bao nhiêu']]) assert.ok((await talk(...list)).ai, `${list.join(' > ')}: không biết đang nói chuyện gì`);
});

test('không hiểu nhầm: lương theo giờ, mã xác nhận, bị theo dõi, bị đánh; tiếng ừ, alo thì đáp gọn', async () => {
  assert.doesNotMatch((await ask('1 giờ làm 45 mop làm 10 tiếng được bao nhiêu')).text, /tỷ giá|=/);
  const { aboutApp } = await import('../js/core/sen-app.js');
  assert.notEqual(aboutApp('không nhận được mã')?.id, 'nhan-tin'); assert.equal(aboutApp('có người theo dõi em ngoài đường'), null); assert.equal(aboutApp('có người theo dõi em'), null); assert.equal(aboutApp('theo dõi cửa hàng')?.id, 'theo-doi');
  for (const [q, id] of [['sao bị từ chối bài', 'cho-duyet'], ['sửa giá phòng', 'sua-tin'], ['đánh dấu đã cho thuê', 'xoa-tin'], ['xem bài đã lưu ở đâu', 'luu-tin'], ['đăng ảnh tối đa mấy tấm', 'anh-tin'], ['tắt tiếng sen', 'dung-sen'], ['gửi định vị cho bạn', 'gui-anh-chat']]) assert.equal(aboutApp(q)?.id, id, q);
  for (const q of ['bị chồng đánh', 'chủ đánh em', 'em bị người ta đánh']) { const a = await ask(q); assert.match(a.text, /999/, q); assert.match(a.to, /gap-kho-khan/, 'kèm chỗ tạm lánh'); }
  for (const q of ['bài em bị chủ đánh giá thấp', 'bị chồng đánh thức dậy sớm']) assert.doesNotMatch((await ask(q)).text, /999/, q);
  for (const q of ['alo', 'ok sen', 'ừ', 'dạ', 'haha', 'được rồi']) { const a = await talk(q); assert.ok(!a.ai && a.text.length < 180, `${q} → ${a.text}`); }
  assert.match((await ask('trưa nay ăn gì ta')).text, /quán/);
  // "tết tây là ngày mấy" đi qua countdownTo (luôn trả 1/1); "tết tây có được nghỉ không" rơi về 3 lễ sắp tới khi 1/1 không nằm trong 3 lễ gần nhất.
  const { eventsFrom } = await import('../js/data/holidays.js');
  const { todayInMacao } = await import('../js/core/lunar.js');
  const tetTayTrong3Le = eventsFrom(todayInMacao()).slice(0, 3).some((e) => e.id === 'new-year');
  assert.match((await ask('tết tây là ngày mấy')).text, /1\/1/, 'tết tây là ngày mấy');
  assert.match((await ask('tết tây có được nghỉ không')).text, tetTayTrong3Le ? /1\/1/ : /\d{1,2}\/\d{1,2}/, 'tết tây có được nghỉ không');
  const { sayAgain } = await import('../js/core/sen-nhanh.js'); for (const q of ['hả', 'gì', 'hả sen', 'gì cơ']) assert.equal(sayAgain(q), 'again', q); assert.equal(sayAgain('gì vui'), null);
});

test('mẫu lượt hỏi thứ hai: viết lại kiểu nào cũng không được đáp sang chuyện khác', async () => {
  const { make2, grade2 } = await import('../tools/sen-10000-2.mjs');
  const all = await make2();
  assert.ok(all.length > 10000, `chỉ có ${all.length} câu`);
  const rows = await grade2(all, (k) => k % 61 === 3);
  const wrong = rows.filter((r) => r.kq === 'khác' && !/gõ sai|nói vấp/.test(r.loai)); // hai loại này có câu sai tới mức người cũng không đoán được
  assert.deepEqual(wrong.map((r) => `${r.q} → ${r.a}`), []);
  const plain = rows.filter((r) => /viết tắt|chào hỏi|bộ gõ|dính dấu|nối tiếp/.test(r.loai));
  assert.ok(plain.filter((r) => r.kq === 'giống').length / plain.length > 0.97, 'phần lớn phải đáp y như câu gốc');
});

test('hỏi loại nơi chung chung: kể nơi đúng loại, không chỉ nhầm sang bệnh viện', async () => {
  forgetPlace();
  for (const [q, want] of [['công viên ở đâu', /Công viên/], ['thư viện ở đâu', /Thư viện/], ['địa chỉ thư viện', /Thư viện/], ['bệnh viện ở đâu', /1\. .*\n2\. /], ['tìm bệnh viện gần đây', /1\. .*\n2\. /]]) {
    const a = await ask(q); assert.match(a.text, want, q); if (!/bệnh/.test(q)) assert.doesNotMatch(a.text, /Bệnh viện/, q);
  }
  for (const [q, want] of [['cục lao động ở đâu', /Cục Lao động ở/], ['bệnh viện công ở đâu', /Conde.* ở/], ['số điện thoại bệnh viện công', /2831 3731/]]) assert.match((await ask(q)).text, want, q);
});

test('hỏi một nơi: không vớ cơ quan nào chỉ na ná vài chữ cái ("nhà thờ đổ" từng ra Cục Giao thông, "vườn thú" ra Thư viện)', async () => {
  const say = async (q) => { forgetPlace(); return (await dataAnswer(await hear(q)))?.content ?? ''; };
  for (const q of ['nhà thờ đổ ở đâu', 'nha tho do o dau', 'nhà thờ đổ nát ở đâu', 'nhà thờ đổ là gì']) assert.match(await say(q), /Phaolô/, q);
  assert.doesNotMatch(await say('nhà thờ đổ mấy giờ mở cửa'), /Giao thông/);
  assert.doesNotMatch(await say('vườn thú ở đâu'), /Thư viện/);
  assert.doesNotMatch(await say('nhà thờ đó ở đâu'), /Phaolô|Giao thông/);
  // Hỏi cơ quan thì vẫn ra như cũ.
  for (const [q, want] of [['cục lao động ở đâu', /Cục Lao động/], ['cuc giao thong o dau', /Cục Giao thông/], ['số điện thoại cảnh sát tư pháp', /Tư pháp/], ['dsat ở đâu', /Giao thông/], ['thư viện chợ đỏ ở đâu', /Chợ Đỏ/], ['bệnh viện công ở đâu', /Januário/]]) assert.match(await say(q), want, q);
});

test('kể chuyện lỡ xe phải đi bộ về thì không hỏi vị trí; hỏi đường thật thì vẫn đáp', async () => {
  for (const q of ['em lỡ chuyến xe cuối phải đi bộ về', 'sen ơi em lỡ chuyến xe cuối phải đi bộ về', 'nay em lỡ chuyến xe cuối phải đi bộ về', 'em lỡ chuyến xe cuối phải đi bộ về hic', 'em lỡ chuyến xe cuối phải đi bộ về luôn', 'em lỡ chuyến xe cuối phải đi bộ về á']) assert.doesNotMatch((await ask(q)).text, /vị trí của bạn/, q);
  assert.match((await ask('lỡ chuyến cuối rồi giờ từ venetian về cam lùng kiểu gì')).text, /Cam Lùng/);
});
