// Biên bản nhận phòng bằng ảnh (#/bien-ban-phong): lập biên bản với ảnh giả, tải lại trang vẫn còn, xuất ảnh, trả phòng và so sánh, xóa, máy hết chỗ, năm ngôn ngữ.
// Mọi thứ chạy trên máy (IndexedDB + canvas), không gọi database. Dữ liệu và cách xếp tờ ảnh kiểm ở tests/bien-ban-phong.test.mjs.
import { LIVE } from '../khung.mjs';
import { TIN } from '../may-chu-gia.mjs';

/** Một tệp ảnh giả cỡ máy ảnh điện thoại, vẽ ngay trong trang. */
async function photo(page, hue, [w, h] = [1600, 1200]) {
  const url = await page.evaluate(([hu, ww, hh]) => { const c = Object.assign(document.createElement('canvas'), { width: ww, height: hh }); const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, ww, hh); g.addColorStop(0, `hsl(${hu} 60% 75%)`); g.addColorStop(1, `hsl(${hu + 60} 50% 40%)`); x.fillStyle = g; x.fillRect(0, 0, ww, hh); x.fillStyle = '#fff'; x.fillRect(ww * 0.3, hh * 0.3, ww * 0.4, hh * 0.4); return c.toDataURL('image/jpeg', 0.9); }, [hue, w, h]);
  return { name: 'anh.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') };
}
async function create(x, page, more = {}) {
  const form = { room: 'Phòng đơn Taipa', date: '2027-01-03', landlord: 'chị Lan', tenant: 'Sari', deposit: '2.800', ...more };
  for (const [name, value] of Object.entries(form)) await page.fill(`#main [data-form] [name=${name}]`, value);
  await page.click('#main [data-form] button[type=submit]');
  await page.waitForSelector('#main [data-grid]');
  return page.evaluate(() => location.hash.split('/').pop());
}
/** Mở một hạng mục (nếu chưa mở) rồi đưa ảnh vào; đợi tới khi ô của hạng mục đó đổi sang đã có ảnh. */
async function shoot(page, item, hue, size) {
  if (await page.locator(`#main [data-edit="${item}"]`).count() === 0) await page.click(`#main [data-item="${item}"]`);
  const before = await page.locator(`#main [data-edit="${item}"] img[data-photo]`).evaluateAll((all) => all.at(-1)?.dataset.photo ?? null);
  await page.setInputFiles(`#main [data-edit="${item}"] input[data-file=library]`, await photo(page, hue, size));
  await page.waitForFunction(([id, old]) => { const t = document.querySelector(`#main [data-item="${id}"]`); const now = [...document.querySelectorAll(`#main [data-edit="${id}"] img[data-photo]`)].at(-1)?.dataset.photo; return t && !t.classList.contains('is-todo') && now && now !== old && !document.querySelector('#main [data-picks][hidden]'); }, [item, before]);
}
const note = async (page, text) => { await page.fill('#main [data-edit] textarea', text); await page.locator('#main [data-edit] textarea').blur(); };
/** Những gì đang nằm trong kho trên máy: số biên bản, số ảnh, và ảnh có phải tệp JPEG không. */
const stored = (page) => page.evaluate(async () => { const [name] = (await indexedDB.databases()).map((d) => d.name).filter((n) => n.startsWith('ctm17-bien-ban')); return new Promise((done, fail) => {
  const ask = indexedDB.open(name);
  ask.onerror = () => fail(ask.error);
  ask.onsuccess = () => { const tx = ask.result.transaction(['bien-ban', 'anh']); const [a, b] = [tx.objectStore('bien-ban').getAll(), tx.objectStore('anh').getAll()];
    tx.oncomplete = () => { ask.result.close(); done({ records: a.result.length, photos: b.result.length, types: [...new Set(b.result.map((p) => p.blob.type))], bytes: b.result.map((p) => p.blob.size), items: a.result[0]?.items ?? [] }); }; };
}); });
/** Đọc một ảnh (blob) trên trang: kích thước thật và số màu khác nhau (ảnh trống chỉ có một màu). at: ô lấy mẫu màu. */
const look = (page, selector, index = 0) => page.evaluate(async ([s, n]) => {
  const el = document.querySelectorAll(s)[n];
  for (let i = 0; i < 150 && !(el.href || el.getAttribute('src')); i += 1) await new Promise((r) => { setTimeout(r, 30); }); // ảnh hạng mục được gắn từ kho trên máy sau khi vẽ trang
  const image = new Image();
  image.src = el.href || el.src;
  await image.decode();
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  c.drawImage(image, 0, 0);
  const d = c.getImageData(0, 0, w, h).data;
  const colors = new Set();
  for (let y = 10; y < h; y += 37) for (let x = 10; x < w; x += 37) { const i = (y * w + x) * 4; colors.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); }
  // Dải dấu ngày giờ ở mép dưới ảnh hạng mục: tối hơn hẳn phần trên, và có chữ trắng.
  const dark = (y) => { let n2 = 0; for (let x = 0; x < w; x += 5) { const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 300) n2 += 1; } return n2 / (w / 5); };
  let white = 0; for (let y = Math.round(h * 0.86); y < h; y += 1) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white += 1; }
  return { width: w, height: h, colors: colors.size, bandDark: dark(h - 6), topDark: dark(20), white, name: el.download ?? '' };
}, [selector, index]);
const fakeShare = (files) => `window.shared = []; navigator.canShare = (d) => ${files} && Boolean(d?.files?.length); navigator.share = async (d) => { window.shared.push({ text: d.text ?? '', files: (d.files ?? []).map((f) => [f.name, f.type, f.size > 20000]) }); };`;
/** Giả máy hết chỗ: khi bật cờ, ghi ảnh vào kho bị từ chối như trình duyệt thật vẫn làm. */
const fullDisk = `window.hetCho = false; { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (window.hetCho && this.name === 'anh') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); return put.apply(this, a); }; }`;
const HTML = '<img src=x onerror="window.hacked=1"><b>đậm</b>';

export default [
  ['Biên bản phòng: lập biên bản, chín hạng mục gợi ý, chụp ảnh giả có dấu ngày giờ, ghi chú và tình trạng; tải lại trang vẫn còn nguyên; mã HTML không thành thẻ', async (x) => {
    const page = await x.open('#/bien-ban-phong', { width: 390 });
    x.same(await page.locator('#main h1').innerText(), 'Biên bản nhận phòng');
    x.ok((await page.locator('#main .bb').innerText()).includes('không phải hợp đồng có công chứng'), 'Trang phải nói rõ không phải hợp đồng công chứng');
    x.ok((await page.locator('#main .only-here').innerText()).includes('Ảnh chỉ lưu trên máy này'), 'Phải nói ảnh chỉ lưu trên máy');
    x.same(await page.locator('#main [data-form]').isVisible(), true, 'Chưa có biên bản thì biểu mẫu mở sẵn');
    await page.click('#main [data-form] button[type=submit]');
    x.same(await page.locator('#main [data-error]').innerText(), x.t('bb.err.room'), 'Thiếu tên phòng');
    await page.fill('#main [name=room]', 'A'); await page.fill('#main [name=deposit]', 'hai nghìn'); await page.click('#main [data-form] button[type=submit]');
    x.same(await page.locator('#main [data-error]').innerText(), x.t('bb.err.deposit'), 'Tiền cọc không phải số');
    x.same(await page.locator('#main [name=deposit]').getAttribute('aria-invalid'), 'true');
    const id = await create(x, page, { room: `Phòng ${HTML}` });
    x.ok(/^[0-9a-f]{16}$/.test(id), `Mã biên bản: ${id}`);
    x.same(await page.locator('#main [data-item] b').allTextContents(), ['Cửa', 'Giường', 'Máy lạnh', 'Nhà tắm', 'Tường', 'Ổ điện', 'Tủ', 'Đồng hồ điện', 'Đồng hồ nước']);
    x.same(await page.locator('#main [data-count]').innerText(), x.t('bb.shots', { n: 0, total: 9 }));
    x.ok((await page.locator('#main [data-summary]').innerText()).includes('Chủ nhà: chị Lan · Người thuê: Sari · Cọc 2.800 MOP'), await page.locator('#main [data-summary]').innerText());
    x.same(await page.locator('#main [data-soon]').innerText(), x.t('bb.soon'), 'Mức 2 chỉ là một dòng sắp có');
    await shoot(page, 'cua', 20);
    x.same(await page.locator('#main [data-state=ok]').getAttribute('aria-pressed'), 'true', 'Có ảnh mà chưa chọn thì ghi tốt');
    await shoot(page, 'tuong', 90, [1200, 1600]);
    await page.click('#main [data-state=issue]'); await page.waitForSelector('#main [data-item="tuong"].is-issue');
    await note(page, `Xước 10 cm ${HTML}`);
    await page.click('#main [data-add]'); await page.fill('#main [data-add-form] input', `Tủ lạnh ${HTML}`.slice(0, 40)); await page.click('#main [data-add-form] button');
    await page.waitForSelector('#main [data-item^="rieng-"]');
    await shoot(page, await page.locator('#main [data-item^="rieng-"]').getAttribute('data-item'), 200);
    x.same(await page.locator('#main [data-count]').innerText(), x.t('bb.shots', { n: 3, total: 10 }));
    // Ảnh lưu trong kho đã thu nhỏ (cạnh dài 1280) và có dải dấu ngày giờ ở mép dưới.
    await page.click('#main [data-item="cua"]');
    const kept = await look(page, '#main [data-edit="cua"] img[data-photo]');
    x.same([kept.width, kept.height], [1280, 960], 'Ảnh ngang thu về cạnh dài 1280');
    x.ok(kept.bandDark > 0.6 && kept.topDark < 0.1 && kept.white > 300, `Thiếu dải dấu ngày giờ trên ảnh: ${JSON.stringify(kept)}`);
    const disk = await stored(page);
    x.same([disk.records, disk.photos, disk.types], [1, 3, ['image/jpeg']], 'Kho trên máy');
    x.ok(disk.bytes.every((b) => b > 5000 && b < 700000), `Dung lượng ảnh: ${disk.bytes}`);
    x.same(await page.evaluate(() => Object.keys(localStorage).filter((k) => /bien-ban/.test(k) || localStorage.getItem(k).length > 20000)), [], 'Ảnh và biên bản không nằm trong localStorage');
    // Tải lại trang: biên bản, ảnh, ghi chú, tình trạng còn nguyên.
    await page.reload(); await x.ready(page);
    await page.waitForSelector('#main [data-grid]');
    x.same(await page.locator('#main [data-count]').innerText(), x.t('bb.shots', { n: 3, total: 10 }), 'Tải lại trang');
    x.same(await page.locator('#main [data-item].is-issue b').allTextContents(), ['Tường']);
    await page.click('#main [data-item="tuong"]');
    x.same(await page.locator('#main [data-edit] textarea').inputValue(), `Xước 10 cm ${HTML}`, 'Ghi chú sau khi tải lại');
    const again = await look(page, '#main [data-edit="tuong"] img[data-photo]');
    x.same([again.width, again.height], [960, 1280], 'Ảnh dọc sau khi tải lại');
    x.same(await page.evaluate(() => [window.hacked ?? null, document.querySelectorAll('#main .bb img:not([data-photo]), #main .bb-card b b, #main .bb-tile b b').length]), [null, 0], 'Chữ người dùng bị chèn thành HTML');
    x.ok((await page.locator('#main [data-summary] b').innerText()).includes(HTML), 'Tên phòng hiện nguyên văn');
    // Danh sách biên bản của tôi.
    await page.click('#main .bb-back'); await page.waitForSelector('#main [data-record]');
    x.same(await page.locator('#main [data-record]').count(), 1);
    x.ok((await page.locator('#main [data-record]').innerText()).includes(x.t('bb.card.count', { n: 3, total: 10 })), await page.locator('#main [data-record]').innerText());
    x.same(await page.locator('#main [data-form]').isHidden(), true, 'Đã có biên bản thì biểu mẫu đóng, có nút Lập biên bản mới');
    x.same(await page.locator('#nav a[aria-current]').getAttribute('href'), '#/song-o-macao', 'Thanh dưới đánh dấu Đời sống');
  }],
  ['Biên bản phòng: xuất biên bản ra ảnh 1080px không trống, có lưu và gửi tệp; chưa có ảnh thì không xuất; máy không gửi được tệp thì chỉ còn nút lưu', async (x) => {
    const page = await x.open('#/bien-ban-phong', { width: 390, before: fakeShare(true) });
    await create(x, page);
    await page.click('#main [data-export]');
    await page.waitForFunction((text) => document.getElementById('toast').innerText.includes(text), x.t('bb.exportNone'));
    x.same(await page.locator('#main [data-sheets]').count(), 0, 'Chưa có ảnh thì không xuất');
    await shoot(page, 'cua', 20); await shoot(page, 'giuong', 200); await shoot(page, 'tuong', 90);
    await page.click('#main [data-state=issue]'); await page.waitForSelector('#main [data-item="tuong"].is-issue');
    await page.fill('#main [data-edit] textarea', `Vết xước dài ${HTML} ${'W'.repeat(60)}`.slice(0, 120));
    await page.click('#main [data-export]'); // bấm ngay khi vừa gõ: ghi chú vẫn phải vào ảnh
    await page.waitForSelector('#main [data-sheets] [data-save]');
    const sheet = await look(page, '#main [data-save]');
    x.same([sheet.width, sheet.name], [1080, 'bien-ban-phong-1.jpg']);
    x.ok(sheet.height > 1500 && sheet.height < 4000, `Chiều cao tờ ba hạng mục: ${sheet.height}`);
    x.ok(sheet.colors >= 30, `Tờ ảnh trống: ${sheet.colors} màu`);
    x.same((await stored(page)).items.find((i) => i.id === 'tuong').in.note.length, 120, 'Ghi chú vừa gõ đã vào biên bản trước khi xuất');
    x.same(await page.locator('#main [data-sheets] img').count(), 1, 'Một tờ');
    x.same(await page.evaluate(() => window.hacked ?? null), null);
    await page.click('#main [data-send]');
    await page.waitForFunction(() => window.shared.length === 1);
    const [sent] = await page.evaluate(() => window.shared);
    x.same(sent.files, [['bien-ban-phong-1.jpg', 'image/jpeg', true]], 'Gửi tệp ảnh');
    x.same(sent.text, x.t('bb.shareText', { room: 'Phòng đơn Taipa' }));
    // Sửa biên bản thì tờ ảnh cũ bị bỏ, phải xuất lại.
    await page.click('#main [data-state=ok]'); await page.waitForSelector('#main [data-item="tuong"].is-done');
    x.same(await page.locator('#main [data-sheets]').count(), 0, 'Sửa biên bản thì bỏ tờ ảnh cũ');
    await page.context().close();

    const plain = await x.open('#/bien-ban-phong', { before: fakeShare(false) });
    await create(x, plain); await shoot(plain, 'cua', 20, [640, 480]);
    await plain.click('#main [data-export]'); await plain.waitForSelector('#main [data-sheets] [data-save]');
    x.same([await plain.locator('#main [data-send]').count(), await plain.locator('#main [data-save]').innerText()], [0, x.t('bb.save')], 'Máy không gửi được tệp');
  }],
  ['Biên bản phòng: 13 hạng mục có ảnh thì xuất thành hai tờ, mỗi tờ một nút lưu, gửi đi cả hai; nút đủ cao, không tràn ngang', async (x) => {
    const page = await x.open('#/bien-ban-phong', { width: 390, before: fakeShare(true) });
    await create(x, page);
    for (const [i, item] of ['cua', 'giuong', 'tuong', 'may-lanh', 'nha-tam', 'o-dien', 'tu', 'dong-ho-dien', 'dong-ho-nuoc'].entries()) await shoot(page, item, 30 * i, [640, 480]);
    for (let i = 0; i < 4; i += 1) {
      await page.click('#main [data-add]'); await page.fill('#main [data-add-form] input', `Riêng ${i}`); await page.click('#main [data-add-form] button');
      await page.waitForFunction((n) => document.querySelectorAll('#main [data-item^="rieng-"]').length === n, i + 1);
      await shoot(page, await page.locator('#main [data-item^="rieng-"]').nth(i).getAttribute('data-item'), 40 * i, [640, 480]);
    }
    await page.click('#main [data-export]'); await page.waitForSelector('#main [data-sheets] [data-save]');
    x.same(await page.locator('#main [data-save]').evaluateAll((all) => all.map((a) => a.download)), ['bien-ban-phong-1.jpg', 'bien-ban-phong-2.jpg'], 'Hai tờ');
    const [first, second] = [await look(page, '#main [data-save]', 0), await look(page, '#main [data-save]', 1)];
    x.ok(first.width === 1080 && second.width === 1080 && first.height > second.height && first.height < 7000 && second.colors >= 20, `Hai tờ: ${first.height}, ${second.height}`);
    await page.click('#main [data-send]'); await page.waitForFunction(() => window.shared.length === 1);
    x.same((await page.evaluate(() => window.shared[0].files)).length, 2, 'Gửi cả hai tờ');
    for (const b of await page.locator('#main .bb :is(button, a.btn, label.btn):visible').all()) { const r = await b.boundingBox(); x.ok(r.height >= 44, `Vùng chạm thấp ${r.height}: ${await b.innerText()}`); }
    x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Tràn ngang 390');
  }],
  ['Biên bản phòng: ngày trả phòng chụp ảnh mới, xem cạnh nhau ảnh lúc nhận và lúc trả, đếm hạng mục xấu đi và chưa chụp, xuất bản so sánh', async (x) => {
    const page = await x.open('#/bien-ban-phong', { width: 390, before: fakeShare(true) });
    await create(x, page);
    await shoot(page, 'cua', 20); await shoot(page, 'giuong', 200); await shoot(page, 'tuong', 90);
    await page.click('#main [data-state=issue]'); await page.waitForSelector('#main [data-item="tuong"].is-issue'); await note(page, 'Xước sẵn');
    await page.click('#main .bb-sec [data-phase=out]');
    x.same(await page.locator('#main .bb-modes [data-phase=out]').getAttribute('aria-pressed'), 'true');
    x.same(await page.locator('#main [data-count]').innerText(), x.t('bb.shotsOut', { n: 0, total: 9 }));
    x.same(await page.locator('#main [data-row]').evaluateAll((all) => all.map((r) => [r.dataset.row, r.dataset.status])), [['cua', 'missing'], ['giuong', 'missing'], ['tuong', 'missing']], 'Chưa chụp lúc trả');
    x.same(await page.locator('#main [data-sum]').innerText(), x.t('bb.cmp.sum', { n: 0, m: 3 }));
    await shoot(page, 'cua', 40);
    await page.click('#main [data-state=issue]'); await page.waitForSelector('#main [data-item="cua"].is-issue'); await note(page, 'Bản lề lỏng');
    // Khung sửa của đợt trả: hai ảnh cạnh nhau, ảnh lúc nhận bên trái.
    x.same(await page.locator('#main [data-edit="cua"] .bb-pair img[data-photo]').count(), 2, 'Hai ảnh cạnh nhau');
    const [a, b] = await page.locator('#main [data-edit="cua"] .bb-pair figure').evaluateAll((all) => all.map((f) => { const r = f.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; }));
    x.ok(a[1] === b[1] && a[0] < b[0] && Math.abs(a[2] - b[2]) <= 1, `Hai ảnh không nằm cạnh nhau: ${a} | ${b}`);
    x.ok((await page.locator('#main [data-edit="cua"] .bb-pair figcaption').first().innerText()).includes(x.t('bb.x.in')), 'Ảnh trái là lúc nhận');
    await shoot(page, 'tuong', 100);
    await shoot(page, 'tu', 300);
    x.same(await page.locator('#main [data-row]').evaluateAll((all) => all.map((r) => [r.dataset.row, r.dataset.status])), [['cua', 'worse'], ['giuong', 'missing'], ['tuong', 'better'], ['tu', 'new']], 'So từng hạng mục');
    x.same(await page.locator('#main [data-sum]').innerText(), x.t('bb.cmp.sum', { n: 1, m: 1 }));
    x.same(await page.locator('#main [data-row="cua"] .bb-tag').innerText(), x.t('bb.cmp.worse'));
    x.ok((await page.locator('#main [data-row="cua"]').innerText()).includes('Bản lề lỏng') && (await page.locator('#main [data-row="tuong"]').innerText()).includes('Xước sẵn'), 'Ghi chú hai đợt');
    x.same(await page.locator('#main [data-row="giuong"] .bb-photo.is-empty').count(), 1, 'Ô lúc trả còn trống');
    // Ảnh lúc nhận không bị đợt trả ghi đè.
    const disk = await stored(page);
    x.same(disk.photos, 6);
    const cua = disk.items.find((i) => i.id === 'cua');
    x.ok(cua.in.photo && cua.out.photo && cua.in.photo !== cua.out.photo && cua.in.state === 'ok' && cua.out.state === 'issue' && cua.in.at < cua.out.at, JSON.stringify(cua));
    await page.click('#main [data-export]'); await page.waitForSelector('#main [data-sheets] [data-save]');
    x.same(await page.locator('#main [data-export]').innerText(), x.t('bb.exportOut'));
    const sheet = await look(page, '#main [data-save]');
    x.ok(sheet.width === 1080 && sheet.height > 2400 && sheet.colors >= 30, `Bản so sánh: ${JSON.stringify(sheet)}`);
    // Tải lại, mở thẳng đợt trả: còn nguyên; danh sách ghi đã chụp trả phòng.
    await page.reload(); await x.ready(page); await page.waitForSelector('#main [data-grid]');
    await page.click('#main .bb-modes [data-phase=out]');
    x.same(await page.locator('#main [data-row]').count(), 4, 'Tải lại trang');
    await page.click('#main .bb-modes [data-phase=in]');
    x.same(await page.locator('#main [data-count]').innerText(), x.t('bb.shots', { n: 3, total: 9 }), 'Đợt nhận không đổi');
    await x.go(page, '#/bien-ban-phong'); await page.waitForSelector('#main [data-record]');
    x.ok((await page.locator('#main [data-record]').innerText()).includes(x.t('bb.card.returned')), 'Danh sách ghi đã chụp trả phòng');
  }],
  ['Biên bản phòng: bỏ ảnh, xóa hạng mục riêng, xóa biên bản thì xóa cả ảnh trong máy; địa chỉ biên bản không có thì báo rõ', async (x) => {
    const page = await x.open('#/bien-ban-phong', { width: 390 });
    const first = await create(x, page);
    await shoot(page, 'cua', 20); await shoot(page, 'giuong', 200);
    await page.click('#main [data-add]'); await page.fill('#main [data-add-form] input', 'Tủ lạnh'); await page.click('#main [data-add-form] button');
    const own = await page.locator('#main [data-item^="rieng-"]').getAttribute('data-item');
    await shoot(page, own, 100);
    x.same((await stored(page)).photos, 3);
    x.same(await page.locator('#main [data-edit="cua"] [data-drop-item]').count() + await page.locator(`#main [data-edit="${own}"] [data-drop-item]`).count(), 1, 'Chỉ hạng mục riêng có nút xóa hạng mục');
    await page.click('#main [data-drop-item]'); await page.waitForFunction(() => !document.querySelector('#main [data-item^="rieng-"]'));
    x.same((await stored(page)).photos, 2, 'Xóa hạng mục riêng thì xóa ảnh của nó');
    await page.click('#main [data-item="cua"]'); await page.click('#main [data-drop-photo]'); await page.waitForSelector('#main [data-item="cua"].is-todo');
    x.same((await stored(page)).photos, 1, 'Bỏ ảnh');
    await x.go(page, '#/bien-ban-phong'); await page.click('#main [data-new]');
    await create(x, page, { room: 'Phòng thứ hai' }); await shoot(page, 'tu', 50);
    x.same([(await stored(page)).records, (await stored(page)).photos], [2, 2]);
    // Hỏi lại trước khi xóa; Giữ lại thì không mất gì.
    await page.click('#main [data-delete]'); await page.click('#sheet [data-no]');
    x.same((await stored(page)).records, 2, 'Bấm Giữ lại');
    await page.click('#main [data-delete]'); x.ok((await page.locator('#sheet').innerText()).includes(x.t('bb.deleteAsk')), 'Phải hỏi lại');
    await page.click('#sheet [data-yes]');
    await page.waitForFunction(() => location.hash === '#/bien-ban-phong' && document.querySelectorAll('#main [data-record]').length === 1);
    x.same(await page.locator('#main [data-record] b').innerText(), `Phòng đơn Taipa · ${x.t('bb.card.date', { date: '03/01/2027' })}`, 'Biên bản còn lại');
    const disk = await stored(page);
    x.same([disk.records, disk.photos], [1, 1], 'Xóa biên bản thì xóa cả ảnh của nó, không đụng biên bản khác');
    await x.go(page, `#/bien-ban-phong/${first}`); await page.click('#main [data-delete]'); await page.click('#sheet [data-yes]');
    await page.waitForFunction(() => location.hash === '#/bien-ban-phong' && document.querySelector('#main [data-form]') && !document.querySelector('#main [data-record]'));
    x.same([(await stored(page)).records, (await stored(page)).photos], [0, 0], 'Kho trống');
    x.same(await page.locator('#main [data-form]').isVisible(), true);
    await x.go(page, `#/bien-ban-phong/${first}`);
    x.ok((await page.locator('#main').innerText()).includes(x.t('bb.gone')), 'Biên bản đã xóa');
    await x.go(page, '#/bien-ban-phong/%3Cscript%3E');
    x.ok((await page.locator('#main').innerText()).includes(x.t('bb.gone')), 'Địa chỉ lạ');
    x.same(await page.locator('#main a[href="#/bien-ban-phong"]').count() > 0, true, 'Có lối về danh sách');
  }],
  ['Biên bản phòng: máy hết chỗ thì báo tử tế, không mất gì đã lưu, dọn chỗ xong chụp lại được; tệp không phải ảnh thì báo; mỗi máy tối đa 10 biên bản', async (x) => {
    x.allow(/QuotaExceededError|quota has been exceeded/);
    const page = await x.open('#/bien-ban-phong', { width: 390, before: fullDisk });
    await create(x, page); await shoot(page, 'cua', 20); await note(page, 'Ghi chú cũ');
    await page.evaluate(() => { window.hetCho = true; });
    await page.click('#main [data-item="giuong"]');
    await page.setInputFiles('#main [data-edit="giuong"] input[data-file=library]', await photo(page, 200));
    await page.waitForSelector('#main [data-edit="giuong"] [role=alert]');
    x.same(await page.locator('#main [data-edit="giuong"] [role=alert]').innerText(), x.t('bb.full'), 'Câu báo máy hết chỗ');
    x.same(await page.locator('#main [data-item="giuong"]').getAttribute('class'), 'bb-tile is-todo', 'Hạng mục chưa có ảnh');
    x.same(await page.locator('#main [data-picks]').isVisible(), true, 'Vẫn chụp lại được');
    // Thay ảnh đang có lúc máy hết chỗ: ảnh cũ phải còn.
    await page.click('#main [data-item="cua"]');
    const old = await page.locator('#main [data-edit="cua"] img[data-photo]').getAttribute('data-photo');
    await page.setInputFiles('#main [data-edit="cua"] input[data-file=library]', await photo(page, 300));
    await page.waitForSelector('#main [data-edit="cua"] [role=alert]');
    x.same(await page.locator('#main [data-edit="cua"] img[data-photo]').getAttribute('data-photo'), old, 'Ảnh cũ bị mất khi máy hết chỗ');
    let disk = await stored(page);
    x.same([disk.records, disk.photos, disk.items.find((i) => i.id === 'cua').in.note, disk.items.find((i) => i.id === 'giuong').in.photo], [1, 1, 'Ghi chú cũ', null], 'Kho không đổi');
    await page.evaluate(() => { window.hetCho = false; });
    await shoot(page, 'giuong', 200);
    x.same(await page.locator('#main [data-edit="giuong"] [role=alert]').count(), 0, 'Lưu được thì câu báo biến mất');
    disk = await stored(page); x.same(disk.photos, 2, 'Dọn chỗ xong');
    // Tệp không phải ảnh: câu báo sẵn có của ứng dụng, không lưu gì.
    await page.setInputFiles('#main [data-edit="giuong"] input[data-file=library]', { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await page.waitForSelector('#main [data-edit="giuong"] [role=alert]');
    x.same(await page.locator('#main [data-edit="giuong"] [role=alert]').innerText(), x.t('image.type'));
    x.same((await stored(page)).photos, 2);
    // Tối đa 10 biên bản một máy.
    await x.go(page, '#/bien-ban-phong');
    await page.evaluate(() => new Promise((done) => { const ask = indexedDB.open('ctm17-bien-ban'); ask.onsuccess = () => { const tx = ask.result.transaction('bien-ban', 'readwrite'); for (let i = 0; i < 9; i += 1) tx.objectStore('bien-ban').put({ id: `them${i}`, room: `Phòng ${i}`, date: '2027-01-03', items: [], updatedAt: i }); tx.oncomplete = () => { ask.result.close(); done(); }; }; }));
    await page.reload(); await x.ready(page); await page.waitForSelector('#main [data-record]');
    x.same(await page.locator('#main [data-record]').count(), 10);
    await page.click('#main [data-new]'); await page.fill('#main [name=room]', 'Thừa'); await page.click('#main [data-form] button[type=submit]');
    x.same(await page.locator('#main [data-error]').innerText(), x.t('bb.err.max', { n: 10 }), 'Biên bản thứ 11');
    x.same(await page.evaluate(() => location.hash), '#/bien-ban-phong');
  }],
  ['Biên bản phòng: lối vào ở Đời sống, Tất cả chức năng và tin phòng trọ (điền sẵn tên phòng); tin không phải phòng trọ thì không có; web chính cũng dùng được, kho riêng với xem thử', async (x) => {
    const app = await x.open('#/song-o-macao', { width: 360 });
    await app.locator('#main .gems a[href="#/bien-ban-phong"]').click();
    await app.waitForFunction(() => location.hash === '#/bien-ban-phong'); await x.ready(app);
    await x.go(app, '#/danh-muc');
    x.same(await app.locator('#main a.func[href="#/bien-ban-phong"]').innerText(), 'Biên bản nhận phòng');
    await x.go(app, `#/tin/${TIN.nha}`);
    const link = app.locator('#main a.tool-link[href^="#/bien-ban-phong"]');
    x.same(await link.innerText(), x.t('bb.fromListing'));
    await link.click(); await app.waitForSelector('#main [data-form]');
    x.same([await app.locator('#main [name=room]').inputValue(), await app.locator('#main [data-form]').isVisible()], ['Phòng riêng gần chợ Đỏ', true], 'Điền sẵn tên phòng');
    await x.go(app, `#/tin/${TIN.xe}`);
    x.same(await app.locator('#main a[href^="#/bien-ban-phong"]').count(), 0, 'Tin xe không có dòng biên bản');
    await app.context().close();

    const live = await x.open('#/bien-ban-phong', { host: LIVE });
    await create(x, live); await shoot(live, 'cua', 20);
    await live.click('#main [data-export]'); await live.waitForSelector('#main [data-sheets] [data-save]');
    x.same((await look(live, '#main [data-save]')).width, 1080, 'Web chính');
    const names = (p) => p.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).filter((n) => n.startsWith('ctm17-bien-ban')));
    x.same(await names(live), ['ctm17-bien-ban'], 'Web chính dùng kho thật');
    await x.go(live, '#/danh-muc');
    x.same(await live.locator('#main a.func[href="#/bien-ban-phong"]').count(), 1, 'Lối vào trên web chính');
    await live.context().close();
    // Chế độ xem thử: kho riêng, không trộn với kho thật.
    const demo = await x.open('#/bien-ban-phong', { store: { demo: true } });
    await create(x, demo); await shoot(demo, 'cua', 20);
    x.same(await names(demo), ['ctm17-bien-ban-thu'], 'Xem thử dùng kho riêng');
  }],
  ['Biên bản phòng: năm ngôn ngữ, nền tối, cỡ chữ Rất to ở 360px: không tràn, chữ từ 14px, không lọt khóa từ điển, không cắt chữ trên nút', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/bien-ban-phong', { lang, width: 360, store: { theme: 'dark', textSize: 'rat-to' }, before: fakeShare(true) });
      const check = async (where) => {
        x.ok(!/\bbb\.[a-zA-Z]/.test(await page.locator('#main').innerText()), `${lang} ${where}: lọt khóa từ điển`);
        x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${lang} ${where}: tràn ngang`);
        const small = await page.locator('#main .bb :is(p, span, small, b, button, a, h2, h3, label, textarea, input, figcaption)').evaluateAll((all) => all.filter((e) => e.offsetParent && e.innerText?.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.innerText.slice(0, 20)} ${getComputedStyle(e).fontSize}`));
        x.same(small, [], `${lang} ${where}: chữ nhỏ hơn 14px`);
        const cut = await page.locator('#main .bb :is(.chip, .btn, .bb-tile, .bb-card)').evaluateAll((all) => all.filter((e) => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth)).map((e) => e.innerText));
        x.same(cut, [], `${lang} ${where}: chữ trên nút bị cắt`);
      };
      x.same(await page.locator('#main h1').innerText(), x.t('bb.title', {}, lang), lang);
      await check('biểu mẫu');
      await create(x, page);
      x.same(await page.locator('#main [data-item="may-lanh"] b').innerText(), x.t('bb.item.may-lanh', {}, lang));
      await shoot(page, 'cua', 20); await check('nhận phòng');
      await page.click('#main .bb-modes [data-phase=out]'); await shoot(page, 'cua', 60);
      await page.click('#main [data-state=issue]'); await page.waitForSelector('#main [data-item="cua"].is-issue');
      await page.click('#main [data-export]'); await page.waitForSelector('#main [data-sheets] [data-save]');
      await check('trả phòng và xuất');
      const sheet = await look(page, '#main [data-save]');
      x.ok(sheet.width === 1080 && sheet.colors >= 25, `${lang}: tờ so sánh ${JSON.stringify(sheet)}`);
      await page.context().close();
    }
  }],
];
