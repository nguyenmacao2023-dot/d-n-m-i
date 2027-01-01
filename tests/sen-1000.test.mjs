// Ngân hàng hơn 1000 câu bà con hay hỏi (tests/mau/sen-1000.txt): phần Sen đáp ngay trên máy không được hiểu lầm, và tài liệu gửi cho AI phải đúng bài.
// Dạng tệp: "## loại:mã" rồi mỗi dòng một câu; " >> " là câu hỏi nối tiếp. Thêm câu mới thì cứ ghi vào tệp đó.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { documentElement: {}, addEventListener() {} };
globalThis.location ??= { hash: '', search: '', hostname: 'localhost', pathname: '/' };
globalThis.fetch = async () => Response.json([]);
const { dataAnswer, aboutApp } = await import('../js/services/sen-du-lieu.js');
const { quickTopic, isSmallTalk } = await import('../js/core/sen-nhanh.js');
const { searchDocs } = await import('../js/services/sen-tra.js');

const bank = [];
let group = '';
for (const line of readFileSync(new URL('mau/sen-1000.txt', import.meta.url), 'utf8').split('\n')) {
  if (line.startsWith('## ')) group = line.slice(3);
  else if (line.trim()) bank.push({ group, q: line.split(' >> ')[0] });
}
/** Sen đáp ngay bằng gì: 'sos', 'viec:<mã>', 'dung:<mã>', 'mo:<việc>', trang được mở, hoặc 'ai' khi để AI trả lời. */
async function instant(q) {
  if (isSmallTalk(q)) return 'ai';
  const a = await dataAnswer(q);
  if (!a) return aboutApp(q) || !quickTopic(q) ? 'ai' : `mo:${quickTopic(q)}`;
  if (a.fact) return `y:${a.fact}`; // ý ngắn đã đọc ở trang chính thức (js/data/hoi-dap.js)
  const href = a.cards?.[0]?.href ?? '';
  if (href.startsWith('tel:999')) return 'sos';
  if (href.includes('?viec=')) return `viec:${href.split('=')[1]}`;
  return aboutApp(q) ? `dung:${aboutApp(q).id}` : href.split('?')[0] || 'loi';
}
const said = await Promise.all(bank.map(async (x) => ({ ...x, by: await instant(x.q) })));
const wrong = (list) => list.map((x) => `[${x.group}] ${x.q} → ${x.by}`);

test('ngân hàng câu hỏi đủ lớn', () => assert.ok(bank.length > 900, `${bank.length} câu`));
test('khẩn cấp thì đưa số gọi ngay, chuyện khác thì không', () => {
  assert.deepEqual(wrong(said.filter((x) => x.group.startsWith('khan') && x.by !== 'sos')), []);
  assert.deepEqual(wrong(said.filter((x) => !/^(khan|xem:office|luat:viec:trinh-bao)/.test(x.group) && x.by === 'sos')), []);
});
test('hỏi về ứng dụng: đáp ngay đúng mục, hoặc để AI', () => {
  const open = { khac: /^(mo:|dung:|#\/(ty-gia|cau-noi|su-kien|lich|thoi-tiet))/, 'xe-buyt': /^mo:bus/, 'tim-tin': /^mo:rent/, 'ban-do': /^(mo:map|#\/dia-diem|#\/ban-do|#\/macao|#\/danh-muc\/am-thuc)/, 'dang-ho': /^mo:post/ };
  assert.deepEqual(wrong(said.filter((x) => { const id = x.group.match(/^app:(.+)/)?.[1]; return id && x.by !== 'ai' && x.by !== `dung:${id}` && x.by !== `dung:chua-${id}` && !open[id]?.test(x.by); })), []);
});
test('luật, đời sống, dịch, tán gẫu: không đem cách dùng ứng dụng hay hạn giấy tờ ra trả lời', () => {
  assert.deepEqual(wrong(said.filter((x) => /^(luat|doi|dich|viet|tam|cam|ngoai)/.test(x.group) && /^(dung:|mo:(?!phrase)|#\/(giay-to|ty-gia))/.test(x.by))), []);
  assert.deepEqual(wrong(said.filter((x) => x.group.startsWith('dich') && x.by.startsWith('mo:'))), []);
});
test('hỏi phòng, việc, quán, đường đi, tỷ giá: không đưa bài hướng dẫn thay cho câu trả lời', () => {
  assert.deepEqual(wrong(said.filter((x) => /^xem:(?!hoc)/.test(x.group) && /^(dung:|mo:)/.test(x.by) && x.q !== 'chỗ học tiếng quảng')), []);
});
test('thủ tục đáp ngay đúng việc; tài liệu gửi cho AI có đúng bài', () => {
  // Hai bài nói cùng một chuyện thì bài nào cũng được: bài thuế sang năm thì năm sau là bài mới, cùng số liệu.
  const twin = { 'gia-han-the-lao-dong': 'viec:the-xanh-gia-han', 'gia-han-luu-tru': 'viec:xin-o-them', 'viec:hoi-lao-dong': 'viec:khieu-nai-lao-dong', 'viec:khieu-nai-lao-dong': 'viec:hoi-lao-dong', 'viec:chup-phoi': 'viec:kham-tram-y-te', 'phep-nam-thai-san': 'viec:hoi-lao-dong', 'thue-luong-2026': 'thue-luong-2027' };
  const law = said.filter((x) => x.group.startsWith('luat:') && x.group !== 'luat:khac').map((x) => ({ ...x, id: x.group.slice(5) }));
  assert.deepEqual(wrong(law.filter((x) => x.by.startsWith('viec:') && ![x.id, twin[x.id]].includes(x.by))), []);
  const lost = law.filter((x) => x.by === 'ai').map((x) => ({ ...x, by: searchDocs(x.q).map((d) => d.id) })).filter((x) => !x.by.some((id) => id === x.id || id === twin[x.id]));
  assert.deepEqual(wrong(lost), []);
});
test('luật và thủ tục do AI chọn mã: hiện nguyên bài trong ứng dụng', async () => {
  const { lookUp } = await import('../js/services/sen-du-lieu.js');
  const law = await lookUp('bài: luong-toi-thieu');
  assert.match(law.content, /7\.280 MOP/);
  assert.equal(law.cards[0].href, '#/phap-luat/luong-toi-thieu');
  assert.equal((await lookUp('bài: viec:the-xanh-mat')).cards[0].href, '#/co-quan?viec=the-xanh-mat');
  assert.equal(await lookUp('bài: khong-co-bai-nay'), null);
});
