// Tin pháp luật Việt Nam: đọc bốn nguồn, lọc, chống trùng, ngày hiệu lực, nguồn lỗi. Chạy: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'vi' }, configurable: true });
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) };
const V = await import('../api/_vn.mjs');
const api = await import('../api/news.mjs');
const N = await import('../js/services/news.js');
const L = await import('../js/data/law.js');

const NOW = Date.parse('2026-12-24T01:00:00+08:00');
const row = (id, code, day, title) => `<tr><td><a href="/?pageid=27160&docid=${id}&classid=1"><span class="code">${code}</span></a></td><td><span class="issued-date">${day}</span></td><td><span class="substract">${title}</span></td></tr>`;
const DOCS = `<table>${row(220795, '451/2026/NĐ-CP', '22/12/2026', 'Quy định về giải quyết khiếu nại của người lao động Việt Nam đi làm việc ở nước ngoài')}${row(1, '9/2026/NĐ-CР', '01/12/2026', 'Về căn cước')}${row(2, '1/2026/TT-BTC', '', 'Không có ngày, về hộ chiếu')}${row(3, '2/2026/TT-BTC', '31/02/2026', 'Ngày sai, về hộ chiếu')}</table>`;
const item = (link, title, date, note = '') => `<item><title><![CDATA[${title}]]></title><description><![CDATA[<a href="#"><img src="x.jpg"></a>${note}]]></description><link><![CDATA[${link}]]></link><pubDate>${date}</pubDate></item>`;
const RSS = (...items) => `<?xml version="1.0"?><rss version="2.0"><channel>${items.join('')}</channel></rss>`;
const BCP = 'https://baochinhphu.vn/'; const XD = 'https://xaydungchinhsach.chinhphu.vn/';
const nuxt = (posts) => { const flat = []; const put = (v) => flat.push(v) - 1; for (const p of posts) put(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, put(v)]))); return `<html><script type="application/json" id="__NUXT_DATA__">${JSON.stringify(flat)}</script></html>`; };
const post = (slug, title, at) => ({ id: slug, slug, title, short_content: 'Đoạn dẫn.', publish_date: at, domain: 'https://bocongan.gov.vn' });
const detail = (code, day) => `<table><tr><td>Số ký hiệu</td><td>${code}</td></tr>${day ? `<tr id="tr_ngaycohieuluc"><td>Ngày có hiệu lực</td><td>${day}</td></tr>` : ''}</table>`;

test('văn bản: đúng số hiệu, ngày, liên kết; dòng thiếu hoặc sai ngày thì bỏ; trang lạ thì báo lỗi', () => {
  const docs = V.readDocs(DOCS);
  assert.deepEqual(docs.map((d) => [d.id, d.code, d.at, d.agency, d.url]), [['vb-220795', '451/2026/NĐ-CP', '2026-12-22T00:00:00+07:00', 'VN-CP', 'https://vanban.chinhphu.vn/?pageid=27160&docid=220795'], ['vb-1', '9/2026/NĐ-CP', '2026-12-01T00:00:00+07:00', 'VN-CP', 'https://vanban.chinhphu.vn/?pageid=27160&docid=1']]);
  assert.throws(() => V.readDocs('<html>bảo trì</html>'));
  assert.equal(V.readEffective(detail('451/2026/NĐ-CP', '22-12-2026'), '451/2026/NĐ-CP'), '2026-12-22');
  assert.equal(V.readEffective(detail('451/2026/NĐ-CP', ''), '451/2026/NĐ-CP'), null);
  assert.throws(() => V.readEffective(detail('99/2026/NĐ-CP', '22-12-2026'), '451/2026/NĐ-CP'), 'nhầm trang thì không lấy ngày');
});
test('RSS: ngày kiểu tháng/ngày/năm giờ Việt Nam, 12 AM là nửa đêm, bỏ liên kết ra ngoài và bài không ngày', () => {
  const list = V.readRss(RSS(item(`${BCP}ho-chieu-10226122317.htm`, 'Cấp hộ chiếu', '12/3/2026 5:23:00 PM', '(Chinhphu.vn) - Theo Nghị định 451/2026/NĐ-CP'), item(`${BCP}a-10226122318.htm`, 'B', '12/3/2026 12:05:00 AM'), item('https://la.example/a-10226122319.htm', 'C', '12/3/2026 1:00:00 PM'), item(`${BCP}d-10226122320.htm`, 'D', '')), 'BCP');
  assert.deepEqual(list.map((n) => [n.id, n.at, n.note, n.code]), [['bcp-10226122317', '2026-12-03T17:23:00+07:00', 'Theo Nghị định 451/2026/NĐ-CP', '451/2026/NĐ-CP'], ['bcp-10226122318', '2026-12-03T00:05:00+07:00', '', null]]);
  assert.throws(() => V.readRss('<html>chặn</html>', 'BCP'));
});
test('Bộ Công an: đọc dữ liệu trong trang, bỏ câu hỏi của người dân, trang hỏng thì báo lỗi', () => {
  const list = V.readBca(nuxt([post('canh-giac-web', 'Cảnh giác với trang web giả mạo', '2026-12-21T01:59:00.000Z'), { question_answer_id: 'q', sender_name: 'Tên người hỏi', title: 'Hỏi về hộ chiếu' }, { ...post('khong-ngay', 'Không ngày', '') }]));
  assert.deepEqual(list.map((n) => [n.url, n.at]), [['https://bocongan.gov.vn/bai-viet/canh-giac-web', '2026-12-21T01:59:00.000Z']]);
  assert.ok(!JSON.stringify(list).includes('Tên người hỏi'));
  for (const bad of ['<html></html>', '<script id="__NUXT_DATA__">[1,</script>', '<script id="__NUXT_DATA__">[]</script>']) assert.throws(() => V.readBca(bad));
});
test('lọc: đúng chủ đề, việc ở nước ngoài lên trước, tin không liên quan thì bỏ', () => {
  const tag = (s, local) => { const r = V.tagVn(s, '', local); return r && `${r.tag}${r.near ? '+' : ''}`; };
  assert.deepEqual(['Quy định mới về phí, lệ phí ngoại giao tại Cơ quan đại diện Việt Nam ở nước ngoài', 'Tạm hoãn xuất cảnh do nợ thuế', 'Người lao động Việt Nam đi làm việc ở nước ngoài', 'Cảnh giác với trang web giả mạo Cổng Dịch vụ công', 'Luật Quốc tịch Việt Nam', 'Mức lương tối thiểu vùng'].map((s) => tag(s)), ['papers+', 'entry+', 'work+', 'scam+', 'policy+', 'work']);
  for (const s of ['Khởi tố đường dây đưa người xuất cảnh trái phép', 'Lương cán bộ, công chức', 'Thời tiết miền Bắc', 'Cấp thị thực cho người nước ngoài', 'Bắt giữ đối tượng làm giả hộ chiếu']) assert.equal(tag(s), null, s);
  assert.equal(tag('Cấp căn cước tại nhà cho người cao tuổi', true), null, 'tin địa phương của công an');
});
test('chống trùng: cùng mã, cùng liên kết, cùng việc ở hai trang; văn bản và bài báo về nó là hai mục', () => {
  const n = (id, title, at, kind = 'news') => ({ id, url: `u/${id}`, title, at, kind });
  const t = 'Nghiên cứu tạm dừng biện pháp tạm hoãn xuất cảnh do nợ thuế đến hết tháng 6/2028';
  assert.deepEqual(V.unique([n('a', t, '2026-12-18T10:00:00Z'), n('b', `${t} theo nghị quyết`, '2026-12-18T12:00:00Z'), n('b', 'x', '2026-12-01T00:00:00Z'), n('c', t, '2026-12-01T00:00:00Z'), n('d', t, '2026-12-18T00:00:00Z', 'law')]).map((x) => x.id), ['b', 'd', 'c']);
});

const serve = (table) => { const seen = []; globalThis.fetch = async (url) => { seen.push(url); const hit = Object.entries(table).find(([k]) => url.includes(k))?.[1]; if (hit instanceof Error) throw hit; return hit ? { ok: true, text: async () => hit } : { ok: false, status: 503 }; }; return seen; };
const FULL = { 'docid=220795': detail('451/2026/NĐ-CP', '22-12-2026'), 'he-thong-van-ban': DOCS, 'baochinhphu.vn': RSS(item(`${BCP}xuat-canh-10226121815.htm`, 'Nghiên cứu tạm dừng biện pháp tạm hoãn xuất cảnh', '12/18/2026 3:34:00 PM'), item(`${BCP}cu-10226010115.htm`, 'Hộ chiếu, tin rất cũ', '1/1/2026 3:34:00 PM'), item(`${BCP}mai-10227010115.htm`, 'Hộ chiếu, ngày ở tương lai', '1/9/2027 3:34:00 PM')), 'xaydungchinhsach': RSS(item(`${XD}luong-11926122308.htm`, 'Mức lương tối thiểu vùng', '12/23/2026 8:00:00 AM')), 'bocongan.gov.vn': nuxt([post('canh-giac-web', 'Cảnh giác với trang web giả mạo', '2026-12-21T01:59:00.000Z')]) };
test('cả lượt đọc: nhóm liên quan trước, ngày hiệu lực lấy từ trang văn bản, đề xuất không bị gọi là quy định, bỏ tin cũ và tin tương lai', async () => {
  serve(FULL);
  const { items, unread } = await V.readVietnam(NOW);
  assert.deepEqual(unread, []);
  assert.deepEqual(items.map((n) => [n.id, n.kind, n.near, n.from]), [['vb-220795', 'law', true, '2026-12-22'], ['bca-canh-giac-web', 'news', true, null], ['bcp-10226121815', 'draft', true, null], ['xd-11926122308', 'news', false, null], ['vb-1', 'law', false, null]]);
});
test('nguồn bị chặn, quá giờ hoặc trả rác: ghi tên nguồn, các nguồn khác vẫn có tin; tất cả hỏng thì 502', async () => {
  serve({ ...FULL, 'bocongan.gov.vn': undefined, 'baochinhphu.vn': new DOMException('hết giờ', 'TimeoutError'), xaydungchinhsach: '<html>Access denied</html>' });
  const { items, unread } = await V.readVietnam(NOW);
  assert.deepEqual([unread, items.map((n) => n.source)], [['XD', 'BCP', 'BCA'], ['VB', 'VB']]);
  serve({}); assert.equal((await V.readVietnam(NOW)).items, undefined);
  const head = {}; const res = { setHeader: (k, v) => { head[k] = v; }, end() {} }; await api.default({ method: 'GET', url: '/api/news?topic=vn' }, res);
  assert.deepEqual([res.statusCode, head['Cache-Control']], [502, 'no-store']);
});
test('trình duyệt: chỉ nhận liên kết đúng trang chính thức của từng nguồn, bỏ mục không ngày', () => {
  const ok = { id: 'vb-5', url: 'https://vanban.chinhphu.vn/?pageid=27160&docid=5', title: 'x', at: '2026-12-22T00:00:00+07:00', agency: 'VN-CP', tag: 'work', source: 'VB', kind: 'law', near: true, note: '', code: '5/2026/NĐ-CP', from: '2027-01-01' };
  const read = (n) => N.parseNews({ readAt: '2026-12-23T16:00:00Z', items: [n] }, 'vn', NOW).items;
  assert.deepEqual(read(ok)[0], ok);
  for (const bad of [{ url: 'https://vanban.chinhphu.vn.evil.example/?pageid=27160&docid=5' }, { url: 'javascript:alert(1)' }, { source: 'BCP' }, { source: '__proto__' }, { at: null }, { at: '2027-02-01T00:00:00Z' }, { tag: 'route' }, { kind: 'x' }, { id: 5 }]) assert.equal(read({ ...ok, ...bad }).length, 0, JSON.stringify(bad));
  assert.equal(read({ ...ok, from: 'ngày mai' })[0].from, null);
  assert.equal(N.parseNews({ readAt: '2026-12-23T16:00:00Z', items: [ok] }, 'law', NOW).items.length, 0, 'tin Việt Nam không lẫn vào phần Macao');
});
test('nguồn hỏng một lần không làm mất tin tốt; nguồn đọc được mà bài đã gỡ thì bỏ bài', () => {
  const n = (id, source, at = '2026-12-20T00:00:00Z') => ({ id, source, at, near: true });
  const before = { items: [n('a', 'BCA'), n('b', 'BCP'), n('c', 'BCA', '2026-01-01T00:00:00Z')] };
  assert.deepEqual(N.keepUnread({ items: [n('d', 'BCP')], unread: ['BCA'] }, before, NOW).items.map((x) => x.id), ['d', 'a']);
  assert.deepEqual(N.keepUnread({ items: [n('d', 'BCP')], unread: [] }, before, NOW).items.map((x) => x.id), ['d']);
});
test('bài tóm tắt nối đúng số hiệu văn bản', () => {
  assert.equal(L.articleOfCode('451/2026/NĐ-CP', '2026-12-24').id, 'vn-khieu-nai-cong-ty-dua-di');
  assert.equal(L.articleOfCode('999/2026/NĐ-CP', '2026-12-24'), null);
});
