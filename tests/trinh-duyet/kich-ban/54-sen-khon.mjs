// Sen khôn hơn: không đáp lạc, tra tài liệu trong ứng dụng gửi kèm cho AI, và nút "Sen nói sai rồi".
import { WHO, id } from '../may-chu-gia.mjs';

const PRESS = '00000000-0000-4000-8000-0000000000c1';
const talk = async (x, options = {}) => {
  const page = await x.open('#/', { user: WHO.minh, ...options });
  await page.click('.sen-pet');
  await page.click('.sen-menu [data-sen=talk]');
  await page.locator('.sen-form').waitFor();
  return page;
};
/** Gõ một câu, đợi câu trả lời mới, trả { text, links, names }. */
const ask = async (page, q) => {
  const n = await page.locator('.sen-bot [data-said]').count();
  await page.fill('.sen-form [name=q]', q);
  await page.click('.sen-form button');
  await page.waitForFunction((k) => document.querySelectorAll('.sen-bot [data-said]').length > k, n);
  const bot = page.locator('.sen-bot').last();
  const go = bot.locator('a.sen-go');
  return { bot, text: await bot.locator('[data-said]').innerText(), links: await go.evaluateAll((a) => a.map((e) => e.getAttribute('href'))), names: await go.allInnerTexts() };
};

export default [
  ['câu từng đáp lạc: giờ ra đúng thứ được hỏi, ngay trên máy', async (x) => {
    x.s.addUser({ id: PRESS, username: 'phong-vien', name: 'Mèo Phóng viên' });
    x.s.addPost({ id: id(850), author_id: PRESS, topic: 'experience', content: 'Chợ đêm mở lại rồi\n\nMèo ghé xem thử, đông vui lắm.', created_at: new Date(Date.now() - 60000).toISOString() });
    const page = await talk(x);
    const pho = await ask(page, 'quán phở ở đâu ngon');
    x.ok(/pho|phở|bánh mì|việt/i.test(pho.names[0]) && !pho.text.includes("Lord Stow"), `Quán phở: ${pho.text}`);
    // Bản đồ chưa có chỗ nào loại đó: nói thật và mở bản đồ, không im, không để AI đoán.
    const phone = await ask(page, 'sửa điện thoại ở đâu');
    x.same([phone.text, phone.links], [x.t('sen.data.nonePlaces'), ['#/ban-do']], 'Chưa có tiệm nào thì nói thật');
    x.ok((await ask(page, 'quán phở ở coloane')).links.includes('#/danh-muc/am-thuc'), 'Không có quán Việt ở khu đó thì đưa món bà con đang đăng');
    const ride = await ask(page, 'đi từ cam lùng tới venetian bằng xe gì');
    x.ok(/^1\. Đón xe \w+ ở trạm .*\(mã \w+\)/m.test(ride.text) && ride.links[0].startsWith('#/xe-buyt/tuyen/') && ride.text.includes('The Venetian Macao'), `Đường đi: ${ride.text}`);
    const taipa = await ask(page, 'bus nào đi từ cửa khẩu ra taipa');
    x.ok(taipa.links[0].startsWith('#/xe-buyt/tuyen/'), `Ra Taipa: ${taipa.text}`);
    const airport = await ask(page, 'sân bay đi xe gì');
    x.ok(airport.text.includes('Sân bay Quốc tế Macao') && /\b26\b|\bAP1\b|\bMT1\b/.test(airport.text), `Sân bay: ${airport.text}`);
    const last = await ask(page, 'tuyến 26a mấy giờ hết xe');
    x.ok(/\d{1,2}:\d{2}/.test(last.text) && last.links.includes('#/xe-buyt/tuyen/26A'), `Giờ xe: ${last.text}`);
    const days = await ask(page, 'mấy ngày tới có mưa không');
    x.ok((days.text.match(/17°C/g) ?? []).length >= 3, `Mấy ngày tới: ${days.text}`);
    const storm = await ask(page, 'bão số mấy rồi');
    x.ok(storm.text.includes(x.t('sen.data.noStorm')), `Bão: ${storm.text}`);
    const fun = await ask(page, 'hôm nay macau có gì vui');
    x.ok(fun.links.includes('#/su-kien/su-kien-thu'), `Sự kiện: ${fun.text}`);
    const news = await ask(page, 'báo mèo hôm nay có gì');
    x.ok(news.links.includes(`#/bai/${id(850)}`) && news.text.includes('Chợ đêm mở lại rồi'), `Báo Mèo: ${news.text}`);
    const tet = await ask(page, 'tết năm nay ngày nào');
    x.ok(tet.links.includes('#/lich') && /còn|hôm nay/i.test(tet.text) && !tet.text.includes('Sắp tới có'), `Tết: ${tet.text}`);
    const labour = await ask(page, 'cục lao động ở đâu');
    x.ok(labour.text.includes('Avenida do Dr. Francisco Vieira Machado') && !/\p{Script=Han}/u.test(await labour.bot.locator('[data-said]').getAttribute('data-say')), `Địa chỉ đọc được: ${labour.text}`);
    const kiang = await ask(page, 'bệnh viện kiến giang ở đâu');
    x.ok(kiang.text.includes('Bệnh viện Kiang Wu') && kiang.text.includes(x.t('area.peninsula')) && kiang.links.includes('tel:28371333'), `Chưa có địa chỉ thì nói khu: ${kiang.text}`);
    const market = await ask(page, 'siêu thị nào rẻ');
    x.ok(market.text.startsWith(x.t('sen.data.noSupermarket')), `Không có danh sách siêu thị thì nói thật: ${market.text}`);
    const home = await ask(page, 'việt nam mấy giờ');
    x.ok(/\d{2}:\d{2}/.test(home.text), `Giờ Việt Nam: ${home.text}`);
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
  ['câu có chuyện khác lẫn vào: hỏi AI, không đáp bừa; AI nghỉ thì vẫn có gì đó để xem', async (x) => {
    x.allow(/503/);
    x.s.state.sen = { reply: 'Sen chỉ có thời tiết Macao thôi nha.', topic: '' };
    const page = await talk(x);
    for (const q of ['thời tiết hà nội hôm nay', 'đi hồng kông bằng gì', 'có việc phục vụ nhà hàng lương cao bao ăn ở không cần kinh nghiệm không']) {
      x.s.state.senAsked = undefined;
      const a = await ask(page, q);
      x.same(x.s.state.senAsked?.messages.at(-1).content, q, 'Phải hỏi AI');
      x.same(a.text, 'Sen chỉ có thời tiết Macao thôi nha.', q);
    }
    x.s.state.sen = undefined;
    const job = await ask(page, 'có việc phục vụ nhà hàng lương cao bao ăn ở không cần kinh nghiệm không');
    x.ok(job.links.includes('#/danh-muc/viec-lam'), `AI nghỉ: ${job.text}`);
  }],
  ['AI nhờ tìm việc theo nghề: có thì hiện đúng nghề, không có thì nói thật', async (x) => {
    x.s.state.sen = { reply: 'Để Sen coi nha.', topic: '', look: 'việc làm phụ bếp' };
    const page = await talk(x);
    const cook = await ask(page, 'mình rành bếp núc, giới thiệu giúp chỗ nào nhận người');
    x.ok(cook.text.toLowerCase().includes('phụ bếp') && cook.links.some((h) => h.startsWith('#/tin/')), cook.text);
    x.s.state.sen = { reply: 'Để Sen coi nha.', topic: '', look: 'việc làm lái máy bay' };
    const pilot = await ask(page, 'mình biết lái máy bay, giới thiệu giúp chỗ nào nhận người');
    x.ok(pilot.text.includes('lái máy bay'), pilot.text);
  }],
  ['hỏi luật: gửi kèm bài trong ứng dụng, câu trả lời có nút mở bài gốc; AI nghỉ thì đưa luôn bài', async (x) => {
    x.allow(/503/);
    x.s.state.sen = { reply: 'Ở quá hạn thì bị phạt theo từng ngày nha.', topic: '', use: [1] };
    const page = await talk(x);
    await page.evaluate(async () => (await import('./js/core/mine.js')).writePapers([{ id: 'a', kind: 'ho-chieu', date: '2030-05-06', name: 'BIMAT' }]));
    await ask(page, 'giấy tờ của tôi còn bao lâu');
    const a = await ask(page, 'lỡ ở quá hạn visa thì bị phạt nhiêu');
    const { docs, now } = x.s.state.senAsked;
    x.ok(docs.startsWith('[1] Ở quá hạn bị phạt bao nhiêu?') && docs.length <= 4000, `Tài liệu gửi kèm: ${docs?.slice(0, 200)}`);
    x.ok(/Bây giờ \d{2}:\d{2}/.test(now), `Phải cho AI biết mấy giờ: ${now}`);
    x.ok(!JSON.stringify(x.s.state.senAsked).includes('BIMAT'), 'Giấy tờ riêng bị gửi lên máy chủ');
    x.same([a.links, a.names], [['#/phap-luat/qua-han-luu-tru'], ['Ở quá hạn bị phạt bao nhiêu?']], 'Nút mở bài gốc');
    x.s.state.sen = { reply: 'Sen chưa có thông tin chắc nha.', topic: '', look: 'chuyện gì đó lạ', use: [1] };
    const odd = await ask(page, 'quá hạn visa mà chủ không hay thì sao');
    x.ok(!odd.text.includes(x.t('sen.data.lookFail')) && odd.links.length === 1, `Đã có bài gốc thì không báo tra hỏng: ${odd.text}`);
    await ask(page, 'vậy có bị cấm vào lại không');
    x.ok(x.s.state.senAsked.docs.includes('Ở quá hạn bị phạt bao nhiêu?'), 'Câu hỏi nối phải còn bài đang nói');
    await ask(page, 'chỉ mình cách kho cá đi');
    x.same(x.s.state.senAsked.docs, undefined, 'Chuyện nấu ăn không kèm tài liệu');
    x.s.state.sen = undefined;
    const off = await ask(page, 'chủ quỵt lương thì làm sao');
    x.ok(off.links.includes('#/co-quan?viec=khieu-nai-lao-dong'), `AI nghỉ vẫn phải đưa bài: ${off.text}`);
  }],
  ['nút "Sen nói sai rồi": bấm Gửi mới gửi, câu riêng tư không có nút; quản trị viên xem, chép và xóa được', async (x) => {
    x.s.state.sen = { reply: 'Lương tối thiểu là 5.000 nha.', topic: '' };
    const page = await talk(x);
    const wrong = await ask(page, 'lương thấp nhất ở đây nhiêu vậy');
    const button = wrong.bot.locator('[data-wrong]');
    x.same(await button.innerText(), x.t('sen.wrong.button'));
    x.ok((await button.boundingBox()).height >= 44, 'Nút quá nhỏ');
    await button.click();
    x.ok((await wrong.bot.innerText()).includes(x.t('sen.wrong.ask')), 'Phải nói rõ sẽ gửi gì, cho ai');
    x.same(x.s.db.sen_wrong.length, 0, 'Chưa bấm Gửi thì không được gửi');
    await wrong.bot.locator('[data-wrong-no]').click();
    x.same([await wrong.bot.locator('form').count(), await button.isVisible()], [0, true], 'Đổi ý thì quay lại như cũ');
    await button.click();
    await wrong.bot.locator('[name=note]').fill('phải là 7.280 <b>');
    await wrong.bot.locator('form button:not([type=button])').click();
    await wrong.bot.getByText(x.t('sen.wrong.sent')).waitFor();
    x.same(x.s.db.sen_wrong.map(({ question, answer, note, user_id: by }) => ({ question, answer, note, by })), [{ question: 'lương thấp nhất ở đây nhiêu vậy', answer: 'Lương tối thiểu là 5.000 nha.', note: 'phải là 7.280 <b>', by: WHO.minh }], 'Gửi sai nội dung');
    x.same(await button.count(), 0, 'Gửi rồi thì thôi nút');
    await page.evaluate(async () => (await import('./js/core/mine.js')).writePapers([{ id: 'a', kind: 'ho-chieu', date: '2030-05-06', name: 'BIMAT' }]));
    const secret = await ask(page, 'giấy tờ của tôi còn bao lâu');
    x.ok(secret.text.includes('BIMAT') && await secret.bot.locator('[data-wrong]').count() === 0, 'Câu có giấy tờ riêng không được gửi đi');

    const boss = await x.open('#/quan-tri?tab=sen', { user: WHO.sep });
    await boss.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const card = boss.locator('[data-wrong-id]');
    x.same(await card.count(), 1);
    for (const part of ['lương thấp nhất ở đây nhiêu vậy', 'Lương tối thiểu là 5.000 nha.', 'phải là 7.280 <b>']) x.ok((await card.innerText()).includes(part), part);
    x.ok(!(await card.innerText()).includes('Minh'), 'Không cho biết ai gửi');
    await boss.click('[data-copy-wrong]');
    await boss.getByText(x.t('action.copied')).waitFor();
    x.ok((await boss.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '').includes('lương thấp nhất ở đây nhiêu vậy\nSen: Lương tối thiểu là 5.000 nha.\n'), 'Chữ đã chép');
    await card.locator('[data-done]').click();
    await boss.getByText(x.t('admin.senNone')).waitFor();
    x.same(x.s.db.sen_wrong.length, 0, 'Xem xong thì xóa');
  }],
  ['nút "Sen nói sai rồi": gửi đủ lượt trong ngày hay mất mạng thì báo, chữ đã gõ còn nguyên', async (x) => {
    x.allow(/429|report_sen/);
    x.s.state.sen = { reply: 'Dạ.', topic: '' };
    x.s.state.wrongLimit = true;
    const page = await talk(x);
    const { bot } = await ask(page, 'chuyện này là sao vậy sen hả');
    await bot.locator('[data-wrong]').click();
    await bot.locator('[name=note]').fill('sai');
    await bot.locator('form button:not([type=button])').click();
    await page.getByText(x.t('sen.wrong.limit')).waitFor();
    x.same(await bot.locator('[name=note]').inputValue(), 'sai');
  }],
];
