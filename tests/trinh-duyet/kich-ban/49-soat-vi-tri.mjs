// "Đi theo mình": không được gửi điểm cũ như thể đang đứng đó, không được gửi theo lựa chọn đã đổi, thêm giờ phải tới máy đang gửi.
import { WHO } from '../may-chu-gia.mjs';

// Máy định vị giả điều khiển được, và đồng hồ kéo nhanh được.
const geo = () => {
  const g = window.__geo = { fix: { latitude: 22.19723, longitude: 113.54321, accuracy: 10 }, w: new Map(), n: 0, delay: 0 };
  g.move = (fix) => { g.fix = fix; for (const w of g.w.values()) w.ok({ coords: { ...fix } }); };
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition(ok) { setTimeout(() => ok({ coords: { ...g.fix } }), g.delay); },
    watchPosition(ok, err) { const id = ++g.n; g.w.set(id, { ok, err }); setTimeout(() => g.w.has(id) && ok({ coords: { ...g.fix } }), 30); return id; },
    clearWatch(id) { g.w.delete(id); } } });
  window.__skip = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__skip;
};
const open = (x) => x.open('#/quanh-day/viet', { user: WHO.lan, before: geo });
const fill = async (page, who = 'follow', hours) => {
  await page.locator('[name=mood][value=dao]').check({ force: true }); await page.fill('[data-near-form] [name=body]', 'Đi dạo');
  await page.locator('[name=adult]').check({ force: true }); await page.locator('[name=where][value=live]').check({ force: true });
  await page.locator(`[name=who][value=${who}]`).check({ force: true });
  if (hours) await page.locator(`[name=hours][value="${hours}"]`).check({ force: true });
};
const send = async (page) => { await page.click('[data-near-form] [type=submit]'); await page.waitForSelector('.live-bar'); };
const tracks = (x) => x.s.calls(/near_track/).length;
const barState = (page) => page.locator('.live-bar').getAttribute('data-state');
const minuteLater = async (page) => { await page.evaluate(() => { window.__skip += 61000; }); await page.waitForTimeout(6000); };

export default [
  ['tắt quyền định vị giữa chừng: ẩn điểm đúng, không báo lại điểm cũ', async (x) => {
    const page = await open(x);
    await fill(page, 'all'); await send(page);
    await page.waitForTimeout(300);
    const before = tracks(x);
    await page.evaluate(() => { for (const w of window.__geo.w.values()) w.err({ code: 1 }); });
    await x.until(() => x.s.calls(/near_pause/).length === 1, 'Chưa ẩn điểm trên máy chủ');
    await minuteLater(page);
    x.same([tracks(x), await barState(page)], [before, 'denied'], 'Vẫn gửi điểm cũ sau khi tắt quyền');
  }],
  ['máy chỉ cho vị trí gần đúng: không lên bản đồ, nói rõ cách sửa', async (x) => {
    const page = await open(x);
    await page.evaluate(() => { window.__geo.fix.accuracy = 2000; });
    await fill(page); await page.click('[data-near-form] [type=submit]');
    await x.until(async () => (await page.locator('[data-field=pin] .error').innerText()).includes(x.t('near.error.coarse')), 'Không nói phải bật vị trí chính xác');
    x.same(x.s.calls(/near_put/).length, 0, 'Vẫn gửi điểm lệch cả cây số');
  }],
  ['đang đi mà định vị lệch hẳn và đã rời xa: thôi báo lại điểm cũ', async (x) => {
    const page = await open(x);
    await fill(page); await send(page); await page.waitForTimeout(300);
    const before = tracks(x);
    await page.evaluate(() => window.__geo.move({ latitude: 22.2150, longitude: 113.56, accuracy: 800 }));
    await minuteLater(page);
    x.same(tracks(x), before, 'Báo lại điểm cũ như thể còn đứng đó');
    await page.evaluate(() => window.__geo.move({ latitude: 22.2150, longitude: 113.56, accuracy: 10 }));
    await page.evaluate(() => { window.__skip += 8000; });
    await x.until(() => tracks(x) > before, 'Định vị tốt lại mà không gửi tiếp', 12000);
  }],
  ['đổi "ai được thấy" trong lúc đang tìm vị trí: theo lựa chọn mới', async (x) => {
    const page = await open(x);
    await fill(page, 'all'); await page.locator('[name=open]').check({ force: true });
    await page.evaluate(() => { window.__geo.delay = 1500; });
    await page.click('[data-near-form] [type=submit]'); await page.waitForTimeout(300);
    await page.locator('[name=who][value=follow]').check({ force: true });
    await page.waitForSelector('.live-bar');
    x.same(x.s.calls(/near_put/)[0].body.p.all, false, 'Gửi cho mọi người dù đã đổi sang người theo dõi');
  }],
  ['thêm giờ lúc đang tạm ẩn gần nhà: máy không tự tắt theo giờ cũ', async (x) => {
    const page = await open(x);
    await fill(page, 'follow', '0.5'); await send(page);
    await page.evaluate(() => { localStorage.setItem('ctm17:near-home', JSON.stringify({ lat: 22.205, lng: 113.55 })); window.__geo.move({ latitude: 22.205, longitude: 113.55, accuracy: 10 }); window.__skip += 8000; });
    await x.until(async () => (await barState(page)) === 'home', 'Không tạm ẩn khi về gần nhà', 12000);
    await x.go(page, '#/quanh-day'); await page.click('[data-more]'); await page.waitForTimeout(500);
    await page.evaluate(() => { window.__skip += 31 * 60000; });
    await page.waitForTimeout(6000);
    x.same([await page.locator('.live-bar').count(), await page.evaluate(() => window.__geo.w.size)], [1, 1], 'Tự tắt theo giờ cũ');
  }],
];
