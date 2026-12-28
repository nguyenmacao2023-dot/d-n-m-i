// Gắn mục trong chợ (tin, quán, địa điểm, xe buýt, pháp luật…) vào bình luận và tin nhắn để giới thiệu cho nhau.
import { WHO, TIN, STORE, POST } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';

const BAI = `#/bai/${POST.hoi}`;
const link = (x, path) => `http://127.0.0.1/#/${path}`;
const sheet = (page) => page.locator('dialog[open]');
const card = (page, ref) => page.locator(`.link-card[data-link="${ref}"]`);
const title = (page, ref) => card(page, ref).locator('b').first().innerText();
const comment = (x, content, author = WHO.lan, post = POST.hoi) => x.s.db.post_comments.push({ id: `00000000-0000-4000-8000-${String(7000 + x.s.db.post_comments.length).padStart(12, '0')}`,
  post_id: post, parent_id: null, author_id: author, content, status: 'published', client_id: `g${x.s.db.post_comments.length}`, created_at: new Date().toISOString() });
const last = (x) => x.s.db.post_comments.at(-1);
async function pick(page, cat, q = '') {
  await page.locator('[data-attach]').click();
  await sheet(page).locator(`[data-cat="${cat}"]`).click();
  if (q) await sheet(page).locator('[data-attach-q]').fill(q);
}
const send = (page) => page.locator('[data-comment-form] button.send').click();

export default [
  ['chủ phòng gắn tin của mình vào bình luận, người tìm bấm vào là tới', async (x) => {
    const lan = await x.open(BAI, { user: WHO.lan });
    await pick(lan, 'mine');
    await sheet(lan).locator('[data-pick]', { hasText: 'Phòng riêng gần chợ Đỏ' }).click();
    x.ok((await lan.locator('[data-attached]').innerText()).includes('Phòng riêng gần chợ Đỏ'), 'Chưa thấy mục đã chọn');
    await lan.locator('[data-comment-form] textarea').fill('Mình còn phòng này nhé.');
    await send(lan);
    await x.until(() => last(x)?.content.includes(`/tin/${TIN.nha}`), 'Bình luận chưa mang theo link');
    await card(lan, `tin/${TIN.nha}`).waitFor();
    x.same(await lan.locator('[data-attached]').isVisible(), false, 'Gửi xong vẫn còn mục đính kèm');
    const minh = await x.open(BAI, { user: WHO.minh });
    await x.until(async () => (await title(minh, `tin/${TIN.nha}`)) === 'Phòng riêng gần chợ Đỏ', 'Thẻ chưa hiện tên tin');
    x.same((await minh.locator('.comment-bubble p').first().innerText()).trim(), 'Mình còn phòng này nhé.', 'Link còn lộ trong chữ');
    x.same((await card(minh, `tin/${TIN.nha}`).locator('.btn').innerText()).trim(), x.t('attach.go.room'), 'Chữ trên nút');
    x.same((await minh.evaluate(sideways)).join('; '), '', 'Bài viết tràn ngang');
    await card(minh, `tin/${TIN.nha}`).locator('.btn').click();
    await x.until(() => minh.evaluate((id) => location.hash === `#/tin/${id}`, TIN.nha), 'Bấm nút chưa tới tin');
  }],
  ['gắn được mọi loại, mỗi loại hiện đúng tên; bấm vào đúng trang', async (x) => {
    const kinds = [[`tin/${TIN.pho}`, 'Phở bò tái nạm'], [`cua-hang/${STORE}`, 'Phở Đậm Đà'], [`bai/${POST.hoi}`, 'Gia hạn thẻ lao động cần giấy tờ gì?'], ['dia-diem/tan-tich-thanh-phaolo', 'Di tích Thánh Phaolô'],
      ['co-quan/lao-dong', 'Cục Lao động'], ['phap-luat/gia-han-the-lao-dong', 'Gia hạn thẻ lao động'], ['xe-buyt/tuyen/25', '25'], ['su-kien/su-kien-thu', ''], [`ban-do/${STORE}`, 'Phở Đậm Đà']];
    kinds.forEach(([path]) => comment(x, link(x, path)));
    const page = await x.open(BAI, { user: WHO.minh });
    for (const [ref, name] of kinds) {
      await x.until(async () => (await card(page, ref).getAttribute('data-ready')) === '1', `Thẻ ${ref} chưa hiện`);
      const shown = await title(page, ref);
      x.ok(shown && shown.includes(name), `Thẻ ${ref} hiện "${shown}"`);
      x.same(await card(page, ref).locator('.btn').getAttribute('href'), `#/${ref}`, `Nút của thẻ ${ref}`);
    }
    x.same(await page.locator('.comment-bubble p').count(), 0, 'Bình luận chỉ có link thì không còn dòng chữ trống');
    x.same((await page.evaluate(sideways)).join('; '), '', 'Bài viết tràn ngang');
  }],
  ['phòng của nhà trọ: nút dẫn vào trang nhà trọ, bấm vào tên thì xem đúng phòng', async (x) => {
    const home = x.s.addStore({ owner_id: WHO.quan, name: 'Nhà trọ Ba Đèn', store_type: 'Nhà trọ', is_verified: true });
    const room = x.s.addListing({ owner_id: WHO.quan, store_id: home, category_id: 'tim-tro', title: 'Giường tầng phòng nữ', description: 'Ở được ngay.', price: 1500, price_unit: 'tháng', area: 'taipa' });
    comment(x, link(x, `tin/${room}`), WHO.quan);
    const page = await x.open(BAI, { user: WHO.minh });
    await x.until(async () => (await card(page, `tin/${room}`).getAttribute('data-ready')) === '1', 'Thẻ chưa hiện');
    x.same([(await card(page, `tin/${room}`).locator('.btn').innerText()).trim(), await card(page, `tin/${room}`).locator('.btn').getAttribute('href'), await card(page, `tin/${room}`).locator('.link-card-top').getAttribute('href')],
      [x.t('attach.go.inn'), `#/cua-hang/${home}`, `#/tin/${room}`], 'Thẻ phòng trọ');
  }],
  ['mục đã bị ẩn thì thẻ báo không còn; link ngoài chỉ là chữ', async (x) => {
    comment(x, `Xem ${link(x, `tin/${TIN.ban}`)}`);
    comment(x, `Vào đây https://evil.example/tin/${TIN.xe}`);
    x.s.db.listings.find((l) => l.id === TIN.ban).is_hidden = true;
    const page = await x.open(BAI, { user: WHO.minh });
    await x.until(async () => (await card(page, `tin/${TIN.ban}`).getAttribute('class')).includes('is-gone'), 'Vẫn hiện tin đã ẩn');
    x.ok((await card(page, `tin/${TIN.ban}`).innerText()).includes(x.t('attach.gone')), 'Thiếu lời báo');
    x.same([await page.locator('.link-card').count(), await page.locator('.comment-bubble a[href*="evil"]').count()], [1, 0], 'Link ngoài không được thành thẻ hay link bấm');
    x.ok((await page.locator('.comments').innerText()).includes('https://evil.example/'), 'Chữ của link ngoài bị mất');
  }],
  ['tìm trong bảng chọn: xe buýt, pháp luật, địa điểm, quán của người khác; bỏ được mục đã chọn', async (x) => {
    const page = await x.open(BAI, { user: WHO.minh });
    await pick(page, 'bus', '25');
    await sheet(page).locator('[data-pick="xe-buyt/tuyen/25"]').click();
    x.ok((await page.locator('[data-attached]').innerText()).includes('25'), 'Chưa chọn được xe buýt');
    await pick(page, 'law', 'gia han the lao dong');
    await sheet(page).locator('[data-pick="phap-luat/gia-han-the-lao-dong"]').click();
    await pick(page, 'places', 'phaolo');
    await sheet(page).locator('[data-pick="dia-diem/tan-tich-thanh-phaolo"]').click();
    await pick(page, 'shops', 'pho dam');
    await sheet(page).locator('[data-pick]', { hasText: 'Phở Đậm Đà' }).click();
    x.ok((await page.locator('[data-attached]').innerText()).includes('Phở Đậm Đà'), 'Chọn lại thì đổi sang mục mới');
    await page.locator('[data-attach-remove]').click();
    x.same(await page.locator('[data-attached]').isVisible(), false, 'Chưa bỏ được');
    await pick(page, 'offices', 'lao dong');
    await sheet(page).locator('[data-pick="co-quan/lao-dong"]').click();
    await send(page); // không viết chữ nào vẫn gửi được mục đã gắn
    await x.until(() => last(x)?.content.includes('/co-quan/lao-dong'), 'Chưa gửi được');
    await pick(page, 'ads', 'xe dap');
    await sheet(page).locator('[data-pick]', { hasText: 'Xe đạp gấp còn tốt' }).waitFor();
    await sheet(page).locator('[data-attach-back]').click();
    await sheet(page).locator('[data-cat="events"]').click();
    await sheet(page).locator('[data-pick]').first().waitFor();
  }],
  ['bình luận ở tin đăng cũng gắn được', async (x) => {
    const page = await x.open(`#/bai/tin-${TIN.xe}`, { user: WHO.minh });
    await pick(page, 'places', 'phaolo');
    await sheet(page).locator('[data-pick]').first().click();
    await send(page);
    await card(page, 'dia-diem/tan-tich-thanh-phaolo').waitFor();
  }],
  ['mỗi người gắn tối đa ba lần trong một bài', async (x) => {
    x.allow(/400.*post_comments/); // lần thứ tư bị database từ chối, đúng ý
    [1, 2, 3].forEach(() => comment(x, link(x, `cua-hang/${STORE}`), WHO.minh));
    const page = await x.open(BAI, { user: WHO.minh });
    await pick(page, 'places', 'phaolo');
    await sheet(page).locator('[data-pick]').first().click();
    await send(page);
    await x.toast(page, x.t('attach.limit'));
    x.same(x.s.db.post_comments.length, 3, 'Vẫn ghi được lần thứ tư');
    x.ok(await page.locator('[data-attached]').isVisible(), 'Lỗi thì giữ lại mục đã chọn');
  }],
  ['gắn trong tin nhắn: hai bên thấy thẻ, hộp thư không lộ link', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
    const lan = await x.open(`#/tro-chuyen/${c}`, { user: WHO.lan });
    await lan.locator('[data-chat-form] [data-more]').click();
    await pick(lan, 'mine');
    await sheet(lan).locator('[data-pick]', { hasText: 'Phòng riêng gần chợ Đỏ' }).click();
    x.ok((await lan.locator('[data-attached]').innerText()).includes('Phòng riêng gần chợ Đỏ'), 'Chưa thấy mục đã chọn');
    await lan.locator('[data-chat-form] [name=body]').fill('Em xem thêm phòng này');
    await lan.locator('[data-chat-form] [data-write] button.send').click();
    await x.until(() => x.s.db.messages.at(-1).body.includes(`/tin/${TIN.nha}`), 'Tin nhắn chưa mang link');
    x.same(await lan.locator('[data-attached]').isVisible(), false, 'Gửi xong vẫn còn mục đính kèm');
    const minh = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    await x.until(async () => (await title(minh, `tin/${TIN.nha}`)) === 'Phòng riêng gần chợ Đỏ', 'Người nhận chưa thấy thẻ');
    x.same((await minh.locator('[data-chat] li .link-card').locator('xpath=..').locator('p').first().innerText()).trim(), 'Em xem thêm phòng này', 'Link còn lộ trong tin');
    x.same((await minh.evaluate(sideways)).join('; '), '', 'Khung chat tràn ngang');
    await x.go(minh, '#/tai-khoan/tin-nhan');
    const line = (await minh.locator('.chat-last').first().innerText()).trim();
    x.ok(line.includes('📎') && !line.includes('http'), `Hộp thư hiện: ${line}`);
  }],
  ['khung viết cao thêm cũng không che câu trả lời cuối; tuyến xe vòng tròn ghi đủ hai đầu', async (x) => {
    [1, 2, 3, 4, 5, 6].forEach((n) => comment(x, `Câu số ${n}`));
    comment(x, link(x, 'xe-buyt/tuyen/25'), WHO.quan);
    const page = await x.open(BAI, { user: WHO.minh });
    await x.until(async () => (await card(page, 'xe-buyt/tuyen/25').getAttribute('data-ready')) === '1', 'Thẻ chưa hiện');
    const [from, to] = (await card(page, 'xe-buyt/tuyen/25').locator('.link-card-text small').last().innerText()).split(' – ');
    x.ok(from && to && from !== to, `Hai đầu tuyến: ${from} / ${to}`);
    await pick(page, 'places', 'phaolo');
    await sheet(page).locator('[data-pick="dia-diem/tan-tich-thanh-phaolo"]').click();
    await x.until(() => page.evaluate(() => { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); return [...document.querySelectorAll('.comment-meta')].at(-1).getBoundingClientRect().bottom <= document.querySelector('.comment-bar').getBoundingClientRect().top; }), 'Khung viết che câu trả lời cuối', 3000);
  }],
  ['bảng chọn liệt kê đủ: mọi tuyến xe, mọi địa điểm, không cắt còn 30', async (x) => {
    const page = await x.open(BAI, { user: WHO.minh });
    const all = await page.evaluate(async () => ({ bus: (await (await import('/js/services/bus.js')).loadBus()).routes.length, places: (await import('/js/data/places.js')).PLACES.length, law: (await import('/js/data/law.js')).listArticles().length }));
    x.ok(all.bus > 30 && all.places > 30, `Dữ liệu: ${JSON.stringify(all)}`);
    await page.locator('[data-attach]').click();
    for (const [cat, total] of Object.entries(all)) {
      await sheet(page).locator(`[data-cat="${cat}"]`).click();
      await sheet(page).locator('[data-pick]').first().waitFor();
      x.same(await sheet(page).locator('[data-pick]').count(), total, cat);
      await sheet(page).locator('[data-attach-back]').click();
    }
  }],
];
