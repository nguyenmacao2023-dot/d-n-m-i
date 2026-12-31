// Bài học rút ra khi hỏi Sen hơn 10.000 câu tự sinh từ mọi dữ liệu trong ứng dụng (tools/sen-10000.mjs): địa điểm, cơ quan, xe buýt, ngày lễ, nghề, đồ cần mua.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '', pathname: '/' };
globalThis.fetch = async (url) => { const file = String(url).match(/assets\/.*?\.json/)?.[0]; return file ? new Response(readFileSync(new URL(`../${file}`, import.meta.url))) : Response.json([]); };
const nhanh = await import('../js/core/sen-nhanh.js');
const { fold } = await import('../js/core/format.js');
const { aboutApp, onlyHow } = await import('../js/core/sen-app.js');
const { dataAnswer, todayFacts } = await import('../js/services/sen-du-lieu.js');
const { dayNumber } = await import('../js/core/lunar.js');
const { eventsFrom } = await import('../js/data/holidays.js');

const ask = async (q) => { const a = await dataAnswer(q); return { text: a?.content ?? '', to: (a?.cards ?? []).map((c) => c.href).join(' '), ai: !a }; };
const each = async (list) => { for (const [q, text, to] of list) { const a = await ask(q); assert.match(a.text, text, `${q} → ${a.text}`); if (to) assert.ok(a.to.includes(to), `${q} → ${a.to}`); } };

// Có nhánh chỉ cho hiện nơi đã có ảnh: nơi đang ẩn thì Sen không dẫn tới, nên câu hỏi về nơi đó phải để AI nói thật.
const { loadSpots, knownPlaces } = await import('../js/services/sen-cho-nao.js');
await loadSpots();
const shown = (name) => knownPlaces().some((p) => fold(p.name).includes(fold(name)) || p.zh?.includes(name));
const eachShown = async (list) => { for (const [name, ...row] of list) if (shown(name)) await each([row]); else assert.ok((await ask(row[0])).ai, `${row[0]}: nơi này đang ẩn`); };

test('gọi đúng tên một nơi thì phải ra đúng nơi đó, dù tên ngắn, tên chữ Hán hay nằm trong tên khác', async () => { await eachShown([
  ['M8', 'M8 ở đâu', /M8/, '#/dia-diem/m8-macau'], ['Medan', 'đường tới Medan', /Medan/, 'medan'], ['藥山寺', '藥山寺 ở đâu', /藥山寺/], ['LUNA', 'luna ở đâu', /LUNA/],
]); await each([
  ['Nova Mall ở đâu', /Nova Mall/, '#/dia-diem/'], ['đường tới MGM Macau', /MGM/, '#/dia-diem/'], ['蓮峯廟 ở đâu', /Lin Fong/, '#/dia-diem/'],
  ['địa chỉ Red Market', /Red Market/, '#/dia-diem/'],
  ['Cảnh sát An ninh Công cộng ở đâu', /trụ sở/, '#/co-quan/canh-sat-an-ninh'], ['Trạm y tế Fai Chi Kei nằm ở khu nào', /Trạm y tế Fai Chi Kei/, '#/co-quan/y-te-fai-chi-kei'],
]); });

test('hỏi số điện thoại, giờ mở cửa, làm gì, bán gì thì trả lời đúng điều đó, không chỉ đọc địa chỉ', async () => {
  await each([
    ['số điện thoại Cục Hành chính và Công vụ', /2832 3623/, 'tel:28323623'], ['số điện thoại Trạm y tế Fai Chi Kei', /\d{4} \d{4}/, '#/co-quan/y-te-fai-chi-kei'],
    ['Trung tâm Dịch vụ Cục Dân sự khu Trung tâm mở cửa mấy giờ', /9:00–18:00/, '#/co-quan/'], ['Cục Nhận dạng mở cửa mấy giờ', /chưa có giờ/, 'tel:28370777'], ['thứ bảy Thư viện Patane có mở cửa không', /thứ Bảy|\d:\d\d/i, 'thu-vien-patane'], ['pháo đài và hải đăng guia mấy giờ đóng cửa', /\d+:\d\d/],
    ['Cục Nhận dạng làm gì', /thẻ|căn cước|hộ chiếu/i], ['Robuchon au Dôme là chỗ gì', /nhà hàng/i], ['Barra Station (LRT) là chỗ gì', /ga tàu/i], ['Robuchon au Dôme mở cửa mấy giờ', /chưa (ghi|có) giờ|\d:\d\d/],
  ]);
  assert.match((await ask('Cục Nhận dạng ở đâu')).text, /Praia Grande/);
});

test('AI được cho biết nơi người ta nhắc tới là loại gì, ở đâu', async () => {
  await dataAnswer('Robuchon au Dôme nấu có ngon không');
  assert.match(todayFacts('Robuchon au Dôme nấu có ngon không'), /Robuchon au Dôme \(nhà hàng.*Bán đảo Macao/i);
});

test('mọi số tuyến có thật đều nhận ra, và hỏi giờ chạy kiểu nào cũng hiểu', async () => {
  const { routes } = JSON.parse(readFileSync(new URL('../assets/data/bus.json', import.meta.url)));
  for (const r of routes) for (const q of [`xe ${r.id} đi đâu`, `xe buýt số ${r.id} chạy tuyến nào`, `tuyến ${r.id}`, `giờ chạy xe ${r.id}`]) assert.equal(nhanh.busAsked(q), r.id.toLowerCase(), q);
  await each([['giờ chạy xe 5', /\d\d:\d\d/, 'tuyen/5'], ['xe H1 đi đâu', /H1/, 'tuyen/H1']]);
  for (const q of ['xe 2 bánh cũ', 'mua xe 50cc', 'xe 3 bánh chở hàng', 'phòng 3 người']) assert.equal(nhanh.busAsked(q), null, q);
});

test('hỏi xe theo tên trạm: tra được mọi trạm trên biển', () => each([
  ['xe nào tới Ponte 16', /Ponte 16.*\d/, '#/xe-buyt'], ['trạm Công ty Điện lực CEM có xe gì', /Điện lực CEM.*\d/, '#/xe-buyt'], ['xe nao toi truong dua xe kart coloane', /kart Coloane.*\d/i, '#/xe-buyt'],
  ['trạm trạm y tế Ocean Gardens có xe gì', /Ocean Gardens.*\d/, '#/xe-buyt'], ['từ Khu Cam Lùng tới Đại học Thành phố Macao đi xe gì', /Đại học Thành phố Macao/, '#/xe-buyt'],
  ['đi từ Làng Coloane và nhà nguyện Thánh Phanxicô Xaviê tới Cửa khẩu', /Cửa khẩu/, '#/xe-buyt'],
]));

test('ngày lễ: hỏi lễ nào, kiểu nào cũng ra đúng ngày, và nói rõ Macao có nghỉ không', async () => {
  for (const e of eventsFrom(dayNumber(2027, 1, 2)).filter((x) => x.official)) {
    const name = e.name.replace(/\s*\(.*?\)/g, '').replace(/ \d+\/\d+$/, '');
    for (const q of [`${name} là ngày mấy`, `${name} rơi vào thứ mấy`, `bao giờ tới ${name}`, `còn bao nhiêu ngày nữa tới ${name}`]) assert.ok((await ask(q)).text.includes(e.name), `${q} → ${(await ask(q)).text}`);
  }
  await each([['Thanh minh có được nghỉ không', /bắt buộc/, '#/lich'], ['Tết Đoan Ngọ có được nghỉ không', /không phải ngày nghỉ bắt buộc/], ['Giỗ Tổ Hùng Vương có được nghỉ không', /không có trong lịch nghỉ/], ['mùng 2 tết là ngày mấy', /Mùng 2 Tết/]]);
  assert.ok((await ask('trung thu nên tặng gì')).ai);
});

test('tìm đúng một nghề, đồ cũ, đồ ăn cần mua: tra ngay, không phải chờ AI', async () => {
  for (const q of ['tìm việc phụ bếp', 'có ai tuyển bồi bàn không', 'mình muốn xin làm bảo vệ', 'co ai tuyen lai xe khong']) assert.ok((await ask(q)).to.includes('viec-lam'), q);
  for (const [q, item] of [['có nồi cơm điện cũ không', 'nồi cơm điện'], ['có tivi cũ không', 'tivi'], ['tìm mua cà phê việt', 'cà phê việt']]) assert.equal(nhanh.itemWanted(q), item, q);
  for (const q of ['tìm mua nước mắm', 'tìm mua cà phê việt', 'có laptop cũ không']) assert.ok((await ask(q)).to.includes('kham-pha?q='), `${q} → ${(await ask(q)).to}`);
  for (const q of ['xin làm quen', 'tìm việc cho chồng em biết sửa điện lạnh mà không biết tiếng', 'có chuyện cũ không muốn nhắc']) assert.ok((await ask(q)).ai, q);
});

test('loại nơi gần một khu, hay hỏi "ở Macao có … không"', async () => {
  for (const q of ['phòng khám gần Khu Công Viên Núi', 'chùa gần Khu Cam Lùng', 'ở Phố cổ Taipa có thư viện nào không', 'ga lrt gần Hải Dương', 'tìm chỗ chơi cho con nít ở Trung tâm Taipa', 'ở macao có rạp chiếu phim không', 'ở macao có bệnh viện không', 'ở Khu Cam Lùng có chỗ bán sim nào không', 'tiệm sửa đồ gần Trung tâm Taipa'])
    assert.ok(!(await ask(q)).ai, q);
  for (const q of ['nhà em có chùa không', 'có cho nợ không', 'có chợ nên ồn không ngủ được']) assert.ok((await ask(q)).ai, q);
});

test('hỏi thủ tục: đúng việc đang hỏi', async () => {
  await each([['đi cấp cứu cần giấy tờ gì', /hộ chiếu.*999|999.*hộ chiếu/s, 'tel:999'], ['đi cấp cứu tốn bao nhiêu tiền', /60 MOP/, 'tel:120'], ['mở tài khoản một cửa làm ở đâu', /Một cửa/, 'viec=mot-cua']]);
  assert.equal(nhanh.taskAsked('khi nào người Việt phải nộp phiếu lý lịch tư pháp số 2'), null);
  assert.equal(nhanh.taskAsked('mất hộ chiếu khi đang ở Việt Nam thì sao'), null);
  assert.equal(nhanh.taskAsked('mất hộ chiếu việt nam'), 'mat-ho-chieu');
  assert.match((await ask('em bị ngất xỉu, gọi cấp cứu')).text, /^Khẩn cấp/);
});

test('câu tiếng Quảng: hỏi "nói … với người bản xứ sao", và câu gọi cấp cứu', () => each([
  ['nói xin chào với người bản xứ sao', /你好/], ['nói cẩn thận với người macao thế nào', /小心/], ['làm ơn gọi xe cấp cứu tiếng quảng nói sao', /唔該叫救護車/, 'tel:999'],
]));

test('đổi tiền: "100 đồng macao" là pataca, không phải tiền Việt', () => {
  for (const q of ['100 đồng macao bằng bao nhiêu tiền việt', '500 dong macao bang bao nhieu tien viet']) assert.deepEqual(nhanh.parseMoney(q)?.from, 'MOP', q);
});

test('đọc lại đúng tên một mục hướng dẫn thì mở mục đó', () => {
  for (const [q, id] of [['nhắn tin cho người khác', 'nhan-tin'], ['làm sao để dùng bản đồ', 'ban-do'], ['cách chỉ đường tới một nơi', 'chi-duong'], ['đăng tin mình đang cần', 'tin-can'], ['cho cửa hàng nổi trên bản đồ', 'cho-noi'], ['mình muốn xem xe buýt', 'xe-buyt']]) {
    const d = aboutApp(q); assert.equal(d?.id, id, q); assert.ok(onlyHow(q, d), q);
  }
});

test('tên nơi dài, tên trạm, tên khu có gạch nối: không bị một chữ quen trong tên kéo đi chỗ khác', () => each([
  ['trạm y tế khu a làm gì', /Trạm y tế Khu A/, '#/co-quan/y-te-khu-a'], ['thứ bảy Hải quan Macao có mở cửa không', /Hải quan Macao/, 'hai-quan'], ['紅街市 ở đâu', /Chợ Đỏ/], ['Skypark Macau Tower ở đâu', /Skypark/],
  ['xe nào tới chợ patane', /Chợ Patane.*\d/, '#/xe-buyt'], ['xe nào tới vòng xoay concórdia', /Vòng xoay Concórdia.*\d/, '#/xe-buyt'], ['từ vòng xoay ba ngọn đèn qua vườn camões bằng xe nào', /Ba Ngọn Đèn.*Camões/, '#/xe-buyt'],
  ['tìm phòng gần Hắc Sa – Trúc Loan', /tin/, 'tim-tro'], ['ở casino tròn có quán bar nào không', shown('Cinnebar') ? /nè/ : /chưa có chỗ nào/], ['tìm rạp chiếu phim ở khu công viên núi', /nè/], ['o pho co taipa co thu vien nao khong', /nè/],
  ['số điện thoại công viên hà hiền', /chưa có số/, '#/co-quan/'], ['cục cứu hỏa ở chỗ nào', /Cục Cứu hỏa/, 'tel:119'], ['công viên tống ngọc sinh là chỗ gì', /công viên/],
]));

test('trạm tên có chữ "Cấp cứu": hỏi xe thì kể tuyến, còn kêu cứu vẫn ra số khẩn cấp', async () => {
  await each([['trạm cấp cứu bệnh viện nhân bá tước có xe gì', /Cấp cứu bệnh viện Nhân Bá Tước.*\d/, '#/xe-buyt'], ['xe nào tới cấp cứu bệnh viện nhân bá tước', /Cấp cứu bệnh viện Nhân Bá Tước.*\d/, '#/xe-buyt']]);
  for (const q of ['gọi xe cấp cứu', 'đưa đi cấp cứu bệnh viện nhân bá tước', 'bị tai nạn ở trạm cấp cứu bệnh viện nhân bá tước']) assert.match((await ask(q)).text, /^Khẩn cấp/, q);
});

test('không có xe hợp thì nói thật, vẫn chỉ các tuyến gần đó', async () => {
  await each([['xe nào tới Hong Kong–Zhuhai–Macao Bridge', /không có trạm/, '#/xe-buyt']]);
  assert.match((await ask('chuyến cuối xe 2 mấy giờ')).to, /tuyen\/2/);
  assert.match((await ask('cháy nhà rồi gọi cục cứu hỏa')).text, /^Khẩn cấp/);
});

test('nghề nào cũng tìm được, kể cả tên nghề có chữ quen', async () => {
  for (const w of ['bán hàng', 'đầu bếp', 'phiên dịch', 'làm bánh', 'giúp việc nhà']) for (const q of [`tìm việc ${w}`, `mình muốn xin làm ${w}`]) { assert.equal(nhanh.tradeAsked(q), w, q); assert.ok((await ask(q)).to.includes('viec-lam'), q); }
});

test('câu tiếng Quảng trùng nghĩa: đúng câu được hỏi, có hai cách nói thì đưa cả hai', () => each([
  ['cảm ơn tiếng quảng nói sao', /唔該[^]*多謝|多謝[^]*唔該/], ['xin lỗi tiếng quảng nói sao', /唔好意思/], ['làm ơn chỉ cho tôi tiếng quảng nói sao', /唔該教我/],
]));

test('tài liệu đưa cho AI: gọi đúng tên điểm tham quan thì có bài về nơi đó', async () => {
  const { searchDocs } = await import('../js/services/sen-tra.js');
  for (const [q, id] of [['Tháp Macao có gì hay', 'thap-macao'], ['vuon camoes co dang di khong', 'vuon-camoes'], ['khiếu nại công ty đưa đi làm nước ngoài', 'vn-khieu-nai-cong-ty-dua-di']]) { assert.equal(searchDocs(q)[0]?.id, id, q); assert.ok((await ask(q)).ai || !(await ask(q)).to.includes('khieu-nai-lao-dong'), q); }
  assert.equal(nhanh.isSmallTalk('khu vui choi tre em o dau'), false);
});

test('tên mục hướng dẫn hai chữ, hay có đuôi "trong ứng dụng"', () => {
  for (const [q, id] of [['làm sao để gọi thoại trong ứng dụng', 'goi-thoai'], ['lam sao de dang nhap', 'dang-nhap'], ['bình luận ở chỗ nào trong app', 'binh-luan'], ['mình muốn quanh đây', 'quanh-day']]) assert.equal(aboutApp(q)?.id, id, q);
  for (const q of ['chợ đỏ ở đâu', 'cho do o dau']) assert.equal(aboutApp(q), null, q);
});

test('những câu lẻ còn sót', async () => {
  await each([
    ['cho xin sđt robuchon au dome', /Robuchon/, '#/dia-diem/'], ['xe nào từ cửa khẩu đi khu sân bay macao', /từ .*Quan Áp.* tới .*bay.*đi xe \w+ nè/, 'tuyen/'], ['xe nào tới Mong-Há', /Dốc Bạc Cai.*\d/, '#/xe-buyt'], ['xe nào tới lam mau', /Lam Mau.*\d/, '#/xe-buyt'],
    ['ở chợ già hòn có chỗ bán sim nào không', /ạ|nè/], ['nói làm ơn gọi xe cấp cứu với người bản xứ sao', /唔該叫救護車/, 'tel:120'], ['500 te bang bao nhieu tien viet', /Tỷ giá|tỷ giá/, 'ty-gia'], ['vòng xoay ba ngọn đèn là chỗ gì', /Vòng xoay Ba Ngọn Đèn/, 'vong-xoay-ba-ngon-den'],
    ['khu vui choi tre em o dau', /nè|ạ/],
  ]);
  assert.equal(aboutApp('minh muon dang nhap')?.id, 'dang-nhap');
  assert.equal(aboutApp('bao meo o cho nao trong app')?.id, 'bao-meo');
  for (const q of ['mình đang nói chuyện với bạn', 'chồng em đang nói xấu em', 'cho nội thất cũ', 'em dang noi tieng viet ma', 'bật nói tiếng việt', 'tối nay nói gì đây']) assert.notEqual(aboutApp(q)?.id, 'cho-noi', q);
  for (const q of ['tắt nổi', 'cửa hàng đang nổi', 'lượt nổi mỗi ngày mấy lần', 'cho noi sao', 'cho quán nổi lên sao']) assert.equal(aboutApp(q)?.id, 'cho-noi', q);
  assert.equal(nhanh.tripAsked('xe nào qua cầu tây loan'), null);
  assert.equal(nhanh.paperAsked('người đang ở Macao còn hạn, giấy tờ còn hiệu lực và cần ở thêm'), null);
  assert.match((await ask('tieng quang "mot ngay uong may lan?" noi the nao')).text, /一日食幾多次/);
  await ask('phòng ở cam lùng');
  assert.ok(!(await ask('lao động nước ngoài được qua cửa khẩu bằng quét mống mắt thì sao')).to.includes('danh-muc'), 'đang xem phòng mà hỏi câu dài chuyện khác thì không phải lọc tiếp');
});

test('hỏi mẫu trong hơn 10.000 câu tự sinh: không câu nào đáp sai, gần như câu nào cũng có sẵn thông tin', async () => {
  const { make, grade } = await import('../tools/sen-10000.mjs');
  const all = await make();
  assert.ok(all.length > 8000, `còn ${all.length} câu`);
  const rows = await grade(all, (k) => k % 53 === 7);
  assert.deepEqual(rows.filter((r) => r.kq === 'sai').map((r) => `${r.loai}: ${r.q} → ${r.a}`), []);
  assert.ok(rows.filter((r) => r.kq === 'ai-').length <= rows.length * 0.02, 'nhiều câu AI phải tự đoán');
});

test('câu nói đời thường: không trả lời lạc điều được hỏi', async () => {
  assert.ok((await ask('chợ đỏ mấy giờ đông nhất')).ai, 'hỏi giờ đông khách, không phải hỏi ở đâu');
  assert.ok((await ask('trễ giờ làm muốn ra trạm y tế buổi tối có mở không')).ai, 'hỏi giờ mở, không phải hỏi thủ tục khám');
  for (const q of ['thuế thu nhập lương 8000 mop đóng bao nhiêu', 'hút thuốc phạt 1500 mop hay bao nhiêu']) assert.equal(nhanh.parseMoney(q), null, q);
  assert.deepEqual(nhanh.parseMoney('lương 8000 mop bằng bao nhiêu tiền việt')?.from, 'MOP');
  await each([
    ['tết này em được nghỉ mấy ngày', /3 ngày.*6\/2.*8\/2/s, '#/lich'], ['tết âm macao nghỉ mấy ngày', /3 ngày/, '#/lich'],
    ['gửi tiền về việt nam chỗ nào rẻ nhất', /So chỗ gửi tiền|gửi tiền/i], ['mua nước mắm ở đâu', /nước mắm/, 'kham-pha?q='],
  ]);
  for (const q of ['gửi tiền về việt nam chỗ nào rẻ nhất', 'tìm chỗ gửi tiền về việt nam ở hắc sao bản']) assert.match((await ask(q)).text, /bản đồ trong ứng dụng chưa có tiệm chuyển tiền.*nhận được nhiều nhất/s, q);
});

test('hỏi một tuyến có qua một chỗ không thì nói có hay không, kèm trạm', async () => {
  await each([
    ['xe 26a có qua chợ đỏ không', /tuyến 26A.*Chợ Đỏ/i, 'tuyen/26A'], ['xe buýt số 3 có tới cửa khẩu không', /Dạ có.*tuyến 3 .*trạm/i, 'tuyen/3'],
    ['tuyến 26A có đi sân bay không', /tuyến 26A/i, 'tuyen/26A'], ['xe 3 có ra hắc sa không', /tuyến 3 không/i, 'tuyen/3'],
  ]);
  assert.equal(nhanh.busAsked('xe 26a có qua chợ đỏ không'), '26a');
});

test('hỏi xe chạy đêm thì kể các tuyến đêm kèm giờ', async () => {
  for (const q of ['xe nào chạy cả đêm', 'có xe buýt đêm không', 'xe buýt nào chạy khuya', 'nửa đêm còn xe buýt không', 'tuyến xe đêm']) { const a = await ask(q); assert.match(a.text, /N1A: chạy vòng.*\d\d:\d\d/s, `${q} → ${a.text}`); }
  for (const q of ['đêm nay trời lạnh không', 'làm ca đêm về bằng xe gì']) assert.doesNotMatch((await ask(q)).text, /N1A/, q);
});

test('nói theo thói quen mà vẫn ra đúng thứ đang có trong ứng dụng', () => each([
  ['lễ phục sinh macao nghỉ không', /Thứ Sáu Tuần Thánh.*26\/3/s, '#/lich'], ['phục sinh năm sau ngày nào', /Tuần Thánh/, '#/lich'],
  ['từ sân bay về hựu hán có mấy cách', /tuyến/i, 'xe-buyt'], ['từ sân bay ra cửa khẩu có mấy cách đi', /tuyến|đi xe (AP1|N2)/i, 'xe-buyt'],
  ['muốn đi bar nhẹ nhàng ở taipa', shown('Old Taipa Tavern') ? /Bar/ : /chưa có chỗ nào/, '#/'], ['chỗ ngắm hoàng hôn đẹp', /Quan Âm/, '#/dia-diem/'], ['có chỗ nào ngắm hoàng hôn đẹp mà không tốn tiền', /chưa rõ chỗ nào.*Quan Âm/s, '#/dia-diem/'],
  ['trời mưa thì đi đâu chơi trong nhà', /Bảo tàng/, '#/dia-diem/'], ['khu nhà taipa ở đâu', /Dãy nhà Bồ Đào Nha/, 'nha-taipa'],
]));

test('AI lỡ nói "Sen chưa có danh sách" mà kết quả hiện ngay dưới thì bỏ câu đó đi', async () => {
  const { withoutDenial } = await import('../js/core/sen-loi.js');
  assert.equal(withoutDenial('Sen chưa có danh sách quán bún bò ở Macao để biết chỗ nào nấu giống Huế nhất. Bạn muốn Sen tìm quán bún bò gần đây không?'), '');
  assert.equal(withoutDenial('Sen chưa có lịch sự kiện cuối tuần trong tay, bạn muốn Sen kiếm ý tưởng đi chơi không nè?'), '');
  assert.equal(withoutDenial('Hình bị mờ hả bạn? Sen chưa rõ phần này, bạn xem mục Trợ giúp nha.'), 'Hình bị mờ hả bạn?');
  for (const s of ['Thời gian gửi đồ còn tùy hãng, Sen chưa có số chắc. Bạn hỏi thẳng họ nha.', 'Thèm bún bò Huế hả, mấy quán này nè.', 'Ứng dụng chưa có gọi trực tiếp cho người bán.']) assert.equal(withoutDenial(s), s);
});

test('mẫu tra cứu dặn AI ghi vào look thì ứng dụng phải trả lời được', async () => {
  const guide = readFileSync(new URL('../supabase/functions/sen/index.ts', import.meta.url), 'utf8');
  for (const look of ['chỗ ngắm hoàng hôn ở đâu', 'xe buýt đêm', 'bảo tàng ở đâu', 'quán bar ở đâu']) { assert.ok(guide.includes(`"${look}"`), look); assert.ok(!(await ask(look)).ai, look); }
  assert.ok(guide.includes('"xe buýt số [26A] có qua [Chợ Đỏ] không"'));
  assert.ok(!(await ask('xe buýt số 26A có qua Chợ Đỏ không')).ai);
  assert.match(guide, /Đã ghi look thì reply đừng nói "Sen chưa có"/);
  assert.match(guide, /không nói tiếng nào.*tiếng Quảng Đông/);
  assert.match(guide, /chưa có danh sách đó, mời họ hỏi bà con ở mục Cộng đồng/);
});

test('nói kiểu khác mà cùng một chuyện: trễ lương, so hai tuyến xe', async () => {
  for (const q of ['chủ trễ lương 2 tháng rồi', 'công ty chậm lương hoài', 'chủ giam lương em', 'chủ khất lương', 'hai tháng nay chưa được trả lương']) assert.match((await ask(q)).to, /viec=khieu-nai-lao-dong/, q);
  for (const q of ['lương trễ một ngày thì sao mà lo', 'chậm chân mất việc lương cao']) assert.doesNotMatch((await ask(q)).to, /viec=khieu-nai-lao-dong/, q);
  await each([['xe 3 với 3x khác gì nhau', /tuyến 3 đi từ Cửa khẩu Quan Áp đến.*tuyến 3X chạy vòng/s, 'tuyen/3X'], ['tuyến 26 và 26A khác nhau sao', /tuyến 26 .*tuyến 26A/s, 'tuyen/26A']]);
});

test('hỏi đi Hồng Kông, Chu Hải: không phải nơi trong Macao nên để AI nói, đừng kể trạm gần cây cầu', async () => {
  for (const q of ['đi hồng kông bằng gì', 'từ cửa khẩu đi Chu Hải bằng xe gì', 'xe nào tới hong kong']) assert.ok((await ask(q)).ai, `${q} → ${(await ask(q)).text}`);
  await each([['xe nào tới cửa khẩu cầu hồng kông chu hải macao', /Cửa khẩu cầu Hồng Kông.*101/s, '#/xe-buyt']]);
});
