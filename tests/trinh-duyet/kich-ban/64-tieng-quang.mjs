// Tiếng Quảng mỗi ngày (#/tieng-quang-moi-ngay): mỗi ngày 3 câu lấy từ kho của trang Câu nói, câu hỏi nhanh hai lựa chọn, chuỗi ngày liền. Mọi thứ chỉ lưu trên máy.
import { LIVE } from '../khung.mjs';

const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:tieng-quang')));
const day = (n = 0) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10); // ngày theo giờ Macao
const stats = (page) => page.locator('#main [data-stats] b').allInnerTexts();
const han = (page) => page.locator('#main [data-han]').innerText();
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
/** Trả lời đúng câu đang hiện rồi bấm sang câu kế (hoặc sang màn chúc mừng). */
async function solve(page) {
  await page.locator('#main [data-opt][data-right]').click();
  await page.locator('#main [data-next]').click();
}
const voice = () => {
  window.daDoc = [];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'zh-HK', name: 'Sin-ji' }], speak: (u) => window.daDoc.push([u.text, u.lang]), cancel() {}, addEventListener() {} } });
};

export default [
  ['Tiếng Quảng mỗi ngày: ngày đầu là ba câu chào; sai thì thử lại không phạt; xong ba câu hiện mèo Sen, chuỗi 1 ngày, lối sang Câu nói và Nói hộ; tải lại vẫn nhớ', async (x) => {
    const page = await x.open('#/tieng-quang-moi-ngay', { width: 360 });
    x.same(await page.locator('#main h1').innerText(), x.t('tq.title'));
    x.same(await stats(page), ['0', '0', '0/3']);
    x.same([await han(page), await page.locator('#main [data-han]').getAttribute('lang'), await page.locator('#main .tq-jp').innerText(), await page.locator('#main [data-mean-hidden]').innerText(), await page.locator('#main [data-mean]').count()], ['你好', 'zh-Hant', 'nei5 hou2', x.t('tq.hidden'), 0]);
    const tall = await page.locator('#main .tq-card').evaluate((e) => e.getBoundingClientRect().height);
    x.ok((await page.locator('#main .tq-count').innerText()).includes(x.t('tq.step', { n: 1, total: 3 })), 'Câu 1/3');
    // Máy thử không có giọng Quảng Đông: ẩn nút Nghe và nói rõ vì sao.
    x.same([await page.locator('#main [data-say]').isVisible(), await page.locator('#main [data-no-voice]').innerText()], [false, x.t('tq.noVoice')]);
    x.same(await page.locator('#main [data-opt]').count(), 2, 'Hai lựa chọn');
    x.same(await page.locator('#main [data-quiz] h2').innerText(), x.t('tq.ask'));
    const options = await page.locator('#main [data-opt]').allInnerTexts();
    x.ok(options.includes('Xin chào') && new Set(options).size === 2, `Lựa chọn: ${options}`);
    // Sai: báo thử lại, không trừ gì, chưa cho đi tiếp, lựa chọn đúng vẫn bấm được.
    await page.locator('#main [data-opt]:not([data-right])').click();
    x.same(await page.locator('#main [data-say-back]').innerText(), x.t('tq.wrong'));
    x.same([await stats(page), await page.locator('#main [data-next]').count(), await page.locator('#main [data-opt]:not([data-right])').isDisabled()], [['0', '0', '0/3'], 0, true]);
    x.same((await stored(page)).wrong, ['你好'], 'Câu sai được nhớ để ôn sau');
    x.same(await page.locator('#main [data-mean]').count(), 0, 'Trả lời sai thì nghĩa vẫn giấu');
    await page.locator('#main [data-opt][data-right]').click();
    x.same(await page.locator('#main [data-say-back]').innerText(), x.t('tq.right'));
    x.same([await page.locator('#main [data-mean]').innerText(), await page.locator('#main [data-mean-hidden]').count()], ['Xin chào', 0], 'Đúng rồi mới hiện nghĩa');
    x.same(await page.locator('#main .tq-card').evaluate((e) => e.getBoundingClientRect().height), tall, 'Thẻ nhảy chiều cao khi hiện nghĩa');
    x.same(await stats(page), ['0', '1', '1/3']);
    x.same(await page.locator('#main [data-next]').innerText(), x.t('tq.next'));
    // Tải lại giữa buổi: học tiếp từ câu thứ hai, không phải làm lại.
    await page.reload();
    await page.locator('#main [data-han]').waitFor();
    x.same([await han(page), await stats(page), await page.locator('#main [data-mean]').count()], ['早晨', ['0', '1', '1/3'], 0]);
    x.same(await overflows(page), false, 'Tràn ngang 360 khi đang học');
    x.same(await page.locator('#main [data-opt], #main [data-next]').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44).length), 0, 'Nút quá thấp');
    await solve(page);
    x.same(await han(page), '唔該');
    await page.locator('#main [data-opt][data-right]').click();
    x.same(await page.locator('#main [data-next]').innerText(), x.t('tq.finish'), 'Câu cuối');
    await page.locator('#main [data-next]').click();
    const done = page.locator('#main [data-done]');
    await done.waitFor();
    x.same(await stats(page), ['1', '3', '3/3']);
    x.ok(await done.locator('img[src="assets/brand/sen-chao.svg"]').evaluate((img) => img.complete && img.naturalWidth > 0), 'Ảnh mèo Sen không tải được');
    x.same([await done.locator('h2').first().innerText(), await done.locator('[data-streak-line]').innerText()], [x.t('tq.done'), x.t('tq.streakLine', { n: 1 })]);
    x.same(await done.locator('.tq-list b').allInnerTexts(), ['你好', '早晨', '唔該'], 'Ba câu vừa học');
    x.same(await done.locator('.tq-go a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))), ['#/cau-noi', '#/phien-dich']);
    x.same(await overflows(page), false, 'Tràn ngang 360 ở màn chúc mừng');
    x.same(await done.locator('.tq-go a').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44).length), 0, 'Nút quá thấp');
    const saved = await stored(page);
    x.same([saved.lessons, saved.last, saved.streak, saved.known, saved.wrong], [1, day(), 1, ['你好', '早晨', '唔該'], ['你好']]);
    await page.reload();
    await page.locator('#main [data-done]').waitFor();
    x.same([await stats(page), await page.locator('#main [data-opt]').count()], [['1', '3', '3/3'], 0], 'Xong rồi thì hôm nay không hỏi nữa');
    x.ok((await page.locator('#main .only-here').innerText()).includes(x.t('tq.onlyHere')), 'Phải nói rõ chỉ lưu trên máy');
    for (const href of ['#/cau-noi', '#/phien-dich']) {
      await x.go(page, href);
      await page.locator('#main h1').first().waitFor();
      x.ok(!(await page.locator('#main').innerText()).includes(x.t('error.notFound')), `${href}: không tìm thấy`);
    }
  }],
  ['Tiếng Quảng mỗi ngày: máy có giọng Quảng Đông thì nút Nghe đọc đúng câu đang học, ở màn chúc mừng nghe lại được từng câu', async (x) => {
    const page = await x.open('#/tieng-quang-moi-ngay', { before: voice });
    x.same([await page.locator('#main [data-say]').innerText(), await page.locator('#main [data-no-voice]').isVisible()], [x.t('phrase.listen'), false]);
    await page.locator('#main [data-say]').click();
    for (let i = 0; i < 3; i += 1) await solve(page);
    await page.locator('#main [data-done] [data-say="1"]').click();
    x.same(await page.evaluate(() => window.daDoc), [['你好', 'zh-HK'], ['早晨', 'zh-HK']]);
  }],
  ['Tiếng Quảng mỗi ngày: hôm qua có học thì chuỗi còn và học tiếp câu kế; bỏ một ngày thì chuỗi về 0 nhưng câu đã thuộc còn nguyên', async (x) => {
    const known = ['你好', '早晨', '唔該', '多謝', '小心', '冇電'];
    const keep = await x.open('#/tieng-quang-moi-ngay', { store: { 'tieng-quang': { lessons: 2, last: day(-1), streak: 2, known, wrong: [], today: null } } });
    x.same([await stats(keep), await han(keep)], [['2', '6', '0/3'], '唔要']);
    for (let i = 0; i < 3; i += 1) await solve(keep);
    await keep.locator('#main [data-done]').waitFor();
    x.same([await stats(keep), await keep.locator('#main [data-streak-line]').innerText()], [['3', '9', '3/3'], x.t('tq.streakLine', { n: 3 })]);
    const lost = await x.open('#/tieng-quang-moi-ngay', { store: { 'tieng-quang': { lessons: 2, last: day(-2), streak: 9, known, wrong: [], today: { day: day(-2), lesson: 1, list: ['多謝', '小心', '冇電'], done: ['多謝', '小心', '冇電'], missed: [] } } } });
    x.same([await stats(lost), await han(lost)], [['0', '6', '0/3'], '唔要'], 'Bỏ trọn hôm qua');
    for (let i = 0; i < 3; i += 1) await solve(lost);
    x.same([await stats(lost), (await stored(lost)).streak], [['1', '9', '3/3'], 1], 'Chuỗi mới bắt đầu lại từ 1');
  }],
  ['Tiếng Quảng mỗi ngày: học hết kho thì nói rõ là ôn lại, câu từng trả lời sai được ôn trước; số câu đã thuộc không vượt số câu của kho', async (x) => {
    const all = await x.open('#/cau-noi');
    const total = await all.evaluate(async () => (await import('./js/data/phrases.js')).phraseCount);
    const known = await all.evaluate(async () => (await import('./js/data/phrases.js')).PHRASES.flatMap((g) => g.list).map((p) => p[0]));
    const page = await x.open('#/tieng-quang-moi-ngay', { store: { 'tieng-quang': { lessons: 40, last: day(-1), streak: 40, known, wrong: ['我想請假', '埋單'], today: null } } });
    x.same(await page.locator('#main [data-review]').innerText(), x.t('tq.review', { n: total }));
    x.same([await stats(page), await han(page)], [['40', String(total), '0/3'], '埋單'], 'Câu từng sai đứng trước, theo thứ tự học');
    x.same([await page.locator('#main [data-mean]').count(), await page.locator('#main [data-mean-hidden]').count()], [0, 1], 'Ôn lại cũng giấu nghĩa');
    await solve(page);
    x.same([await han(page), (await stored(page)).wrong], ['我想請假', ['我想請假']], 'Trả lời đúng ngay thì câu ra khỏi danh sách ôn');
    await solve(page);
    await solve(page);
    await page.locator('#main [data-done]').waitFor();
    x.same([await stats(page), (await stored(page)).wrong], [['41', String(total), '3/3'], []]);
    // Ngày đầu thì không có dòng "ôn lại".
    const first = await x.open('#/tieng-quang-moi-ngay');
    x.same(await first.locator('#main [data-review]').count(), 0);
  }],
  ['Tiếng Quảng mỗi ngày: nghĩa theo ngôn ngữ giao diện (Indonesia, Filipino xem nghĩa tiếng Anh); nền tối và cỡ chữ Rất to ở 360px không tràn, chữ không dưới 14px', async (x) => {
    for (const [lang, mean] of [['zh-CN', '你好'], ['en', 'Hello'], ['id', 'Hello'], ['tl', 'Hello']]) {
      const page = await x.open('#/tieng-quang-moi-ngay', { lang, width: 360, store: { theme: 'dark', textSize: 'rat-to' } });
      x.same([await page.locator('#main h1').innerText(), await page.locator('#main [data-mean-hidden]').innerText(), await page.locator('#main [data-quiz] h2').innerText()], [x.t('tq.title', {}, lang), x.t('tq.hidden', {}, lang), x.t('tq.ask', {}, lang)], lang);
      x.ok((await page.locator('#main [data-opt]').allInnerTexts()).includes(mean), `${lang}: lựa chọn đúng`);
      x.same(await page.locator('#main .say-vi').count(), 0, `${lang}: cách đọc kiểu Việt chỉ dành cho tiếng Việt`);
      x.same(await overflows(page), false, `${lang}: tràn ngang 360, chữ Rất to`);
      const small = await page.locator('#main .tq *').evaluateAll((all) => all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.className} ${getComputedStyle(e).fontSize}`));
      x.same(small, [], `${lang}: chữ nhỏ hơn 14px`);
      await page.locator('#main [data-opt][data-right]').click();
      x.same(await page.locator('#main [data-mean]').innerText(), mean, `${lang}: nghĩa sau khi trả lời đúng`);
      await page.locator('#main [data-next]').click();
      for (let i = 0; i < 2; i += 1) await solve(page);
      await page.locator('#main [data-done]').waitFor();
      x.ok((await page.locator('#main [data-done] .tq-list').innerText()).includes(mean), `${lang}: màn chúc mừng vẫn hiện nghĩa`);
      x.same([await page.locator('#main [data-done] h2').first().innerText(), await overflows(page)], [x.t('tq.done', {}, lang), false], `${lang}: màn chúc mừng`);
    }
    // Câu dài nhất của kho vẫn nằm gọn trong thẻ ở 320px.
    const long = await x.open('#/tieng-quang-moi-ngay', { width: 320, store: { textSize: 'rat-to', 'tieng-quang': { lessons: 27, last: day(-1), streak: 27, known: [], wrong: [], today: null } } });
    for (let i = 0; i < 2; i += 1) await solve(long);
    x.same(await han(long), '我唔舒服，今日返唔到工');
    x.same([await overflows(long), await long.locator('#main [data-han]').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)], [false, true], 'Câu dài ở 320px');
  }],
  ['Tiếng Quảng mỗi ngày: có ô ở Đời sống và ở Tất cả chức năng, một dòng ở đầu trang Câu nói; thanh dưới sáng mục Đời sống; web chính cũng có', async (x) => {
    const page = await x.open('#/song-o-macao', { width: 360 });
    const tile = page.locator('#main .gem-group a[href="#/tieng-quang-moi-ngay"]');
    x.same(await tile.innerText(), x.t('tq.short'));
    x.ok(await page.locator('#main .gem-group:has(a[href="#/tieng-quang-moi-ngay"]) a[href="#/cau-noi"]').count(), 'Ô phải nằm cùng nhóm với Tiếng Quảng');
    x.same(await overflows(page), false, 'Tràn ngang ở Đời sống');
    await tile.click();
    await page.locator('#main [data-han]').waitFor();
    x.same(await page.locator('#nav [aria-current]').getAttribute('href'), '#/song-o-macao', 'Thanh dưới');
    await x.go(page, '#/danh-muc');
    x.same(await page.locator('#main a.func[href="#/tieng-quang-moi-ngay"] b').innerText(), x.t('tq.title'));
    await x.go(page, '#/cau-noi');
    const line = page.locator('#main a.tq-line');
    x.same([(await line.innerText()).trim(), await line.evaluate((e) => e.getBoundingClientRect().height >= 44)], [x.t('tq.line'), true]);
    x.ok(await line.evaluate((e) => e.getBoundingClientRect().top < document.querySelector('#main .phrases').getBoundingClientRect().top), 'Dòng phải nằm trên danh sách câu');
    await line.click();
    await page.locator('#main [data-han]').waitFor();
    x.same(await page.evaluate(() => location.hash), '#/tieng-quang-moi-ngay');
    // Web chính: tính năng chạy hoàn toàn trên máy nên cờ quangMoiNgay bật sẵn.
    const live = await x.open('#/song-o-macao', { host: LIVE });
    await live.locator('#main .gem-group a[href="#/tieng-quang-moi-ngay"]').click();
    x.same(await han(live), '你好', 'Web chính');
  }],
];
