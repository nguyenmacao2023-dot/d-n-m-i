// Soát giao diện trên điện thoại: vòng liên lạc ở Tin nhắn, thanh nút trang tin, nút nổi và mèo che nút Lưu, trang Đăng tin,
// chữ ở Văn phòng, số ít tiếng Anh, trang các nhà chưa có phòng, máy chưa tải được phông chữ.
import { TIN, STORE, WHO } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';

/** Phông dự phòng rộng hơn phông của ứng dụng: như lúc phông web chưa tải xong. */
const fallback = (page) => page.addStyleTag({ content: "*, *::before, *::after { font-family: 'DejaVu Sans' !important; }" });

/** Kéo nút gửi lên ngay trên thanh dưới (chỗ ngón tay bấm) rồi xem có gì đè lên nó. */
async function covered(page) {
  const button = page.locator('#main form.form > button.btn-block').last();
  await button.waitFor();
  await button.evaluate((b) => { const nav = document.querySelector('.bottom-nav').getBoundingClientRect(); scrollBy({ top: b.getBoundingClientRect().bottom - nav.top + 8, behavior: 'instant' }); });
  await page.waitForTimeout(350); // mèo trượt 0,3 giây
  return button.evaluate((b) => {
    const a = b.getBoundingClientRect();
    return ['.sen-pet', '.nav-post'].filter((s) => [...document.querySelectorAll(s)].some((e) => {
      const r = e.getBoundingClientRect();
      return e.checkVisibility({ visibilityProperty: true }) && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top;
    }));
  });
}

export default [
  ['Tin nhắn: hàng vòng liên lạc là các vòng tròn nhỏ xếp từ trái', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Còn xe không chị?', p_client_id: 'v1' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
    const page = await x.open('#/tai-khoan/tin-nhan', { user: WHO.lan, width: 360 });
    await page.locator('#main .rings .ring').first().waitFor();
    const [ring, face, row] = await Promise.all(['.ring', '.ring > *', 'a'].map((s) => page.locator(`#main .rings ${s}`).first().boundingBox()));
    x.same([ring.width, ring.height].map(Math.round), [57, 57], 'Vòng phải tròn 57px');
    x.ok(face.width <= 57 && Math.abs(face.width - face.height) < 1, `Ảnh đại diện trong vòng méo: ${Math.round(face.width)}x${Math.round(face.height)}`);
    x.ok(row.x < 30 && row.width < 90, `Mỗi người một ô nhỏ bên trái, không kéo ngang cả màn: ${JSON.stringify(row)}`);
  }],
  ['trang tin tiếng Anh: thanh nút nằm trọn trong màn hình (chủ tin, thành viên, khách)', async (x) => {
    const bad = [];
    for (const [who, user] of [['chủ', WHO.quan], ['thành viên', WHO.lan], ['khách', null]]) {
      const page = await x.open(`#/tin/${TIN.pho}`, { user, lang: 'en', width: 360, height: 740 });
      await page.locator('#main .tin-bar .btn').nth(1).waitFor();
      for (const width of [320, 360, 375, 390]) {
        await page.setViewportSize({ width, height: 740 });
        const out = await page.evaluate(() => [...document.querySelectorAll('.tin-bar .btn')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < 8 || r.right > innerWidth - 8; }).map((b) => `${b.textContent.trim()} tới ${Math.round(b.getBoundingClientRect().right)}`));
        if (out.length) bad.push(`${who} ${width}px: ${out.join(', ')}`);
      }
      await page.context().close();
    }
    x.same(bad, [], 'Nút ra ngoài màn hình');
  }],
  ['nút Đăng nổi và mèo Sen không che nút gửi của biểu mẫu', async (x) => {
    const forms = [[WHO.lan, `#/tin/${TIN.xe}/sua`], [WHO.lan, '#/tai-khoan/ho-so'], [WHO.quan, `#/cua-hang/${STORE}/trang`], [WHO.quan, `#/cua-hang/${STORE}/sua`], [WHO.quan, '#/mo-cua-hang'], [WHO.lan, '#/xoa-tai-khoan']];
    const bad = [];
    for (const [user, hash] of forms) {
      const page = await x.open(hash, { user, width: 360, height: 740 });
      if (await page.locator('#nav .nav-post').count()) bad.push(`${hash}: còn nút Đăng nổi`);
      const over = await covered(page);
      if (over.length) bad.push(`${hash}: ${over.join(', ')} đè nút gửi`);
      // Rời biểu mẫu thì nút Đăng trở lại.
      await x.go(page, '#/');
      await page.locator('#nav .nav-post').waitFor({ state: 'attached' });
      await page.context().close();
    }
    x.same(bad, [], 'Nút gửi bị che');
  }],
  ['trang có biểu mẫu: mèo nép ở mép nhưng vẫn bấm được và kéo được', async (x) => {
    const page = await x.open('#/tai-khoan/ho-so', { user: WHO.lan, width: 360, height: 740 });
    await page.waitForTimeout(400);
    const at = await page.locator('.sen-pet').boundingBox();
    x.ok(at.x + at.width > 360 && at.y < 120, `Mèo chưa nép lên mép: ${JSON.stringify(at)}`);
    await page.mouse.click(at.x + 10, at.y + 30);
    await page.locator('.sen-menu [data-sen=help]').waitFor();
    await page.keyboard.press('Escape');
    await page.mouse.move(at.x + 10, at.y + 30);
    await page.mouse.down();
    await page.mouse.move(150, 400, { steps: 6 });
    const held = await page.locator('.sen-pet').boundingBox();
    x.ok(Math.abs(held.y + 30 - 400) < 20 && held.x < 200, `Kéo mà mèo không theo tay: ${JSON.stringify(held)}`);
    await page.mouse.up();
  }],
  ['thanh dưới ở máy hẹp: chữ hai mục cạnh nhau cách ít nhất 8px (máy CI vẽ chữ rộng hơn một chút)', async (x) => {
    for (const width of [320, 340]) {
      const page = await x.open('#/', { lang: 'en', width, height: 729 });
      await page.evaluate(() => document.fonts.ready);
      const gaps = await page.evaluate(() => { const at = [...document.querySelectorAll('.bottom-nav a:not(.nav-post)')].map((a) => { const g = document.createRange(); g.selectNodeContents(a.lastChild); return g.getBoundingClientRect(); }); return at.slice(1).map((b, i) => Math.round((b.left - at[i].right) * 10) / 10); });
      x.ok(Math.min(...gaps) >= 8, `${width}px: khoảng cách giữa các chữ ${gaps}`);
    }
  }],
  ['Đăng tin ở 360x740: nút nhờ Sen viết thấy trọn, không nằm dưới thanh dưới', async (x) => {
    for (const [user, lang] of [[WHO.lan, 'vi'], [null, 'en'], [null, 'zh-CN']]) {
      const page = await x.open('#/dang-tin', { user, lang, width: 360, height: 740 });
      const [button, nav] = await Promise.all(['#main .compose-send', '.bottom-nav'].map((s) => page.locator(s).boundingBox()));
      x.ok(button.y + button.height <= nav.y - 4, `${lang}: nút tới ${Math.round(button.y + button.height)}, thanh dưới bắt đầu ở ${Math.round(nav.y)}`);
      await page.context().close();
    }
  }],
  ['Văn phòng: tên bàn và dòng dưới đọc được, không nằm trên tường nhạt', async (x) => {
    const bad = [];
    for (const [lang, width] of [['vi', 360], ['en', 320]]) {
      const page = await x.open('#/van-phong', { user: WHO.sep, lang, width, height: 740 });
      await page.locator('.office-room b').first().waitFor();
      // Giấu chữ, chụp đúng chỗ chữ nằm, đo tương phản của nền thật với chữ trắng.
      await page.addStyleTag({ content: '.office-room b, .office-room small { color: transparent !important; } .office-turn, [role=switch], .bottom-nav { visibility: hidden !important; }' });
      for (const text of await page.locator('.office-room :is(b, small)').all()) {
        await text.scrollIntoViewIfNeeded();
        const png = (await text.screenshot()).toString('base64');
        const ratio = await page.evaluate(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
          c.drawImage(image, 0, 0);
          // Hàng giữa trở lên là chỗ nét chữ; chừa 3px mỗi bên để viền bo không tính.
          const px = c.getImageData(3, 2, image.width - 6, image.height - 4).data;
          const light = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
          let worst = 21;
          for (let i = 0; i < px.length; i += 4) worst = Math.min(worst, 1.05 / (0.2126 * light(px[i]) + 0.7152 * light(px[i + 1]) + 0.0722 * light(px[i + 2]) + 0.05));
          return worst;
        }, png);
        if (ratio < 4.5) bad.push(`${lang} "${(await text.textContent()).trim()}" tương phản ${ratio.toFixed(2)}`);
      }
      await page.context().close();
    }
    x.same(bad.slice(0, 8), [], 'Chữ khó đọc');
  }],
  ['tiếng Anh: một thì viết số ít', async (x) => {
    x.s.insert('favorites', { user_id: WHO.lan, listing_id: TIN.pho }, WHO.lan);
    const page = await x.open('#/cua-hang', { user: WHO.lan, lang: 'en' });
    x.same(await page.locator('#main .result-count').innerText(), '1 shop', 'Trang cửa hàng');
    await x.go(page, `#/tin/${TIN.pho}`);
    x.ok(/· 1 save$/m.test(await page.locator('#main').innerText()), 'Trang tin phải ghi "1 save"');
    await x.go(page, '#/');
    const tiles = await page.locator('#main .big-tiles').innerText();
    x.ok(/\b1 room$/m.test(tiles) && /\b1 job$/m.test(tiles), `Ô ở trang Chợ: ${tiles.replace(/\s+/g, ' ')}`);
    const keys = ['tile.nRooms', 'tile.nJobs', 'tile.nTrade', 'stores.count', 'listing.saves', 'nv.count', 'nv.onMap', 'place.count', 'gov.count', 'evt.count', 'ad.people', 'live.asks', 'land.rooms', 'shop.map.free', 'paper.left', 'paper.past', 'cal.inDays', 'office.press.n', 'office.press.talks', 'office.sen.n', 'chat.requestsN', 'quick.publishedN'];
    const one = await page.evaluate(async (list) => { const { t } = await import('/js/core/i18n.js'); return [...list.map((k) => [k, t(k, { n: 1 })]), ['shop.rent.summary', t('shop.rent.summary', { h: 1, n: 1 })], ['office.notes.n', t('office.notes.n', { posts: 1, people: 1 })], ['sen.data.inbox', t('sen.data.inbox', { messages: 1, notices: 1 })]]; }, keys);
    x.same(one.filter(([, text]) => /\b1 (new |more |pending |extra |selected |quick |unread )?(rooms|jobs|items|shops|saves|places|pins|events|people|days|posts|comments|questions|requests|houses|listings|messages|notifications)\b/.test(text)), [], 'Còn viết số nhiều sau số 1');
  }],
  ['các nhà của chủ trọ chưa có phòng: báo rõ, không mời "Liên hệ chủ trọ" trên trang trống', async (x) => {
    const id = x.s.addStore({ owner_id: WHO.quan, name: 'Trọ Cô Hà', store_type: 'Nhà trọ', area: 'taipa', address: 'Rua 2' });
    const page = await x.open(`#/cua-hang/${id}/nha`, { user: WHO.lan });
    const empty = page.locator('#main .state');
    await empty.waitFor();
    x.ok((await empty.innerText()).includes(x.t('shop.rent.empty')), 'Chưa nói là chưa có phòng');
    x.same([await page.locator('#main .action-bar').count(), (await page.locator('#main').innerText()).includes(x.t('shop.rent.summary', { h: 0, n: 0 }))], [0, false], 'Trang trống không hiện thanh liên hệ và dòng đếm 0');
    x.same(await empty.locator('[data-action=follow]').count(), 1, 'Khách theo dõi được');
    const owner = await x.open(`#/cua-hang/${id}/nha`, { user: WHO.quan });
    await owner.locator(`#main .state a[href="#/dang-tin?category=tim-tro&store=${id}"]`).waitFor();
  }],
  ['phông dự phòng ở 320: bản đồ tiếng Anh không tràn ngang, chữ nút banner trang Chợ không bị cắt', async (x) => {
    const map = await x.open('#/ban-do?kieu=tat', { lang: 'en', width: 320, height: 640 });
    await fallback(map);
    await map.locator('.map-tabs a').nth(2).waitFor();
    await map.waitForTimeout(300);
    x.same(await map.evaluate(sideways), [], 'Bản đồ tràn ngang');
    for (const lang of ['vi', 'en']) {
      const page = await x.open('#/', { lang, width: 320, height: 640 });
      await fallback(page);
      for (const key of ['morning', 'afternoon', 'night']) {
        await page.locator(`[data-db=${key}]`).click();
        await page.waitForFunction((k) => document.querySelector('[data-day-banner]').dataset.shown === k, key);
        const [need, have] = await page.locator('.db-go span').evaluate((e) => [e.scrollWidth, e.clientWidth]);
        x.ok(need <= have, `${lang} ${key}: chữ nút banner cần ${need}px, chỉ có ${have}px`);
      }
    }
  }],
];
