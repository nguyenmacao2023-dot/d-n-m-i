// Trang quán làm sẵn: "Quán của bạn tuần này" (số 7 ngày, số nhỏ thì không khoe, chỉ chủ xem được, khách đọc bằng tiếng gì, Sen gợi ý theo luật),
// "Nhận quán" (khách không gửi được, gửi rồi chưa gắn gì, chỉ quản trị viên duyệt) và tờ mời quán (chỉ quản trị viên, chỉ nơi chưa có chủ).
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { main, day } from '../thao-tac.mjs';

const PLACE = '00000000-0000-4000-8000-000000000964';
const WEEK = '#/quan-cua-toi/tuan';
const addPlace = (x, more = {}) => x.s.db.places.push({ id: PLACE, user_id: WHO.lan, name: 'Phở Bà Sáu', kind: 'quan-an', about: 'Phở bò', area: 'peninsula', address: 'Rua 1', latitude: 22.1972, longitude: 113.5432, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), ...more });
const stat = (x, n, views, contacts = 0, directions = 0, langs = {}) => x.s.db.store_stats.push({ store_id: STORE, day: day(-n), views, contacts, directions, langs });
const shop = (x) => x.s.db.stores.find((s) => s.id === STORE);
const claims = (x) => x.s.db.place_claims;
const tile = async (page, k) => (await main(page, `[data-num="${k}"]`).innerText()).replace(/\s+/g, ' ').trim();
const count = (page, sel) => page.locator(`#main ${sel}`).count();
const slides = (page) => page.evaluate(() => { scrollTo(40, 0); const moved = scrollX; scrollTo(0, 0); return moved; });
const fails = (x, name, args, me) => { try { x.s.rpc(name, args, me); return null; } catch (e) { return e.code; } };
const busy = (x) => { stat(x, 0, 40, 4, 1, { vi: 20, id: 8, 'zh-CN': 6 }); stat(x, 3, 20, 2, 2, { vi: 3, 'zh-CN': 3 }); stat(x, 8, 30, 6, 5, { en: 30 }); stat(x, 14, 999, 99, 99); };

export default [
  ['báo cáo tuần: chủ quán thấy số 7 ngày, hơn kém 7 ngày trước, ngày cũ hơn không tính', async (x) => {
    busy(x);
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.quan });
    await main(page, `a[href="${WEEK}?quan=${STORE}"]`).click();
    await main(page, '[data-bq-nums]').waitFor();
    x.same(await main(page, '[data-bq-head]').innerText(), x.t('bq.head', { n: 60 }), 'Câu đầu');
    x.same(await tile(page, 'views'), `${x.t('bq.views')} 60 ${x.t('bq.trend.up', { n: 30 })}`, 'Lượt xem');
    x.same(await tile(page, 'contacts'), `${x.t('bq.contacts')} 6 ${x.t('bq.trend.same')}`, 'Bấm gọi');
    x.same(await tile(page, 'directions'), `${x.t('bq.directions')} 3 ${x.t('bq.trend.down', { n: 2 })}`, 'Hỏi đường');
    x.same(await count(page, '[data-bq-small]'), 0, 'Không có thẻ "ít người xem"');
    x.same(await count(page, '.bq-days i'), 7, 'Bảy cột ngày');
    x.same(await main(page, '.bq-hero img').getAttribute('src'), 'assets/brand/sen-chao.svg', 'Mèo Sen thật');
    x.ok(await main(page, '.bq-hero img').evaluate((i) => i.complete && i.naturalWidth > 0), 'Ảnh Sen tải được');
    x.same(await count(page, '[data-bq-sample]'), 0, 'Quán thật không ghi "quán mẫu"');
  }],
  ['báo cáo tuần: tuần trước chưa có số thì ghi rõ, không ghi "hơn tuần trước"', async (x) => {
    stat(x, 1, 12, 0, 0);
    const page = await x.open(WEEK, { user: WHO.quan });
    x.same(await tile(page, 'views'), `${x.t('bq.views')} 12 ${x.t('bq.trend.new')}`, 'Lượt xem');
    x.same(await tile(page, 'contacts'), `${x.t('bq.contacts')} 0 ${x.t('bq.trend.same')}`, 'Bấm gọi');
  }],
  ['báo cáo tuần: dưới 5 lượt xem thì không hiện con số nào, chỉ cách có thêm khách', async (x) => {
    stat(x, 0, 3, 2, 1, { vi: 3 }); stat(x, 2, 1, 0, 0); stat(x, 9, 80, 9, 9);
    const page = await x.open(WEEK, { user: WHO.quan });
    await main(page, '[data-bq-small]').waitFor();
    x.same(await main(page, '[data-bq-head]').innerText(), x.t('bq.small'), 'Câu đầu');
    for (const sel of ['[data-bq-nums]', '[data-bq-langs]', '.bq-days', '.bq-delta']) x.same(await count(page, sel), 0, `Không được có ${sel}`);
    const words = await main(page, '.bq-hero').innerText() + await main(page, '[data-bq-small]').innerText();
    x.ok(!/\d/.test(words.replace(/^\s*\d\.\s/gm, '')), `Còn con số trong lời: ${words}`);
    x.same(await count(page, '[data-bq-small] ol li'), 3, 'Ba cách có thêm khách');
    x.same(await count(page, `[data-bq-small] a[href="#/to-roi/cua-hang/${STORE}"]`), 1, 'Nút làm tờ rơi');
    x.ok(await count(page, '[data-bq-tips] li') >= 1, 'Vẫn có Sen gợi ý');
    // Đúng 5 lượt thì hiện số.
    stat(x, 1, 1);
    await page.reload();
    await main(page, '[data-bq-nums]').waitFor();
    x.ok((await tile(page, 'views')).includes(' 5 '), 'Đủ 5 lượt thì hiện');
  }],
  ['báo cáo tuần: quán chưa có dòng số nào cũng là "ít người xem", không vỡ', async (x) => {
    const page = await x.open(WEEK, { user: WHO.quan });
    await main(page, '[data-bq-small]').waitFor();
    x.same(await count(page, '[data-bq-nums]'), 0, 'Không có ô số');
  }],
  ['báo cáo tuần: người không phải chủ, khách và người chưa có cửa hàng không xem được số của quán', async (x) => {
    busy(x);
    for (const user of [WHO.minh, WHO.lan]) {
      const page = await x.open(`${WEEK}?quan=${STORE}`, { user });
      await page.locator('#main').getByText(x.t('bq.notYours')).waitFor();
      for (const sel of ['[data-bq-nums]', '[data-bq-head]', '[data-bq-langs]', '[data-bq-tips]']) x.same(await count(page, sel), 0, `Người khác không được thấy ${sel}`);
      x.ok(!(await main(page, '.bq').innerText()).includes('Phở Đậm Đà'), 'Không lộ tên quán');
      // Hỏi thẳng database bằng phiên của người đó cũng không ra dòng nào.
      const rows = await page.evaluate(async (id) => { const api = await import('/js/services/supabase.js'); return api.select('store_stats', [['select', 'day,views'], ['store_id', `eq.${id}`]]); }, STORE);
      x.same(rows, [], 'Database không trả số cho người không phải chủ');
      x.same(await count(page, `a[href="${WEEK}?quan=${STORE}"]`), 0, 'Không có đường vào');
    }
    const none = await x.open(WEEK, { user: WHO.minh });
    await none.locator('#main').getByText(x.t('bq.none')).waitFor();
    const guest = await x.open(`${WEEK}?quan=${STORE}`);
    await guest.locator('#main').getByText(x.t('bq.guest')).waitFor();
    x.same(await count(guest, '[data-bq-nums]'), 0, 'Khách không thấy số');
    const seen = await x.open(`#/cua-hang/${STORE}`, { user: WHO.minh });
    await main(seen, 'h1, h2').first().waitFor();
    x.same(await count(seen, `a[href^="${WEEK}"]`), 0, 'Trang cửa hàng không đưa đường vào cho người khác');
  }],
  ['báo cáo tuần: khách đọc bằng tiếng gì, chỉ tính tuần này, cộng đúng 100%', async (x) => {
    busy(x);
    const page = await x.open(WEEK, { user: WHO.quan });
    await main(page, '[data-bq-langs]').waitFor();
    const rows = await page.locator('#main [data-bq-langs] li').evaluateAll((list) => list.map((li) => [li.querySelector('span').textContent, parseInt(li.querySelector('b').textContent, 10)]));
    x.same(rows.map((r) => r[0]), ['vi', 'zh-CN', 'id'].map((id) => x.t(`bq.lang.${id}`)), 'Thứ tự ngôn ngữ (tiếng Anh của tuần trước không tính)');
    x.same(rows.reduce((sum, r) => sum + r[1], 0), 100, 'Tổng phần trăm');
    x.same(rows[0][1], 58, 'Tiếng Việt 23 trên 40');
    x.same(await count(page, '[data-bq-langs] .bq-bar i'), 3, 'Thanh ba màu');
  }],
  ['báo cáo tuần: database chưa có cột ngôn ngữ thì trang vẫn đủ số, chỉ thiếu phần ngôn ngữ', async (x) => {
    x.s.state.hasLangs = false;
    x.allow(/400|store_stats/);
    stat(x, 0, 40, 4, 1); stat(x, 8, 30, 6, 5);
    const page = await x.open(WEEK, { user: WHO.quan });
    await main(page, '[data-bq-nums]').waitFor();
    x.same(await tile(page, 'views'), `${x.t('bq.views')} 40 ${x.t('bq.trend.up', { n: 10 })}`, 'Lượt xem');
    x.same(await count(page, '[data-bq-langs]'), 0, 'Không có phần ngôn ngữ');
    const before = x.s.calls(/store_stats/).length;
    await page.reload();
    await main(page, '[data-bq-nums]').waitFor();
    x.ok(x.s.calls(/store_stats/).length > before, 'Tải lại vẫn đọc được');
  }],
  ['web chính: báo cáo tuần chạy, không hỏi cột ngôn ngữ, không ghi ngôn ngữ của người xem', async (x) => {
    stat(x, 0, 40, 4, 1, { vi: 30 }); stat(x, 8, 30, 6, 5);
    const page = await x.open(WEEK, { user: WHO.quan, host: LIVE });
    await main(page, '[data-bq-nums]').waitFor();
    x.ok((await tile(page, 'views')).includes(' 40 '), 'Số tuần này');
    x.same(await count(page, '[data-bq-langs]'), 0, 'Chưa có phần ngôn ngữ trên web chính');
    const asked = x.s.calls(/GET .*store_stats/);
    x.ok(asked.length > 0 && asked.every((c) => !JSON.stringify(c).includes('langs')), 'Không hỏi cột langs');
    const seen = await x.open(`#/cua-hang/${STORE}`, { user: WHO.lan, host: LIVE });
    await x.until(() => x.s.calls(/rpc\/log_store_hit/).length > 0, 'Lượt xem vẫn được đếm');
    await seen.waitForTimeout(300);
    x.same(x.s.calls(/rpc\/log_store_lang/).length, 0, 'Không gọi log_store_lang');
  }],
  ['ngôn ngữ của người xem: ghi theo tiếng đang chọn, mỗi người một lần mỗi ngày, chủ quán tự xem không tính', async (x) => {
    for (const [user, lang] of [[WHO.lan, 'id'], [WHO.minh, 'zh-CN'], [WHO.lan, 'id'], [WHO.quan, 'vi'], [null, 'tl']]) {
      const page = await x.open(`#/cua-hang/${STORE}`, { user, lang });
      await x.until(() => x.s.calls(/rpc\/log_store_lang/).length > 0 || user === WHO.quan, 'Chưa ghi ngôn ngữ');
      await page.waitForTimeout(250);
    }
    const row = x.s.db.store_stats.find((r) => r.store_id === STORE && r.day === day(0));
    x.same(row.langs, { id: 1, 'zh-CN': 1, tl: 1 }, 'Số gộp theo ngôn ngữ');
    x.same(Object.keys(row).sort(), ['contacts', 'day', 'directions', 'langs', 'store_id', 'views'], 'Không cột nào ghi ai đã xem');
    x.same(x.s.rpc('log_store_lang', { p_store: STORE, p_lang: 'xx' }, WHO.hoa), null, 'Ngôn ngữ lạ bị bỏ qua');
    x.same(row.langs, { id: 1, 'zh-CN': 1, tl: 1 }, 'Không thêm ngôn ngữ lạ');
  }],
  ['Sen gợi ý: soạn sẵn theo luật, tối đa hai việc, thiếu gì nhắc nấy, bấm tới đúng chỗ sửa', async (x) => {
    busy(x);
    const tips = async (page) => { await main(page, '[data-bq-tips]').waitFor(); return page.locator('#main [data-bq-tips] li').evaluateAll((list) => list.map((li) => [li.dataset.tip, li.querySelector('a').getAttribute('href')])); };
    const page = await x.open(WEEK, { user: WHO.quan });
    x.same(await tips(page), [['photo', `#/cua-hang/${STORE}/sua?muc=anh-bia`], ['boost', `#/cua-hang/${STORE}`]], 'Quán đã xác minh, có giờ, chưa có ảnh');
    Object.assign(shop(x), { opening_hours: {}, is_verified: false });
    await page.reload();
    x.same((await tips(page)).map((r) => r[0]), ['hours', 'photo'], 'Chưa ghi giờ mở cửa đứng trước');
    x.ok((await main(page, '[data-tip="hours"]').innerText()).includes(x.t('bq.tip.hours.title')), 'Chữ soạn sẵn');
    Object.assign(shop(x), { opening_hours: Array(7).fill([['06:00', '22:00']]), cover_url: 'https://anh.example/bia.jpg' });
    x.allow(/anh\.example|ERR_/);
    await page.reload();
    x.same((await tips(page))[0], ['verify', `#/cua-hang/${STORE}`], 'Chưa xác minh');
    x.same(x.s.calls(/viet-giup|\/api\/sen|functions\/v1/i).length, 0, 'Không gọi AI');
  }],
  ['báo cáo tuần: nhiều cửa hàng thì chọn được, mỗi quán số riêng; quán đã ẩn không hiện số', async (x) => {
    const other = x.s.addStore({ owner_id: WHO.quan, name: 'Bún Bò Cô Tư' });
    busy(x); x.s.db.store_stats.push({ store_id: other, day: day(0), views: 9, contacts: 1, directions: 0, langs: {} });
    const page = await x.open(`${WEEK}?quan=${other}`, { user: WHO.quan });
    await main(page, '[data-bq-nums]').waitFor();
    x.ok((await tile(page, 'views')).includes(' 9 '), 'Số của quán thứ hai');
    x.same(await count(page, '.bq-pick a'), 2, 'Hai quán để chọn');
    await main(page, `.bq-pick a[href*="${STORE}"]`).click();
    await x.until(async () => (await tile(page, 'views')).includes(' 60 '), 'Đổi sang quán thứ nhất');
    x.s.db.stores.find((s) => s.id === other).is_hidden = true;
    await x.go(page, `${WEEK}?quan=${other}`);
    await page.reload();
    await main(page, '.bq').waitFor();
    x.same(await count(page, '[data-bq-nums]'), 0, 'Quán đã ẩn');
  }],
  ['nhận quán: khách thấy nút nhưng không gửi được; phải đăng nhập', async (x) => {
    addPlace(x);
    x.allow(/401|claim_place/);
    const page = await x.open(`#/ban-do/${PLACE}`);
    await main(page, '[data-claim-ask]').waitFor();
    x.same(await count(page, 'a[href^="#/to-roi/moi-quan/"]'), 0, 'Khách không thấy tờ mời quán');
    await main(page, `[data-claim-ask] a[href="#/nhan-quan/${PLACE}"]`).click();
    await main(page, '[data-claim-guest]').waitFor();
    x.same(await count(page, 'form[data-claim]'), 0, 'Khách không có biểu mẫu');
    x.same(fails(x, 'claim_place', { p_place: PLACE, p_phone: '+85366000001' }, null), '42501', 'Database từ chối khách');
    const direct = await page.evaluate(async (id) => { const api = await import('/js/services/supabase.js'); return api.rpc('claim_place', { p_place: id, p_phone: '+85366000001' }).then(() => null, (e) => e.code ?? String(e)); }, PLACE);
    x.ok(direct, 'Gọi thẳng không qua giao diện cũng bị từ chối');
    x.same(claims(x).length, 0, 'Không có yêu cầu nào');
  }],
  ['nhận quán: thành viên gửi số của quán, yêu cầu vào hàng chờ, chưa gắn gì; rút lại được', async (x) => {
    addPlace(x);
    const page = await x.open(`#/nhan-quan/${PLACE}`, { user: WHO.minh });
    const form = main(page, 'form[data-claim]');
    await form.waitFor();
    x.same(await count(page, 'select[name=store]'), 0, 'Chưa có cửa hàng thì không có ô chọn');
    await form.locator('[name=phone]').fill('123');
    await form.locator('button.btn-primary').click();
    await form.locator('.error').filter({ hasText: x.t('claim.err.phone') }).waitFor();
    x.same(x.s.calls(/rpc\/claim_place/).length, 0, 'Số sai không gửi đi');
    await form.locator('[name=phone]').fill('+853 6600-0001');
    await form.locator('[name=note]').fill('  Gọi sau 14 giờ  ');
    await form.locator('button.btn-primary').click();
    await main(page, '[data-claim-wait]').waitFor();
    x.same(claims(x).map((c) => [c.place_id, c.user_id, c.phone, c.note, c.status, c.store_id]), [[PLACE, WHO.minh, '+85366000001', 'Gọi sau 14 giờ', 'pending', null]], 'Yêu cầu đã lưu');
    x.same(x.s.rpc('claim_state', { p_place: PLACE }, null).claimed, false, 'Chưa duyệt thì nơi này chưa có chủ');
    x.same(x.s.accounts.get(WHO.minh).role, 'user', 'Chưa duyệt thì chưa đổi vai trò');
    x.same(x.s.db.places.find((p) => p.id === PLACE).owner_id ?? null, null, 'Không tự ghi chủ');
    x.same(fails(x, 'claim_place', { p_place: PLACE, p_phone: '+85366000001' }, WHO.minh), '23505', 'Không gửi hai lần');
    const place = await x.open(`#/ban-do/${PLACE}`, { user: WHO.minh });
    await place.locator('#main [data-claim-ask]').getByText(x.t('claim.askWaiting')).waitFor();
    const other = await x.open(`#/ban-do/${PLACE}`, { user: WHO.lan });
    await other.locator('#main [data-claim-ask]').getByText(x.t('claim.ask')).waitFor();
    await main(page, '[data-claim-drop]').click();
    await main(page, 'form[data-claim]').waitFor();
    x.same(claims(x).length, 0, 'Đã rút');
  }],
  ['nhận quán: chỉ quản trị viên thấy và duyệt; duyệt xong nơi đó gắn với cửa hàng của người gửi', async (x) => {
    addPlace(x);
    x.allow(/403|review_claim/);
    const page = await x.open(`#/nhan-quan/${PLACE}`, { user: WHO.quan });
    const form = main(page, 'form[data-claim]');
    await form.waitFor();
    x.same(await form.locator('select[name=store] option').evaluateAll((list) => list.map((o) => o.value)), [STORE], 'Chọn cửa hàng của mình');
    await form.locator('[name=phone]').fill('+853 6333 1111');
    await form.locator('button.btn-primary').click();
    await main(page, '[data-claim-wait]').waitFor();
    const id = claims(x)[0].id;
    for (const user of [WHO.quan, WHO.minh]) {
      x.same(fails(x, 'admin_claims', {}, user), '42501', 'Người thường không đọc được hàng chờ');
      x.same(fails(x, 'review_claim', { p_id: id, p_approve: true }, user), '42501', 'Người thường không tự duyệt được');
    }
    const own = await page.evaluate(async (claim) => { const api = await import('/js/services/supabase.js'); return api.rpc('review_claim', { p_id: claim, p_approve: true }).then(() => null, (e) => e.code ?? String(e)); }, id);
    x.ok(own, 'Chủ quán gọi thẳng review_claim bị từ chối');
    x.same(claims(x)[0].status, 'pending', 'Vẫn đang chờ');
    const boss = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    const card = main(boss, `[data-claim="${id}"]`);
    await card.waitFor();
    const words = await card.innerText();
    for (const part of ['Phở Bà Sáu', '+85363331111', 'Phở Đậm Đà']) x.ok(words.includes(part), `Thẻ duyệt thiếu "${part}"`);
    await card.locator('[data-claim-ok]').click();
    await x.until(() => claims(x)[0].status === 'approved', 'Chưa duyệt');
    x.same(claims(x)[0].store_id, STORE, 'Gắn với cửa hàng đã chọn');
    await x.until(async () => await count(boss, `[data-claim="${id}"]`) === 0, 'Thẻ đã duyệt phải biến mất');
    const place = await x.open(`#/ban-do/${PLACE}`);
    await main(place, '[data-claimed]').waitFor();
    x.same(await count(place, `[data-claimed] a[href="#/cua-hang/${STORE}"]`), 1, 'Dẫn sang cửa hàng của chủ');
    x.same(await count(place, '[data-claim-ask]'), 0, 'Không mời nhận nữa');
    const late = await x.open(`#/nhan-quan/${PLACE}`, { user: WHO.minh });
    await main(late, '[data-claim-taken]').waitFor();
    x.same(await count(late, 'form[data-claim]'), 0, 'Nơi đã có chủ không nhận được nữa');
    x.same(fails(x, 'claim_place', { p_place: PLACE, p_phone: '+85366000001' }, WHO.minh), 'CB031', 'Database cũng từ chối');
  }],
  ['nhận quán: người chưa có cửa hàng được duyệt thì lên thương gia; người cùng nhận bị từ chối; từ chối có lý do thì người gửi thấy', async (x) => {
    addPlace(x);
    x.s.rpc('claim_place', { p_place: PLACE, p_phone: '+85366000001', p_note: 'Tôi là chủ' }, WHO.minh);
    x.s.rpc('claim_place', { p_place: PLACE, p_phone: '+85366000002' }, WHO.lan);
    const boss = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    await main(boss, '[data-claims]').waitFor();
    x.same(await count(boss, '[data-claim]'), 2, 'Hai yêu cầu');
    x.ok((await main(boss, '[data-claims]').innerText()).includes(x.t('claim.admin.same', { n: 2 })), 'Báo có hai người cùng nhận');
    const lan = claims(x).find((c) => c.user_id === WHO.lan);
    const card = main(boss, `[data-claim="${lan.id}"]`);
    await card.locator('[name=reply]').fill('Gọi số quán không ai nghe máy');
    await card.locator('[data-claim-no]').click();
    await x.until(() => lan.status === 'rejected', 'Chưa từ chối');
    x.same(lan.reply, 'Gọi số quán không ai nghe máy', 'Lý do');
    x.same(x.s.accounts.get(WHO.lan).role, 'user', 'Bị từ chối thì không đổi vai trò');
    const back = await x.open(`#/nhan-quan/${PLACE}`, { user: WHO.lan });
    await back.locator('#main [data-claim-no]').getByText('Gọi số quán không ai nghe máy').waitFor();
    x.same(await count(back, 'form[data-claim]'), 1, 'Gửi lại được');
    const minh = claims(x).find((c) => c.user_id === WHO.minh);
    await main(boss, `[data-claim="${minh.id}"] [data-claim-ok]`).click();
    await x.until(() => minh.status === 'approved', 'Chưa duyệt');
    x.same(x.s.accounts.get(WHO.minh).role, 'merchant', 'Được duyệt thì mở được cửa hàng');
    x.same(minh.store_id, null, 'Chưa có cửa hàng thì chưa gắn');
    const shopId = x.s.addStore({ owner_id: WHO.minh, name: 'Phở Bà Sáu' });
    x.same(x.s.rpc('claim_state', { p_place: PLACE }, null), { claimed: true, store_id: shopId, mine: null }, 'Mở cửa hàng xong thì nơi đó tự gắn');
  }],
  ['nhận quán: công viên, cửa hàng đã có chủ và nơi không có thật thì không có nút, không có biểu mẫu', async (x) => {
    addPlace(x, { kind: 'cong-vien', name: 'Công viên Hoa Sen' });
    const park = await x.open(`#/ban-do/${PLACE}`, { user: WHO.minh });
    await park.locator('#main').getByText('Công viên Hoa Sen').first().waitFor();
    x.same(await count(park, '[data-claim-ask]'), 0, 'Công viên');
    const store = await x.open(`#/ban-do/${STORE}`, { user: WHO.minh });
    await store.locator('#main').getByText('Phở Đậm Đà').first().waitFor();
    x.same(await count(store, '[data-claim-ask]'), 0, 'Cửa hàng đã có chủ');
    const none = await x.open('#/nhan-quan/00000000-0000-4000-8000-00000000dead', { user: WHO.minh });
    await none.locator('#main').getByText(x.t('place.none')).waitFor();
    x.same(await count(none, 'form[data-claim]'), 0, 'Nơi không có thật');
    x.same(fails(x, 'claim_place', { p_place: '00000000-0000-4000-8000-00000000dead', p_phone: '+85366000001' }, WHO.minh), 'P0002', 'Database từ chối');
  }],
  ['nhận quán: database chưa chạy nhan_quan.sql thì trang bản đồ vẫn mở, không có nút, không vỡ', async (x) => {
    x.s.state.hasClaims = false;
    x.allow(/404|claim_state|PGRST202/);
    addPlace(x);
    const page = await x.open(`#/ban-do/${PLACE}`, { user: WHO.minh });
    await page.locator('#main').getByText('Phở Bà Sáu').first().waitFor();
    x.same(await count(page, '[data-claim-ask]'), 0, 'Không có nút nhận quán');
    await x.go(page, `#/nhan-quan/${PLACE}`);
    await page.locator('#main').getByText(x.t('claim.err.off')).first().waitFor();
    x.same(await count(page, 'form[data-claim]'), 0, 'Không có biểu mẫu');
  }],
  ['web chính: nhận quán và tờ mời quán còn tắt, không có nút, đường dẫn không mở', async (x) => {
    addPlace(x);
    const page = await x.open(`#/ban-do/${PLACE}`, { user: WHO.sep, host: LIVE });
    await page.locator('#main').getByText('Phở Bà Sáu').first().waitFor();
    x.same(await count(page, '[data-claim-ask]'), 0, 'Không có nút nhận quán');
    x.same(await count(page, 'a[href^="#/to-roi/moi-quan/"]'), 0, 'Không có tờ mời quán');
    x.same(x.s.calls(/rpc\/claim_state/).length, 0, 'Không gọi hàm chưa có');
    await x.go(page, `#/nhan-quan/${PLACE}`);
    x.same(await count(page, 'form[data-claim]'), 0, 'Đường dẫn nhận quán không mở');
    await x.go(page, `#/to-roi/moi-quan/${PLACE}`);
    x.same(await count(page, '.to-moi'), 0, 'Tờ mời quán không mở');
    const boss = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep, host: LIVE });
    await main(boss, '.feed-tabs, nav').first().waitFor();
    x.same(x.s.calls(/rpc\/admin_claims/).length, 0, 'Trang quản trị không gọi admin_claims');
  }],
  ['tờ mời quán: chỉ quản trị viên mở được, chỉ nơi chưa có chủ; tiếng Việt và Trung giản thể; mã QR dẫn tới trang của quán', async (x) => {
    addPlace(x);
    const boss = await x.open(`#/ban-do/${PLACE}`, { user: WHO.sep, lang: 'en' });
    await main(boss, `[data-claim-ask] a[href="#/to-roi/moi-quan/${PLACE}"]`).click();
    await main(boss, '.to-moi').waitFor();
    const words = await main(boss, '.to-moi').innerText();
    for (const part of ['Phở Bà Sáu', 'Quán của anh chị đã có trang trên', 'Đây là quán của tôi', '贵店已登上澳门越南人社区网站', '这是我的店']) x.ok(words.includes(part), `Tờ mời thiếu "${part}"`);
    x.ok(!/\+?853|Rua 1/.test(words), 'Tờ mời không có số điện thoại hay địa chỉ');
    const site = await boss.evaluate(() => location.origin);
    const ok = await boss.evaluate(async (text) => { const { qrPath } = await import('/js/core/qr.js'); return document.querySelector('#main .to-moi svg path').getAttribute('d') === qrPath(text).d; }, `${site}/#/ban-do/${PLACE}`);
    x.ok(ok, 'Mã QR dẫn tới trang của quán');
    x.same(await count(boss, '[data-print]'), 1, 'Nút in');
    for (const user of [WHO.minh, WHO.quan, null]) {
      const page = await x.open(`#/to-roi/moi-quan/${PLACE}`, { user });
      await page.locator('#main').getByText(x.t('invq.only')).waitFor();
      x.same(await count(page, '.to-moi'), 0, 'Người thường không mở được tờ mời');
      const place = await x.open(`#/ban-do/${PLACE}`, { user });
      await main(place, '[data-claim-ask]').waitFor();
      x.same(await count(place, 'a[href^="#/to-roi/moi-quan/"]'), 0, 'Người thường không thấy liên kết');
    }
    x.s.rpc('claim_place', { p_place: PLACE, p_phone: '+85363331111' }, WHO.quan);
    x.s.rpc('review_claim', { p_id: claims(x)[0].id, p_approve: true }, WHO.sep);
    await boss.reload();
    await boss.locator('#main').getByText(x.t('invq.taken', {}, 'en')).waitFor();
    x.same(await count(boss, '.to-moi'), 0, 'Nơi đã có chủ không in tờ mời');
  }],
  ['tờ mời quán: in ra chỉ có tờ mời, vừa một trang A5', async (x) => {
    addPlace(x, { name: 'Nhà hàng Hải Sản Tươi Sống Hương Vị Quê Nhà Chi Nhánh Hai' });
    const page = await x.open(`#/to-roi/moi-quan/${PLACE}`, { user: WHO.sep });
    await main(page, '.to-moi').waitFor();
    await page.emulateMedia({ media: 'print' });
    const seen = await page.evaluate(() => ({ bar: getComputedStyle(document.querySelector('#main .topbar')).display, button: getComputedStyle(document.querySelector('[data-print]')).display, nav: [...document.querySelectorAll('.bottom-nav, .tabbar, #sen-nut')].every((e) => getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden'), card: document.querySelector('.to-moi').getBoundingClientRect().height > 100 }));
    x.same(seen, { bar: 'none', button: 'none', nav: true, card: true }, 'Bản in');
    await page.emulateMedia({ media: 'screen' });
    const fits = await page.evaluate(() => { const box = document.querySelector('.to-moi'); const name = box.querySelector('.to-moi-ten'); return name.scrollWidth <= name.clientWidth + 1 && box.scrollWidth <= box.clientWidth + 1; });
    x.ok(fits, 'Tên dài không tràn khỏi tờ mời');
  }],
  ['trang quán ở 360px, nền sáng và tối, cỡ chữ Rất to: không tràn ngang, chữ ≥14px, nút ≥44px', async (x) => {
    busy(x); addPlace(x);
    x.s.rpc('claim_place', { p_place: PLACE, p_phone: '+85366000002', p_note: 'Gọi buổi chiều giúp tôi nhé, buổi sáng quán đông khách lắm không nghe máy được' }, WHO.lan);
    const check = async (page, what) => {
      x.same(await slides(page), 0, `${what}: trang trượt ngang`);
      const bad = await page.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll('#main .bq *, #main .cl *, #main .cl-ask *, #main .claim-card *, #main .to-moi ~ * , #main [data-claims] *')) {
          const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!own || !e.getClientRects().length) continue;
          if (parseFloat(getComputedStyle(e).fontSize) < 14) out.push(`chữ nhỏ: ${e.tagName}.${e.className} ${getComputedStyle(e).fontSize}`);
        }
        for (const e of document.querySelectorAll('#main .bq a, #main .bq button, #main .cl a.btn, #main .cl button, #main .cl input, #main .cl select, #main .cl-ask a, #main .claim-card button, #main .claim-card input')) {
          const r = e.getBoundingClientRect();
          if (r.height > 0 && r.height < 44) out.push(`vùng chạm thấp: ${e.tagName}.${e.className} ${Math.round(r.height)}px`);
        }
        return out;
      });
      x.same(bad, [], what);
    };
    for (const theme of ['light', 'dark']) {
      for (const textSize of ['thuong', 'rat-to']) {
        const store = { theme, textSize };
        const week = await x.open(WEEK, { user: WHO.quan, width: 360, store });
        await main(week, '[data-bq-nums]').waitFor();
        await check(week, `báo cáo ${theme} ${textSize}`);
        const [ink, paper] = await main(week, '[data-bq-head]').evaluate((e) => [getComputedStyle(e).color, getComputedStyle(document.body).backgroundColor]);
        x.ok(ink !== paper, `${theme}: chữ trùng màu nền`);
        const claim = await x.open(`#/nhan-quan/${PLACE}`, { user: WHO.quan, width: 360, store });
        await main(claim, 'form[data-claim]').waitFor();
        await check(claim, `nhận quán ${theme} ${textSize}`);
        const place = await x.open(`#/ban-do/${PLACE}`, { user: WHO.sep, width: 360, store });
        await main(place, '[data-claim-ask]').waitFor();
        await check(place, `trang nơi ${theme} ${textSize}`);
        const boss = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep, width: 360, store });
        await main(boss, '[data-claims]').waitFor();
        await check(boss, `quản trị ${theme} ${textSize}`);
        const sheet = await x.open(`#/to-roi/moi-quan/${PLACE}`, { user: WHO.sep, width: 360, store });
        await main(sheet, '.to-moi').waitFor();
        x.same(await slides(sheet), 0, `tờ mời ${theme} ${textSize}: trang trượt ngang`);
      }
    }
    x.s.db.store_stats.length = 0;
    const small = await x.open(WEEK, { user: WHO.quan, width: 360, store: { textSize: 'rat-to' } });
    await main(small, '[data-bq-small]').waitFor();
    await check(small, 'báo cáo số nhỏ');
  }],
  ['xem thử: quán mẫu có số ví dụ và ghi rõ là mẫu; quán tự mở trên máy thì "ít người xem"; nhận quán chỉ lưu trên máy', async (x) => {
    const demo = { demo: true, session: 'demo-user' };
    const page = await x.open(WEEK, { store: demo });
    await main(page, '[data-bq-sample]').waitFor();
    x.same(await main(page, '[data-bq-head]').innerText(), x.t('bq.head', { n: 132 }), 'Số mẫu');
    x.same(await page.locator('#main [data-bq-langs] li b').allInnerTexts(), ['58%', '24%', '18%'], 'Ngôn ngữ mẫu');
    x.same(await count(page, '[data-bq-tips] a'), 0, 'Quán mẫu không có nút sửa');
    const mine = await x.open(WEEK, { store: { ...demo, 'stores:demo-user': [{ id: 'local-1', ownerId: 'demo-user', verificationStatus: 'none', followerCount: 0, name: 'Bún Chả Cô Lan', storeType: 'Quán ăn', description: '', area: 'peninsula', areaOnly: false, address: 'Rua 1', latitude: null, longitude: null, openingHours: null, contacts: { phone: '+853 6000 0000' }, logo: null, cover: null }] } });
    await main(mine, '[data-bq-small]').waitFor();
    x.same(await count(mine, '[data-bq-nums]'), 0, 'Quán tự mở trên máy chưa có số');
    x.same(await count(mine, '[data-bq-sample]'), 0, 'Quán của mình không ghi "quán mẫu"');
    x.same(await mine.locator('#main [data-bq-tips] li').evaluateAll((list) => list.map((li) => li.dataset.tip)), ['hours', 'photo'], 'Gợi ý cho quán trên máy');
    const guest = await x.open(WEEK, { store: { demo: true } });
    await guest.locator('#main').getByText(x.t('bq.guest')).waitFor();
    const claim = await x.open('#/ban-do/mau-quan-an-1', { store: demo });
    await main(claim, '[data-claim-ask] a[href="#/nhan-quan/mau-quan-an-1"]').click();
    const form = main(claim, 'form[data-claim]');
    await form.locator('[name=phone]').fill('+853 6600 0001');
    await form.locator('button.btn-primary').click();
    await main(claim, '[data-claim-wait]').waitFor();
    x.ok((await main(claim, '[data-claim-wait]').innerText()).includes(x.t('claim.waitingDemo')), 'Ghi rõ chỉ lưu trên máy');
    x.same(x.s.calls(/rpc\/claim_/).length, 0, 'Xem thử không gọi database');
    x.same(claims(x).length, 0, 'Không có yêu cầu thật');
  }],
];
