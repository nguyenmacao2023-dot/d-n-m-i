// Tên địa điểm nói lơ lớ hay máy nghe nhầm vẫn ra đúng chỗ; câu thường thì không bị nhận bừa.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
const { near, bestName } = await import('../js/core/gan-am.js');
const { spotNames, spotSaid, placeAsked, spotNear } = await import('../js/services/sen-cho-nao.js');
const { ZONES } = await import('../js/data/khu-vuc.js');
const { allPlaces } = await import('../js/services/vn-map.js');
const { loadDirectory, isShown } = await import('../js/services/noi.js');
await loadDirectory();
const NAMES = spotNames(allPlaces([], [{ id: 's1', name: 'Phở Hà Nội Cô Lan', kind: 'quan-an', area: 'peninsula', address: 'Rua Um 1', latitude: 22.2, longitude: 113.55, checked_at: '2026-12-01' }]).filter((p) => isShown(p) || ['s1', 'grand-lisboa-hotel'].includes(p.id)));
const said = (text) => spotSaid(text, NAMES)?.spot.id ?? null;

test('nghe gần giống thì điểm cao, khác hẳn thì thấp', () => {
  for (const [a, b] of [['cam lùn', 'Cam Lùng'], ['hắc sau bản', 'Hắc Sao Bản'], ['hắt xao bảng', 'Hắc Sao Bản'], ['phan chi kỳ', 'Fan Chi Kei'], ['hoàng chiều', 'Hoàng Triều'], ['xa ly thấu', 'Xaly Thấu']]) assert.ok(near(a, b) >= 0.85, `${a} / ${b}: ${near(a, b)}`);
  for (const [a, b] of [['cảm ơn', 'Cam Lùng'], ['căn phòng', 'Cam Lùng'], ['bán đồ cũ', 'Hắc Sao Bản'], ['chồng con', 'Chinh Châu']]) assert.ok(near(a, b) < 0.8, `${a} / ${b}: ${near(a, b)}`);
  assert.equal(near('Cam Lùng', 'cam lung'), 1);
});

test('khu của bà con: nói lệch vẫn ra', () => {
  for (const [text, id] of [
    ['cam lùng ở đâu', 'tan-khau-ngan'], ['cam lùn ở đâu', 'tan-khau-ngan'], ['Sen ơi cam lun o dau vay', 'tan-khau-ngan'], ['đường tới cam lủng', 'tan-khau-ngan'], ['khu cam nùng ở chỗ nào', 'tan-khau-ngan'],
    ['hắc sao bản ở đâu', 'hac-sa-hoan'], ['hắc sau bản ở đâu', 'hac-sa-hoan'], ['hắc xao bảng là chỗ nào', 'hac-sa-hoan'], ['hắt sau bản đi thế nào', 'hac-sa-hoan'], ['hac sau ban', 'hac-sa-hoan'],
    ['phan chi kỳ ở đâu', 'khoai-tu-co'], ['fai chi kei ở đâu', 'khoai-tu-co'], ['sân chuẩn tâng ở đâu', 'tan-kieu'], ['sân chẩn tân ở đâu', 'tan-kieu'], ['xa li thấu ở đâu', 'sa-le-dau'],
    ['chợ da hòn ở đâu', 'huu-han'], ['chợ già hòm ở đâu', 'huu-han'], ['suối hàng mẩy ở đâu', 'ha-hoan'], ['xuẩy hàng mấy ở đâu', 'ha-hoan'], ['trinh châu ở đâu', 'thanh-chau'], ['đài xơn ở đâu', 'dai-son'],
    ['dốc bạc cay ở đâu', 'vong-ha'], ['xòng bài mới ở đâu', 'cotai'], ['hoàng chiều ở đâu', 'hoang-trieu'], ['areia preta ở đâu', 'hac-sa-hoan'],
  ]) assert.equal(said(text), id, text);
});

test('chỗ khác trên bản đồ: chợ, điểm tham quan, khách sạn, cửa hàng của bà con', () => {
  for (const [text, id] of [['chợ đỏ ở đâu', 'cho-do'], ['vòng xoay ba ngọn đèn ở đâu', 'ba-den'], ['ba đèn ở đâu', 'ba-den'], ['cục lau động ở đâu', 'lao-dong'], ['di tích thánh phao lô ở đâu', 'tan-tich-thanh-phaolo'], ['quảng trường xê na đô ở đâu', 'quang-truong-senado'],
    ['grand lisboa ở đâu', 'grand-lisboa-hotel'], ['gran lít boa ở đâu', 'grand-lisboa-hotel'], ['phở hà nội cô lan ở đâu', 's1'], ['phở hà lội cô lan ở đâu', 's1']]) assert.equal(said(text), id, text);
});

test('đúng tên thì không báo là đoán; lệch thì báo để Sen hỏi lại cho chắc', () => {
  assert.equal(spotSaid('cam lùng ở đâu', NAMES).sure, true);
  assert.equal(spotSaid('cam lun o dau', NAMES).sure, false);
  assert.equal(spotSaid('cam lung o dau', NAMES).sure, true, 'gõ không dấu là gõ đúng');
});

test('câu thường không bị hiểu thành tên chỗ', () => {
  for (const text of ['cảm ơn sen nha', 'cam sành ở đâu bán', 'ở đâu bán cam', 'căn phòng này ở đâu', 'chồng mình ở đâu', 'thời tiết hôm nay', 'cái này bấm ở đâu', 'nút đăng tin ở đâu', 'có ai bán tủ lạnh không', 'xe buýt số 3 đi đâu', 'mất thẻ xanh làm lại ở đâu',
    'khám bệnh ở đâu', 'tài khoản của mình ở đâu', 'tin nhắn ở đâu', 'chỗ đó ở đâu', 'mình buồn quá', 'kể chuyện cười đi', 'sen lười thế', 'mới lãnh lương nè', 'hôm nay ăn gì', 'đổi tiền ở đâu', 'gửi tiền về nhà thế nào', 'mua sim ở đâu', 'nhà vệ sinh ở đâu',
    'học tiếng quảng ở đâu', 'xem lịch ở đâu', 'tìm việc ở đâu', 'cắt tóc ở đâu', 'chợ ở đâu', 'bản đồ ở đâu', 'nhà hàng ở đâu', 'khách sạn ở đâu', 'siêu thị ở đâu', 'công viên ở đâu', 'bệnh viện ở đâu', 'mua thuốc ở đâu', 'phòng trọ ở đâu', 'casino ở đâu', 'quán ăn ngon ở đâu', 'sửa quần áo', 'công viên, chỗ chơi', 'quán việt']) assert.equal(said(text), null, text);
});

test('hỏi chỗ thì nhận, chuyện khác thì không', () => {
  for (const text of ['cam lùn ở đâu', 'cam lùng ở chỗ nào', 'đường tới hắc sao bản', 'chỉ đường ra cam lùng', 'đi cam lùng thế nào', 'mình muốn tới cam lùng', 'cam lùng là khu nào', 'cam lùng nằm ở đâu', 'cam lùng']) assert.ok(placeAsked(text, spotSaid(text, NAMES)), text);
  for (const text of ['hôm qua mình đi cam lùng gặp bạn cũ vui ghê', 'cam lùng dạo này đông người việt ghê ha']) assert.ok(!placeAsked(text, spotSaid(text, NAMES)), text);
});

test('nhắc tới khu trong câu tìm phòng, tìm quán', () => {
  const at = (text) => spotNear(text, spotSaid(text, NAMES))?.id ?? null;
  for (const [text, id] of [['có phòng trọ ở cam lùn không', 'tan-khau-ngan'], ['quán ăn gần hắc sau bản', 'hac-sa-hoan'], ['tìm việc ở khu cam lùng', 'tan-khau-ngan']]) assert.equal(at(text), id, text);
  for (const text of ['câu hay dùng', 'bạn hãy dùng thử', 'phòng trọ dưới 3000', 'quán ăn gần đây', 'phòng trọ ở taipa']) assert.equal(at(text), null, text);
});

test('mọi khu gọi đúng tên thì ra đúng khu đó', () => {
  for (const z of ZONES.filter((x) => x.id !== 'khu-a')) assert.equal(said(`${z.vi} ở đâu`), z.id, z.vi);
  assert.equal(bestName('không có gì', []), null);
});

test('bệnh viện gọi theo tai nghe; Hồng Kông không phải cây cầu', () => {
  for (const q of ['cửa khẩu củng bắc mở cửa mấy giờ', 'cửa khẩu công bắc ở đâu', 'cửa khẩu gongbei đóng lúc mấy giờ']) assert.equal(spotSaid(q, NAMES)?.spot.id, 'cua-khau-quan-ap', q);
  for (const q of ['bệnh viện kiến giang ở đâu', 'bệnh viện kính hồ ở đâu']) { const at = spotSaid(q, NAMES); assert.equal(at?.spot.id, 'benh-vien-kinh-ho', q); assert.ok(placeAsked(q, at), q); }
  for (const q of ['đi hồng kông bằng gì', 'đi chu hải cần giấy gì']) assert.notEqual(spotSaid(q, NAMES)?.sure, true, q);
});
