// Giọng của Sen: chữ được viết ra thành lời đúng cách trước khi tạo tiếng, và máy chủ chỉ tạo tiếng cho người đã đăng nhập, còn lượt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { toWords } from '../api/giong/_chu.mjs';
import { createHandler } from '../api/giong/_tra-loi.mjs';
import { cut, readingTime } from '../js/core/cat-cau.js';
import { RECORDED } from '../js/data/giong-san.js';
import vi from '../js/i18n/vi.js';

test('số được đọc thành chữ như người Việt nói', () => {
  for (const [n, words] of [['0', 'không'], ['5', 'năm'], ['10', 'mười'], ['15', 'mười lăm'], ['21', 'hai mươi mốt'], ['25', 'hai mươi lăm'], ['105', 'một trăm lẻ năm'], ['110 người', 'một trăm mười người'],
    ['1005', 'một nghìn không trăm lẻ năm'], ['3.200', 'ba nghìn hai trăm'], ['2027', 'hai nghìn không trăm hai mươi bảy'], ['1.000.000', 'một triệu'], ['1.250.000', 'một triệu hai trăm năm mươi nghìn'], ['1,19', 'một phẩy mười chín'], ['2,05', 'hai phẩy không năm']]) assert.equal(toWords(n), words, n);
});
test('số khẩn cấp, số điện thoại: đọc từng số', () => {
  assert.equal(toWords('Gọi cấp cứu số 120, báo cảnh sát số 999.'), 'Gọi cấp cứu số một hai không, báo cảnh sát số chín chín chín.');
  assert.equal(toWords('Bạn gọi 110 nha'), 'Bạn gọi một một không nha');
  assert.equal(toWords('gọi 28571234'), 'gọi hai tám năm bảy, một hai ba bốn');
  assert.equal(toWords('Số 6600 8822.'), 'Số sáu sáu không không, tám tám hai hai.');
  assert.equal(toWords('+853 2857-1234'), 'cộng tám năm ba, hai tám năm bảy, một hai ba bốn');
  assert.equal(toWords('Xe buýt số 25'), 'Xe buýt số hai mươi lăm');
});
test('tiền, ngày giờ, nhiệt độ, đường đi', () => {
  assert.equal(toWords('Phòng riêng · Bán đảo Macao, 3.200 MOP/tháng'), 'Phòng riêng, Bán đảo Ma Cao, ba nghìn hai trăm đồng Ma Cao một tháng');
  assert.equal(toWords('Hôm nay Thứ Ba, 29/12, trời 21°C.'), 'Hôm nay Thứ Ba, hai mươi chín tháng mười hai, trời hai mươi mốt độ.');
  assert.equal(toWords('ngày 05/04/2027'), 'ngày năm tháng tư năm hai nghìn không trăm hai mươi bảy');
  assert.equal(toWords('mở 09:30-18:00'), 'mở chín giờ ba mươi đến mười tám giờ');
  assert.equal(toWords('từ 9h30 tới 18h'), 'từ chín giờ ba mươi tới mười tám giờ');
  assert.equal(toWords('từ 17°C đến 23°C, ẩm 78%'), 'từ mười bảy độ đến hai mươi ba độ, ẩm bảy mươi tám phần trăm');
  assert.equal(toWords('khoảng 180 m, 1,2 km'), 'khoảng một trăm tám mươi mét, một phẩy hai ki lô mét');
  assert.equal(toWords('mở 24/7'), 'mở hai mươi bốn trên bảy');
  assert.equal(toWords('1. Fuller\n2. Lin Kee'), 'Một, Fuller\nHai, Lin Kee');
});
test('chữ Hán, biểu tượng, địa chỉ web không đọc được thì bỏ', () => {
  assert.equal(toWords('Trên bản đồ ghi là ZAPE (新口岸).'), 'Trên bản đồ ghi là ZAPE.');
  assert.equal(toWords('Sen chào bạn nha~ 🪷'), 'Sen chào bạn nha');
  assert.equal(toWords('Xem https://www.gov.mo/vi/a?b=1 nha'), 'Xem đường link nha');
});

test('cắt câu trả lời thành từng câu: câu đầu ra trước, số thứ tự và số tiền không bị cắt đôi', () => {
  assert.deepEqual(cut('Chắc bạn hỏi Khu Cam Lùng phải hông? Khu Cam Lùng nằm ở Bán đảo Macao.'), ['Chắc bạn hỏi Khu Cam Lùng phải hông?', 'Khu Cam Lùng nằm ở Bán đảo Macao.']);
  assert.deepEqual(cut('Mấy tin phòng trọ mới nè:\n1. Phòng riêng gần chợ Đỏ, 3.200 MOP\n2. Phòng Taipa, 2.500 MOP'), ['Mấy tin phòng trọ mới nè:', '1. Phòng riêng gần chợ Đỏ, 3.200 MOP', '2. Phòng Taipa, 2.500 MOP']);
  assert.deepEqual(cut('Dạ. Có nè. Bạn bấm vào mục Đời sống rồi chọn Xe buýt nha.'), ['Dạ. Có nè. Bạn bấm vào mục Đời sống rồi chọn Xe buýt nha.'], 'Câu cụt thì đọc liền với câu sau');
  assert.deepEqual(cut(' 🪷 \n…'), []);
  const long = cut(`${'một câu rất dài không có dấu chấm nào, '.repeat(12)}hết`);
  assert.ok(long.length > 1 && long.every((p) => p.length <= 220), JSON.stringify(long.map((p) => p.length)));
});

test('câu "đợi Sen xíu" thu sẵn: đủ tệp và đúng chữ đang dùng', () => {
  for (const key of ['sen.wait0', 'sen.wait1', 'sen.wait2']) {
    assert.ok(RECORDED[vi[key]], `Đổi chữ ${key} thì phải thu lại (docs/GIONG-SEN.md)`);
    assert.ok(existsSync(new URL(`../assets/giong/${RECORDED[vi[key]]}.mp3`, import.meta.url)));
  }
  assert.ok(readFileSync(new URL('../assets/giong/im.mp3', import.meta.url)).length < 4000);
});

const call = async (handler, request) => {
  const sent = { headers: {}, statusCode: 200 };
  await handler({ headers: {}, ...request }, { setHeader: (k, v) => { sent.headers[k.toLowerCase()] = v; }, end: (body) => { sent.body = body; }, set statusCode(v) { sent.statusCode = v; }, get statusCode() { return sent.statusCode; } });
  return sent;
};
const build = ({ allow = { ok: true, status: 204 }, engine = { say: async (text) => Buffer.from(`mp3:${text}`) }, env = 'preview' } = {}) => {
  const asked = []; const said = [];
  const handler = createHandler({ env, ask: async (url, options) => { if (url.endsWith('/auth/v1/user')) return { ok: true, status: 200 }; asked.push([url, options]); return { json: async () => ({ code: allow.code }), ...allow }; },
    load: async () => { if (!engine) throw new Error('chưa có tệp giọng'); return { say: (t) => { said.push(t); return engine.say(t); } }; } });
  return { handler, asked, said };
};
const signed = { authorization: 'Bearer abc' };

test('máy chủ giọng: đăng nhập và còn lượt thì trả mp3, không lưu lại ở đâu', async () => {
  const { handler, asked, said } = build();
  const r = await call(handler, { method: 'POST', headers: signed, body: { text: 'Phòng 3.200 MOP' } });
  assert.equal(r.statusCode, 200);
  assert.equal(r.headers['content-type'], 'audio/mpeg');
  assert.match(r.headers['cache-control'], /no-store/);
  assert.equal(String(r.body), 'mp3:Phòng ba nghìn hai trăm đồng Ma Cao');
  assert.match(asked[0][0], /^https:\/\/orxwmpcytgmdqzpwbwqy\.supabase\.co\/rest\/v1\/rpc\/use_voice$/, 'Bản thử chỉ được hỏi database thử');
  assert.equal(asked[0][1].headers.Authorization, 'Bearer abc');
  assert.deepEqual(JSON.parse(asked[0][1].body), { p_chars: 15 });
  assert.equal(said.length, 1);
});
test('máy chủ giọng: chưa đăng nhập, hết lượt, câu quá dài hay trống thì không tạo tiếng', async () => {
  const body = { text: 'Dạ Sen đây' };
  for (const [options, request, status] of [
    [{}, { method: 'POST', body }, 401], [{}, { method: 'POST', headers: signed, body: { text: 'a'.repeat(301) } }, 400], [{}, { method: 'POST', headers: signed, body: { text: ' … ' } }, 400], [{}, { method: 'POST', headers: signed, body: {} }, 400], [{}, { method: 'POST', headers: signed, body: '{hỏng' }, 400],
    [{ allow: { ok: false, status: 400, code: 'PT429' } }, { method: 'POST', headers: signed, body }, 429], [{ allow: { ok: false, status: 401, code: '42501' } }, { method: 'POST', headers: signed, body }, 403],
    [{ env: 'development' }, { method: 'POST', headers: signed, body }, 503], [{ engine: null }, { method: 'POST', headers: signed, body }, 503], [{}, { method: 'DELETE' }, 405]]) {
    const { handler, said } = build(options);
    assert.equal((await call(handler, request)).statusCode, status, JSON.stringify([options, request]));
    assert.equal(said.length, 0);
  }
});
test('máy chủ giọng: gọi trước để đánh thức, chỉ khởi động một lần', async () => {
  let loads = 0;
  const handler = createHandler({ env: 'preview', ask: async () => ({ ok: true, status: 200 }), load: async () => { loads++; return { say: async () => Buffer.from('x') }; } });
  const [a] = await Promise.all([call(handler, { method: 'GET', headers: signed }), call(handler, { method: 'GET', headers: signed })]);
  assert.equal(a.statusCode, 200); assert.equal(JSON.parse(a.body).ready, true); assert.equal(loads, 1);
});
test('máy chủ giọng: không đăng nhập hay mã bịa thì không làm máy chủ nạp bộ giọng', async () => {
  let loads = 0;
  const asked = [];
  const handler = createHandler({ env: 'preview', ask: async (url) => { asked.push(url); return { ok: false, status: 401 }; }, load: async () => { loads++; return { say: async () => Buffer.from('x') }; } });
  assert.equal((await call(handler, { method: 'GET' })).statusCode, 401);
  assert.equal((await call(handler, { method: 'GET', headers: signed })).statusCode, 401);
  assert.equal((await call(handler, { method: 'POST', headers: signed, body: { text: 'Dạ' } })).statusCode, 401);
  assert.equal(loads, 0);
  assert.ok(asked.every((u) => u.endsWith('/auth/v1/user')), 'mã bịa không được trừ lượt của ai');
});

test('thời gian chờ đọc xong dài hơn lúc đọc thật: 413 chữ cái đọc mất 50 giây, mở micro sớm thì Sen nghe chính mình', () => {
  assert.ok(readingTime('a'.repeat(413)) > 65000);
  assert.ok(readingTime('Dạ.') < 15000, 'máy cứ báo đang đọc mãi thì cũng không chờ lâu');
});

test('câu đầu dài thì cắt ở dấu phẩy cho mau có tiếng; các câu sau để nguyên', () => {
  assert.deepEqual(cut('Hộ chiếu hết hạn thì bạn làm ở lãnh sự quán Việt Nam tại Hồng Kông, nhớ mang theo bản gốc với hai tấm hình. Đi sớm cho đỡ đông, bạn nhớ gọi trước nha.'),
    ['Hộ chiếu hết hạn thì bạn làm ở lãnh sự quán Việt Nam tại Hồng Kông,', 'nhớ mang theo bản gốc với hai tấm hình.', 'Đi sớm cho đỡ đông, bạn nhớ gọi trước nha.']);
  assert.deepEqual(cut('Dạ có chứ, để Sen coi giùm bạn nha.'), ['Dạ có chứ, để Sen coi giùm bạn nha.'], 'câu ngắn không cắt');
  assert.deepEqual(cut('Dạ, từ đây tới đó đi xe 26A, xuống ở trạm thứ năm rồi đi bộ thêm một chút xíu là tới nơi rồi đó bạn.')[0], 'Dạ, từ đây tới đó đi xe 26A,');
  assert.deepEqual(cut('Phòng 3.200 MOP một tháng có máy lạnh máy giặt chỗ nấu ăn đàng hoàng luôn nha bạn ơi')[0].length > 80, true, 'không có dấu phẩy thì thôi');
});
