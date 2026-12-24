// Bộ đọc bộ lọc của máy chủ giả phải hiểu truy vấn y như PostgREST, nếu không bài thử trình duyệt đạt mà bản thật vẫn sai.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFilter, parseLogic, readColumn, contains, Unsupported } from './trinh-duyet/bo-loc.mjs';
import { createServer, id } from './trinh-duyet/may-chu-gia.mjs';

const COLUMNS = new Set(['id', 'price', 'title', 'is_available', 'category_id', 'category_data', 'search_text']);
const read = (row) => (column) => readColumn(row, column, (name) => COLUMNS.has(name));
const run = (row, column, text) => (/^(not\.)?(or|and)$/.test(column) ? parseLogic(column, text) : parseFilter(column, text))(read(row));
const data = (category_data, more = {}) => ({ id: 1, price: null, title: 'x', is_available: true, category_id: 'tim-tro', search_text: '', ...more, category_data });

test('so sánh với giá trị trống là "không biết", đảo lại cũng không khớp', () => {
  for (const filter of ['eq.0', 'neq.0', 'gt.0', 'lte.5', 'in.(0,1)', 'not.eq.0', 'not.in.(0,1)']) assert.equal(run(data({}), 'price', filter), null, filter);
  assert.equal(run(data({}), 'category_data->>moveIn', 'lte.2027-01-15'), null);
  assert.equal(run(data({ moveIn: null }), 'category_data->>moveIn', 'is.null'), true);
  assert.equal(run(data({}), 'price', 'not.is.null'), false);
});
test('ngày trong json so sánh như chữ', () => {
  for (const [moveIn, want] of [['2027-01-15', true], ['2026-12-31', true], ['2027-01-16', false], ['không rõ', false]]) assert.equal(run(data({ moveIn }), 'category_data->>moveIn', 'lte.2027-01-15'), want, moveIn);
});
test('cs trên mảng json: có đủ phần tử, không khớp một phần chữ', () => {
  const has = (amenities, text = '["Wifi"]') => run(data({ amenities }), 'category_data->amenities', `cs.${text}`);
  assert.equal(has(['Bếp', 'Wifi']), true);
  assert.equal(has(['Bếp', 'Wifi'], '["Wifi","Bếp"]'), true);
  assert.equal(has(['Wifi 5G']), false);
  assert.equal(has('Wifi'), false); // chữ không chứa mảng
  assert.equal(has(null), false); // null của JSON, khác với không có khóa
  assert.equal(has(undefined), null);
  assert.equal(contains(['a'], 'a'), true);
  assert.throws(() => has(['Wifi'], '{Wifi}'), Unsupported);
  assert.throws(() => run(data({ amenities: ['Wifi'] }), 'category_data->>amenities', 'cs.["Wifi"]'), Unsupported);
});
test('or với is.null và giá trị có dấu cách trong ngoặc kép', () => {
  const hiring = '(category_data->>jobKind.is.null,category_data->>jobKind.eq."Tuyển người")';
  assert.deepEqual([{}, { jobKind: 'Tuyển người' }, { jobKind: 'Tìm việc' }].map((d) => run(data(d), 'or', hiring)), [true, true, false]);
  assert.equal(run(data({ jobKind: 'Tuyển người' }), 'category_data->>jobKind', 'eq."Tuyển người"'), false, 'ngoài or thì dấu ngoặc kép là một phần của giá trị');
});
test('match: trọn một từ, không phải một phần của từ; not.and lồng match', () => {
  const has = (search_text, filter = 'match.\\mpho\\M') => run(data({}, { search_text }), 'search_text', filter);
  assert.deepEqual(['pho bo', 'quan pho', 'phong tro', 'iphone', 'pho_mai'].map((s) => has(s)), [true, true, false, false, false]);
  assert.throws(() => has('pho', 'match.pho'), Unsupported);
  const rest = (search_text) => run(data({}, { search_text }), 'not.and', '(search_text.match."\\\\mpho\\\\M",search_text.match."\\\\mbo\\\\M")');
  assert.deepEqual(['pho bo', 'pho ga', 'phong bo'].map(rest), [false, true, true]);
});
test('or lồng and', () => {
  const free = '(price.eq.0,and(price.is.null,category_data->>adType.eq."Cho tặng"))';
  const rows = [data({}, { price: 0 }), data({ adType: 'Cho tặng' }), data({ adType: 'Cho tặng' }, { price: 100 }), data({ adType: 'Cần tìm' }), data({})];
  assert.deepEqual(rows.map((r) => run(r, 'or', free) === true), [true, true, false, false, false]);
  assert.equal(run(rows[2], 'not.or', free), true);
  assert.equal(run(rows[4], 'not.or', free), null, 'null đi qua not vẫn là null');
});
test('in với giá trị có dấu cách, dấu phẩy, ngoặc', () => {
  const find = '(search_text.ilike.*giuong*,category_data->>roomType.in.("Giường tầng trên","Giường tầng dưới"))';
  assert.equal(run(data({ roomType: 'Giường tầng dưới' }), 'or', find), true);
  assert.equal(run(data({ roomType: 'Giường đơn' }), 'or', find), false);
  assert.equal(run(data({}, { search_text: 'co giuong' }), 'or', find), true);
  assert.equal(run(data({ x: 'a, (b) "c"' }), 'category_data->>x', String.raw`in.("a, (b) \"c\"",d)`), true);
  assert.equal(run(data({}, { title: '' }), 'title', 'in.()'), false, 'danh sách rỗng không khớp gì, kể cả chữ rỗng');
});
test('cú pháp chưa hiểu, sai cột, sai kiểu: báo hỏng chứ không trả rỗng', () => {
  for (const [column, text] of [['price', 'eq.abc'], ['price', 'like.*1*'], ['price', '5'], ['gia', 'eq.1'], ['title', 'in.a,b'], ['title', 'in.(a,b'], ['title', 'ilike.a*'], ['is_available', 'is.dung'], ['category_data->amenities', 'eq.Wifi'], ['category_data->>a->b', 'eq.1'], ['category_data', 'eq.1'],
    ['or', 'price.eq.0'], ['or', '(price.eq.0'], ['or', '(price.eq.0)x'], ['or', '(price)'], ['or', '()'], ['or', '(price.eq.0,)'], ['or', '(la.eq.1)'], ['or', '(price.eq.0,xor(price.eq.1))']]) assert.throws(() => run(data({ amenities: [] }, { price: 1 }), column, text), Unsupported, `${column}=${text}`);
});

async function ask(server, query) {
  let out;
  const url = `https://gia.supabase.co/rest/v1/listings?select=id&order=id&${query.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`;
  await server.handle({ request: () => ({ method: () => 'GET', url: () => url, headers: () => ({ prefer: 'count=exact' }), postData: () => null }), fulfill: async (x) => { out = x; } });
  return { status: out.status, ids: JSON.parse(out.body).map?.((r) => Number(r.id.slice(-3))) };
}
test('máy chủ giả: nhiều or cùng lúc được nối bằng AND, sai cột báo hỏng cả khi không còn dòng nào', async () => {
  const server = createServer();
  server.addUser({ id: id(1), username: 'a' });
  [['tim-tro', 'Giường tầng trên'], ['tim-tro', 'Giường tầng dưới'], ['tim-tro', undefined]].forEach(([category_id, roomType], i) => server.addListing({ id: id(10 + i), owner_id: id(1), category_id, title: 'Chỗ ở', category_data: { roomType } }));
  const word = (w, ...types) => ['or', `(search_text.ilike.*${w}*,category_data->>roomType.in.(${types.map((x) => `"${x}"`).join(',')}))`];
  assert.deepEqual((await ask(server, [word('giuong', 'Giường tầng trên', 'Giường tầng dưới'), word('duoi', 'Giường tầng dưới')])).ids, [11]);
  assert.deepEqual((await ask(server, [['category_id', 'eq.rao-vat']])).ids, []);
  assert.equal(server.unsupported.length, 0);
  assert.equal((await ask(server, [['category_id', 'eq.rao-vat'], ['or', '(price.eq.0,gia.eq.1)']])).status, 501);
  assert.equal(server.unsupported.length, 1);
});
