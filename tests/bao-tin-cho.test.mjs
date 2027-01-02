// Báo điện thoại quản trị viên khi có tin nhanh chờ duyệt: chạy đúng hàm push với database và dịch vụ đẩy giả, giải mã gói như điện thoại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, hkdfSync, randomBytes, webcrypto } from 'node:crypto';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const jwk = await webcrypto.subtle.exportKey('jwk', (await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])).privateKey);
let handler;
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'may-chu' })[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/push/index.ts') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
let job; let sent;
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/push_vapid')) return Response.json(JSON.stringify(jwk));
  if (String(url).endsWith('/push_job')) return Response.json(job);
  sent.push({ url: String(url), init });
  return new Response(null, { status: 201 });
};
await import('../supabase/functions/push/index.ts');

/** Máy nhận: có khóa riêng, giải mã được gói aes128gcm. */
function phone(lang) {
  const ec = createECDH('prime256v1'); const mine = ec.generateKeys(); const auth = randomBytes(16);
  const open = (body) => {
    const b = Buffer.from(body); const salt = b.subarray(0, 16); const theirs = b.subarray(21, 21 + b[20]); const data = b.subarray(21 + b[20]);
    const secret = Buffer.from(hkdfSync('sha256', ec.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), mine, theirs]), 32));
    const key = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16)); const iv = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12));
    const d = createDecipheriv('aes-128-gcm', key, iv); d.setAuthTag(data.subarray(-16));
    return JSON.parse(Buffer.concat([d.update(data.subarray(0, -16)), d.final()]).subarray(0, -1).toString());
  };
  return { open, device: { endpoint: `https://fcm.googleapis.com/fcm/send/${lang}`, p256dh: mine.toString('base64url'), auth: auth.toString('base64url'), lang } };
}
const push = async () => { sent = []; const r = await handler(new Request('http://x', { method: 'POST', headers: { 'x-push-key': 'k', 'content-length': '80' }, body: JSON.stringify({ kind: 'quick', id: '00000000-0000-4000-8000-000000000001' }) })); return { status: r.status, ...(await r.json()) }; };

test('ba ngôn ngữ: báo đúng số tin, bấm vào mở trang duyệt, tin sau thay chỗ tin trước', async () => {
  const phones = ['vi', 'zh-CN', 'en'].map(phone);
  job = { type: 'quick_waiting', name: '3', quiet: true, devices: phones.map((p) => p.device) };
  assert.deepEqual(await push(), { status: 200, devices: 3, gone: 0 });
  const got = phones.map((p) => p.open(sent.find((s) => s.url === p.device.endpoint).init.body)); // các máy gửi cùng lúc, xong trước sau tùy lúc
  assert.deepEqual(got[0], { title: 'Có 3 tin nhanh chờ duyệt', body: 'Bấm để xem và duyệt.', url: '#/duyet-tin', tag: 'quick', quiet: true, lang: 'vi' });
  for (const g of got) assert.ok(g.title.includes('3') && g.body && g.url === '#/duyet-tin' && g.tag === 'quick');
});
test('thông báo thử và thông báo thường giữ nhãn như cũ', async () => {
  const p = phone('vi');
  job = { type: 'test', devices: [p.device] }; await push(); assert.equal(p.open(sent[0].init.body).tag, 'test');
  job = { type: 'follow', name: 'Lan', ref: 'x1', actor: 'a1', devices: [p.device] }; await push();
  const got = p.open(sent[0].init.body); assert.deepEqual([got.tag, got.url, got.title], ['notif-x1', '#/nguoi-dung/a1', 'Lan đã theo dõi bạn']);
});
test('không còn tin chờ thì không gửi cho máy nào', async () => { job = { devices: [] }; assert.deepEqual(await push(), { status: 200, devices: 0, gone: 0 }); assert.equal(sent.length, 0); });
test('SQL chỉ gửi con số, không gửi nội dung hay số điện thoại', () => {
  const sql = readFileSync(new URL('../supabase/proposals/quick_posts_push.sql', import.meta.url), 'utf8');
  const part = sql.slice(sql.indexOf("p_kind = 'quick'"), sql.indexOf("p_kind = 'test'"));
  assert.doesNotMatch(part, /q\.(body|phone|shots|images|draft)/);
});

test('bot cần hỏi: máy người gửi nhận thông báo mở trang Đăng nhanh', async () => {
  const p = phone('vi');
  job = { type: 'quick_ask', text: 'Pass ghế gỗ', ref: 'q1', devices: [p.device] }; await push();
  const got = p.open(sent[0].init.body);
  assert.deepEqual([got.title, got.body, got.url, got.tag], ['Sen hỏi nhỏ về tin của bạn nha', 'Pass ghế gỗ', '#/dang-nhanh', 'ask']);
});

test('văn phòng: Thư ký, Trực máy, Bảo vệ nhắn đủ ba ngôn ngữ, có số, mở đúng trang', async () => {
  for (const lang of ['vi', 'zh-CN', 'en']) for (const type of ['office_day', 'office_down', 'office_guard']) {
    const p = phone(lang);
    job = { type, n: { posts: 41, people: 42, wait: 43, suspects: 44 }, note: type === 'office_day' ? 'Mai nghỉ sớm nhé.' : null, devices: [p.device] }; await push();
    const got = p.open(sent[0].init.body);
    assert.ok(got.title && got.body && !got.body.includes('{') && got.url === '#/van-phong' && got.tag === type.replace('_', '-'), `${lang} ${type}`);
    if (type === 'office_day') for (const n of ['41', '42', '43', 'Mai nghỉ sớm nhé.']) assert.ok(got.body.includes(n));
  }
});

test('nhóm tương trợ: xin vào, duyệt và nhắc kèo 2 giờ gửi đủ 5 ngôn ngữ, đúng link và nhãn', async () => {
  for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    for (const [type, expectedUrl, expectedTag] of [
      ['group_join_request', '#/nhom/g-1', 'grp-join-g-1'],
      ['group_approved', '#/nhom/g-1', 'grp-ok-g-1'],
      ['group_meetup_soon', '#/nhom/g-1?tab=hen-gap', 'grp-mt-g-1'],
    ]) {
      const p = phone(lang);
      job = { type, name: 'Lan', ref: 'g-1', devices: [p.device] };
      assert.deepEqual(await push(), { status: 200, devices: 1, gone: 0 });
      const got = p.open(sent[0].init.body);
      assert.ok(got.title && got.body && !got.title.includes('{') && !got.body.includes('{'), `${lang} ${type}`);
      if (type === 'group_join_request') assert.ok(got.title.includes('Lan'), `${lang} missing name`);
      assert.deepEqual([got.url, got.tag, got.lang], [expectedUrl, expectedTag, lang]);
    }
  }
});

test('nhắc hạn giấy tờ và tỷ giá nền: gửi đủ 5 ngôn ngữ, đúng link và nhãn', async () => {
  for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    for (const [type, name, expectedUrl, expectedTag] of [
      ['paper_due_soon', 'Thẻ xanh', '#/giay-to', 'paper-p-1'],
      ['rate_target_hit', 'MOP→VND', '#/ty-gia', 'fx-p-1'],
    ]) {
      const p = phone(lang);
      job = { type, name, ref: 'p-1', devices: [p.device] };
      assert.deepEqual(await push(), { status: 200, devices: 1, gone: 0 });
      const got = p.open(sent[0].init.body);
      assert.ok(got.title && got.body && !got.title.includes('{') && !got.body.includes('{'), `${lang} ${type}`);
      assert.ok(got.title.includes(name), `${lang} missing name for ${type}`);
      assert.deepEqual([got.url, got.tag, got.lang], [expectedUrl, expectedTag, lang]);
    }
  }
});

test('bạn bè 2 chiều: lời mời và đồng ý kết bạn gửi đủ 5 ngôn ngữ, đúng link', async () => {
  for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    for (const [type, expectedUrl] of [
      ['friend_request', '#/ban-be?muc=loi-moi'],
      ['friend_accepted', '#/nguoi-dung/u-2'],
    ]) {
      const p = phone(lang);
      job = { type, name: 'Minh', actor: 'u-2', ref: 'f-1', devices: [p.device] };
      assert.deepEqual(await push(), { status: 200, devices: 1, gone: 0 });
      const got = p.open(sent[0].init.body);
      assert.ok(got.title && got.body && !got.title.includes('{') && !got.body.includes('{'), `${lang} ${type}`);
      assert.ok(got.title.includes('Minh'), `${lang} missing name for ${type}`);
      assert.deepEqual([got.url, got.tag, got.lang], [expectedUrl, 'notif-f-1', lang]);
    }
  }
});
