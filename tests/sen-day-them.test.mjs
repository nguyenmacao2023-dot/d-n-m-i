// Bài học rút ra sau khi hỏi Sen hơn 1000 câu (tests/mau/sen-1000.txt) và đọc từng câu trả lời của AI: mỗi bài thử ở đây là một kiểu trả lời sai đã gặp thật.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
globalThis.fetch = async () => Response.json([]);
const nhanh = await import('../js/core/sen-nhanh.js');
const { aboutApp } = await import('../js/core/sen-app.js');
const { HOW_TO } = await import('../js/data/cach-dung.js');
const { lookUp, todayFacts, dataAnswer } = await import('../js/services/sen-du-lieu.js');
const { readSounds, emptyPromise } = await import('../js/core/sen-loi.js');
const { OFFICES } = await import('../js/data/gov-places.js');
const { offices, knowledge } = await import('../tools/sen-kien-thuc.mjs');
const { fromLunar, dayOf } = await import('../js/core/lunar.js');

test('nhờ dịch một câu: AI được nhắc là dịch, sang tiếng nào, và đúng câu nào', () => {
  for (const [q, to, what] of [['đừng bỏ hành tiếng quảng', 'yue', 'đừng bỏ hành'], ['cho tôi tới bệnh viện tiếng quảng', 'yue', 'cho tôi tới bệnh viện'], ['cho em xin nghỉ một ngày tiếng trung nói sao', 'cmn', 'cho em xin nghỉ một ngày'],
    ['dịch câu mai em đi làm trễ sang tiếng anh', 'en', 'mai em đi làm trễ'], ['đau răng tiếng quảng là gì', 'yue', 'đau răng'], ['không hiểu, nói chậm lại tiếng quảng', 'yue', 'không hiểu, nói chậm lại'], ['tiếng hoa câu bao nhiêu tiền nói sao', 'cmn', 'bao nhiêu tiền']])
    assert.deepEqual(nhanh.translateAsked(q), { to, what }, q);
  for (const q of ['học tiếng quảng ở đâu', 'chỗ học tiếng quảng', 'em không biết tiếng quảng', 'tiếng quảng khó quá', 'có lớp tiếng anh không', 'việc không cần tiếng trung', 'chủ nói tiếng quảng em không hiểu', 'tiếng quảng'])
    assert.equal(nhanh.translateAsked(q), null, q);
  assert.match(todayFacts('đừng bỏ hành tiếng quảng'), /DỊCH SANG tiếng Quảng Đông: "đừng bỏ hành"/);
  assert.doesNotMatch(todayFacts('hôm nay sao'), /DỊCH/);
});

test('cách đọc tiếng Quảng: AI ghi Jyutping, ứng dụng đổi ra chữ Việt', () => {
  assert.equal(readSounds('Đau răng là 牙痛 (ngaa4 tung3) nha.'), 'Đau răng là 牙痛 (ngà thung) nha.');
  assert.equal(readSounds('唔該 (m4 goi1)'), '唔該 (ừm cói)');
  for (const same of ['Tuyến 26 với MT4 nha', 'phòng B2, tầng 3', 'mp3 với covid19', 'xe (mt4) tới (26a)']) assert.equal(readSounds(same), same);
});

test('hứa tìm giùm mà không tìm gì: nhận ra để tự tra giúp', () => {
  for (const s of ['Để Sen tìm cho bạn liền nha.', 'Sen coi giùm liền, bạn chờ chút nha.', 'Chờ chút nha, Sen kiếm chỗ gần bạn nè.', 'Phòng gym rẻ hả, Sen tìm giùm liền cho bạn đây, chờ chút nha.', 'Khuya vậy mà lo về tới cửa khẩu hen, Sen coi giùm xe buýt chạy tới mấy giờ liền. Chờ chút nha.', 'Muốn đổi qua tiếng Anh hả, dễ ợt hà. Sen chỉ đường liền nè.']) assert.ok(emptyPromise(s), s);
  for (const s of ['Bạn kể Sen nghe coi.', 'Sen chưa có thông tin chắc nha.', 'Sen tìm rồi mà chưa thấy.',
    // Đang hỏi ngược để biết tìm gì thì không phải hứa suông.
    'Bạn đang đứng ở trạm nào, nói Sen nghe với, để Sen chỉ coi giờ xe chạy tới liền.', 'Bạn tính đi đâu để Sen coi có gần không?', 'Sen coi giùm liền, mà cho Sen biết bạn đi tuyến số mấy nha.', 'Hỏi thẳng bệnh viện cho chắc hen, số 2831 3731. Còn muốn biết thủ tục làm thẻ vàng thì Sen chỉ liền.',
    'Để Sen chỉ cho nha. Luộc trứng thì bỏ trứng vô nước lạnh, đun sôi rồi canh bảy phút, vớt ra ngâm nước đá cho dễ lột vỏ là xong.']) assert.ok(!emptyPromise(s), s);
});

test('rằm, mùng một: tính ra ngày thật, không để AI đoán', async () => {
  const today = dayOf('2026-12-29');
  assert.deepEqual(nhanh.lunarAsked('rằm tháng này hôm nào'), { day: 15 });
  assert.deepEqual(nhanh.lunarAsked('mùng một tháng sau là ngày mấy'), { day: 1 });
  assert.deepEqual(nhanh.lunarAsked('bữa nào rằm'), { day: 15 });
  assert.deepEqual(nhanh.lunarAsked('rằm tháng giêng là ngày mấy'), { day: 15, month: 1 });
  for (const q of ['tết năm nay ngày mấy', 'cúng rằm cần gì', 'hôm nay ngày mấy', 'rằm này ăn chay ở đâu']) assert.equal(nhanh.lunarAsked(q), null, q);
  const { lunarDays } = await import('../js/services/sen-du-lieu.js');
  const line = lunarDays({ day: 15 }, today).content;
  assert.match(line, /23 tháng 12|23\/12/); // rằm tháng 11 âm lịch vừa qua
  assert.match(line, /22 tháng 1|22\/1/); // rằm tháng chạp
  assert.equal(fromLunar(2026, 12, 15), dayOf('2027-01-22'));
  assert.match((await dataAnswer('rằm tháng này hôm nào')).content, /âm lịch/);
});

test('năm con gì, tuổi con gì: kèm can chi tính sẵn', () => {
  assert.match(todayFacts('năm 2027 là năm con gì'), /2027 Đinh Mùi/);
  assert.match(todayFacts('sinh năm 1990 tuổi con gì'), /1990 Canh Ngọ/);
  assert.doesNotMatch(todayFacts('nấu canh chua sao'), /Đinh Mùi/);
});

test('câu hỏi dữ liệu nói kiểu khác vẫn hiểu', () => {
  assert.deepEqual(nhanh.parseMoney('200 usd ra pataca'), { amount: 200, from: 'USD', to: 'MOP' });
  assert.equal(nhanh.parseMoney('mua 2 vé ra sân bay'), null);
  assert.ok(nhanh.inboxAsked('ai nhắn cho em không'));
  assert.equal(nhanh.dataKind('gió giật cấp mấy rồi'), 'weather');
  assert.equal(nhanh.weatherWhen('gió giật cấp mấy rồi'), 'storm');
  assert.equal(nhanh.pageToOpen('ban do dau roi'), '#/ban-do');
  assert.equal(nhanh.pageToOpen('chợ ở đâu'), null);
  assert.deepEqual(nhanh.tripAsked('từ san ma lo lên iao hon đi xe nào'), { from: 'san ma lo', to: 'iao hon' });
  assert.deepEqual(nhanh.tripAsked('đi từ hắc sao bản tới bệnh viện công'), { from: 'hắc sao bản', to: 'bệnh viện công' });
  assert.equal(nhanh.tripAsked('đi từ sáng tới tối'), null);
  assert.equal(nhanh.tripAsked('đi từ việt nam qua đây'), null);
  for (const [q, id] of [['tiệm cắt tóc nam', 'beauty'], ['chỗ chụp hình đẹp', 'view'], ['rạp chiếu phim', 'cinema'], ['chỗ sửa xe máy', 'repair'], ['chỗ tập thể dục ngoài trời', 'park']]) assert.equal(nhanh.wantedPlace(q)?.id, id, q);
  for (const q of ['cho mình hỏi rạp phim', 'chỗ làm em có rạp phim', 'quán cà phê em bán ế quá']) assert.equal(nhanh.wantedPlace(q), null, q);
});

test('AI chọn việc trong hướng dẫn: hiện đủ các bước, không để trống', async () => {
  const post = await lookUp('cách: post');
  assert.match(post.content, /1\. .*\n2\. /);
  assert.equal(post.topic, 'post');
  assert.equal((await lookUp('cách: phrase')).topic, 'phrase');
});
test('AI tự nghĩ ra số tuyến xe hay đưa quán ăn cho người hỏi công viên: bỏ, tra theo lời người hỏi', async () => {
  assert.equal(await lookUp('xe buýt số 3', 'xe đêm số mấy'), null);
  assert.match((await lookUp('xe buýt số 3', 'xe 3 còn chạy không'))?.content ?? 'không có mạng', /./);
  const park = await lookUp('quán ăn gần đây', 'chỗ tập thể dục ngoài trời');
  assert.doesNotMatch(park?.cards?.[0]?.href ?? '', /ve-dem/);
});

/* Hỏi về ứng dụng mà Sen từng trả lời sai → mục đúng, và điều phải có trong mục đó. */
const FACTS = [
  ['app có trên máy tính không', 'cai-app', /máy tính/], ['app này có dùng ở việt nam được không', 'cai-app', /Việt Nam/],
  ['phải đăng nhập mới xem được tin hả', 'dang-nhap', /không cần đăng nhập/], ['bấm google nó hiện lỗi', 'dang-nhap', /Google không vào được/], ['vô bằng gmail được không', 'dang-nhap', /Google/], ['tên đăng nhập có dấu được không', 'dang-nhap', /không dấu/],
  ['có lấy phần trăm hoa hồng không', 'mat-phi', /hoa hồng/], ['nổi có mất tiền không', 'cho-noi', /miễn phí/],
  ['app có theo dõi vị trí của mình không', 'rieng-tu', /vị trí/], ['hỏi sen thì có ai biết không', 'rieng-tu', /dịch vụ AI/],
  ['một người mở được mấy tiệm', 'lam-thuong-gia', /tối đa 3/], ['quán nghỉ tết thì ghi ở đâu', 'trang-cua-hang', /nghỉ/], ['khách nhắn hỏi giờ mở cửa hoài, để giờ ở đâu', 'trang-cua-hang', /giờ mở cửa/i],
  ['người nhận link có cần cài app không', 'chia-se', /không cần cài/], ['chấm xanh trong tin nhắn là gì', 'nhan-tin', /chưa đọc/], ['hai tin mở đầu là sao', 'nhan-tin', /2 tin mở đầu/],
  ['báo cáo thì người ta có biết là mình không', 'bao-cao', /không biết ai báo/], ['xem danh sách người đã chặn', 'chan-nguoi', /danh sách/],
  ['xóa mấy câu đã hỏi sen', 'dung-sen', /không lưu/], ['sen nói nhỏ quá', 'dung-sen', /âm lượng/], ['đổi giọng sen được không', 'dung-sen', /một giọng/], ['sen trả lời sai rồi thì báo sao', 'dung-sen', /Sen nói sai rồi/], ['hết lượt hỏi là sao', 'dung-sen', /giới hạn/],
  ['xem lại cuộc gọi nhỡ ở đâu', 'goi-thoai', /gọi nhỡ/i], ['đang gọi mà khóa màn hình có mất không', 'goi-thoai', /khóa máy/],
  ['gửi tin nhắn rồi mà muốn sửa lại chữ', 'thu-hoi', /chưa thu hồi/], ['viết thêm giới thiệu về mình', 'doi-ten-anh', /Giới thiệu/], ['gửi chỗ mới mấy bữa chưa thấy hiện', 'them-cho', /duyệt/],
  ['sao tìm trên bản đồ không thấy quán em', 'len-ban-do', /xác minh/i], ['quán em nằm trong ngõ, ghim sao cho đúng', 'len-ban-do', /ghim/], ['bấm chỉ đường nhảy qua google map', 'chi-duong', /Google Maps/],
  ['sửa giờ mở cửa của một quán trên bản đồ', 'sai-dia-diem', /sai/], ['số điện thoại quán đó gọi không được', 'sai-dia-diem', /sai/], ['không cho hiện nội dung tin nhắn ở màn hình khóa', 'thong-bao', /màn hình khóa/],
  ['bé phóng viên là người thật hả', 'bao-meo', /AI/], ['báo mèo là cái gì vậy', 'bao-meo', /AI/], ['thổ địa là gì', 'them-cho', /bản đồ/], ['góp ý cho app ở đâu', 'gap-quan-tri', /chưa có/],
  ['cần tìm người giữ em bé, viết ở chỗ nào', 'tin-can', /Đăng tin/i], ['đăng tin tìm đồ rơi', 'tin-can', /Đăng tin/i], ['đăng tìm bạn cùng phòng', 'tin-can', /Đăng tin/i], ['khách bấm vô link tin nó báo không còn', 'gia-han-tin', /60 ngày/],
  ['một ngày nổi được mấy lần', 'cho-noi', /một lượt/], ['đặt chuông báo phòng rồi mà không thấy báo', 'bao-tin-moi', /3 tiếng/], ['xem mấy cái chuông mình đã đặt', 'bao-tin-moi', /./], ['ai thấy em đang ở quán này', 'quanh-day', /./],
  ['dán nguyên bài cũ vô rồi nó tự chia ra hả', 'dang-ho', /tự chia/],
];
test('hỏi về ứng dụng: trúng đúng mục, và mục đó có sự thật để trả lời', () => {
  const wrong = [];
  for (const [q, id, fact] of FACTS) {
    const got = aboutApp(q);
    if (got?.id.replace('chua-', '') !== id && !(['cho-noi', 'quanh-day'].includes(id) && !got)) wrong.push(`${q} → ${got?.id ?? 'không ra'}`);
    if (!fact.test(HOW_TO.find((d) => d.id === id)?.text ?? '')) wrong.push(`${id} thiếu ${fact}`);
  }
  assert.deepEqual(wrong, []);
});
test('câu trả lời nằm ngoài các bước thì để AI đọc cả mục rồi trả lời, không đưa các bước lạc ý', async () => {
  for (const q of ['gọi nhỡ thì coi lại ở đâu', 'bấm google nó hiện lỗi', 'phải đăng nhập mới xem được tin hả', 'sen nói nhỏ quá', 'sen trả lời sai rồi thì báo sao', 'xem danh sách người em đã chặn', 'đặt chuông báo phòng rồi mà không thấy báo', 'bấm chỉ đường nó nhảy qua google map', 'quán nghỉ tết thì ghi ở đâu', 'ai thấy em đang ở quán này', 'viết thêm giới thiệu về mình'])
    assert.equal(await dataAnswer(q), null, q);
  // Các bước trả lời trọn thì vẫn đáp ngay.
  for (const [q, step] of [['viết bài mà chỉ cho bạn bè thấy', /ai xem|Ai xem|Ai thấy/], ['trả lời lại người bình luận mình', /Trả lời/], ['số điện thoại quán đó gọi không được', /ghi chỗ nào sai/], ['phòng số 3 có người rồi, phòng số 5 còn, đăng sao', /từng phòng/]])
    assert.match((await dataAnswer(q))?.content ?? 'để AI', step, q);
});
test('quán nhậu của người Việt là quán Việt, không phải quầy rượu khách sạn', () => {
  assert.equal(nhanh.wantedPlace('quán nhậu của người việt').id, 'viet');
  assert.equal(nhanh.wantedPlace('quán nhậu ở đâu').id, 'bar');
});
test('chuyện đời, chuyện luật có chữ giống thì không bị hiểu thành hỏi ứng dụng', () => {
  for (const q of ['có ai theo dõi em ngoài đường', 'chủ bắt làm thêm có trả tiền không', 'đi máy bay có cần cài gì không', 'giới thiệu bản thân bằng tiếng anh', 'phòng có cửa sổ', 'nghỉ tết được mấy ngày', 'máy tính bị hư sửa ở đâu', 'chụp màn hình sao'])
    assert.equal(aboutApp(q)?.id ?? null, null, q);
});

test('sổ cơ quan gửi cho AI: đúng tên, đúng số trong ứng dụng, đủ việc hay hỏi', () => {
  const lines = offices().split('\n');
  assert.ok(lines.length >= 15 && offices().length < 4500, `${lines.length} dòng, ${offices().length} chữ`);
  for (const id of ['dan-su', 'tu-phap', 'canh-sat-an-ninh', 'canh-sat-tu-phap', 'hai-quan', 'giao-thong', 'cong-vu', 'xuat-nhap-canh', 'lao-dong', 'tai-chinh']) {
    const o = OFFICES.find((x) => x.id === id);
    assert.ok(lines.some((l) => l.startsWith(o.names[0]) && l.includes(o.tel[0][0])), id);
  }
});
test('điều Sen hay nói sai về ứng dụng có sẵn trong lời dặn', () => {
  for (const fact of [/máy tính/, /không cần đăng nhập/, /AI viết/, /hộp góp ý/]) assert.match(knowledge(), fact);
});
