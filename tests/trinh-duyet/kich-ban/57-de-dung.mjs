// Dễ dùng cho người lớn tuổi, màn 320 và 360 px: nút Gọi đủ rộng, tên gọi một kiểu, ô điền nhìn ra là ô, chữ hướng dẫn khớp nút, chữ không nhỏ quá.
import { fontsReady, sideways } from '../do-trang.mjs';
import { WHO, TIN } from '../may-chu-gia.mjs';

const LANGS = ['vi', 'zh-CN', 'en'];
const bar = (page) => page.evaluate(() => [...document.querySelectorAll('#main .tin-bar .btn')].map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim(), wide: Math.round(r.width), high: Math.round(r.height), font: parseFloat(getComputedStyle(e).fontSize), cut: e.scrollWidth > e.clientWidth + 1 }; }));
/** Chữ nhỏ hơn 14px trong các khung đã nâng cỡ: [cỡ, chữ]. */
const small = (list) => {
  const out = [];
  for (const e of document.querySelectorAll(list)) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const size = parseFloat(getComputedStyle(e).fontSize);
    if (size < 14) out.push(`${size}px "${e.textContent.trim().slice(0, 24)}"`);
  }
  return out;
};

export default [
  ['nút Gọi ở trang tin: rộng hơn 100 px, chữ 16 px; có thêm Đường đi thì vẫn từ 84 px, không cắt chữ (320 và 360 px, ba ngôn ngữ)', async (x) => {
    const bad = [];
    for (const lang of LANGS) for (const width of [320, 360]) {
      const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.minh, lang, width });
      await page.evaluate(fontsReady);
      const two = await bar(page);
      const call = two.find((b) => b.text === x.t('contact.call', {}, lang));
      if (two.length !== 2 || !call) bad.push(`${lang} ${width}: thanh có ${JSON.stringify(two)}`);
      else if (call.wide < 100 || call.high < 48 || call.font < 16 || two.some((b) => b.cut)) bad.push(`${lang} ${width}: ${JSON.stringify(two)}`);
      await x.go(page, `#/tin/${TIN.pho}`); // tin của cửa hàng có vị trí: ba nút
      const three = await bar(page);
      if (three.length !== 3 || three.some((b) => b.wide < 84 || b.high < 48 || b.font < 14 || b.cut)) bad.push(`${lang} ${width} ba nút: ${JSON.stringify(three)}`);
      for (const line of await page.evaluate(sideways)) bad.push(`${lang} ${width}: ${line}`);
    }
    x.same(bad, [], 'Thanh nút ở trang tin');
  }],
  ['mục phòng trọ mang một tên ở ô trang Chợ và ở trang danh mục; hai hàng lọc không cùng có nút "Tất cả"', async (x) => {
    for (const lang of LANGS) {
      const page = await x.open('#/', { lang, width: 360 });
      const tile = x.t('tile.rooms', {}, lang);
      await page.locator('#main a[href="#/danh-muc/tim-tro"]').filter({ hasText: tile }).first().waitFor();
      await x.go(page, '#/danh-muc/tim-tro');
      x.same((await page.locator('#main h1').first().innerText()).trim(), tile, `Tên trang danh mục (${lang})`);
      const first = await page.evaluate(() => ['.chips-scroll', '.need-switch'].map((s) => document.querySelector(`#main ${s} a`).textContent.trim()));
      x.same(first, [x.t('filter.anyType', {}, lang), x.t('need.both', {}, lang)], `Nút đầu của hai hàng lọc (${lang})`);
      x.ok(!first.includes(x.t('filter.all', {}, lang)) && first[0] !== first[1], `Hai nút trùng tên (${lang}): ${first}`);
      for (const width of [320, 360]) { await page.setViewportSize({ width, height: 800 }); x.same(await page.evaluate(sideways), [], `Tràn ngang ${width} (${lang})`); }
      // Bấm nút đầu của từng hàng vẫn bỏ đúng bộ lọc của hàng đó.
      await page.locator('#main .need-switch a').nth(2).click();
      await page.waitForFunction(() => location.hash.includes('roomKind='));
      await page.locator('#main .need-switch a').first().click();
      await page.waitForFunction(() => !location.hash.includes('roomKind='));
    }
  }],
  ['bước xem lại khi đăng tin: ô điền có viền liền, đủ đậm; ô Khu vực chưa chọn thì có chữ, không để trống', async (x) => {
    for (const lang of LANGS) {
      const page = await x.open('#/dang-tin', { user: WHO.minh, lang, width: 360 });
      await x.compose(page, 'Bán nồi cơm điện còn mới 200', '66123456'); // không nhắc khu nào: ô Khu vực chưa chọn
      const fields = await page.evaluate(() => [...document.querySelectorAll('[data-review] .compose-field :is(input, select, textarea)')].filter((e) => e.checkVisibility()).map((e) => {
        const s = getComputedStyle(e);
        const [r, g, b] = s.borderTopColor.match(/[\d.]+/g).map(Number);
        const light = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        const lum = 0.2126 * light(r) + 0.7152 * light(g) + 0.0722 * light(b);
        return { name: e.name, style: s.borderTopStyle, wide: parseFloat(s.borderTopWidth), ratio: Number((1.05 / (lum + 0.05)).toFixed(2)), high: Math.round(e.getBoundingClientRect().height) };
      }));
      x.ok(fields.length >= 5, `Thiếu ô (${lang}): ${JSON.stringify(fields)}`);
      // Viền so với nền trắng của thẻ: từ 3:1 (mức WCAG cho đường viền ô nhập).
      x.same(fields.filter((f) => f.style !== 'solid' || f.wide < 1.5 || f.ratio < 3 || f.high < 44), [], `Viền ô (${lang})`);
      const area = page.locator('[data-review] select[name=area]');
      x.same(await area.inputValue(), '', `Khu vực (${lang})`);
      x.same((await area.evaluate((e) => e.selectedOptions[0].textContent)).trim(), x.t('form.areaAny', {}, lang), `Chữ ở ô Khu vực chưa chọn (${lang})`);
      x.same(await page.evaluate(sideways), [], `Tràn ngang (${lang})`);
    }
  }],
  ['hướng dẫn "Nhắn tin cho người bán" gọi nút đúng bằng chữ trên nút ở trang tin', async (x) => {
    for (const lang of LANGS) {
      const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh, lang, width: 360 });
      const button = (await page.locator('#main .tin-bar .btn-chat').innerText()).trim();
      await x.go(page, '#/tro-ly');
      const step = await page.locator('#main [data-topic=chat] li').nth(1).textContent();
      x.ok(step.includes(`“${button}”`), `Hướng dẫn (${lang}) ghi: ${step}; nút thật: ${button}`);
    }
  }],
  ['chữ từ 14 px ở trang tin, dòng bài Cộng đồng, Đời sống, tỷ giá, hộp thư (360 px, ba ngôn ngữ)', async (x) => {
    const bad = [];
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 'dd1' }, WHO.minh);
    const WHERE = [
      [`#/tin/${TIN.nha}`, '.tin-top, .tin-top .pill, .fact-tiles dt, .fact-tiles dd small, .tin-seller .store-head p, .tin-bar .btn'],
      ['#/kham-pha', '.story b, .post-author p, .post-author p *, .post-stats, .post-stats *'],
      ['#/song-o-macao', '.city-top p, .city-days small, .city-days b, .gem-group .gems b'],
      ['#/ty-gia', '.rate-to, .rates-note, .rates-note *, .rates-foot a'],
      ['#/tai-khoan/tin-nhan', '.chat-row time, .chat-row .chat-about'],
      ['#/tai-khoan', '.stats dt'],
      ['#/', '.pill, .photo-card p, .nav-post'],
    ];
    for (const lang of LANGS) {
      const page = await x.open('#/', { user: WHO.minh, lang, width: 360 });
      for (const [hash, list] of WHERE) {
        await x.go(page, hash);
        await page.evaluate(fontsReady);
        for (const line of await page.evaluate(small, `:is(#main, #nav) :is(${list})`)) bad.push(`${lang} ${hash}: ${line}`);
        for (const width of [320, 360]) { await page.setViewportSize({ width, height: 800 }); for (const line of await page.evaluate(sideways)) bad.push(`${lang} ${hash} ${width}px: ${line}`); }
      }
    }
    x.same(bad, [], 'Chữ nhỏ hoặc tràn');
  }],
];
