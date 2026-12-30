// Nói chuyện với Sen: gõ chữ, bấm micro, và nghe liên tục "Sen ơi". Micro của trình duyệt được giả.
import { WHO } from '../may-chu-gia.mjs';

// Micro giả: mỗi lần start() được ghi lại; bài thử đẩy câu "nghe được" vào bằng window.hear().
const fakeMic = () => {
  window.mics = [];
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    start() { this.on = true; window.mics.push(this); }
    stop() { this.abort(); }
    abort() { if (!this.on) return; this.on = false; setTimeout(() => this.onend?.(), 0); }
  };
  window.hear = (text) => {
    const mic = window.mics.at(-1);
    mic.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
    if (!mic.continuous) mic.abort();
  };
};
const talk = async (page) => { await page.click('.sen-pet'); await page.click('.sen-menu [data-sen=talk]'); await page.locator('#sheet .sen-stage').waitFor(); };
const ask = async (page, text) => { await page.fill('#sheet .sen-form input', text); await page.click('#sheet .sen-form button'); };
const hearing = (page) => page.waitForFunction(() => window.mics.at(-1)?.on && window.mics.at(-1).interimResults);

export default [
  ['khách: được mời đăng nhập, không gửi được câu hỏi', async (x) => {
    const page = await x.open('#/', { before: fakeMic });
    await talk(page);
    x.same(await page.locator('#sheet .sen-form, #sheet [data-mic]').count(), 0, 'Khách không được gửi câu hỏi');
    x.same(await page.locator('#sheet .sen-chat [data-action=quick-login]').count(), 1, 'Thiếu nút đăng nhập nhanh');
  }],
  ['số điện thoại lỡ gõ cho Sen (kể cả đọc bằng chữ, không dấu) được che trước khi gửi máy chủ; trên màn hình vẫn đủ chữ', async (x) => {
    x.s.state.sen = { reply: 'Sen không cần số của bạn đâu nha.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    const typed = 'luu giup so cua chi minh sau sau nam nam mot hai khong ba voi 0912 345 678 nha Sen';
    await ask(page, typed);
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(x.s.state.senAsked.messages.at(-1).content, 'luu giup so cua chi minh [số] voi [số] nha Sen', 'Số tới máy chủ');
    x.same(await page.locator('#sheet .sen-me').last().innerText(), typed, 'Chữ người dùng thấy');
  }],
  ['gõ câu hỏi: nhận câu trả lời, mở đúng trang; mở lại vẫn còn', async (x) => {
    x.s.state.sen = { reply: 'Bạn bấm mục Đời sống.\nRồi bấm Xe buýt. <img src=x>', topic: 'bus' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'muon xem gio xe chay');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(await page.locator('#sheet .sen-bot img').count(), 0, 'Câu trả lời bị chèn thành HTML');
    x.same(x.s.state.senAsked.messages.at(-1).content, 'muon xem gio xe chay', 'Gửi sai câu hỏi');
    x.same(await page.locator('#sheet .sen-bot [data-tour=bus]').count(), 1, 'Thiếu nút dẫn từng bước');
    await page.click('#sheet .sen-bot a.sen-go');
    await page.waitForFunction(() => location.hash === '#/xe-buyt');
    await talk(page);
    x.same(await page.locator('#sheet .sen-me').count(), 1, 'Mất cuộc trò chuyện');
  }],
  ['câu hỏi quen: đáp ngay trên máy, không gọi máy chủ', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'xem xe buýt ở đâu');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(x.s.state.senAsked, undefined, 'Câu quen mà vẫn gọi máy chủ');
    x.same(await page.locator('#sheet .sen-bot a.sen-go').getAttribute('href'), '#/xe-buyt', 'Sai nút mở trang');
  }],
  ['hỏi lễ tết, quán ăn, phòng trọ: đáp bằng dữ liệu của ứng dụng, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    for (const [i, q, href] of [[0, 'nay có lễ tết gì không', '#/lich'], [1, 'ở đây có quán ăn nào không', '#/macao-ve-dem?nhom=an'], [2, 'có phòng trọ gì không', '#/danh-muc/tim-tro']]) {
      await ask(page, q);
      await page.locator('#sheet .sen-bot [data-said]').nth(i).waitFor();
      x.same(await page.locator('#sheet .sen-bot').nth(i).locator(`a[href="${href}"]`).count(), 1, `Thiếu nút mở trang: ${q}`);
    }
    x.same(x.s.state.senAsked, undefined, 'Câu hỏi dữ liệu mà vẫn gọi máy chủ');
  }],
  ['đổi tiền, mở trang giúp: làm ngay, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'cảm ơn sen');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    await ask(page, 'mở bản đồ giúp mình');
    await page.waitForFunction(() => location.hash === '#/ban-do');
    x.same(x.s.state.senAsked, undefined, 'Câu lệnh mà vẫn gọi máy chủ');
  }],
  ['số khẩn cấp, tiếng Quảng, xe buýt, cơ quan, tìm đồ: đáp ngay, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    const last = page.locator('#sheet .sen-bot').last();
    const say = async (q, has) => {
      await ask(page, q);
      await page.waitForFunction((has) => [...document.querySelectorAll('#sheet .sen-bot')].at(-1)?.textContent.includes(has), has);
    };
    await say('gọi cấp cứu số nào', '120');
    x.same(await last.locator('a[href="tel:999"]').count(), 1, 'Thiếu nút gọi 999');
    await say('cảm ơn tiếng quảng nói sao', '唔該');
    await say('cục lao động ở đâu', 'Cục Lao động');
    await say('tuyến số 3 đi đâu', 'xe 3 chạy từ Cửa khẩu Quan Áp tới Bến phà Ngoại Cảng');
    await say('có ai bán tủ lạnh không', 'tủ lạnh');
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
  }],
  ['tính nhẩm, đếm ngày, nói lại: đáp ngay, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    const say = async (q, has, n) => {
      await ask(page, q);
      await page.waitForFunction(([has, n]) => { const all = [...document.querySelectorAll('#sheet .sen-bot')]; return all.length === n && all.at(-1).textContent.includes(has); }, [has, n]);
    };
    await say('250 nhân 8 bằng bao nhiêu', '2.000', 1);
    await say('nói chậm thôi', '2.000', 2);
    await say('còn mấy ngày nữa đến tết', 'Tết Nguyên đán', 3);
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
  }],
  ['nút gợi ý: bấm là hỏi, hiện gợi ý nối theo câu trả lời, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await page.click('#sheet [data-try="Thời tiết thế nào"]');
    await page.locator('#sheet [data-try="Mai trời thế nào"]').waitFor();
    x.same(await page.locator('#sheet .sen-me').textContent(), 'Thời tiết thế nào', 'Câu trên nút không được gửi');
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
  }],
  ['hạn giấy tờ của mình: đáp trên máy, và không gửi kèm cho AI ở câu sau', async (x) => {
    x.s.state.sen = { reply: 'Dạ.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(async () => (await import('./js/core/mine.js')).writePapers([{ id: 'a', kind: 'ho-chieu', date: '2030-05-06', name: 'BIMAT' }]));
    await talk(page);
    await ask(page, 'giấy tờ của tôi còn bao lâu');
    await page.locator('#sheet .sen-bot').filter({ hasText: 'BIMAT' }).waitFor();
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
    await ask(page, 'kể về ứng dụng này đi');
    await page.locator('#sheet .sen-bot').filter({ hasText: 'Dạ.' }).last().waitFor();
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot').length === 2);
    x.same(JSON.stringify(x.s.state.senAsked).includes('BIMAT'), false, 'Hạn giấy tờ bị gửi lên máy chủ');
  }],
  ['số nói bằng chữ và tin nhắn mới: đáp ngay, không gọi AI', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'hai trăm nhân ba bằng bao nhiêu');
    await page.locator('#sheet .sen-bot').filter({ hasText: '600' }).waitFor();
    await ask(page, 'có tin nhắn mới không');
    await page.locator('#sheet .sen-bot a[href="#/tai-khoan/tin-nhan"]').waitFor();
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
  }],
  ['câu tiếng Quảng: giọng Việt không đọc chữ Hán, có nút nghe bằng giọng Quảng Đông', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { window.said = []; speechSynthesis.speak = (u) => { window.said.push([u.lang, u.text]); u.onstart?.(); u.onend?.(); }; speechSynthesis.getVoices = () => []; });
    await talk(page);
    await ask(page, 'cảm ơn tiếng quảng nói sao');
    await page.click('#sheet .sen-bot [data-speak]');
    await page.click('#sheet .sen-bot [data-yue]');
    const said = await page.evaluate(() => window.said);
    x.same(said.map((s) => s[0]).join(), 'vi-VN,zh-HK', 'Sai giọng đọc');
    x.same(/\p{Script=Han}/u.test(said[0][1]), false, 'Giọng Việt đọc cả chữ Hán');
    x.same(/^\p{Script=Han}+(，\p{Script=Han}+)*$/u.test(said[1][1]), true, 'Giọng Quảng Đông không đọc chữ Hán');
  }],
  ['hôm nay có gì: ngày, thời tiết, rồi mới tới ngày lễ sắp tới', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'hôm nay có gì');
    const text = await page.locator('#sheet .sen-bot [data-said]').textContent();
    x.same(text.includes('Sắp tới có:'), false, 'Câu dẫn ngày lễ đứng trước thời tiết');
    x.same(/\nSắp tới: /.test(text), true, 'Thiếu dòng ngày lễ sắp tới');
  }],
  ['AI hiểu ý rồi nhờ ứng dụng tra: hiện dữ liệu thật dưới lời dẫn, AI không tự mở trang được', async (x) => {
    x.s.state.sen = { reply: 'Dạ thương quá, để Sen tìm chỗ ăn nha~', topic: '', look: 'quán ăn' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'bụng cồn cào mà chả biết tính sao');
    await page.locator('#sheet .sen-bot a[href^="#/macao-ve-dem"]').first().waitFor();
    x.same((await page.locator('#sheet .sen-bot [data-said]').textContent()).startsWith('Dạ thương quá'), true, 'Mất lời dẫn của AI');
    x.s.state.sen = { reply: 'Dạ có chỗ đầu tiên ạ.', topic: '', look: 'quán ăn' };
    await ask(page, 'trong mấy chỗ đó chỗ nào ổn');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 2);
    x.same(await page.locator('#sheet .sen-bot [data-said]').last().textContent(), 'Dạ có chỗ đầu tiên ạ.', 'Hiện lại y nguyên danh sách');
    x.s.state.sen = { reply: 'Dạ.', topic: '', look: 'mở bản đồ' };
    await ask(page, 'câu gì đó rất lạ');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 3);
    await page.waitForTimeout(1200);
    x.same(await page.evaluate(() => location.hash), '#/', 'AI tự mở trang');
  }],
  ['hỏi bằng giọng: phải chờ AI thì Sen lên tiếng trước, câu có sẵn thì đáp thẳng', async (x) => {
    x.s.state.sen = { reply: 'Dạ câu trả lời.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { window.said = []; speechSynthesis.speak = (u) => { window.said.push(u.text); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); }; speechSynthesis.getVoices = () => []; });
    await talk(page);
    const hear = async (text, n) => {
      await page.click('#sheet [data-mic]');
      await page.evaluate((text) => window.hear(text), text);
      await page.waitForFunction((n) => window.said.length === n, n);
    };
    await hear('một câu thật là lạ', 2);
    x.same(await page.evaluate(() => window.said[0].startsWith('Dạ, ') && window.said[1]), 'Dạ câu trả lời.', 'Không lên tiếng trước khi chờ AI');
    await hear('cảm ơn sen', 3);
    x.same(await page.evaluate(() => window.said[2].includes('không có chi')), true, 'Câu có sẵn mà vẫn bắt chờ');
  }],
  ['trò chuyện liên tục mà AI lỗi: Sen nói ra, rồi nghe tiếp chứ không im', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { window.said = []; speechSynthesis.speak = (u) => { window.said.push(u.text); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); }; speechSynthesis.getVoices = () => []; });
    await talk(page);
    await page.click('#sheet [data-always]');
    await hearing(page);
    await page.evaluate(() => window.hear('một câu thật là lạ'));
    await page.waitForFunction(() => window.said.length === 2);
    x.same(await page.evaluate(() => window.said[1] === document.querySelector('.sen-bubble').textContent), true, 'Lời báo lỗi không được đọc lên');
    await hearing(page);
  }],
  ['hỏi thủ tục: đọc lại đúng dữ liệu gov.mo, có nguồn, ngày xem và nút mở', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'gia hạn thẻ xanh cần giấy tờ gì');
    const said = page.locator('#sheet .sen-bot [data-said]');
    x.same(/Thẻ cũ bản gốc.*\n[^]*gov\.mo/.test(await said.textContent()), true, 'Thiếu giấy tờ hoặc nguồn');
    await page.click('#sheet .sen-bot a[href="#/co-quan?viec=the-xanh-gia-han"]');
    await page.waitForFunction(() => location.hash.startsWith('#/co-quan'));
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
  }],
  ['AI viết tới đâu hiện tới đó, đọc luôn câu đầu; xong thì đọc nốt phần còn lại, không lặp', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => {
      window.said = [];
      speechSynthesis.speak = (u) => { window.said.push(u.text); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); };
      speechSynthesis.getVoices = () => [];
      const real = window.fetch;
      window.fetch = (url, init) => {
        if (!String(url).includes('/functions/v1/sen') || init.body.includes('"warm"')) return real(url, init);
        const body = new ReadableStream({ start(c) { window.write = (v) => c.enqueue(new TextEncoder().encode(`${JSON.stringify(v)}\n`)); window.finish = () => c.close(); } });
        return Promise.resolve(new Response(body, { headers: { 'content-type': 'application/x-ndjson' } }));
      };
    });
    await talk(page);
    await page.click('#sheet [data-mic]');
    // Máy chưa chốt câu (isFinal = false) nhưng người ta đã nói xong: vẫn gửi.
    await page.evaluate(() => window.mics.at(-1).onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'một câu thật là lạ' }], { isFinal: false })] }));
    await page.waitForFunction(() => window.write);
    x.same(await page.locator('#sheet .sen-me').textContent(), 'một câu thật là lạ', 'Gửi sai câu nghe được');
    await page.evaluate(() => window.write({ t: 'Câu đầu tiên xong rồi. Câu thứ' }));
    await page.locator('#sheet .sen-bot.is-typing', { hasText: 'Câu thứ' }).waitFor();
    await page.waitForFunction(() => window.said.length === 2);
    x.same(await page.evaluate(() => window.said[1]), 'Câu đầu tiên xong rồi.', 'Không đọc sớm câu đầu');
    await page.evaluate(() => { window.write({ t: ' hai.' }); window.write({ done: { reply: 'Câu đầu tiên xong rồi. Câu thứ hai.', topic: '', look: '', offer: '' } }); window.finish(); });
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    await page.waitForFunction(() => window.said.length === 3);
    x.same(await page.evaluate(() => window.said[2].trim()), 'Câu thứ hai.', 'Đọc lặp hoặc đọc thiếu');
  }],
  ['tán gẫu: chào thì đáp ngay, khen thì AI đáp', async (x) => {
    x.s.state.sen = { reply: 'A, khách quý ghé!', topic: '', look: '', offer: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await ask(page, 'chào sen');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(x.s.state.senAsked, undefined, 'Câu chào mà phải chờ AI');
    await ask(page, 'sen xinh quá');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 2);
    x.same(await page.locator('#sheet .sen-bot [data-said]').last().textContent(), 'A, khách quý ghé!', 'Không hiện câu của AI');
    x.same(x.s.state.senAsked.messages.at(-1).content, 'sen xinh quá', 'Câu khen không tới AI');
  }],
  ['AI bận, trêu Sen: câu dự phòng đùa lại rồi rủ, "ừ" thì làm luôn; xin gợi ý thì ra thứ có thật', async (x) => {
    x.allow(/functions\/v1\/sen/);
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    const said = page.locator('#sheet .sen-bot [data-said]');
    await ask(page, 'sen có yêu anh không');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 1);
    const first = await said.last().textContent();
    x.same(/nha\?$/.test(first.trim()), true, `Đùa xong không rủ gì: ${first}`);
    await ask(page, 'ừ');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 2);
    await ask(page, 'sen có yêu anh không');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 3);
    x.same(await said.last().textContent() === first, false, 'Trêu lại nghe y một câu');
    x.s.state.senAsked = undefined;
    await ask(page, 'gợi ý cho mình đi');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 4);
    x.same(/1\. .+ăn thử nha/.test(await said.last().textContent()), true, 'Gợi ý không có quán nào');
    x.same(await page.locator('#sheet .sen-bot').last().locator('a[href*="#/"]').count() > 1, true, 'Gợi ý không bấm được');
    x.same(x.s.state.senAsked, undefined, 'Câu có sẵn mà vẫn gọi máy chủ');
    // AI rủ: chưa làm gì cho tới khi người ta đồng ý.
    x.s.state.sen = { reply: 'Dạ mèo tinh nghịch thôi~ Xem quán ăn nha?', topic: '', look: '', offer: 'quán ăn' };
    await ask(page, 'mèo gì mà biết nói');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 5);
    x.same(await said.last().textContent(), 'Dạ mèo tinh nghịch thôi~ Xem quán ăn nha?', 'Chưa đồng ý mà đã đưa danh sách');
    await page.locator('#sheet [data-try="Quán ăn"]').waitFor();
    await ask(page, 'ừ kiếm đi');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 6);
    x.same(/1\. /.test(await said.last().textContent()), true, 'Đồng ý rồi mà không tìm quán');
  }],
  ['máy chủ chưa bật: báo rõ và giữ câu hỏi', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/', { user: WHO.sep });
    await talk(page);
    await ask(page, 'chỉ mình với nhé');
    await page.getByText('Sen chưa trò chuyện được lúc này').waitFor();
    x.same(await page.locator('#sheet .sen-form input').inputValue(), 'chỉ mình với nhé', 'Mất câu vừa gõ');
  }],
  ['bấm micro rồi nói: câu nói được gửi đi', async (x) => {
    x.s.state.sen = { reply: 'Bấm nút Đăng.', topic: 'post' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await page.click('#sheet [data-mic]');
    await page.evaluate(() => window.hear('giúp mình việc này với'));
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(x.s.state.senAsked.messages.at(-1).content, 'giúp mình việc này với', 'Gửi sai câu nói');
  }],
  ['bấm micro mà không nghe được gì: nói ra, không im', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await page.click('#sheet [data-mic]');
    await page.evaluate(() => window.mics.at(-1).abort());
    await page.getByText('Sen chưa nghe được').waitFor();
    x.same(x.s.state.senAsked, undefined, 'Không nghe được mà vẫn gửi');
  }],
  ['hỏi bằng giọng mà máy không phát được tiếng: hiện cách bật giọng đọc', async (x) => {
    x.s.state.sen = { reply: 'Bấm nút Đăng.', topic: 'post' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { speechSynthesis.speak = () => {}; speechSynthesis.getVoices = () => []; });
    await talk(page);
    await page.click('#sheet [data-mic]');
    await page.evaluate(() => window.hear('chỉ mình với nhé'));
    await page.getByText('Máy chưa đọc được tiếng Việt').waitFor();
    x.same(await page.locator('#sheet .sen-bot [data-said]').textContent(), 'Bấm nút Đăng.', 'Mất câu trả lời chữ');
  }],
  ['trò chuyện liên tục: nói là gửi, không cần gọi tên, trả lời xong nghe tiếp, nói "thôi" thì tắt', async (x) => {
    x.s.state.sen = { reply: 'Vào Đời sống rồi bấm Xe buýt.', topic: 'bus' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { speechSynthesis.speak = (u) => setTimeout(() => { u.onstart?.(); u.onend?.(); }, 50); speechSynthesis.getVoices = () => []; });
    await talk(page);
    await page.click('#sheet [data-always]');
    await page.locator('.sen-mic').waitFor();
    await hearing(page);
    await x.go(page, '#/danh-muc/viec-lam');
    x.same(await page.locator('.sen-mic:visible').count(), 1, 'Chuyển trang thì mất micro');
    await page.evaluate(() => window.hear('ừ'));
    x.same(x.s.state.senAsked, undefined, 'Một tiếng lẻ mà cũng gửi');
    await hearing(page);
    await page.evaluate(() => window.hear('mình muốn biết giờ xe chạy'));
    await page.locator('.sen-bubble .sen-said').waitFor();
    x.same(x.s.state.senAsked.messages.at(-1).content, 'mình muốn biết giờ xe chạy', 'Gửi sai câu nói');
    await hearing(page);
    await page.evaluate(() => window.hear('Sen ơi, rồi làm gì nữa'));
    await page.waitForFunction(() => document.querySelector('.sen-bubble .sen-said'));
    await hearing(page);
    x.same(x.s.state.senAsked.messages.at(-1).content, 'rồi làm gì nữa', 'Chưa bỏ lời gọi');
    await page.evaluate(() => window.hear('thôi'));
    await page.locator('.sen-mic').waitFor({ state: 'hidden' });
    x.same(await page.evaluate(() => window.mics.filter((m) => m.on).length), 0, 'Micro còn mở');
  }],
  ['trò chuyện liên tục: máy chia câu thành nhiều khúc, chưa chốt: gửi đủ cả câu, không gửi mỗi khúc cuối', async (x) => {
    x.s.state.sen = { reply: 'Dạ.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await talk(page);
    await page.click('#sheet [data-always]');
    await hearing(page);
    await page.evaluate(() => window.mics.at(-1).onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'chuyện lạ lùng này' }], { isFinal: false }), Object.assign([{ transcript: ' kể sao cho hết' }], { isFinal: false })] }));
    x.same(await page.locator('.sen-bubble').textContent(), '“chuyện lạ lùng này kể sao cho hết…”', 'Đang nói mà chỉ hiện khúc cuối');
    await page.locator('.sen-bubble .sen-said').waitFor();
    x.same(x.s.state.senAsked.messages.at(-1).content, 'chuyện lạ lùng này kể sao cho hết', 'Gửi thiếu câu');
  }],
  ['nói xong mà máy chưa chốt: bảo máy chốt rồi gửi bản đã chốt, không gửi bản nghe nháp', async (x) => {
    x.s.state.sen = { reply: 'Dạ.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    await page.evaluate(() => { window.SpeechRecognition.prototype.stop = function () { this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'bản chốt nghe rất kỳ lạ' }], { isFinal: true })] }); this.abort(); }; });
    const draft = () => page.evaluate(() => window.mics.at(-1).onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'bản nháp nghe rất kỳ' }], { isFinal: false })] }));
    await talk(page);
    await page.click('#sheet [data-mic]');
    await draft();
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(await page.locator('#sheet .sen-me').allTextContents().then((all) => all.join('|')), 'bản chốt nghe rất kỳ lạ', 'Bấm micro: gửi bản nháp hoặc gửi hai lần');
    await page.click('#sheet [data-always]');
    await hearing(page);
    await draft();
    await page.locator('.sen-bubble .sen-said').waitFor();
    x.same(x.s.state.senAsked.messages.filter((m) => m.role === 'user').map((m) => m.content).join('|'), 'bản chốt nghe rất kỳ lạ|bản chốt nghe rất kỳ lạ', 'Nghe liên tục: gửi bản nháp hoặc gửi hai lần');
  }],
  ['câu nói: chọn cách nghe có tên chỗ quen, viết lại tên chép sai; AI được báo là câu nghe, kèm các cách nghe khác', async (x) => {
    x.s.state.sen = { reply: 'Dạ.', topic: '' };
    const page = await x.open('#/', { user: WHO.sep, before: fakeMic });
    const hear = (...ways) => page.evaluate((ways) => { const mic = window.mics.at(-1); mic.onresult({ resultIndex: 0, results: [Object.assign(ways.map((transcript) => ({ transcript })), { isFinal: true })] }); mic.abort(); }, ways);
    await talk(page);
    x.same(await page.evaluate(() => { document.querySelector('#sheet [data-mic]').click(); return window.mics.at(-1).maxAlternatives; }), 5, 'Chỉ xin máy một cách nghe');
    await hear('xe nào đi sen nát', 'xe nào đi senado');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(await page.locator('#sheet .sen-me').first().textContent(), 'xe nào đi senado', 'Không chọn cách nghe có tên chỗ');
    x.same(x.s.state.senAsked, undefined, 'Tra được mà vẫn gọi AI');
    await page.click('#sheet [data-mic]');
    await hear('chuyện lạ ở phai chi cây kể sao', 'chuyện lạ ở phải chi kể sao');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 2);
    x.same(x.s.state.senAsked.messages.at(-1).content, 'chuyện lạ ở Fai Chi Kei kể sao', 'Tên chỗ vẫn để nguyên chữ chép sai');
    x.same(JSON.stringify(x.s.state.senAsked.spoken), '["chuyện lạ ở phải chi kể sao"]', 'AI không biết các cách nghe khác');
    await ask(page, 'chuyện lạ gõ tay kể sao');
    await page.waitForFunction(() => document.querySelectorAll('#sheet .sen-bot [data-said]').length === 3);
    x.same(x.s.state.senAsked.spoken, undefined, 'Câu gõ tay mà báo là câu nói');
  }],
];
