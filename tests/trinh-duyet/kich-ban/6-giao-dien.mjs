import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fontsReady, sideways, nameless, contrast, smallInputs, underNotch } from '../do-trang.mjs';
import { TIN, STORE, POST, WHO } from '../may-chu-gia.mjs';

/* Đường dẫn đọc thẳng từ js/main.js: thêm trang mới mà chưa có mẫu ở đây thì bài thử hỏng, để không trang nào bị bỏ sót. */
const SAMPLES = {
  '/macao-theo-gio/:buoi': 'chieu', '/bai/:id': POST.hoi, '/bai/:id/sua': POST.rieng, '/nguoi-dung/:id': WHO.lan, '/danh-muc/:slug': 'thanh-ly', '/xe-buyt/tuyen/:id': '1', '/xe-buyt/tram/:id': 'C650', '/macao-ve-dem/:id': 'blind-tiger', '/dia-diem/:id': 'tan-tich-thanh-phaolo', '/ban-do/:id': STORE, '/su-kien/:id': 'su-kien-thu', '/co-quan/:id': 'cong-vu', '/phap-luat/:id': 'phep-nam-thai-san',
  '/tin/:id': TIN.xe, '/tin/:id/lien-he': TIN.xe, '/tin/:id/sua': TIN.xe, '/cua-hang/:id': STORE, '/cua-hang/:id/lien-he': STORE, '/cua-hang/:id/sua': STORE, '/cua-hang/:id/trang': STORE, '/cua-hang/:id/nha': STORE, '/to-roi/:kind/:id': `tin/${TIN.xe}`, '/nhan-quan/:id': '00000000-0000-4000-8000-000000000793', '/bien-ban-phong/:id': 'chua-co', '/ket-ban/:code': 'MCVN2727AB' };
const MORE = ['/ban-be', '/ban-be?muc=loi-moi', '/ket-ban/MCVN2727AB', '/ban-do?kieu=tat', '/quan-tri?tab=dia-diem', '/kham-pha?tab=mua-ban', '/kham-pha?tab=cong-dong', '/kham-pha?q=xe', '/danh-muc/am-thuc', '/danh-muc/viec-lam', '/danh-muc/tim-tro', '/danh-muc/rao-vat', '/danh-muc/am-thuc?q=khongcomonnay', `/tin/${TIN.pho}`, '/to-roi/ung-dung/moi', '/to-roi/moi-quan/00000000-0000-4000-8000-000000000793', '/ban-do/00000000-0000-4000-8000-000000000793', '/tai-khoan/tin-nhan?muc=yeu-cau', '/khong-co-trang-nay'];
function hashes(x, chat) {
  const list = [...readFileSync(join(x.app.root, 'js/main.js'), 'utf8').matchAll(/^route\('([^']+)'/gm)].map((m) => m[1]);
  x.ok(list.length > 30, 'Không đọc được danh sách đường dẫn trong js/main.js');
  return [...list, ...MORE].map((path) => {
    const sample = path === '/tro-chuyen/:id' ? chat : path === '/quanh-day/:id' ? x.s.rpc('near_list', {}, WHO.lan).items[0]?.id ?? '0' : SAMPLES[path];
    if (path.includes(':') && !sample) throw new Error(`Trang mới ${path}: hãy thêm mẫu vào SAMPLES trong kich-ban/6-giao-dien.mjs`);
    x.ok(!String(sample).includes('#'), `${path}: mẫu chỉ là giá trị, không phải cả địa chỉ`);
    return `#${path.replace(/:\w+(\/:\w+)*/, sample)}`;
  });
}
/** Mỗi màn hình có đủ thứ để vẽ: tin nhắn dài, yêu cầu đang chờ, thông báo, tin đã lưu. */
function furnish(x) {
  const { s } = x;
  const lan = s.db.profiles.find((p) => p.id === WHO.lan);
  if (lan) Object.assign(lan, { cover_url: 'preset:dd-hop-sai-van', home_area: 'taipa', hometown: 'Nghệ An', job_field: 'Khách sạn', languages: ['vi', 'yue'] });
  s.db.friend_codes.push({ user_id: WHO.hoa, code: 'MCVN2727AB', created_at: new Date().toISOString() });
  const near = s.rpc('near_put', { p: { mood: 'nhau', body: 'Trên bar vui lắm, anh em lên đây chơi', lat: 22.1973, lng: 113.5425, all: true, hours: 2 } }, WHO.quan);
  s.rpc('near_say', { p_id: near, p_kind: 'note', p_body: 'Vừa gọi thêm đĩa mồi', p_zone: 'Ba Đèn' }, WHO.quan); s.rpc('near_say', { p_id: near, p_kind: 'reply', p_body: 'Đợi mình với nhé' }, WHO.hoa);
  s.rpc('suggest_spot', { p_id: '00000000-0000-4000-8000-000000000791', p_data: { name: 'Bếp cô Ba', kind: 'do-san', area: 'peninsula', address: '', about: 'Cơm hộp', latitude: 22.1972, longitude: 113.5432 } }, WHO.lan);
  s.db.places.push({ id: '00000000-0000-4000-8000-000000000793', user_id: WHO.lan, name: 'Quán bún chả chưa có chủ', kind: 'quan-an', about: 'Bún chả', area: 'peninsula', address: 'Rua 1', latitude: 22.1972, longitude: 113.5432, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', created_at: new Date().toISOString() }); // nơi chưa có chủ: trang nhận quán và tờ mời quán
  s.rpc('add_tip', { p_id: '00000000-0000-4000-8000-000000000792', p_place: 'x', p_name: 'Bếp cô Ba', p_body: 'Đi sớm nhé' }, WHO.lan);
  const c = s.rpc('start_conversation', { p_listing: TIN.dai }, WHO.minh);
  s.rpc('send_message', { p_conversation: c, p_body: 'ChữDàiKhôngCóDấuCách'.repeat(12), p_client_id: 'd1' }, WHO.minh);
  s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  s.rpc('send_message', { p_conversation: c, p_body: 'https://example.com/mot-duong-dan-rat-dai/khong/xuong/dong/duoc?thu=1234567890', p_client_id: 'd2' }, WHO.lan);
  const ask = s.rpc('start_direct_conversation', { p_user: WHO.lan }, WHO.quan);
  s.rpc('send_message', { p_conversation: ask, p_body: 'Chị có nhận hàng ký gửi không?', p_client_id: 'd3' }, WHO.quan);
  for (const id of [TIN.pho, TIN.nha]) s.insert('favorites', { user_id: WHO.lan, listing_id: id }, WHO.lan);
  s.insert('store_follows', { user_id: WHO.lan, store_id: STORE }, WHO.lan);
  s.insert('user_follows', { follower_id: WHO.minh, following_id: WHO.lan }, WHO.minh);
  s.insert('reports', { reporter_id: WHO.lan, target_type: 'listing', target_id: TIN.pho, reason: 'spam', details: 'Chi tiết' }, WHO.lan);
  s.rpc('friend_send', { p_user: WHO.lan, p_note: 'Chào Lan!' }, WHO.minh);
  s.rpc('friend_respond', { p_user: WHO.minh, p_accept: true }, WHO.lan);
  s.rpc('friend_send', { p_user: WHO.lan, p_note: 'Mình cũng ở Taipa, kết bạn nha!' }, WHO.hoa);
  return c;
}
async function tour(x, page, list, measure) {
  const bad = [];
  for (const hash of list) {
    await x.go(page, hash).catch(() => { throw new Error(`${hash} không vẽ xong`); });
    if (await page.locator('#main [data-action=retry]').count()) bad.push(`${hash}: trang báo lỗi tải dữ liệu`);
    for (const line of await measure(hash)) bad.push(`${hash} ${line}`);
  }
  x.ok(!bad.length, `${bad.length} chỗ:\n${bad.slice(0, 25).join('\n')}`);
}
const at = (page, widths) => async () => {
  const bad = [];
  for (const width of widths) { await page.setViewportSize({ width, height: 800 }); await page.evaluate(fontsReady); for (const line of await page.evaluate(sideways)) bad.push(`${width}px: ${line}`); }
  return bad;
};
const half = (list, n) => list.filter((_, i) => i % 2 === n);
const label = (page) => page.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.getAttribute('aria-label') ?? e.textContent.trim().slice(0, 30)}`; });

export default [
  ...[0, 1].map((n) => [`không tràn ngang, không lỗi console ở mọi trang, 320 tới 1280 (chủ tin, tiếng Việt, phần ${n + 1})`, async (x) => {
    const chat = furnish(x);
    const page = await x.open('#/', { user: WHO.lan });
    await tour(x, page, half(hashes(x, chat), n), at(page, [320, 360, 390, 768, 1280]));
  }]),
  ['không tràn ngang bằng tiếng Anh (thương gia)', async (x) => { const chat = furnish(x); const page = await x.open('#/', { user: WHO.quan, lang: 'en' }); await tour(x, page, hashes(x, chat), at(page, [320, 1280])); }],
  ['không tràn ngang bằng tiếng Trung (quản trị viên)', async (x) => { const chat = furnish(x); const page = await x.open('#/', { user: WHO.sep, lang: 'zh-CN' }); await tour(x, page, hashes(x, chat), at(page, [320, 1280])); }],
  ['khách mở mọi trang: không tràn, không lỗi', async (x) => { const chat = furnish(x); x.allow(/start_|my_conversations/); const page = await x.open('#/'); await tour(x, page, hashes(x, chat), at(page, [320, 768])); }],
  ['mọi nút, liên kết, ô nhập có tên; ảnh có alt; id không trùng', async (x) => {
    const chat = furnish(x);
    const page = await x.open('#/', { user: WHO.lan });
    await tour(x, page, hashes(x, chat), () => page.evaluate(nameless));
  }],
  ['ô nhập không dưới 16px (iPhone tự phóng to); xoay ngang thì không gì nằm trong vùng tai thỏ', async (x) => {
    const chat = furnish(x);
    const page = await x.open('#/', { user: WHO.lan, width: 390 });
    const cdp = await page.context().newCDPSession(page);
    await tour(x, page, hashes(x, chat), async () => {
      const bad = [];
      for (const [width, height, side] of [[390, 800, 0], [844, 390, 59], [932, 430, 59]]) {
        await page.setViewportSize({ width, height });
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: side, right: side, bottom: side && 21 } });
        for (const line of await page.evaluate(side ? underNotch : smallInputs, side)) bad.push(`${width}px: ${line}`);
      }
      return bad;
    });
  }],
  ['chữ trên nền một màu đạt tương phản 4,5 (chữ lớn 3)', async (x) => {
    const chat = furnish(x);
    const page = await x.open('#/', { user: WHO.lan });
    let checked = 0;
    await tour(x, page, hashes(x, chat), async () => { const r = await page.evaluate(contrast); checked += r.checked; return r.low; });
    x.ok(checked > 800, `Chỉ đo được ${checked} đoạn chữ, phép đo có vấn đề`);
  }],
  ...['night', 'evening'].map((time) => [`nền tối (${time}): chữ đạt tương phản ở mọi trang, kiểu Cơ bản và Nâng cao`, async (x) => {
    const chat = furnish(x);
    const page = await x.open('#/', { user: WHO.lan, store: { theme: 'dark', mode: time === 'night' ? 'advanced' : 'basic' } });
    await tour(x, page, hashes(x, chat), async () => { await page.waitForFunction(() => !document.querySelector('#main[aria-busy=true], #main [data-results][aria-busy=true]')); /* đang tải lại thì danh sách mờ đi */ await page.evaluate((v) => { document.documentElement.dataset.time = v; }, time); return (await page.evaluate(contrast)).low; });
  }]),
  ...['zh-CN', 'en'].map((lang) => [`đổi ngôn ngữ sang ${lang}: giao diện đổi, tải lại vẫn giữ, không sót tiếng Việt ở thanh dưới`, async (x) => {
    const page = await x.open('#/tai-khoan/cai-dat');
    await page.locator('#main [data-action=lang]').click();
    await page.locator(`#sheet [data-action=set-lang][data-id="${lang}"]`).click();
    await page.getByText(x.t('settings.title', {}, lang)).first().waitFor();
    await page.reload();
    await x.ready(page);
    x.same(await page.evaluate(() => document.documentElement.lang), lang, 'Thuộc tính lang');
    await x.go(page, '#/'); // trang Cài đặt không còn nút Đăng nổi: xem thanh dưới ở trang Chợ
    const nav = await page.locator('#nav').innerText();
    for (const key of ['nav.market', 'nav.explore', 'nav.postShort', 'nav.livingShort', 'nav.me']) x.ok(nav.includes(x.t(key, {}, lang)), `Thanh dưới thiếu "${x.t(key, {}, lang)}"`);
    x.ok(await page.locator('#main a.chat-btn[href="#/tai-khoan/tin-nhan"]').count(), 'Thiếu nút tin nhắn ở đầu trang');
    await x.go(page, `#/tin/${TIN.nha}`);
    x.ok((await page.locator('#main .btn-chat').getAttribute('aria-label')).includes(x.t('chat.startPoster', {}, lang)) && (await page.locator('#main').innerText()).includes(x.t('report.listing', {}, lang)), 'Trang tin chưa dịch');
  }]),
  ['ba từ điển cùng số khóa, không dùng tham số lạ', async (x) => { // thiếu khóa thì ứng dụng lặng lẽ dùng tiếng Việt, nhìn màn hình khó thấy
    const params = (text) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((m) => m[1]))];
    const { vi } = x.app.words;
    const bad = ['zh-CN', 'en'].flatMap((lang) => { const other = x.app.words[lang]; return [...Object.keys(vi).filter((k) => !other[k]?.trim() && vi[k].trim()).map((k) => `${lang} thiếu ${k}`), ...Object.keys(other).filter((k) => !(k in vi)).map((k) => `${lang} thừa ${k}`), ...Object.keys(vi).flatMap((k) => params(other[k] ?? '').filter((p) => !params(vi[k]).includes(p)).map((p) => `${lang} ${k}: không có tham số ${p}`))]; });
    x.same(bad.slice(0, 20), [], 'Từ điển lệch nhau');
  }],
  ['bàn phím: Tab đi qua các mục, thấy được tiêu điểm, Enter mở được tin', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro');
    const seen = [];
    let hidden = null;
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      seen.push(await label(page));
      const state = await page.evaluate((h) => { const e = document.activeElement; if (e === document.body) return 'body'; const styles = [e, ...e.querySelectorAll('*')].flatMap((y) => [null, '::after', '::before'].map((p) => getComputedStyle(y, p))); const ring = styles.some((s) => s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0); return e.getAttribute('href') === h ? 'tin' : ring || getComputedStyle(e.parentElement).outlineStyle !== 'none' ? '' : e.outerHTML.slice(0, 120); }, `#/tin/${TIN.nha}`);
      if (state === 'tin') { await page.keyboard.press('Enter'); await page.getByRole('heading', { name: 'Phòng riêng gần chợ Đỏ' }).first().waitFor(); x.same(hidden, null, 'Mục không hiện tiêu điểm'); return; }
      if (state && state !== 'body') hidden ??= state;
    }
    x.ok(false, `Không Tab tới được tin: ${seen.join(' | ')}`);
  }],
  ['bàn phím: hộp thoại giữ tiêu điểm bên trong, Esc đóng và trả về nút đã bấm', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro');
    for (const sel of ['[data-action=menu]', '[data-open-filters]']) {
      const button = page.locator(`#main ${sel}`).first();
      await button.focus();
      await page.keyboard.press('Enter');
      await page.locator('#sheet[open]').waitFor();
      for (let i = 0; i < 30; i += 1) { await page.keyboard.press('Tab'); x.ok(await page.evaluate(() => { const e = document.activeElement; return e === document.body || Boolean(e.closest('#sheet')); }), `Tab ra ngoài hộp thoại (${sel}): ${await label(page)}`); }
      await page.keyboard.press('Escape');
      await page.locator('#sheet[open]').waitFor({ state: 'detached' });
      x.ok(await button.evaluate((e) => e === document.activeElement), `Đóng hộp thoại rồi tiêu điểm không về nút ${sel}: ${await label(page)}`);
    }
  }],
  ['các hộp thoại chính có tên và không tràn ở 320', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan, width: 320, height: 640 });
    for (const [hash, sel] of [[`#/tin/${TIN.xe}`, '[data-action=manage-listing]'], ['#/danh-muc/thanh-ly', '[data-open-filters]'], ['#/danh-muc/thanh-ly', '[data-action=menu]'], [`#/cua-hang/${STORE}`, '[data-action=report]']]) {
      await x.go(page, hash);
      await page.locator(`#main ${sel}`).first().click();
      const sheet = page.locator('#sheet[open]');
      await sheet.waitFor();
      x.same(await page.evaluate(nameless), [], `Nhãn trong hộp thoại ${sel}`);
      x.ok(await sheet.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1), `Hộp thoại ${sel} tràn ngang`);
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'detached' });
    }
  }],
  ['tin có chữ dài không dấu cách: trang tin, liên hệ, sửa tin không tràn ngang', async (x) => {
    const page = await x.open('#/', { user: WHO.lan });
    await tour(x, page, [`#/tin/${TIN.dai}`, `#/tin/${TIN.dai}/lien-he`, `#/tin/${TIN.dai}/sua`], at(page, [320, 390, 768]));
  }],
  ['tin có chữ dài không dấu cách: bảng Quản lý tin không tràn ngang', async (x) => {
    const page = await x.open(`#/tin/${TIN.dai}`, { user: WHO.lan, width: 320 });
    await page.locator('#main [data-action=manage-listing]').first().click();
    await page.locator('#sheet[open]').waitFor();
    const [need, have] = await page.locator('#sheet').evaluate((e) => [e.scrollWidth, e.clientWidth]);
    x.ok(need <= have + 1, `Nội dung rộng ${need}px trong bảng ${have}px, tên tin bị cắt`);
  }],
];
