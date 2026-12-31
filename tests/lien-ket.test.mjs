// Gắn mục trong chợ vào bình luận và tin nhắn: chỉ link của chính web mới thành thẻ.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const L = await import('../js/services/links.js');
const LIVE = 'https://d-n-m-i-tau.vercel.app';
const UUID = '00000000-0000-4000-8000-000000000101';

test('mọi loại mục đều nhận ra, cả link chia sẻ lẫn link có dấu #', () => {
  for (const [kind, id] of [['tin', UUID], ['cua-hang', UUID], ['bai', `tin-${UUID}`], ['dia-diem', 'tan-tich-thanh-phaolo'], ['co-quan', 'lao-dong'],
    ['su-kien', 'mgto-12:a.b'], ['phap-luat', 'gia-han-the-lao-dong'], ['ban-do', UUID], ['xe-buyt/tuyen', '26A']]) {
    for (const url of [`${LIVE}/${kind}/${id}`, `${LIVE}/#/${kind}/${id}`, `http://127.0.0.1:5050/#/${kind}/${id}`]) {
      const ref = L.findRef(url);
      assert.deepEqual([ref?.kind, ref?.id, ref?.hash, ref?.rest], [kind, id, `#/${kind}/${id}`, ''], url);
    }
  }
});

test('chữ đi kèm được giữ, link bị tách ra; chỉ link đầu thành thẻ', () => {
  const ref = L.findRef(`Phòng này nè ${LIVE}/tin/${UUID}.\nCòn quán: ${LIVE}/cua-hang/${UUID}`);
  assert.equal(ref.kind, 'tin');
  assert.equal(ref.rest, `Phòng này nè .\nCòn quán: ${LIVE}/cua-hang/${UUID}`);
  assert.equal(L.findRef(`${LIVE}/dia-diem/senado?x=1 đẹp lắm`).id, 'senado');
});

test('link ngoài, link giả dạng và trang không gắn được thì để nguyên là chữ', () => {
  for (const text of [`https://evil.com/tin/${UUID}`, `https://d-n-m-i-tau.vercel.app.evil.com/tin/${UUID}`, `https://d-n-m-i-tau.vercel.app@evil.com/tin/${UUID}`,
    `https://ai@d-n-m-i-tau.vercel.app/tin/${UUID}`, 'javascript:alert(1)', `${LIVE}/tai-khoan/tin-nhan`, `${LIVE}/#/quan-tri`, `${LIVE}/tin/`, `${LIVE}/tin/a/b`,
    `${LIVE}/#/tin/%3Cimg`, 'không có link', '']) assert.equal(L.findRef(text), null, text);
  assert.equal(L.findRef(undefined), null);
});

test('viết hoa tên máy hay "?…" trước "#/" vẫn ra thẻ; dạng database không đếm được thì chỉ là chữ', () => {
  for (const url of [`https://D-N-M-I-TAU.Vercel.App/tin/${UUID}`, `${LIVE}/?a#/tin/${UUID}`, `${LIVE}:443/index.html#/tin/${UUID}`, `http://[::1]:4173/tin/${UUID}`]) assert.equal(L.findRef(url)?.kind, 'tin', url);
  const { host } = new URL(LIVE);
  for (const url of [`https://%64${host.slice(1)}/tin/${UUID}`, `https://ｄ${host.slice(1)}/tin/${UUID}`, `https:////${host}/tin/${UUID}`, `${LIVE}\\tin\\${UUID}`,
    `${LIVE}/x/../tin/${UUID}`, `${LIVE}?a#/tin/${UUID}`, `http://127.1/tin/${UUID}`]) assert.equal(L.findRef(url), null, url);
});

test('ghép link vào chữ và thay link bằng nhãn khi hiện một dòng xem trước', () => {
  assert.equal(L.withRef('  Xem nhé  ', `${LIVE}/tin/${UUID}`), `Xem nhé\n${LIVE}/tin/${UUID}`);
  assert.equal(L.withRef('   ', `${LIVE}/tin/${UUID}`), `${LIVE}/tin/${UUID}`);
  assert.equal(L.withRef(' chào ', ''), 'chào');
  assert.equal(L.plainRef(`Xem nhé\n${LIVE}/tin/${UUID}`, '📎'), 'Xem nhé 📎');
  assert.equal(L.plainRef(`${LIVE}/tin/0000`.slice(0, 40), '📎'), '📎'); // hộp thư chỉ lấy đoạn đầu: link bị cắt vẫn không lộ ra
  assert.equal(L.plainRef('https://evil.com/x', '📎'), 'https://evil.com/x');
});
