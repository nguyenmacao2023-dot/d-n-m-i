// Sen biết dùng ứng dụng: hỏi bằng lời thường, không dấu, sai chính tả vẫn ra đúng mục hướng dẫn, và câu hỏi về ứng dụng không bị hiểu thành tra phòng, tra việc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
globalThis.fetch = async () => Response.json([]);
const { HOW_TO, openHowTo } = await import('../js/data/cach-dung.js');
const { searchDocs, documents, DOCS } = await import('../js/services/sen-tra.js');
const { aboutApp } = await import('../js/core/sen-app.js');
const { dataAnswer, lookUp } = await import('../js/services/sen-du-lieu.js');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const top = (q, n = 2) => searchDocs(q).slice(0, n).map((d) => d.id);

/* Câu hỏi → mục phải có trong hai mục đầu gửi cho Sen. */
const ASKED = {
  'thuc-don': ['làm thực đơn nhiều thứ tiếng cho quán', 'thuc don nhieu tieng lam o dau', 'chụp tờ thực đơn để Sen dịch', 'in mã qr thực đơn đặt lên bàn', 'dich menu cua quan sang tieng trung'],
  'tin-khong-thay': ['sao tin mình không thấy', 'tin cua minh dang roi ma khong hien', 'đăng bài phòng trọ mà không ai thấy', 'tin mình biến mất đâu rồi', 'gửi tin rồi sao chưa lên', 'dang roi ma tim khong ra'],
  'tieng-quang-moi-ngay': ['tiếng quảng mỗi ngày ở đâu', 'hoc tieng quang moi ngay o dau', 'mỗi ngày 3 câu là gì', 'chuỗi ngày liền học tiếng quảng tính sao'],
  'sang-nay': ['trang sáng nay ở macao ở đâu', 'sang nay o macao la gi', 'lời nhắn buổi sáng xem ở đâu', 'thẻ sáng nay có gì', 'thông báo mỗi sáng có chưa'],
  'muc-tieu': ['mục tiêu của tôi ở đâu', 'dat muc tieu gui tien ve', 'ghi lần gửi mới ở đâu', 'đã gửi về được bao nhiêu rồi'],
  'macao-cua-toi': ['macao của tôi là gì', 'con bao nhieu ngay nua toi ky luong', 'đặt ngày lương ở đâu'],
  'cho-duyet': ['tin đang chờ duyệt là sao', 'duyệt tin bao lâu', 'bao gio tin duoc duyet'],
  'sua-tin': ['muốn sửa giá tin đã đăng', 'sua lai bai dang phong tro', 'đăng nhầm số điện thoại sửa ở đâu', 'thêm ảnh vào tin đã đăng', 'doi anh bia cua tin'],
  'xoa-tin': ['xóa tin', 'xoa bai dang ban do', 'bán được rồi thì làm sao gỡ tin', 'phòng cho thuê xong rồi muốn ẩn tin', 'danh dau da ban'],
  'gia-han-tin': ['tin đăng được bao lâu', 'tin hết hạn rồi làm sao', 'gia hạn tin', 'dang lai tin cu'],
  'anh-tin': ['đăng được mấy tấm ảnh', 'không tải ảnh lên được', 'sao khong them duoc anh', 'ảnh bị lỗi không đăng được'],
  'dang-ho': ['không biết viết tin sao', 'nhờ sen viết giùm bài đăng', 'có bài trên facebook rồi đăng qua đây sao', 'chup man hinh facebook dang tin'],
  'tin-can': ['đăng tin tìm phòng', 'mình muốn đăng cần mua xe đạp', 'đăng tin tìm việc ở đâu'],
  'goi-y': ['có người tìm phòng mà mình đang có phòng thì sao', 'giới thiệu phòng của mình cho người đang tìm', 'nut minh co cho phu hop la gi'],
  'cho-tang': ['đăng đồ cho không lấy tiền', 'tặng đồ miễn phí', 'xin đồ miễn phí ở đâu'],
  'vi-tri-tin': ['đăng phòng có hiện địa chỉ nhà mình không', 'giấu địa chỉ phòng trọ', 'ghim vi tri phong tren ban do'],
  'so-dien-thoai': ['sao mình không thấy số điện thoại người bán', 'ai xem được số điện thoại của mình', 'an so dien thoai duoc khong'],
  'tim-tin': ['lọc phòng theo giá sao', 'tim do cu o dau', 'sao toàn thấy tin ở taipa', 'doi khu vuc hien thi'],
  'bao-tin-moi': ['có phòng mới thì báo mình được không', 'lưu tìm kiếm', 'bat chuong bao tin moi'],
  'luu-tin': ['lưu tin lại để xem sau', 'tin mình thả tim nằm ở đâu', 'so sánh hai phòng', 'xem lại tin đã xem hôm qua', 'ghi chu rieng cho tin'],
  'nhan-tin': ['sao mình không nhắn tiếp được', 'chỉ gửi được 2 tin nhắn là sao', 'nhắn tin cho người bán sao', 'nguoi ta khong tra loi tin nhan'],
  'tin-nguoi-la': ['lỡ từ chối người ta rồi', 'có người lạ nhắn tin thì xem ở đâu', 'yêu cầu đang chờ là gì', 'tu choi tin nhan nguoi la'],
  'gui-anh-chat': ['gửi ảnh trong tin nhắn sao', 'gửi vị trí cho người ta', 'gửi tin nhắn thoại', 'gui video trong chat'],
  'gan-muc': ['gắn phòng của mình vào bình luận', 'gửi tin đăng cho bạn trong tin nhắn', 'dẫn link quán vào bình luận', 'nut gan muc trong cho o dau'],
  'thu-hoi': ['thu hồi tin nhắn được không', 'gui nham tin nhan xoa duoc khong', 'xóa cuộc trò chuyện'],
  'dich-tin': ['dịch tin nhắn tiếng trung', 'nguoi ta nhan tieng anh minh khong hieu'],
  'goi-thoai': ['gọi điện trên app sao', 'sao không thấy nút gọi thoại', 'goi khong duoc', 'gọi không nghe tiếng', 'tắt nhận cuộc gọi'],
  'goi-video': ['gọi video được không', 'tạo nhóm chat được không', 'có video call không'],
  'chan-nguoi': ['chặn người này sao', 'bỏ chặn', 'có người nhắn tin quấy rối', 'lam sao de nguoi do khong nhan cho minh nua'],
  'bao-cao': ['báo cáo tin lừa đảo ở đâu', 'gặp tin giả thì làm sao', 'to cao bai viet bay ba', 'bao cao roi co ket qua chua'],
  'viet-bai': ['viết bài trong cộng đồng', 'đăng bài hỏi mọi người', 'chỉ cho bạn bè xem bài'],
  'sua-bai': ['sửa bài viết cộng đồng', 'xoa bai viet cua minh'],
  'binh-luan': ['xóa bình luận của mình', 'bình luận ở đâu', 'tra loi binh luan'],
  'theo-doi': ['theo dõi người này sao', 'xem ai đang theo dõi mình', 'bo theo doi'],
  'chia-se': ['chia sẻ tin lên facebook', 'gửi tin này qua zalo', 'chép link tin đăng'],
  'dang-nhap': ['đăng nhập sao', 'tạo tài khoản', 'dang ky tai khoan moi', 'đăng nhập bằng google không được', 'dang nhap bang facebook'],
  'dang-nhap-nhanh': ['đăng nhập nhanh là gì', 'đổi điện thoại thì vào lại tài khoản sao', 'dùng 2 máy được không', 'mat tai khoan dang nhap nhanh'],
  'quen-mat-khau': ['quên mật khẩu', 'quen mat khau lam sao vao lai', 'đổi mật khẩu', 'mã khôi phục là gì', 'mất mã khôi phục'],
  'doi-ten-anh': ['đổi tên hiển thị', 'doi anh dai dien', 'sửa hồ sơ'],
  'ho-so-kin': ['ẩn hồ sơ của mình', 'không muốn ai xem trang cá nhân', 'ho so cong khai la gi'],
  'xoa-tai-khoan': ['xóa tài khoản', 'xoa tai khoan co mat tin khong'],
  'dang-xuat': ['đăng xuất ở đâu', 'thoat tai khoan'],
  'thong-bao': ['bật thông báo', 'sao điện thoại không báo tin nhắn', 'thông báo không kêu', 'iphone không nhận được thông báo'],
  'cai-app': ['cài app sao', 'tai app ve dien thoai', 'có trên app store không', 'dua app ra man hinh chinh'],
  'nen-toi': ['đổi nền tối', 'màn hình chói quá', 'che do ban dem'],
  'chu-to': ['chữ nhỏ quá không đọc được', 'phong to chu', 'chỉnh cỡ chữ to lên ở đâu'],
  'app-loi': ['app bị trắng không vào được', 'app bi loi', 'mở lên cứ quay hoài', 'báo lỗi ứng dụng cho ai'],
  'gap-quan-tri': ['app này của ai làm', 'liên hệ quản trị viên sao', 'số điện thoại của chợ việt', 'goi admin o dau'],
  'mat-phi': ['đăng tin có mất tiền không', 'dung app co ton phi khong', 'app có giao hàng không', 'trả tiền trên app sao'],
  'lam-thuong-gia': ['xin làm thương gia', 'mở tiệm trên app sao', 'muon mo cua hang', 'đơn thương gia bị từ chối'],
  'trang-cua-hang': ['thêm giá vào cửa hàng', 'sửa giờ mở cửa của quán mình', 'đăng món hôm nay', 'them anh cho tiem'],
  'len-ban-do': ['đưa quán mình lên bản đồ', 'sao quán mình không có trên bản đồ', 'xác minh cửa hàng', 'ghim vi tri cua hang'],
  'cho-noi': ['cho nổi là gì', 'làm sao để quán lên đầu trang chủ', 'tắt nổi', 'bấm nổi được mấy tiếng', 'het luot cho noi'],
  'xoa-cua-hang': ['xóa cửa hàng', 'đổi tên tiệm'],
  'bao-cao-tuan': ['báo cáo tuần của quán xem ở đâu', 'quan cua toi tuan nay', 'khách đọc bằng tiếng gì', 'luot xem hon hay kem so voi tuan truoc'],
  'nhan-quan': ['đây là quán của tôi', 'nhận quán thế nào', 'quan cua minh da co tren ban do', 'ai đưa quán của tôi lên bản đồ vậy'],
  'khach-xem': ['có bao nhiêu người xem quán mình', 'in tờ rơi có mã qr', 'to roi cho quan'],
  'nha-tro-chu': ['mình có nhiều phòng cho thuê thì đăng sao', 'quản lý nhà trọ'],
  'them-cho': ['thêm quán mình biết vào bản đồ', 'đề xuất địa điểm', 'gửi chỗ cho thổ địa'],
  'ban-do': ['xem quán việt gần mình', 'bản đồ có những gì', 'bật định vị cho bản đồ', 'loc loai quan tren ban do'],
  'chi-duong': ['chỉ đường tới đó sao', 'app có chỉ đường không', 'duong di bo toi quan'],
  'sai-dia-diem': ['quán này đóng cửa rồi mà bản đồ vẫn có', 'báo địa chỉ sai trên bản đồ'],
  'quanh-day': ['quanh đây là gì', 'chia sẻ vị trí cho bạn bè', 'tắt chia sẻ vị trí', 'co ai dang di nhau gan day'],
  'xe-buyt': ['xem giờ xe buýt đến thật', 'trạm xe buýt gần đây', 'tim tuyen xe'],
  'chia-tien': ['chia tiền phòng', 'tính tiền điện nước cho 4 người'],
  'tinh-luong': ['tính lương theo giờ', 'đổi lương ra tiền việt'],
  'luong-nghe': ['lương thật của nghề mình xem ở đâu', 'báo lương ẩn danh thế nào', 'nghề này người ta trả bao nhiêu', 'luong cua minh co thap hon nguoi ta khong', 'xóa bản báo lương'],
  'so-gui-tien': ['so chỗ gửi tiền', 'gửi tiền qua app được không'],
  'han-giay-to': ['nhắc hạn thẻ xanh', 'lưu ngày hết hạn hộ chiếu', 'app nhac giay to sap het han'],
  'dung-sen': ['con mèo che mất nút', 'tắt con mèo đi', 'sen không nghe mình nói', 'mic khong hoat dong', 'nói chuyện với sen bằng giọng nói', 'mỗi ngày hỏi sen được mấy câu'],
  'moi-ban': ['mời bạn bè dùng app', 'ma qr cua app'],
  'rieng-tu': ['app có lấy dữ liệu của mình không', 'ai đọc được tin nhắn của mình', 'mấy ông quản lý có coi tin nhắn của mình không', 'xóa dữ liệu trên máy'],
};
const ALL = Object.entries(ASKED).flatMap(([id, qs]) => qs.map((q) => [q, `dung:${id}`]));

test('hỏi cách dùng ứng dụng: đúng mục nằm trong hai mục đầu', () => {
  const wrong = ALL.filter(([q, id]) => !top(q).includes(id)).map(([q, id]) => `${q} → ${top(q).join(', ') || '(không có)'}; cần ${id}`);
  assert.deepEqual(wrong, []);
});

test('câu hỏi về ứng dụng thì Sen giải thích, không đi tra phòng, tra việc, mở nhầm trang', async () => {
  const wrong = [];
  for (const [q] of ALL) if (!aboutApp(q) && await dataAnswer(q)) wrong.push(q);
  assert.deepEqual(wrong, []);
});

test('câu tra cứu bình thường vẫn đáp ngay như trước, không bị coi là hỏi cách dùng', () => {
  const wrong = ['phòng dưới 2500', 'tìm phòng ở taipa', 'việc phụ bếp', 'quán phở ở đâu', 'xe 25', 'đi từ cam lùng tới venetian bằng xe gì', 'mai trời thế nào', '3000 mop bằng bao nhiêu tiền việt', 'có ai bán tủ lạnh không', 'cảm ơn tiếng quảng nói sao',
    'thẻ xanh của mình còn mấy ngày', 'gần đây có gì ăn', 'mở bản đồ', 'báo mèo hôm nay có gì', 'mình có tin nhắn mới không', 'sự kiện cuối tuần', 'kể chuyện cười đi', 'chủ không trả lương', 'bị mất hộ chiếu', 'nấu phở sao', 'buồn quá',
    'cấp cứu', 'số điện thoại cục lao động', 'bệnh viện kinh hồ ở đâu', 'cắt tóc ở đâu', 'nhà trọ gần nam vang', 'xem phòng trọ', 'việc làm cho nữ', 'gia hạn thẻ xanh', 'đổi 100 đô', 'hôm nay âm lịch ngày mấy'].filter((q) => aboutApp(q));
  assert.deepEqual(wrong, []);
});

test('hỏi luật, giấy tờ, địa điểm: mục cách dùng không chen lên trước', () => {
  for (const [q, id] of [['chủ không trả lương thì làm sao', 'viec:khieu-nai-lao-dong'], ['lương tối thiểu bao nhiêu', 'luong-toi-thieu'], ['bị lừa tiền trên mạng', 'viec:trinh-bao'], ['mất thẻ xanh rồi phải làm sao', 'viec:the-xanh-mat'], ['hải đăng guia mấy giờ mở cửa', 'phao-dai-guia'],
    ['môi giới thu tiền cao quá', 'vn-cong-ty-moi-gioi-khong-duoc'], ['xin ở lại thêm', 'viec:xin-o-them'], ['bị đuổi việc thì sao', 'nghi-viec-6-thang'], ['đi khám bệnh ở đâu rẻ', 'viec:kham-tram-y-te']]) {
    const got = searchDocs(q).map((d) => d.id);
    assert.ok(got.includes(id), `${q} → ${got.join(', ')}`);
    assert.ok(!got[0].startsWith('dung:'), `${q} → ${got[0]}`);
  }
});

test('mỗi mục hướng dẫn: trang có thật, chữ trên nút lấy từ giao diện, đủ ngắn để gửi kèm', () => {
  const routes = [...read('js/main.js').matchAll(/^(?:if \([^\n]*?\) )?route\('([^']+)'/gm)].map((m) => new RegExp(`^${m[1].replace(/:\w+/g, '[^/]+')}$`));
  assert.equal(new Set(HOW_TO.map((d) => d.id)).size, HOW_TO.length);
  for (const d of HOW_TO) {
    assert.ok(d.title && d.ask && d.text.length > 60 && d.text.length <= 900, `${d.id}: ${d.text.length} chữ`);
    assert.doesNotMatch(`${d.title}${d.text}`, /[{}]|undefined/, d.id);
    if (d.href) assert.ok(routes.some((re) => re.test(d.href.slice(1).split('?')[0])), `${d.id}: ${d.href}`);
  }
  const vi = read('js/i18n/vi.js');
  for (const [, key] of read('js/data/cach-dung.js').matchAll(/\{([a-z][\w-]*(?:\.[\w-]+)+)\}/g)) assert.ok(vi.includes(`'${key}':`), `thiếu chữ ${key}`);
});

test('tính năng chưa mở trên web chính thì Sen không nhắc tới', () => {
  assert.ok(openHowTo(() => true).length > openHowTo(() => false).length);
  assert.ok(openHowTo(() => false).every((d) => !d.feature));
});

test('tài liệu gửi cho Sen ghi rõ là cách dùng ứng dụng; nút mở có tên trang chứ không phải câu hỏi', async () => {
  assert.ok(DOCS.filter((d) => d.id.startsWith('dung:')).length >= 55);
  const { facts, sources } = await documents('muốn sửa giá tin đã đăng');
  assert.match(facts, /^\[1\] .*\(cách dùng ứng dụng\)/);
  assert.equal(sources[0].href, '#/tai-khoan/bai-dang');
  assert.match(sources[0].title, /^Mở /);
});

test('chuyện ngoài đời có chữ giống tên nút: không bị coi là hỏi về ứng dụng', () => {
  const wrong = ['tôi bị lừa mất tiền', 'khám bệnh có mất tiền không', 'đi học có mất phí không', 'làm thẻ xanh mất bao nhiêu tiền', 'xe buýt có mất tiền không', 'tải app momo', 'app ngân hàng bị lỗi', 'thẻ ngân hàng quên mật khẩu', 'sao tin bão chưa có',
    'sửa quần áo ở đâu', 'chỉ đường ra cam lùng', 'muốn mở quán phở ở macao cần giấy gì', 'mở tiệm nail cần giấy phép gì', 'viết giúp tin nhắn chúc mừng', 'dịch tin nhắn này sang tiếng trung: em nghỉ mai', 'đổi chủ có được không', 'cho thuê phòng đăng ở đâu',
    'có người nhắn tin bảo trúng thưởng', 'chủ quán gửi tin nhắn đuổi việc', 'đổi tên trên hộ chiếu', 'wifi không vào được', 'mẹ em gọi hoài không nghe', 'bạn trai chặn số em rồi', 'mất tiền trong thẻ', 'chủ chưa trả tiền', 'đóng thuế bao nhiêu tiền', 'mất điện thoại', 'sửa điện thoại ở đâu',
    'thu tiền môi giới bao nhiêu', 'chủ nhà không trả tiền cọc', 'quán đóng cửa chưa', 'gọi về việt nam mã số mấy', 'gửi ảnh thẻ cho công ty', 'xóa nợ thẻ tín dụng', 'đăng ký tạm trú', 'đăng ký kết hôn ở đâu', 'cài đặt sim ma cao', 'xin nghỉ phép', 'sen làm được gì'].filter((q) => aboutApp(q));
  assert.deepEqual(wrong, []);
});

/* ----- đáp ngay trên máy ----- */
test('hỏi đúng một việc: đáp ngay các bước soạn sẵn, không cần AI', async () => {
  const answer = await dataAnswer('sửa tin đã đăng ở đâu');
  assert.match(answer.content, /\n1\. Vào “Tôi” → “Tin và bài đã đăng”\.\n2\. /);
  assert.deepEqual(answer.cards, [{ href: '#/tai-khoan/bai-dang', title: 'Mở Tin và bài đã đăng' }]);
  // Mục chỉ giải thích thì không đánh số như các bước.
  assert.doesNotMatch((await dataAnswer('thu hồi tin nhắn')).content, /\n1\. /);
});

test('việc có hình dẫn từng bước thì vẫn có nút dẫn, không hiện hai nút mở cùng một trang', async () => {
  for (const [q, topic] of [['xem xe buýt ở đâu', 'bus'], ['dùng bản đồ sao', 'map']]) assert.deepEqual([(await dataAnswer(q)).topic, (await dataAnswer(q)).cards], [topic, []], q);
});

test('đáp ngay thì phải đúng mục; hỏi sâu hơn thì để AI đọc rồi trả lời', async () => {
  const wrong = [];
  for (const [q, id] of [...ALL, ['đăng nhập bằng facebook', 'dung:dang-nhap'], ['đưa app cho bạn mình xài chung', 'dung:moi-ban']]) {
    const got = aboutApp(q) && await dataAnswer(q);
    if (got && got.content.split('\n')[1].replace(/^1\. /, '') !== HOW_TO.find((d) => `dung:${d.id}` === id).steps[0]) wrong.push(`${q} → ${aboutApp(q).id}`);
  }
  assert.deepEqual(wrong, []);
  for (const q of ['quên mật khẩu mà mất luôn mã khôi phục thì sao', 'chặn rồi người đó có biết không', 'xóa cửa hàng thì tin đăng có mất không']) {
    assert.ok(aboutApp(q), q);
    assert.equal(await dataAnswer(q), null, q);
  }
});

/* ----- câu nói lạ: AI hiểu ý rồi chọn mục trong mục lục ----- */
test('AI chọn mục nào thì ứng dụng hiện đúng các bước của mục đó', async () => {
  assert.match((await lookUp('cách: sua-tin')).content, /“Quản lý tin đăng”/);
  assert.equal((await lookUp('cách: sua-tin')).cards[0].href, '#/tai-khoan/bai-dang');
  assert.equal(await lookUp('cách: khong-co-muc-nay'), null);
  for (const d of openHowTo()) assert.ok((await lookUp(`cách: ${d.id}`)).content.includes(d.steps[0]), d.id);
  // Tính năng chưa mở: cùng một mã, nhưng hiện mục nói là chưa có.
  for (const code of ['an-danh', 'video']) assert.ok((await lookUp(`cách: ${code}`)).content.includes(openHowTo().find((d) => d.id.replace('chua-', '') === code).steps[0]), code);
});

test('AI bận: câu hỏi về ứng dụng vẫn có các bước soạn sẵn', async () => {
  assert.match((await dataAnswer('chặn rồi người đó có biết không', { loose: true })).content, /“Chặn người này”/);
});

test('các trang mới dạy cho Sen: hỏi là ra đúng mục', () => {
  for (const [q, id] of [['góc ảnh đẹp ở đâu', 'goc-anh'], ['macao theo buổi là gì', 'theo-buoi'], ['mục đời sống có gì', 'kham-pha-macao'], ['app này có những gì', 'kham-pha-macao'], ['chụp giúp ảnh cho quán thì làm sao', 'gop-anh']]) assert.equal(aboutApp(q)?.id, id, q);
});

test('chỉnh cỡ chữ: Sen chỉ đúng chỗ trong Cài đặt, không nói là chưa có', () => {
  const d = HOW_TO.find((x) => x.id === 'chu-to');
  assert.match(d.steps.join(' '), /Cỡ chữ.*To.*Rất to/);
  assert.ok(!/chưa có nút/.test(JSON.stringify(d)));
});
