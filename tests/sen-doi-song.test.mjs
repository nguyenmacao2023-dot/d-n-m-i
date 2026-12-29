// Chuyện bà con ở Macao hay hỏi: lương, tăng ca, ngày lễ, nghỉ việc, thuê nhà, xe buýt... Sen đáp ngay bằng ý đã đọc ở trang chính thức (js/data/hoi-dap.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/sen-10000.mjs';

boot();
const { FACTS } = await import('../js/data/hoi-dap.js');
const { ALL } = await import('../js/data/law.js');
const { factAsked } = await import('../js/core/sen-doi-song.js');
const { dataAnswer, forgetPlace, hear } = await import('../js/services/sen-du-lieu.js');
const { documents } = await import('../js/services/sen-tra.js');
const ask = async (q) => { forgetPlace(); const a = await dataAnswer(await hear(q)); return { text: a?.content ?? '', to: (a?.cards ?? []).map((c) => c.href).join(' ') }; };

test('mỗi ý có nguồn chính thức, ngày đọc, và bài mở được', () => {
  assert.ok(FACTS.length >= 50);
  assert.equal(new Set(FACTS.map((f) => f.id)).size, FACTS.length);
  for (const f of FACTS) {
    assert.match(f.checked, /^\d{4}-\d{2}-\d{2}$/, f.id);
    assert.match(f.src, /^https:\/\/([a-z]+\.)*(gov\.mo|mlm\.com\.mo|macaupass\.com)\//, f.id);
    if (f.law) assert.ok(ALL.some((a) => a.id === f.law), `${f.id}: không có bài ${f.law}`); else assert.match(f.href, /^(#\/|https:\/\/)/, f.id);
    assert.ok(f.a.length > 20 && f.a.length < 420, `${f.id}: ${f.a.length} chữ`);
    assert.doesNotMatch(f.a, /[—–\p{Script=Han}]/u, f.id);
  }
});

const ASKED = {
  'gio-lam': ['một ngày làm mấy tiếng là đúng luật', 'luật macao làm bao nhiêu giờ một tuần', 'làm 12 tiếng một ngày có đúng luật không', 'ngày làm 10 tiếng có sai luật ko'],
  'nghi-giua-ca': ['giữa ca được nghỉ bao lâu', 'làm liên tục mấy tiếng thì được nghỉ', 'nghỉ trưa được bao nhiêu phút theo luật'],
  'tang-ca': ['tăng ca tính tiền sao', 'làm thêm giờ được trả bao nhiêu', 'tăng ca nhân mấy', 'chủ không trả tiền tăng ca', 'tiền làm thêm giờ tính thế nào'],
  'lam-dem': ['làm ca đêm có thêm tiền không', 'phụ cấp làm đêm bao nhiêu', 'làm đêm được cộng bao nhiêu phần trăm'],
  'ngay-le': ['một năm được nghỉ mấy ngày lễ', '10 ngày lễ bắt buộc là những ngày nào', 'lễ nào được nghỉ có lương'],
  'lam-ngay-le': ['đi làm ngày lễ được trả bao nhiêu', 'làm lễ tính lương sao', 'làm ngày lễ được nhân mấy', 'làm mùng 1 tết có được thêm tiền không'],
  'nghi-tuan': ['một tuần được nghỉ mấy ngày', 'chủ không cho nghỉ ngày nào trong tuần', 'cả tháng không được nghỉ ngày nào có đúng luật không'],
  'lam-ngay-nghi': ['làm ngày nghỉ được trả thêm bao nhiêu', 'đi làm vào ngày off tính tiền sao', 'làm ngày nghỉ hàng tuần có được nghỉ bù không'],
  'le-trung-nghi': ['lễ trùng ngày nghỉ thì sao', 'ngày lễ rơi vào ngày nghỉ có được nghỉ bù không'],
  'phep-nam': ['một năm được mấy ngày phép', 'phép năm bao nhiêu ngày'],
  'phep-doi-tien': ['không nghỉ phép có được trả tiền không', 'phép năm đổi ra tiền được không', 'nghỉ việc còn phép năm thì sao'],
  'thai-san': ['nghỉ sinh được mấy tháng', 'thai sản được nghỉ bao nhiêu ngày'],
  'bau-bi-duoi': ['có bầu chủ đuổi được không', 'đang mang thai bị cho nghỉ việc'],
  'vo-sinh': ['vợ sinh chồng được nghỉ mấy ngày'],
  'nghi-om': ['nghỉ ốm có lương không', 'một năm được nghỉ bệnh mấy ngày', 'nghỉ bệnh có bị trừ lương không'],
  'nghi-khong-phep': ['nghỉ không xin phép có bị đuổi không', 'nghỉ ngang mấy ngày thì bị đuổi', 'nghỉ làm không phép 3 ngày có sao không'],
  'thu-viec': ['thử việc bao lâu', 'đang thử việc nghỉ có phải báo trước không', 'thử việc mấy tháng'],
  'bao-truoc': ['nghỉ việc phải báo trước mấy ngày', 'muốn nghỉ làm báo chủ trước bao lâu', 'chủ cho nghỉ phải báo trước bao nhiêu ngày'],
  'den-bu': ['bị đuổi việc được đền bao nhiêu', 'chủ đuổi trước hạn hợp đồng bồi thường sao', 'chủ cho nghỉ ngang được đền mấy ngày lương'],
  've-ve-nuoc': ['nghỉ việc ai trả vé máy bay về', 'hết hợp đồng chủ có mua vé về nước không'],
  'han-tra-luong': ['lương phải trả trong mấy ngày', 'chủ trả lương trễ bao lâu là sai luật', 'trả lương chậm mấy ngày thì vi phạm'],
  'luong-tien-mat': ['chủ trả lương tiền mặt có được không', 'lương phải chuyển khoản à'],
  'tru-luong': ['chủ có được trừ lương không', 'làm bể đồ bị trừ lương có đúng không', 'chủ trừ lương vô lý'],
  'giu-ho-chieu': ['chủ giữ hộ chiếu có đúng không', 'chủ đòi giữ passport của em', 'môi giới giữ hộ chiếu có được không'],
  'cho-o': ['chủ có phải lo chỗ ở không', 'tiền nhà chủ phải trả bao nhiêu', 'phụ cấp nhà ở 500 là sao'],
  'hop-dong-giay': ['hợp đồng lao động có phải bằng giấy không', 'chủ không đưa hợp đồng cho em'],
  'giup-viec-luong': ['giúp việc có được lương tối thiểu không', 'lương tối thiểu của osin'],
  'giup-viec-nghi': ['giúp việc được nghỉ mấy ngày một tháng', 'osin có được nghỉ chủ nhật không', 'giúp việc nhà làm mấy tiếng một ngày'],
  'giup-viec-nha-khac': ['chủ bắt qua nhà mẹ chủ dọn dẹp có được không', 'giúp việc làm thêm nhà khác được không'],
  'lam-them-ngoai': ['thẻ xanh đi làm thêm chỗ khác được không', 'thẻ xanh bán hàng online được không', 'cầm thẻ xanh mở tiệm được không', 'xách hàng thuê có bị phạt không'],
  'mang-the': ['ra đường có phải mang thẻ xanh không', 'quên mang thẻ xanh có sao không'],
  'tai-nan-lao-dong': ['bị tai nạn lúc làm việc thì sao', 'đứt tay khi đang làm chủ có trả tiền thuốc không', 'tai nạn lao động được bồi thường gì'],
  'bao-di-lam': ['bão số 8 có phải đi làm không', 'nghỉ bão có được trả lương không'],
  'moi-gioi-phi': ['môi giới macao được thu bao nhiêu', 'phí môi giới tối đa bao nhiêu', 'gia hạn thẻ có phải trả tiền môi giới không'],
  'mua-the-xanh': ['mua thẻ xanh được không', 'làm hợp đồng giả để có thẻ xanh', 'có ai bán thẻ xanh không'],
  'coc-nha': ['thuê nhà cọc mấy tháng', 'chủ nhà đòi cọc 3 tháng đúng không', 'tiền cọc phòng tối đa bao nhiêu'],
  'hop-dong-nha': ['hợp đồng thuê nhà có cần công chứng không', 'thuê nhà có phải ký hợp đồng không'],
  'lay-lai-nha': ['chủ nhà đòi lại nhà thì sao', 'chủ nhà đuổi có phải đi không', 'hết hợp đồng chủ nhà không cho thuê nữa'],
  'tra-nha-som': ['muốn trả nhà sớm có mất cọc không', 'chuyển nhà báo chủ nhà trước bao lâu'],
  'on-ao': ['mấy giờ không được làm ồn', 'hát karaoke khuya có bị phạt không', 'hàng xóm ồn ào ban đêm phạt bao nhiêu'],
  'sua-nha': ['khoan đục sửa nhà được làm mấy giờ', 'chủ nhật có được khoan tường không'],
  'hut-thuoc': ['hút thuốc bị phạt bao nhiêu', 'hút thuốc ở trạm xe buýt có bị phạt không', 'chỗ nào cấm hút thuốc'],
  'thuoc-dien-tu': ['mang thuốc lá điện tử vào macao được không', 'hút vape ở macao có bị phạt không', 'pod có được mang qua không'],
  'xa-rac': ['vứt rác bậy phạt bao nhiêu', 'xả rác ngoài đường có bị phạt không'],
  'tien-mat': ['mang bao nhiêu tiền mặt qua hải quan', 'cầm nhiều tiền mặt vào macao có phải khai không'],
  'casino-tuoi': ['bao nhiêu tuổi được vào casino', '18 tuổi vào sòng bài được không'],
  'casino-nhan-vien': ['làm casino có được vào chơi không', 'nhân viên casino hết ca vào đánh bài được không'],
  'gia-xe-buyt': ['đi xe buýt bao nhiêu tiền', 'giá vé xe buýt', 'xe buýt macao mấy đồng một lượt', 'đi bus trả tiền mặt hết bao nhiêu'],
  'chuyen-xe': ['chuyển xe buýt có mất tiền không', 'đổi xe buýt có được miễn phí không', 'đi 2 chuyến xe buýt liền có phải trả thêm tiền không'],
  'thoi-tien-xe': ['đi xe buýt có được thối tiền không', 'tài xế xe buýt có thối tiền không'],
  'tre-em-xe-buyt': ['trẻ em đi xe buýt có mất tiền không', 'con nít đi bus có phải trả tiền không'],
  'mua-macau-pass': ['mua thẻ macau pass ở đâu', 'thẻ macau pass bao nhiêu tiền', 'làm thẻ xe buýt ở đâu'],
  'nap-macau-pass': ['nạp tiền thẻ macau pass ở đâu', 'nạp thẻ xe buýt ở đâu'],
  'mat-macau-pass': ['mất thẻ macau pass gọi số nào', 'rớt thẻ xe buýt rồi làm sao'],
  'gia-tau-dien': ['vé tàu điện bao nhiêu', 'đi tàu điện hết bao nhiêu tiền', 'giá vé lrt'],
  'gio-tau-dien': ['tàu điện chạy tới mấy giờ', 'mấy giờ hết tàu điện', 'tàu lrt mấy giờ bắt đầu chạy'],
  'gia-taxi': ['taxi mở cửa bao nhiêu tiền', 'giá taxi macao', 'đi taxi từ sân bay có phụ thu không'],
  'goi-taxi': ['số điện thoại gọi taxi', 'gọi taxi số mấy'],
  'wifi': ['macao có wifi miễn phí không', 'chỗ nào có wifi free'],
  'o-dien': ['điện macao bao nhiêu vôn', 'ổ cắm điện macao loại gì'],
  'mop-hkd': ['1 hkd bằng mấy mop cố định', 'tiền hồng kông xài ở macao được không'],
  'doi-tien-lau': ['đổi tiền lậu trong casino có bị bắt không', 'đổi tiền chui có sao không'],
};
test('câu bà con hay hỏi: đáp đúng ý, kèm nút mở bài hay trang chính thức', async () => {
  const wrong = [];
  for (const [id, qs] of Object.entries(ASKED)) {
    const fact = FACTS.find((f) => f.id === id);
    for (const q of qs) { const r = await ask(q); if (!fact || !r.text.includes(fact.a) || !r.to) wrong.push(`${q} → ${id} ? ${r.text.slice(0, 80).replaceAll('\n', ' / ') || '(AI)'}`); }
  }
  assert.deepEqual(wrong, []);
});

test('câu na ná mà hỏi chuyện khác thì không giành', () => {
  for (const q of ['người Việt đi làm theo hợp đồng đã hết hạn mà vẫn ở lại không có giấy phép', 'người không cư trú còn ở Macao sau ngày được phép', 'nói khi nào trả lương với người bản xứ sao', 'hỏi về hợp đồng cần giấy tờ gì', 'giữ hợp đồng, giấy chuyển tiền cọc', 'xe 25 đi đâu', 'tìm việc làm thêm buổi tối', 'phòng 3000 cọc 1 tháng ở cầm lùng', 'tìm phòng có wifi', 'hôm nay có bão không', 'tết được nghỉ mấy ngày', 'chủ nợ lương 2 tháng', 'casino nào to nhất', 'taxi tiếng quảng nói sao',
    'mất thẻ xanh thì làm gì', 'gia hạn thẻ xanh bao nhiêu tiền', 'thẻ thư viện làm ở đâu', 'nay có lễ gì không', 'tìm việc rửa bát', 'có ai bán xe đạp không', 'mua điện thoại cũ', '1 triệu đổi ra mop', 'hôm nay hkd bao nhiêu', 'tăng ca tiếng quảng nói sao',
    'đăng tin cho thuê nhà sao', 'app có thu phí không', 'xe buýt nào ra sân bay', 'ga tàu điện gần nhất', 'casino londoner ở đâu', 'nghỉ việc có bị cấm 6 tháng không', 'luật cho vợ qua ở cùng', 'mua xe máy cũ', 'tìm nhà trọ ở taipa', 'việc giúp việc nhà lương 8000', 'dịch giúp mình câu tôi muốn nghỉ việc']) assert.equal(factAsked(q), null, `${q} → ${factAsked(q)?.id}`);
});

test('hỏi AI thì ý đó cũng nằm trong tài liệu gửi kèm', async () => {
  for (const [q, part] of [['em làm nhà hàng tháng nào cũng tăng ca mà lương y vậy thì sao', /20%/], ['anh em em thuê nhà bị đòi đặt cọc bốn tháng', /hai tháng|2 tháng/], ['xe buýt trả tiền mặt với quẹt thẻ khác nhau chỗ nào', /3 MOP/]]) assert.match((await documents(q)).facts, part, q);
});

test('gọi "ê sen" rồi hỏi thật: không bị coi là tán gẫu', async () => {
  const { smallTalk } = await import('../js/services/sen-du-lieu.js');
  for (const q of ['ê sen mấy tuổi thì được vào casino chơi', 'sen ơi bao nhiêu tuổi được vào sòng bài']) { const heard = await hear(q); assert.equal(smallTalk(q, heard), false, q); assert.equal(factAsked(heard)?.id, 'casino-tuoi', q); }
  for (const q of ['sen mấy tuổi rồi', 'kể chuyện cười đi', 'sen dễ thương quá']) assert.equal(smallTalk(q, await hear(q)), true, q);
});

test('một phần câu của lượt 3 (tools/sen-10000-3.mjs): hầu hết đáp đúng ngay, câu bẫy không nhầm câu nào', async () => {
  const { make3, grade3 } = await import('../tools/sen-10000-3.mjs');
  const rows = await grade3(await make3(), (k) => k % 40 === 7);
  const share = (g, kq) => { const mine = rows.filter((r) => r.group === g); return mine.filter((r) => r.kq === kq).length / mine.length; };
  assert.ok(rows.length > 300);
  assert.ok(share('ý', 'đúng') > 0.93, `đời sống ${share('ý', 'đúng')}`);
  assert.ok(share('app', 'đúng') > 0.88, `ứng dụng ${share('app', 'đúng')}`);
  assert.ok(rows.filter((r) => r.kq === 'sai').length / rows.length < 0.01, rows.filter((r) => r.kq === 'sai').map((r) => r.q).join(' | '));
  assert.equal(share('bẫy', 'sai'), 0);
});

// Sáu mươi câu mới tinh hỏi một lần rồi mới dạy: đây là những câu lúc đó Sen để AI hoặc đáp nhầm.
test('nói tự nhiên, không theo mẫu nào: vẫn đúng ý', async () => {
  const { aboutApp } = await import('../js/services/sen-du-lieu.js');
  const facts = { 'lam-ngay-nghi': 'chủ bắt làm luôn chủ nhật mà không trả thêm đồng nào', 'lam-dem': 'quán em ngày nào cũng làm tới 1 giờ sáng có thêm tiền không', 'phep-nam': 'em làm 10 năm rồi được nghỉ phép bao nhiêu', 'ngay-le': 'tết ta được nghỉ mấy bữa có lương', 'vo-sinh': 'vợ em sinh em xin nghỉ được mấy ngày', 'tru-luong': 'bể cái ly mà trừ 500 đồng lương', 'bao-truoc': 'chủ cho nghỉ có 3 ngày trước thôi', 'giup-viec-nha-khac': 'đi làm giúp việc mà bắt ra tiệm rửa chén', 'lam-them-ngoai': 'em làm nhà hàng tối đi rửa chén chỗ khác được không', 'mang-the': 'công an hỏi mà em để quên thẻ ở nhà', 'tai-nan-lao-dong': 'phỏng dầu ở bếp chủ kêu tự đi bệnh viện', 'moi-gioi-phi': 'cò việc làm lấy 15 ngàn có mắc không', 'mua-the-xanh': 'có người nói lo thẻ xanh 60 ngàn có tin được không', 'tra-nha-som': 'chủ nhà không chịu trả cọc', 'lay-lai-nha': 'đang ở mà đòi lại phòng', 'on-ao': 'phòng kế bên nhậu ồn tới 2 giờ sáng', 'mat-macau-pass': 'rớt mất cái thẻ macau pass', 'gio-tau-dien': 'tàu nhẹ chạy từ mấy giờ sáng' };
  assert.deepEqual(await Promise.all(Object.entries(facts).map(async ([id, q]) => `${q} → ${factAsked(await hear(q))?.id ?? 'AI'}`)), Object.entries(facts).map(([id, q]) => `${q} → ${id}`));
  const apps = { 'xoa-tin': 'muốn gỡ bài vì cho thuê rồi', 'cai-app': 'app có bản cho iphone không', 'chu-to': 'chữ trong app bé tí', 'dang-nhap-nhanh': 'cho mẹ em xài chung tài khoản được không', 'len-ban-do': 'quán em muốn lên bản đồ app', 'goi-thoai': 'nhìn không thấy nút gọi điện đâu', 'gui-anh-chat': 'gửi hình cho người bán coi' };
  assert.deepEqual(Object.values(apps).map((q) => `${q} → ${aboutApp(q)?.id ?? 'AI'}`), Object.entries(apps).map(([id, q]) => `${q} → ${id}`));
});

test('kể dài, có số liệu riêng: để AI đọc luật rồi tính cho đúng người đó; AI bận thì mới đưa ý soạn sẵn', async () => {
  for (const [q, id] of [
    ['em làm được 2 năm rưỡi, chủ cho nghỉ khi hợp đồng còn 5 tháng, lương 9000 thì được đền bao nhiêu', 'den-bu'],
    ['mùng 2 tết em đi làm, lương tháng 10000 thì được thêm bao nhiêu', 'lam-ngay-le'],
    ['hợp đồng hai năm em mới làm được có một năm mà bị cho nghỉ thì được đền bao nhiêu', 'den-bu'],
    ['em làm nhà hàng tháng nào cũng tăng ca mà lương y vậy, chủ nói bao trọn gói rồi thì sao', 'tang-ca'],
  ]) {
    const heard = await hear(q); forgetPlace();
    assert.equal(factAsked(heard), null, q);
    assert.equal(await dataAnswer(heard), null, q);
    assert.equal((await dataAnswer(heard, { loose: true }))?.fact, id, q);
    assert.ok((await documents(heard)).sources.some((s) => s.href === `#/phap-luat/${FACTS.find((f) => f.id === id).law}`), q);
  }
  assert.match((await documents('chủ cho nghỉ khi hợp đồng còn 5 tháng lương 9000 được đền bao nhiêu')).facts, /lương tháng chia 30/, 'có cách tính thì AI mới ra được số tiền');
  assert.equal(factAsked(await hear('người ta giữ cọc của em nói nhà dơ không trả'))?.id, 'tra-nha-som');
  for (const [q, id] of [['sen ơi hợp đồng 2 năm mới làm 1 năm bị cho nghỉ được đền bao nhiêu', 'den-bu'], ['mọi người cho em hỏi cuối tháng rồi mà sếp chưa trả lương thì bao lâu là trễ', 'han-tra-luong']]) assert.equal(factAsked(await hear(q))?.id, id, q); // lời chào không tính là kể dài
  assert.equal(factAsked(await hear('lương 12000 tăng ca một giờ bao nhiêu'))?.id, 'tang-ca'); // hỏi gọn thì vẫn đáp ngay
});
