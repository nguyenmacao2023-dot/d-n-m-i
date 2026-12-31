// "Chủ nhật này làm gì" (#/cuoi-tuan) và "Nơi nói tiếng của bạn" (#/noi-tieng-ban). Cả hai chỉ gom dữ liệu web đã có; bài này canh việc không bịa nội dung và không gắn nhãn sai.
import { LIVE } from '../khung.mjs';
import { WHO, STORE, id } from '../may-chu-gia.mjs';

/** Ngày theo giờ Macao, lệch n ngày so với hôm nay, dạng năm-tháng-ngày; và thứ của ngày đó (0 là Chủ nhật). */
const day = (n = 0) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
/** Ngày nghỉ rơi vào ngày mai: bộ giả có dự báo 5 ngày và một sự kiện miễn phí kéo dài tới ngày thứ sáu. */
const offOn = (n) => ({ 'cuoi-tuan': { weekday: weekday(day(n)), date: null } });
const NO_EVENTS = { events: { items: [], readAt: new Date().toISOString(), checkedAt: Date.now(), months: [], unread: [] } };
const fakeShare = 'window.shared = []; navigator.share = async (d) => { window.shared.push({ title: d.title ?? "", text: d.text ?? "", url: d.url ?? "" }); };';
const countGeo = 'window.geoAsked = 0; const g = navigator.geolocation; if (g) { g.getCurrentPosition = () => { window.geoAsked += 1; }; g.watchPosition = () => { window.geoAsked += 1; return 0; }; }';
const wide = (page) => page.evaluate(() => { scrollTo(40, 0); const moved = scrollX; scrollTo(0, 0); return moved; });
const cards = (page, more = '') => page.locator(`#main [data-ct] article[data-card]${more}`);

export default [
  ['Chủ nhật này làm gì, tuần có sự kiện: sự kiện đúng ngày nghỉ đứng trước, rồi nơi miễn phí hoặc có ghi giá; “Miễn phí” chỉ ở nơi dữ liệu ghi miễn phí; có chỉ đường và Rủ bạn', async (x) => {
    const page = await x.open('#/cuoi-tuan', { store: offOn(1), before: fakeShare });
    await cards(page, '[data-card=event]').first().waitFor();
    x.same(await page.locator('#main [data-day]').getAttribute('data-day'), day(1), 'Ngày nghỉ sắp tới');
    x.same(await page.locator(`#main [data-weekday][aria-pressed=true]`).getAttribute('data-weekday'), String(weekday(day(1))), 'Thứ đang chọn');
    x.same(await page.locator('#main [data-weekday]').count(), 7, 'Bảy thứ');
    x.same(await page.locator('#main a.ct-wx').getAttribute('data-wx'), 'dry', 'Thời tiết ngày nghỉ (bộ giả: nhiều mây)');
    x.same(await page.locator('#main [data-rain]').count(), 0, 'Không mưa thì không có dòng ưu tiên trong nhà');
    // Sự kiện của bộ giả: Light Up Macao, miễn phí, ở Quảng trường Senado.
    const event = cards(page, '[data-card=event][data-key=su-kien-thu]');
    x.same(await page.locator('#main [data-sec=events] article[data-card]').count(), 1, 'Một sự kiện đúng ngày nghỉ');
    x.ok((await event.locator('h3').textContent()).trim().length > 3, 'Sự kiện có tên');
    x.same(await event.locator('.ct-tag.is-free').count(), 1, 'Sự kiện nguồn ghi miễn phí thì có nhãn Miễn phí');
    x.same(await event.locator('[data-go]').count(), 1, 'Sự kiện có tọa độ thì có nút chỉ đường');
    // Nơi đi chơi: toàn bộ lấy từ trang Địa điểm; nhãn Miễn phí khớp đúng loại "free".
    const kinds = await cards(page, '[data-card=place]').evaluateAll((list) => list.map((a) => ({ id: a.dataset.id, kind: a.dataset.kind, free: Boolean(a.querySelector('.ct-tag.is-free')), price: a.querySelector('.ct-price')?.textContent.trim() ?? '', name: a.querySelector('h3').textContent.trim(), about: a.querySelector('.ct-about')?.textContent.trim() ?? '', go: Boolean(a.querySelector('[data-go]')), invite: Boolean(a.querySelector('[data-invite]')) })));
    x.same(kinds.length, 6, 'Xem Tất cả: sáu nơi đầu, còn lại ở trang Địa điểm');
    x.ok(kinds.every((k) => ['free', 'open', 'priced'].includes(k.kind)), 'Chỉ gợi ý nơi dữ liệu có nói về giá hoặc là khu ngoài trời');
    x.same(kinds.filter((k) => k.free).map((k) => k.id), kinds.filter((k) => k.kind === 'free').map((k) => k.id), 'Nhãn Miễn phí chỉ ở nơi dữ liệu ghi miễn phí');
    x.ok(kinds.filter((k) => k.kind === 'priced').every((k) => k.price.length > 5 && !k.free), 'Nơi có ghi giá: hiện nguyên văn giá, không gắn Miễn phí');
    x.ok(kinds.filter((k) => k.kind !== 'priced').every((k) => !k.price), 'Nơi không ghi giá thì không có dòng giá');
    x.ok(kinds.every((k) => k.name && k.about && k.go && k.invite), 'Mỗi nơi có tên, một dòng mô tả, nút chỉ đường và Rủ bạn');
    const known = await page.evaluate(async () => (await import('/js/data/places.js')).PLACES.map((p) => ({ id: p.id, free: p.price === 'Miễn phí' && !p.closed })));
    x.same(kinds.filter((k) => !known.some((p) => p.id === k.id)), [], 'Không có nơi nào ngoài dữ liệu của trang Địa điểm');
    x.same(kinds.filter((k) => k.kind === 'free' && !known.find((p) => p.id === k.id).free), [], 'Nơi gắn Miễn phí đúng là nơi dữ liệu ghi “Miễn phí”');
    // Rủ bạn: gửi link tới trang chi tiết sẵn có.
    await event.locator('[data-invite]').click();
    await page.waitForFunction(() => window.shared.length === 1);
    let sent = await page.evaluate(() => window.shared[0]);
    x.ok(sent.url.endsWith('#/su-kien/su-kien-thu'), `Link sự kiện: ${sent.url}`);
    x.ok(sent.text.length > 8 && sent.title.length > 3, 'Lời rủ có tên sự kiện');
    await cards(page, `[data-card=place][data-id=${kinds[0].id}]`).locator('[data-invite]').click();
    await page.waitForFunction(() => window.shared.length === 2);
    sent = await page.evaluate(() => window.shared[1]);
    x.ok(sent.url.endsWith(`#/dia-diem/${kinds[0].id}`), `Link địa điểm: ${sent.url}`);
    // Chỉ đường: bảng chỉ đường sẵn có của web (có cả xe buýt).
    await cards(page, `[data-card=place][data-id=${kinds[0].id}]`).locator('[data-go]').click();
    await page.locator('#sheet[open]').waitFor();
    await page.keyboard.press('Escape');
    // Lọc.
    await page.locator('#main [data-filter=place]').click();
    await page.locator('#main [data-filter=place][aria-pressed=true]').waitFor();
    x.same(await cards(page, '[data-card=event]').count(), 0, 'Lọc Nơi đi chơi: không còn sự kiện');
    await page.locator('#main [data-filter=free]').click();
    await page.locator('#main [data-filter=free][aria-pressed=true]').waitFor();
    x.same(await cards(page).evaluateAll((list) => list.filter((a) => !a.querySelector('.ct-tag.is-free')).length), 0, 'Lọc Miễn phí: thẻ nào cũng có nhãn Miễn phí');
    x.ok(await cards(page, '[data-card=event]').count() === 1 && await cards(page, '[data-card=place]').count() === known.filter((p) => p.free).length, 'Lọc Miễn phí: sự kiện miễn phí và các nơi miễn phí');
    await page.locator('#main [data-filter=event]').click();
    await page.locator('#main [data-filter=event][aria-pressed=true]').waitFor();
    x.same(await cards(page, '[data-card=place]').count(), 0, 'Lọc Sự kiện: không còn nơi');
    x.same(await wide(page), 0, 'Không trượt ngang');
  }],
  ['Chủ nhật này làm gì, tuần không có gì: nói thật là lịch chưa ghi sự kiện, vẫn có nơi mở quanh năm; ngày ngoài tầm dự báo thì nói chưa có dự báo', async (x) => {
    const page = await x.open('#/cuoi-tuan', { store: { ...offOn(6), ...NO_EVENTS } });
    await cards(page, '[data-card=place]').first().waitFor();
    x.same(await cards(page, '[data-card=event]').count(), 0, 'Không có sự kiện nào');
    x.same(await page.locator('#main [data-none=week]').count(), 1, 'Có dòng nói bảy ngày tới chưa có sự kiện');
    x.ok(await cards(page, '[data-card=place]').count() >= 4, 'Vẫn gợi ý nơi mở quanh năm');
    x.same(await page.locator('#main [data-day]').getAttribute('data-day'), day(6), 'Ngày nghỉ là ngày thứ bảy của tuần tới');
    x.same(await page.locator('#main .ct-wx').getAttribute('data-wx'), 'none', 'Bộ giả chỉ dự báo 5 ngày: ngày nghỉ chưa có dự báo');
    await page.locator('#main [data-filter=event]').click();
    await page.locator('#main [data-filter=event][aria-pressed=true]').waitFor();
    x.same(await cards(page).count(), 0, 'Lọc Sự kiện ở tuần trống: không có thẻ nào');
    x.same(await page.locator('#main [data-none]').count(), 1, 'Vẫn còn dòng giải thích');
  }],
  ['Chủ nhật này làm gì, đổi ngày nghỉ: mặc định Chủ nhật, chọn thứ khác thì lưu trên máy; Lịch ca có ngày nghỉ sắp tới thì gợi ý dùng', async (x) => {
    const shift = day(2);
    const page = await x.open('#/cuoi-tuan', { store: { 'lich-ca': { days: { [shift]: { k: 'nghi' }, [day(1)]: { k: 'ngay', h: 8 } } } } });
    await cards(page).first().waitFor();
    x.same(await page.locator('#main [data-weekday][aria-pressed=true]').getAttribute('data-weekday'), '0', 'Mặc định Chủ nhật');
    x.same(weekday(await page.locator('#main [data-day]').getAttribute('data-day')), 0, 'Ngày nghỉ sắp tới là một Chủ nhật');
    x.same(await page.evaluate(() => localStorage.getItem('ctm17:cuoi-tuan')), null, 'Chưa chọn thì chưa ghi gì');
    // Lịch ca ghi nghỉ ngày kia.
    const offer = page.locator('#main [data-shift]');
    if (weekday(shift) === 0) x.same(await offer.count(), 0, 'Ngày nghỉ trong Lịch ca trùng ngày đang xem thì không hỏi');
    else {
      await offer.waitFor();
      await offer.locator('[data-use-shift]').click();
      await page.locator('#main [data-from-shift]').waitFor();
      x.same(await page.locator('#main [data-day]').getAttribute('data-day'), shift, 'Dùng ngày nghỉ của Lịch ca');
      x.same(await page.locator('#main [data-shift]').count(), 0, 'Đã dùng thì thôi hỏi');
      x.same(JSON.parse(await page.evaluate(() => localStorage.getItem('ctm17:cuoi-tuan'))), { weekday: 0, date: shift }, 'Lưu trên máy');
    }
    // Chọn một thứ khác: quay về ngày nghỉ hằng tuần.
    const pick = weekday(day(3));
    await page.locator(`#main [data-weekday="${pick}"]`).click();
    await page.locator(`#main [data-weekday="${pick}"][aria-pressed=true]`).waitFor();
    x.same(await page.locator('#main [data-day]').getAttribute('data-day'), day(3), 'Ngày nghỉ đổi theo thứ vừa chọn');
    x.same(await page.locator('#main [data-from-shift]').count(), 0, 'Hết dùng ngày của Lịch ca');
    x.same(JSON.parse(await page.evaluate(() => localStorage.getItem('ctm17:cuoi-tuan'))), { weekday: pick, date: null }, 'Lưu thứ nghỉ');
    await page.reload();
    await cards(page).first().waitFor();
    x.same(await page.locator('#main [data-weekday][aria-pressed=true]').getAttribute('data-weekday'), String(pick), 'Mở lại vẫn nhớ');
    x.same(await page.locator('#main [data-day]').getAttribute('data-day'), day(3), 'Mở lại vẫn đúng ngày');
  }],
  ['Nơi nói tiếng của bạn, xem thử: mặc định tiếng Việt, có dòng nói rõ là suy luận; lọc tiếng khác chỉ ra nơi đã được tick; lãnh sự ở đúng tiếng của nước mình', async (x) => {
    const page = await x.open('#/noi-tieng-ban', { store: { demo: true }, before: countGeo });
    const list = page.locator('#main [data-ntb] [data-list] article[data-card]');
    await list.first().waitFor();
    x.same(await page.locator('#main [data-tongue]').evaluateAll((l) => l.map((b) => b.dataset.tongue)), ['vi', 'id', 'tl', 'en', 'zh'], 'Năm tiếng');
    x.same(await page.locator('#main [data-tongue][aria-pressed=true]').getAttribute('data-tongue'), 'vi', 'Mặc định theo ngôn ngữ giao diện');
    x.same(await page.locator('#main [data-viet-note]').count(), 1, 'Nói rõ tiếng Việt là suy luận');
    x.same(await list.evaluateAll((l) => [...new Set(l.map((a) => a.dataset.why))]), ['viet'], 'Tiếng Việt: do người Việt mở hoặc bà con mách');
    x.same(await page.locator('#main [data-no-consul]').count(), 1, 'Chưa có dữ liệu lãnh sự Việt Nam thì nói là chưa có');
    x.same(await page.evaluate(() => window.geoAsked), 0, 'Mở trang không tự xin vị trí');
    const names = async () => list.evaluateAll((l) => l.map((a) => `${a.querySelector('h3').textContent.trim()}:${a.dataset.why}`));
    const pick = async (tongue) => { await page.locator(`#main [data-tongue=${tongue}]`).click(); await page.locator(`#main [data-tongue=${tongue}][aria-pressed=true]`).waitFor(); };
    await pick('en');
    x.same((await names()).sort(), ['Dịch vụ mẫu:said', 'Quán ăn mẫu 2:said'], 'Tiếng Anh: chỉ hai nơi mẫu đã được tick');
    x.same(await page.locator('#main [data-viet-note]').count(), 0, 'Tiếng khác thì không có dòng suy luận');
    await pick('zh');
    x.same(await names(), ['Dịch vụ mẫu:said'], 'Tiếng phổ thông');
    x.same(await page.locator('#main [data-info=cn]').count(), 1, 'Giải thích vì sao không có lãnh sự Trung Quốc');
    await pick('tl');
    x.same(await names(), ['Dịch vụ mẫu:said', 'Tổng lãnh sự quán Philippines tại Macao (Philippine Consulate General in Macau SAR):consul'], 'Tiếng Philippines: nơi đã tick rồi tới lãnh sự');
    await pick('id');
    x.same((await names()).map((n) => n.split(':').at(-1)), ['said', 'consul'], 'Tiếng Indonesia');
    x.ok(await page.evaluate(() => location.hash.includes('tieng=id')), 'Tiếng đang chọn nằm trong đường dẫn');
    // Lọc theo loại nơi.
    await page.locator('#main [data-cat=lanh-su]').click();
    await page.locator('#main [data-cat=lanh-su][aria-pressed=true]').waitFor();
    x.same((await names()).map((n) => n.split(':').at(-1)), ['consul'], 'Lọc Lãnh sự');
    x.same(await wide(page), 0, 'Không trượt ngang');
  }],
  ['Nơi nói tiếng của bạn trên web chính: nơi không có dữ liệu thì không gắn nhãn tiếng nào; tiếng chưa có dữ liệu hiện khung trống, không bịa', async (x) => {
    const page = await x.open('#/noi-tieng-ban?tieng=en', { host: LIVE, before: countGeo });
    await page.locator('#main [data-ntb] [data-empty]').waitFor();
    const list = page.locator('#main [data-ntb] [data-list] article[data-card]');
    x.same(await list.count(), 0, 'Tiếng Anh chưa có dữ liệu: không có nơi nào');
    x.same(await page.locator('#main [data-empty] img').getAttribute('src'), 'assets/brand/sen-chao.svg', 'Khung trống có mèo Sen thật');
    await page.locator('#main [data-tongue=zh]').click();
    await page.locator('#main [data-tongue=zh][aria-pressed=true]').waitFor();
    x.same(await list.count(), 0, 'Tiếng phổ thông: không có nơi nào');
    x.same(await page.locator('#main [data-info=cn]').count(), 1, 'Vẫn có lời giải thích từ sổ lãnh sự');
    for (const [tongue, id] of [['tl', 'ph'], ['id', 'id']]) {
      await page.locator(`#main [data-tongue=${tongue}]`).click();
      await page.locator(`#main [data-tongue=${tongue}][aria-pressed=true]`).waitFor();
      x.same(await list.evaluateAll((l) => l.map((a) => `${a.dataset.card}:${a.dataset.why}`)), [`consul-${id}:consul`], `${tongue}: chỉ có lãnh sự trong sổ`);
      x.same(await list.locator('.ct-tag').evaluateAll((l) => l.filter((e) => /nói được|Cũng nói/.test(e.textContent)).length), 0, 'Lãnh sự ghi “phục vụ công dân”, không ghi “nói tiếng”');
    }
    await page.locator('#main [data-tongue=vi]').click();
    await page.locator('#main [data-tongue=vi][aria-pressed=true]').waitFor();
    x.same(await list.evaluateAll((l) => l.filter((a) => a.dataset.why !== 'viet').length), 0, 'Tiếng Việt: chỉ nơi suy từ bản đồ người Việt');
    x.same(await page.locator('#main [data-ntb] .ct-tag').evaluateAll((l) => l.filter((e) => /Cũng nói|cho biết/.test(e.textContent)).length), 0, 'Cờ noiTieng tắt: không có nhãn tiếng do người dùng tick');
    x.same(await page.evaluate(() => window.geoAsked), 0, 'Không tự xin vị trí');
    // Biểu mẫu cửa hàng trên web chính chưa có ô tick tiếng.
    x.same(await page.locator('[data-tongues]').count(), 0, 'Chưa có ô tick tiếng khi cờ tắt');
  }],
  ['Tiếng nói được ở đây (cờ noiTieng, database đã có noi_tieng.sql): chủ quán tick trong trang sửa cửa hàng, mở lại còn nguyên, quán hiện ở đúng tiếng đã tick', async (x) => {
    x.s.db.stores.find((r) => r.id === STORE).cover_url = 'assets/photos/macao/dd-mgm-nho.webp'; // quán có ảnh thì bản đồ người Việt mới hiện, trang này theo đúng như vậy
    const page = await x.open(`#/cua-hang/${STORE}/sua`, { user: WHO.quan });
    await page.locator('[data-store] [data-tongues]').waitFor();
    x.same(await page.locator('[data-store] [data-tongues] input').evaluateAll((l) => l.map((i) => `${i.dataset.tongue}:${i.checked}`)), ['vi:false', 'id:false', 'tl:false', 'en:false', 'zh:false'], 'Năm ô, chưa tick ô nào');
    x.same(await page.locator('[data-store] [data-tongues] label').evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().height < 44).length), 0, 'Ô tick đủ lớn để chạm');
    await page.locator('[data-store] [data-tongue=id]').check();
    await page.locator('[data-store] [data-tongue=en]').check();
    await page.locator('[data-store] [type=submit]').click();
    await x.until(() => (x.s.state.tongues[STORE] ?? []).join() === 'id,en', 'Chưa ghi được tiếng của cửa hàng');
    const again = await x.open(`#/cua-hang/${STORE}/sua`, { user: WHO.quan });
    await again.locator('[data-store] [data-tongues]').waitFor();
    x.same(await again.locator('[data-store] [data-tongues] input:checked').evaluateAll((l) => l.map((i) => i.dataset.tongue)), ['id', 'en'], 'Mở lại còn nguyên');
    const name = x.s.db.stores.find((r) => r.id === STORE).name;
    const guest = await x.open('#/noi-tieng-ban?tieng=id');
    const card = guest.locator(`#main [data-list] article[data-why=said]`, { hasText: name });
    await card.waitFor();
    x.ok((await card.locator('.ct-tag').first().textContent()).includes('Bahasa Indonesia'), 'Nhãn ghi rõ ai cho biết và tiếng gì');
    await guest.locator('#main [data-tongue=tl]').click();
    await guest.locator('#main [data-tongue=tl][aria-pressed=true]').waitFor();
    x.same(await guest.locator('#main [data-list] article', { hasText: name }).count(), 0, 'Tiếng chưa tick thì quán không hiện');
    // Bỏ hết tick: quán rời khỏi danh sách.
    await again.locator('[data-store] [data-tongue=id]').uncheck();
    await again.locator('[data-store] [data-tongue=en]').uncheck();
    await again.locator('[data-store] [type=submit]').click();
    await x.until(() => !x.s.state.tongues[STORE], 'Bỏ hết tick mà vẫn còn');
  }],
  ['Tiếng nói được ở đây: nơi bà con mách còn chờ duyệt thì chỉ quản trị viên thấy tiếng đã tick; duyệt rồi mới hiện cho mọi người', async (x) => {
    x.s.db.places.push({ id: id(765), user_id: WHO.lan, name: 'Tiệm Tóc Chị Bảy', kind: 'khac', about: 'Cắt tóc', area: 'peninsula', address: 'Rua 5', latitude: 22.1972, longitude: 113.5432, photo: 'assets/photos/macao/dd-mgm-nho.webp', ask: null, checked_at: null, seen_at: null, status: 'pending', reply: '', created_at: new Date().toISOString() });
    x.s.state.tongues[id(765)] = ['vi', 'tl'];
    const guest = await x.open('#/noi-tieng-ban?tieng=tl');
    await guest.locator('#main [data-list] article[data-why=consul]').waitFor();
    x.same(await guest.locator('#main [data-list] article', { hasText: 'Tiệm Tóc Chị Bảy' }).count(), 0, 'Chờ duyệt thì chưa hiện');
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    const line = boss.locator(`[data-spot="${id(765)}"] [data-said-tongues]`);
    await line.waitFor();
    x.ok((await line.textContent()).includes('Tiếng Việt, Filipino (Tagalog)'), 'Quản trị viên thấy tiếng người mách đã tick');
    x.s.db.places.find((p) => p.id === id(765)).status = 'approved';
    const after = await x.open('#/noi-tieng-ban?tieng=tl');
    await after.locator('#main [data-list] article[data-why=said]', { hasText: 'Tiệm Tóc Chị Bảy' }).waitFor();
    // Người mách: biểu mẫu có ô tick.
    const lan = await x.open('#/de-xuat-dia-diem', { user: WHO.lan });
    await lan.locator('form [data-tongues]').waitFor();
    x.same(await lan.locator('form [data-tongues] input').count(), 5, 'Biểu mẫu mách nơi có năm ô tiếng');
  }],
  ['Tiếng nói được ở đây, database chưa chạy noi_tieng.sql: sửa cửa hàng vẫn lưu được, trang Nơi nói tiếng vẫn chạy bằng dữ liệu sẵn có', async (x) => {
    x.s.state.hasTongues = false;
    x.allow(/404|spoken_|_tongues|PGRST202/);
    const page = await x.open(`#/cua-hang/${STORE}/sua`, { user: WHO.quan });
    await page.locator('[data-store] [name=name]').waitFor();
    await page.locator('[data-store] [name=description]').fill('Mô tả mới sau khi sửa, vẫn lưu được.');
    await page.locator('[data-store] [type=submit]').click();
    await x.until(() => x.s.db.stores.find((r) => r.id === STORE).description.includes('Mô tả mới sau khi sửa'), 'Chưa lưu được cửa hàng khi database thiếu noi_tieng.sql');
    const guest = await x.open('#/noi-tieng-ban?tieng=en');
    await guest.locator('#main [data-ntb] [data-empty]').waitFor();
    x.same(await guest.locator('#main [data-list] article').count(), 0, 'Không có dữ liệu thì không có nơi nào');
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    await boss.locator('#main').waitFor();
    x.same(await boss.locator('[data-said-tongues]').count(), 0, 'Bảng duyệt không có dòng tiếng');
  }],
  ['Hai trang mới ở năm thứ tiếng, máy 360px, chữ Rất to, nền sáng và tối: tiếng mặc định theo giao diện, không trượt ngang, nút đủ lớn', async (x) => {
    for (const [lang, tongue, theme] of [['vi', 'vi', 'light'], ['zh-CN', 'zh', 'dark'], ['en', 'en', 'light'], ['id', 'id', 'dark'], ['tl', 'tl', 'light']]) {
      const page = await x.open('#/cuoi-tuan', { lang, width: 360, store: { textSize: 'rat-to', theme, demo: true, ...offOn(1) } });
      await cards(page).first().waitFor();
      x.same(await wide(page), 0, `Chủ nhật này làm gì trượt ngang, ${lang}`);
      const small = await page.locator('#main [data-ct] :is(button, a.tl-row, a.ct-wx, a.ct-holiday)').evaluateAll((l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 44; }).map((e) => `${e.textContent.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().height)}`));
      x.same(small, [], `Chỗ chạm nhỏ hơn 44px, ${lang}`);
      const tiny = await page.locator('#main [data-ct] *').evaluateAll((l) => [...new Set(l.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.className} ${getComputedStyle(e).fontSize}`))]);
      x.same(tiny, [], `Chữ nhỏ hơn 14px, ${lang}`);
      await x.go(page, '#/noi-tieng-ban');
      await page.locator('#main [data-ntb] [data-tongue][aria-pressed=true]').waitFor();
      x.same(await page.locator('#main [data-tongue][aria-pressed=true]').getAttribute('data-tongue'), tongue, `Tiếng mặc định, ${lang}`);
      x.same(await wide(page), 0, `Nơi nói tiếng của bạn trượt ngang, ${lang}`);
      for (const other of ['vi', 'id', 'tl', 'en', 'zh']) {
        await page.locator(`#main [data-tongue=${other}]`).click();
        await page.locator(`#main [data-tongue=${other}][aria-pressed=true]`).waitFor();
        x.same(await wide(page), 0, `Trượt ngang ở tiếng ${other}, giao diện ${lang}`);
      }
      const tiny2 = await page.locator('#main [data-ntb] *').evaluateAll((l) => [...new Set(l.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.className} ${getComputedStyle(e).fontSize}`))]);
      x.same(tiny2, [], `Chữ nhỏ hơn 14px ở Nơi nói tiếng, ${lang}`);
      await page.context().close();
    }
  }],
  ['Lối vào hai trang mới: có trong Đời sống và Tất cả chức năng, cả trên web chính; thanh dưới sáng mục Đời sống', async (x) => {
    for (const host of [null, LIVE]) {
      const page = await x.open('#/song-o-macao', { host });
      await page.locator('#main .living a[href="#/cuoi-tuan"]').waitFor();
      x.same(await page.locator('#main .living a[href="#/noi-tieng-ban"]').count(), 1, 'Đời sống có Nơi nói tiếng của bạn');
      await x.go(page, '#/danh-muc');
      await page.locator('#main a[href="#/cuoi-tuan"]').waitFor();
      x.same(await page.locator('#main a[href="#/noi-tieng-ban"]').count(), 1, 'Tất cả chức năng có Nơi nói tiếng của bạn');
      await page.locator('#main a[href="#/cuoi-tuan"]').click();
      await page.locator('#main [data-ct] [data-weekday]').first().waitFor();
      x.same(await page.locator('nav [aria-current=page]').first().getAttribute('href'), '#/song-o-macao', 'Thanh dưới sáng Đời sống');
      await page.context().close();
    }
  }],
];
