// Gọi thoại giữa hai trang thật: nối được, có tiếng, gác máy; mạng chặn thì nói rõ lý do; nút Loa ngoài. Micro là tiếng tạo sẵn, không cần máy có micro.
import { TIN, WHO } from '../may-chu-gia.mjs';

const key = (page, name) => page.locator(`dialog.call [data-call=${name}]`);
const phase = (page) => page.locator('dialog.call').getAttribute('data-phase');
const words = (page) => page.locator('dialog.call').innerText();
const onTop = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && Math.min(r.width, r.height) >= 44 && el.contains(hit); });

/** Micro và danh sách thiết bị giả. labels: tên các micro như Chrome trên Android đặt. Ghi lại đường nào đã được chọn. */
const fakeDevices = (page, labels = []) => page.evaluate((names) => {
  window.micros = names;
  window.opened = [];
  window.servers = [];
  const all = () => window.micros.map((label) => ({ kind: 'audioinput', label, deviceId: label === 'Default' ? 'default' : `id-${label}` }));
  navigator.mediaDevices.enumerateDevices = async () => all();
  navigator.mediaDevices.getUserMedia = async ({ audio }) => {
    const id = audio.deviceId?.exact ?? '';
    window.opened.push(id);
    if (window.broken?.includes(id) || (id && !all().some((d) => d.deviceId === id))) throw new DOMException('khong mo duoc', 'NotReadableError');
    const sound = new AudioContext();
    const tone = sound.createOscillator();
    const out = sound.createMediaStreamDestination();
    tone.connect(out);
    tone.start();
    return out.stream;
  };
  const Real = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends Real { constructor(config) { super({ iceServers: [] }); window.servers.push(config.iceServers); window.pc = this; } getConfiguration() { return { iceServers: window.servers.at(-1) }; } };
}, labels);

/** Hai người đã chấp nhận nhau, Minh đang mở khung chat, Lan ở trang chủ. */
async function pair(x, { labels, ...view } = {}) {
  const cid = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: cid, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: cid, p_accept: true }, WHO.lan);
  const minh = await x.open(`#/tro-chuyen/${cid}`, { user: WHO.minh, ...view });
  const lan = await x.open('#/', { user: WHO.lan });
  for (const page of [minh, lan]) await page.context().grantPermissions(['microphone', 'clipboard-read', 'clipboard-write']); // có quyền micro thì trình duyệt mới dùng mọi đường mạng, như điện thoại thật
  await fakeDevices(minh, labels);
  await fakeDevices(lan);
  return { minh, lan };
}
async function talk(x, who) {
  await who.minh.locator('#main [data-action=call]').first().click();
  await key(who.lan, 'accept').click();
}
const live = (x, { minh, lan }) => x.until(async () => await phase(minh) === 'live' && await phase(lan) === 'live', 'Hai máy không nối được', 9000);
const ANDROID = ['Default', 'Speakerphone', 'Headset earpiece'];
const pressed = (page) => key(page, 'speaker').getAttribute('aria-pressed');
const opened = (page) => page.evaluate(() => window.opened);

export default [
  ['gọi, nghe, có tiếng đi sang, gác máy thì bên kia dừng ngay', async (x) => {
    const who = await pair(x);
    await talk(x, who);
    await live(x, who);
    for (const page of [who.minh, who.lan]) await x.until(() => page.evaluate(async () => [...(await window.pc.getStats()).values()].some((s) => s.type === 'inbound-rtp' && s.packetsReceived > 5)), 'Không nhận được tiếng');
    x.same(await who.minh.evaluate(() => window.servers.flat().flatMap((s) => s.urls)), ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'], 'Chưa có khóa thì chỉ hỏi địa chỉ');
    await key(who.lan, 'end').click();
    await who.minh.locator('dialog.call').getByText(x.t('call.over')).waitFor();
    await x.until(() => x.s.talks.every((k) => k.status === 'ended'), 'Máy chủ không nhận được lệnh kết thúc'); // máy kia dừng trước, nhờ đường nối thẳng giữa hai máy
    x.same(x.s.talks.map((k) => k.status), ['ended'], 'Máy chủ');
  }],
  ['có máy chủ trung chuyển: cả hai máy đều dùng, xin một lần cho nhiều cuộc', async (x) => {
    const relay = { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' };
    x.s.state.relay = { iceServers: [relay], ttl: 14400 };
    const who = await pair(x);
    for (let n = 1; n <= 2; n += 1) {
      await talk(x, who);
      await live(x, who);
      for (const page of [who.minh, who.lan]) x.same(await page.evaluate(() => window.servers.at(-1).at(-1)), relay, 'Máy chủ trung chuyển');
      await key(who.minh, 'end').click();
      await x.until(async () => !await who.minh.locator('dialog.call[open]').count() && !await who.lan.locator('dialog.call[open]').count(), 'Màn hình gọi chưa đóng');
    }
    x.same(x.s.calls(/functions\/v1\/turn/).length, 2, 'Mỗi người xin một lần');
  }],
  ['hàm cấp mã hỏng: cuộc gọi vẫn nối thẳng', async (x) => {
    x.allow(/500/);
    x.s.fail(/functions\/v1\/turn/, 500, 9);
    const who = await pair(x);
    await talk(x, who);
    await live(x, who);
  }],
  ['mạng chặn nối thẳng: hai máy đều thấy lý do, bấm Gọi lại là gọi tiếp', async (x) => {
    x.s.state.sdp = (text) => text.replace(/^a=candidate.*\r\n/gm, '');
    const who = await pair(x);
    await talk(x, who);
    await x.until(async () => await phase(who.minh) === 'connecting' && await phase(who.lan) === 'connecting', 'Chưa sang bước nối máy');
    await who.minh.waitForTimeout(300);
    for (const page of [who.lan, who.minh]) await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 21000; }); // khỏi chờ thật 20 giây
    for (const page of [who.minh, who.lan]) {
      await page.locator('dialog.call').getByText(x.t('call.cannotConnect')).waitFor();
      x.ok(/Mã lỗi: [HSR0]+-0/.test(await words(page)), `Mã lỗi: ${await words(page)}`);
      for (const name of ['close', 'again']) x.ok(await onTop(key(page, name)), `Nút ${name}`);
    }
    await key(who.lan, 'close').click();
    await who.lan.locator('dialog.call[open]').waitFor({ state: 'detached' }).catch(() => {});
    x.s.state.sdp = (text) => text;
    await key(who.minh, 'again').click();
    await key(who.lan, 'accept').click();
    await live(x, who);
  }],
  ['Loa ngoài trên Android: bấm là đổi đường tiếng, không mất tiếng, không tự bật lại micro đang tắt', async (x) => {
    const who = await pair(x, { labels: ANDROID });
    await talk(x, who);
    await live(x, who);
    x.same([await pressed(who.minh), await opened(who.minh)], ['true', ['']], 'Chrome mở loa ngoài sẵn');
    await key(who.minh, 'mute').click();
    await key(who.minh, 'speaker').click();
    await x.until(async () => await pressed(who.minh) === 'false', 'Chưa chuyển sang loa trong');
    x.same(await opened(who.minh), ['', 'id-Headset earpiece'], 'Đường tiếng');
    x.same(await who.minh.evaluate(() => window.pc.getSenders()[0].track.enabled), false, 'Đang tắt tiếng mà đổi loa thì vẫn tắt');
    await key(who.minh, 'mute').click();
    await key(who.minh, 'speaker').click();
    await x.until(async () => await pressed(who.minh) === 'true', 'Chưa về loa ngoài');
    x.same((await opened(who.minh)).at(-1), 'id-Speakerphone', 'Đường tiếng');
    const got = () => who.lan.evaluate(async () => [...(await window.pc.getStats()).values()].find((s) => s.type === 'inbound-rtp').packetsReceived);
    const before = await got();
    await x.until(async () => await got() > before + 10, 'Đổi loa xong bên kia không còn nhận tiếng');
    x.same(await phase(who.minh), 'live', 'Cuộc gọi');
  }],
  ['nối tai nghe giữa cuộc gọi thì chuyển sang tai nghe; máy không mở được đường mới thì nói rõ và không mất micro', async (x) => {
    const who = await pair(x, { labels: ANDROID });
    await talk(x, who);
    await live(x, who);
    const plug = (list) => who.minh.evaluate((names) => { window.micros = names; navigator.mediaDevices.dispatchEvent(new Event('devicechange')); }, list);
    await plug([...ANDROID, 'Bluetooth headset']);
    await x.until(async () => await pressed(who.minh) === 'false', 'Nối tai nghe mà nút vẫn báo loa ngoài');
    await key(who.minh, 'speaker').click();
    await x.until(async () => await pressed(who.minh) === 'true', 'Có tai nghe vẫn phải bật được loa ngoài');
    await plug(ANDROID);
    await x.until(async () => await pressed(who.minh) === 'true', 'Rút tai nghe thì về loa ngoài');
    await plug([...ANDROID, 'Bluetooth headset']);
    await x.until(async () => (await opened(who.minh)).at(-1) === 'id-Bluetooth headset', 'Đã tự chọn loa rồi nối tai nghe: phải chuyển sang tai nghe');
    await who.minh.evaluate(() => { window.broken = ['id-Speakerphone']; });
    await key(who.minh, 'speaker').click();
    await x.toast(who.minh, x.t('call.speakerFail'));
    x.same([await pressed(who.minh), await key(who.minh, 'mic').count()], ['false', 0], 'Giữ đường cũ, micro còn');
    await x.until(async () => await who.minh.evaluate(() => window.pc.getSenders()[0].track.readyState) === 'live', 'Mất micro'); // lời báo hiện trước khi micro mới gắn xong
  }],
  ['màn hình 320: bốn nút vừa, đều bấm được; trình duyệt không cho đổi loa thì nói rõ; máy tính không có nút này', async (x) => {
    for (const lang of ['vi', 'en', 'zh-CN']) {
      const who = await pair(x, { width: 320, height: 568, lang });
      await who.minh.locator('#main [data-action=call]').first().click();
      await x.until(async () => await phase(who.minh) === 'ringing', 'Chưa đổ chuông');
      for (const name of ['mute', 'speaker', 'end', 'shrink']) x.ok(await onTop(key(who.minh, name)), `${lang}: nút ${name}`);
      await key(who.minh, 'speaker').click();
      await x.toast(who.minh, x.t('call.speakerNone', {}, lang));
      await key(who.minh, 'end').click();
    }
    const who = await pair(x, { width: 1280, height: 800 });
    await who.minh.locator('#main [data-action=call]').first().click();
    await x.until(async () => await phase(who.minh) === 'ringing', 'Chưa đổ chuông');
    x.same(await key(who.minh, 'speaker').count(), 0, 'Nút loa trên máy tính');
  }],
];
