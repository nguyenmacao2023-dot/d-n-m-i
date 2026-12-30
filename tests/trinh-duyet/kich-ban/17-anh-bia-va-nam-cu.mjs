// Chọn ảnh bìa khi đăng, sửa tin; bài pháp luật chỉ nói về một năm thì hết năm phải nói rõ.
import { TIN, WHO, PNG } from '../may-chu-gia.mjs';
import { main, has, saves, send, newPost, openEdit } from '../thao-tac.mjs';

const pathOf = (i) => `${WHO.lan}/bia-${i}.png`;
function give(x, n) {
  x.s.db.listing_images = x.s.db.listing_images.filter((i) => i.listing_id !== TIN.xe);
  for (let i = 1; i <= n; i += 1) { x.s.db.files.push({ bucket: 'listing-images', path: pathOf(i), owner: WHO.lan, body: PNG, type: 'image/png' }); x.s.db.listing_images.push({ listing_id: TIN.xe, storage_path: pathOf(i), sort_order: i - 1 }); }
}
const order = (form) => form.locator('[data-previews] img').evaluateAll((l) => l.map((e) => Number(e.src.match(/bia-(\d)/)?.[1])));
const marks = (form) => form.locator('[data-previews] > div').evaluateAll((l) => l.map((e) => (e.querySelector('.is-cover') ? 'bìa' : e.querySelector('[data-cover]') ? 'nút' : '')));

export default [
  ['sửa tin: đưa ảnh thứ ba lên làm bìa thì lưu đúng thứ tự, danh sách hiện ảnh đó, các ảnh khác giữ nguyên', async (x) => {
    give(x, 3);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    const form = await openEdit(page, TIN.xe);
    x.same([await order(form), await marks(form)], [[1, 2, 3], ['bìa', 'nút', 'nút']], 'Lúc mở form');
    await form.locator('[data-cover="2"]').click();
    x.same([await order(form), await marks(form)], [[3, 1, 2], ['bìa', 'nút', 'nút']], 'Sau khi chọn ảnh 3');
    x.same(await page.evaluate(() => document.activeElement.dataset.remove), '0', 'Tiêu điểm về ảnh bìa mới');
    await send(x, page);
    x.same(saves(x).at(-1).body.p_images, [3, 1, 2].map(pathOf), 'Thứ tự ảnh gửi lên');
    x.same(x.s.db.files.filter((f) => /bia-/.test(f.path)).length, 3, 'Ảnh trong kho');
    x.ok(has(await page.locator('#main .gallery-item img').first().getAttribute('src'), 'bia-3'), 'Ảnh đầu của trang tin không phải ảnh bìa vừa chọn');
    await x.go(page, '#/kham-pha?tab=mua-ban&q=xe');
    x.ok(has(await page.locator('#main article').filter({ has: page.locator(`a[href="#/tin/${TIN.xe}"]`) }).first().locator('img').first().getAttribute('src'), 'bia-3'), 'Danh sách không hiện ảnh bìa vừa chọn');
  }],
  ['bỏ ảnh bìa thì ảnh kế tiếp thành bìa; còn một ảnh thì không hiện nhãn, không hiện nút', async (x) => {
    give(x, 3);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    const form = await openEdit(page, TIN.xe);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const [cover, remove] = await form.locator('[data-cover="1"], [data-remove="1"]').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON()).sort((a, b) => b.top - a.top));
      x.ok(cover.top >= remove.bottom && Math.min(cover.height, remove.height) >= 44, `${width}px: nút ảnh bìa và nút bỏ ảnh chồng nhau hoặc quá nhỏ`);
    }
    await form.locator('[data-remove="0"]').click();
    x.same([await order(form), await marks(form)], [[2, 3], ['bìa', 'nút']], 'Bỏ ảnh bìa');
    await form.locator('[data-remove="1"]').click();
    x.same([await order(form), await marks(form), await page.evaluate(() => document.activeElement.dataset.remove)], [[2], [''], '0'], 'Còn một ảnh');
    await form.locator('[data-remove="0"]').click();
    x.same([await order(form), await page.evaluate(() => document.activeElement.type)], [[], 'file'], 'Hết ảnh thì tiêu điểm về nút thêm ảnh');
  }],
  ['đăng tin mới hai ảnh: chọn ảnh sau làm bìa bằng bàn phím, ảnh mới tải lên vẫn đúng thứ tự', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly', { title: 'Bàn học gỗ sồi', price: '100', condition: 'Đã qua sử dụng' });
    const paint = (color) => page.evaluate(async (c) => { const v = document.createElement('canvas'); v.width = 40; v.height = 30; const g = v.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 40, 30); return v.toDataURL('image/png').split(',')[1]; }, color);
    const files = await Promise.all(['red', 'blue'].map(async (c) => ({ name: `${c}.png`, mimeType: 'image/png', buffer: Buffer.from(await paint(c), 'base64') })));
    await form.locator('.pick input').setInputFiles(files);
    await form.locator('[data-cover="1"]').waitFor();
    const before = await form.locator('[data-previews] img').evaluateAll((l) => l.map((e) => e.src));
    await form.locator('[data-cover="1"]').focus();
    await page.keyboard.press('Enter');
    x.same(await form.locator('[data-previews] img').evaluateAll((l) => l.map((e) => e.src)), [...before].reverse(), 'Thứ tự ảnh trong form');
    const uploads = new Map(); // bộ giả không giữ nội dung tệp, nên đọc từ chính yêu cầu tải lên
    page.on('request', (r) => { const path = r.method() === 'POST' && decodeURIComponent(r.url()).match(/\/object\/listing-images\/(.+)$/)?.[1]; if (path) uploads.set(path, r.postDataBuffer()); });
    await send(x, page);
    const sent = saves(x).at(-1).body.p_images;
    const color = async (path) => { return page.evaluate(async (b64) => { const i = new Image(); i.src = `data:image/jpeg;base64,${b64}`; await i.decode(); const v = document.createElement('canvas'); v.width = 1; v.height = 1; const g = v.getContext('2d'); g.drawImage(i, 0, 0, 1, 1); const [r, , b] = g.getImageData(0, 0, 1, 1).data; return r > b ? 'red' : 'blue'; }, uploads.get(path).toString('base64')); };
    x.same([await color(sent[0]), await color(sent[1])], ['blue', 'red'], 'Ảnh bìa gửi lên máy chủ');
  }],
  ['bài viết cộng đồng và ảnh cửa hàng không có nút ảnh bìa', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.minh });
    await page.locator('#main .pick input').setInputFiles([1, 2].map((i) => ({ name: `${i}.png`, mimeType: 'image/png', buffer: PNG })));
    await page.locator('#main [data-previews] img').first().waitFor();
    x.same(await page.locator('#main [data-cover], #main .is-cover').count(), 0, 'Nút ảnh bìa');
  }],
  ['bài thuế năm 2026: trong năm ghi đang áp dụng, sang 2027 ghi số liệu năm cũ, có lời nhắc, có lối sang bài 2027 và xếp cuối', async (x) => {
    for (const [now, status, notes] of [['2026-12-31T15:59:00Z', 'active', 0], ['2026-12-31T16:01:00Z', 'past', 1]]) { // nửa đêm ở Macao là 16:00 UTC
      const page = await x.open('#/');
      await page.clock.setFixedTime(new Date(now));
      await x.go(page, '#/phap-luat/thue-luong-2026');
      x.same([await page.locator('.law-top .law-status').innerText(), await page.getByText(x.t('law.pastNote', { date: '31/12/2026' })).count()], [x.t(`law.status.${status}`), notes], now);
      x.ok(has(await page.locator('#main a[href="#/phap-luat/thue-luong-2027"]').innerText(), x.t('law.pastNext', { title: 'Thuế lương năm 2027' })), `${now}: thiếu lối sang bài năm 2027`);
      await x.go(page, '#/phap-luat?loai=tax');
      x.ok(has(await main(page, '.law-list').innerText(), x.t(`law.status.${status}`)), `${now}: danh sách không ghi trạng thái`);
    }
  }],
];
