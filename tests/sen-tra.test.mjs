// Sen tra tài liệu trong ứng dụng: hỏi bằng lời thường vẫn ra đúng bài, và gửi cho AI vừa đủ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };

// Đặt ngày hôm nay để canh việc chọn bài theo năm: bài hết hạn thôi nhận chữ khóa hỏi, chữ khóa chuyển sang bài nối tiếp.
// Ngôn ngữ và ngày chốt lúc nạp ứng dụng, nên chạy trong tiến trình riêng với đồng hồ giả.
const NGAY = process.env.TRA_NGAY;
if (NGAY) {
  const Real = Date;
  const fixed = new Real(`${NGAY}T04:00:00Z`).getTime(); // 12:00 giờ Macao
  class FakeDate extends Real {
    constructor(...a) { super(...(a.length ? a : [fixed])); }
    static now() { return fixed; }
  }
  globalThis.Date = FakeDate;
  const { searchDocs: find } = await import('../js/services/sen-tra.js');
  process.stdout.write(JSON.stringify(['làm bao nhiêu thì phải đóng thuế', 'thuế thu nhập tính sao', 'hoàn thuế'].map((q) => find(q).map((d) => d.id))));
  process.exit(0);
}

const { DOCS, searchDocs, documents, FACTS_MAX } = await import('../js/services/sen-tra.js');
const { listArticles } = await import('../js/data/law.js');
const { macaoToday } = await import('../js/core/format.js');
// Bài thuế đang áp dụng: sang năm thì là bài của năm đó, không phải bài số liệu năm cũ.
const thueNay = listArticles(macaoToday()).find((a) => a.id.startsWith('thue-luong-') && a.status !== 'past').id;
const top = (q, n = 3, before = '') => searchDocs(q, { before }).slice(0, n).map((d) => d.id);

test('mỗi bài pháp luật, thủ tục, cơ quan đều có trong kho; mã không trùng; nút mở đúng trang', () => {
  assert.equal(new Set(DOCS.map((d) => d.id)).size, DOCS.length);
  assert.ok(DOCS.filter((d) => d.href.startsWith('#/phap-luat/')).length >= 28);
  assert.ok(DOCS.filter((d) => d.href.startsWith('#/co-quan?viec=')).length >= 22);
  assert.ok(DOCS.filter((d) => /^#\/co-quan\/[\w-]+$/.test(d.href)).length >= 40);
  for (const d of DOCS) assert.ok(d.title && d.text.length > 20, d.id);
});

test('hỏi bằng lời thường: bài đúng nằm trong ba bài đầu', () => {
  const wrong = [];
  for (const [q, ...ids] of [
    ['lương tối thiểu bao nhiêu', 'luong-toi-thieu'], ['luong thap nhat o macau la bao nhieu', 'luong-toi-thieu'],
    ['một năm được nghỉ mấy ngày phép', 'phep-nam-thai-san'], ['sinh con được nghỉ bao lâu', 'phep-nam-thai-san'], ['có bầu có bị đuổi việc không', 'phep-nam-thai-san', 'viec:hoi-lao-dong'],
    ['bị đuổi việc thì sao', 'nghi-viec-6-thang', 'viec:hoi-lao-dong', 'viec:khieu-nai-lao-dong'], ['nghỉ việc có bị cấm 6 tháng không', 'nghi-viec-6-thang'], ['đổi chủ có phải về việt nam không', 'nghi-viec-6-thang'], ['muốn nhảy việc sang chủ khác', 'nghi-viec-6-thang'],
    ['chủ không trả lương thì làm sao', 'viec:khieu-nai-lao-dong'], ['bị quỵt lương', 'viec:khieu-nai-lao-dong'], ['chủ giữ hộ chiếu của mình', 'cho-o-giay-to', 'viec:khieu-nai-lao-dong', 'viec:hoi-lao-dong'],
    ['bằng lái việt nam có chạy xe ở macau được không', 'lai-xe-bang-nuoc-ngoai'], ['thi bằng lái ở đây sao', 'lai-xe-bang-nuoc-ngoai'], ['gia hạn bằng lái tốn bao nhiêu', 'le-phi-bang-lai'],
    ['làm bao nhiêu thì phải đóng thuế', thueNay], ['thuế thu nhập tính sao', thueNay],
    ['ở quá hạn visa bị phạt bao nhiêu', 'qua-han-luu-tru'], ['lỡ quá hạn 3 ngày có sao không', 'qua-han-luu-tru'], ['sắp hết hạn ở lại muốn xin thêm', 'gia-han-luu-tru', 'viec:xin-o-them'],
    ['thẻ xanh sắp hết hạn', 'gia-han-the-lao-dong', 'viec:the-xanh-gia-han'], ['mất thẻ xanh rồi phải làm sao', 'viec:the-xanh-mat'], ['mất hộ chiếu', 'viec:mat-ho-chieu'], ['rớt mất passport', 'viec:mat-ho-chieu'],
    ['hộ chiếu sắp hết hạn làm lại ở đâu', 'vn-le-phi-lanh-su', 'viec:mat-ho-chieu'], ['làm hộ chiếu mới tốn nhiêu tiền', 'vn-le-phi-lanh-su', 'vn-cap-ho-chieu-trong-nuoc'],
    ['ở macau 7 năm có nhập tịch được không', 'lam-7-nam-co-the-cu-tru'], ['làm lâu có được thẻ thường trú không', 'lam-7-nam-co-the-cu-tru'],
    ['chủ bắt đóng tiền tuyển dụng', 'phi-tuyen-dung-chu-tra', 'vn-cong-ty-moi-gioi-khong-duoc'], ['môi giới thu tiền cao quá', 'vn-cong-ty-moi-gioi-khong-duoc', 'phi-tuyen-dung-chu-tra'], ['công ty đưa đi lừa mình thì kiện ở đâu', 'vn-khieu-nai-cong-ty-dua-di'],
    ['ở lại chui có bị phạt không', 'vn-o-lai-trai-phep', 'qua-han-luu-tru'], ['cho mượn tài khoản ngân hàng có sao không', 'canh-giac-lua-dao'], ['bị lừa tiền trên mạng', 'viec:trinh-bao', 'canh-giac-lua-dao'],
    ['làm lý lịch tư pháp', 'ly-lich-tu-phap', 'vn-ly-lich-tu-phap', 'viec:ly-lich-macao'], ['làm căn cước công dân khi ở nước ngoài', 'vn-can-cuoc-o-nuoc-ngoai'], ['đi làm nước ngoài có đóng bảo hiểm xã hội không', 'vn-bhxh-lam-viec-nuoc-ngoai'],
    ['đưa vợ con qua ở chung được không', 'viec:dua-gia-dinh'], ['sinh con ở macau làm giấy tờ gì', 'viec:sinh-con'], ['qua cửa khẩu quét mắt là sao', 'qua-cua-khau-mong-mat'],
    ['bị bệnh đi khám ở đâu rẻ', 'viec:kham-tram-y-te'], ['đau bụng dữ dội phải làm sao', 'viec:cap-cuu', 'viec:kham-tram-y-te'], ['làm thẻ khám bệnh', 'viec:the-vang'], ['chụp phổi ở đâu', 'viec:chup-phoi', 'phong-chong-lao'],
    ['con sốt thì đi bệnh viện nào', 'viec:cap-cuu', 'viec:kham-tram-y-te'], ['mượn sách ở đâu', 'viec:the-thu-vien'], ['chồng đánh thì gọi ai', 'viec:gap-kho-khan'], ['số điện thoại cục lao động', 'lao-dong'], ['đi làm thẻ cư dân ở chỗ nào', 'can-cuoc', 'lam-7-nam-co-the-cu-tru'],
    ['làm chui bị bắt thì sao', 'kiem-tra-lao-dong-trai-phep'], ['muốn qua macau làm thì cần giấy gì', 'visa-giay-phep-nhap-canh', 'viec:the-xanh-moi'], ['tự ký hợp đồng với chủ được không', 'vn-hop-dong-tu-ky'],
    ['hải đăng guia mấy giờ mở cửa', 'phao-dai-guia'], ['di tích thánh phaolô có gì hay', 'tan-tich-thanh-phaolo'], ['chùa a má thờ ai', 'mieu-a-ma'], ['bệnh viện kiang wu mở cửa mấy giờ', 'benh-vien-kinh-ho'], ['bãi biển hắc sa có gì', 'bien-hac-sa'],
  ]) { const got = top(q); if (!ids.some((id) => got.includes(id))) wrong.push(`${q} → ${got.join(', ') || '(không có)'}; cần ${ids.join(' / ')}`); }
  assert.deepEqual(wrong, []);
});

test('chuyện đời thường: không lôi bài luật vào', () => {
  const wrong = ['cách nấu phở bò', 'cảm ơn tiếng quảng nói sao', 'kể chuyện ma đi', 'thủ đô nước pháp là gì', 'buồn quá sen ơi', 'mẹo khử mùi tủ lạnh', 'viết giùm câu chúc sinh nhật mẹ', 'sen thích ăn gì', 'mấy giờ rồi', '5 cộng 7',
    // chữ giống nhau khi bỏ dấu, hay chỉ trùng hai chữ "Việt Nam"
    'phòng dưới 2500 có không', 'thuê xe máy', 'cho thuê phòng đăng ở đâu', 'cắt tóc nam ở đâu', 'mua rau việt nam ở đâu', 'muốn ở ghép', 'nhà vệ sinh gần đây', 'vé máy bay về việt nam'].map((q) => [q, top(q)]).filter(([, got]) => got.length);
  assert.deepEqual(wrong, []);
});

test('đổi chủ: bài về đổi chủ đứng đầu, không phải bài hộ chiếu', () => {
  assert.equal(top('đổi chủ có phải về việt nam không', 1)[0], 'nghi-viec-6-thang');
  // Bài này nói rõ lao động phổ thông phải vào từ bên ngoài Macao; thiếu nó thì AI trả lời "không phải về".
  assert.ok(top('đổi chủ có phải về việt nam không').includes('visa-giay-phep-nhap-canh'));
  assert.ok(top('muốn chuyển sang chủ khác').includes('visa-giay-phep-nhap-canh'));
});

test('hỏi nối: câu ngắn thì nhìn lại câu trước', () => {
  assert.ok(top('vậy phạt bao nhiêu', 3, 'ở quá hạn visa có sao không').includes('qua-han-luu-tru'));
  assert.equal(top('vậy có bị cấm vào lại không', 3, 'lỡ ở quá hạn visa thì bị phạt nhiêu')[0], 'qua-han-luu-tru');
  assert.equal(top('còn lương tối thiểu bao nhiêu', 3, 'lỡ ở quá hạn visa thì bị phạt nhiêu')[0], 'luong-toi-thieu', 'Chuyện mới nói rõ thì đứng trước chuyện cũ');
  assert.deepEqual(top('chỉ mình cách kho cá đi', 3, 'lỡ ở quá hạn visa thì bị phạt nhiêu'), [], 'Đã sang chuyện khác');
  assert.ok(top('cần giấy tờ gì', 3, 'gia hạn thẻ xanh làm sao').some((id) => ['viec:the-xanh-gia-han', 'gia-han-the-lao-dong'].includes(id)));
});

test('phần gửi kèm: có số thứ tự, có ngày kiểm tra, không quá dài; câu không liên quan thì không gửi gì', async () => {
  const got = await documents('ở quá hạn visa bị phạt bao nhiêu');
  assert.ok(got.facts.length <= FACTS_MAX && got.facts.startsWith('[1] '), got.facts.slice(0, 80));
  assert.equal(got.sources.length, got.facts.match(/^\[\d+\] /gm).length);
  assert.ok(got.sources.some((s) => s.href === '#/phap-luat/qua-han-luu-tru' && s.title));
  assert.match(got.facts, /kiểm tra ngày \d{2}\/\d{2}\/\d{4}/);
  assert.deepEqual(await documents('cách nấu phở bò'), { facts: '', sources: [] });
});

test('bài thuế hết hạn thôi nhận chữ khóa hỏi: hỏi về thuế ra bài đang áp dụng, không kèm bài số liệu năm cũ', () => {
  const on = (day) => { const env = { ...process.env, TRA_NGAY: day }; delete env.NODE_TEST_CONTEXT; return JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env, encoding: 'utf8' })); };
  const trongNam = on('2026-06-01'); // bài 2026 còn hiệu lực thì vẫn là bài ấy
  for (const ids of trongNam) {
    assert.ok(ids.includes('thue-luong-2026'), `2026-06-01: thiếu bài thuế 2026: ${ids.join(', ')}`);
    assert.ok(!ids.includes('thue-luong-2027'), `2026-06-01: kèm bài chưa tới hạn: ${ids.join(', ')}`);
  }
  const sangNam = on('2027-01-02'); // từ 01/01/2027 bài 2026 thành số liệu năm cũ
  for (const ids of sangNam) {
    assert.ok(ids.includes('thue-luong-2027'), `2027-01-02: thiếu bài thuế 2027: ${ids.join(', ')}`);
    assert.ok(!ids.includes('thue-luong-2026'), `2027-01-02: còn kèm bài hết hạn: ${ids.join(', ')}`);
  }
});
