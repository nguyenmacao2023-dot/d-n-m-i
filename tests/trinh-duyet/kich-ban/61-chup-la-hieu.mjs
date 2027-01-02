// Chụp là hiểu (#/chup-la-hieu) và Viết giúp thư (#/viet-thu). Máy chủ giả đóng vai hai hàm doc-giay, viet-thu: s.state.paper / s.state.letter là câu trả lời.
import { WHO, PNG } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';
import { LIVE } from '../khung.mjs';

const ANH = { name: 'giay.png', mimeType: 'image/png', buffer: PNG };
const GIAY = { doc_duoc: true, loai: 'thu-co-quan', la_gi: 'Thư của cảnh sát báo thẻ lao động sắp hết hạn.', can_lam: ['Nhắc chủ nộp hồ sơ gia hạn.'], han: [{ ngay: '2027-01-15', viec: 'Nộp hồ sơ gia hạn' }], can_than: ['Quá hạn thì giấy phép ở lại bị hủy.'], khong_ro: ['Mã số ở góc trên bị mờ.'], co_quan: ['xuat-nhap-canh', 'khong-co-that'], bai_luat: ['gia-han-the-lao-dong'] };
const THU = { tu_choi: '', thu: '陳經理：\n您好！我想於1月20日至22日請假三天。謝謝！', dich_lai: 'Quản lý Trần: tôi xin nghỉ ba ngày từ 20/1 đến 22/1. Cảm ơn!', luu_y: ['Xem lại ngày nghỉ.'] };
const asked = (x, key) => x.s.state[`${key}Asked`] ?? [];
async function pick(x, page) { await page.setInputFiles('[data-file=library]', ANH); await page.locator('.ch-photos li').first().waitFor(); }
async function read(x, page) { await pick(x, page); await page.click('[data-read]'); await page.locator('[data-yes]').click(); }

export default [
  ['Chụp là hiểu: hỏi đồng ý, đọc giấy, đặt nhắc hạn', async (x) => {
    x.s.state.paper = { json: GIAY };
    const page = await x.open('#/chup-la-hieu', { user: WHO.minh });
    x.ok(await page.locator('[data-read]').count() === 0, 'chưa có ảnh thì chưa có nút đọc');
    await pick(x, page);
    await page.click('[data-read]');
    await page.getByText(x.t('chup.askTitle')).waitFor();
    x.same(asked(x, 'paper').length, 0, 'chưa đồng ý thì chưa gửi gì');
    await page.click('[data-yes]');
    await page.locator('[data-result]').waitFor();
    const sent = asked(x, 'paper');
    x.same(sent.length, 1, 'gửi đúng một lần');
    x.same([sent[0].photos.length, sent[0].to, sent[0].photos[0].startsWith('data:image/jpeg;base64,')], [1, 'vi', true], 'gửi ảnh đã nén và tiếng trả lời');
    x.ok(sent[0].offices.some((o) => o.id === 'xuat-nhap-canh') && sent[0].laws.some((a) => a.id === 'gia-han-the-lao-dong'), 'gửi kèm danh sách cơ quan và bài luật');
    const text = await page.locator('#main').innerText();
    for (const part of [GIAY.la_gi, GIAY.can_lam[0], '15/01/2027', GIAY.can_than[0], GIAY.khong_ro[0], x.t('chup.mayBeWrong')]) x.ok(text.includes(part), `thiếu: ${part}`);
    x.same(await page.locator('.ch-photos img').count(), 1, 'ảnh gốc vẫn hiện cạnh lời giải thích');
    x.same(await page.locator('[data-nexts] a[href^="#/co-quan/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href'))), ['#/co-quan/xuat-nhap-canh'], 'chỉ cơ quan có thật');
    x.same(await page.locator('[data-nexts] a[href="#/phap-luat/gia-han-the-lao-dong"]').count(), 1, 'bài pháp luật liên quan');
    x.same(await page.evaluate(sideways), [], 'không tràn ngang');
    // Đặt nhắc hạn: ngày điền sẵn, lưu vào Nhắc hạn giấy tờ.
    await page.click('[data-next=remind]');
    x.same(await page.inputValue('[data-remind] [name=date]'), '2027-01-15', 'ngày điền sẵn');
    await page.fill('[data-remind] [name=name]', 'Thẻ xanh');
    await page.click('[data-remind] [type=submit]');
    await x.toast(page, x.t('paper.saved'));
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('ctm17:papers:')) ?? '') ?? 'null'));
    x.same(saved?.map((p) => [p.kind, p.date, p.name]), [['khac', '2027-01-15', 'Thẻ xanh']], 'giấy đã lưu');
    await page.locator('[data-nexts] a[href="#/giay-to"]').click();
    await page.getByText('Thẻ xanh').first().waitFor();
    // Quay lại: bản giải thích vẫn còn, không gọi lại máy chủ.
    await page.goBack();
    await page.locator('[data-result]').waitFor();
    x.same(asked(x, 'paper').length, 1, 'quay lại không gửi lần nữa');
    // Lần sau không hỏi đồng ý nữa; rút lại thì hỏi lại.
    await page.click('[data-again]');
    await pick(x, page);
    await page.click('[data-read]');
    await page.locator('[data-result]').waitFor();
    x.same(asked(x, 'paper').length, 2, 'đã đồng ý thì gửi luôn');
    await page.click('[data-again]');
    await page.click('[data-revoke]');
    await pick(x, page);
    await page.click('[data-read]');
    await page.locator('[data-yes]').waitFor();
    x.same(asked(x, 'paper').length, 2, 'rút lại rồi thì hỏi lại trước khi gửi');
  }],

  ['Chụp là hiểu: không đồng ý thì không gửi gì; khách phải đăng nhập', async (x) => {
    x.s.state.paper = { json: GIAY };
    const page = await x.open('#/chup-la-hieu', { user: WHO.minh });
    await pick(x, page);
    await page.click('[data-read]');
    await page.click('[data-no]');
    await page.waitForTimeout(300);
    x.same(asked(x, 'paper').length, 0, 'từ chối thì không có lời gọi nào');
    x.same(await page.locator('.ch-photos li').count(), 1, 'ảnh vẫn còn trên máy');
    x.ok(await page.locator('[data-result]').count() === 0, 'không có kết quả');
    await page.click('[data-drop]');
    x.same(await page.locator('.ch-photos li').count(), 0, 'bỏ được ảnh');
    const guest = await x.open('#/chup-la-hieu');
    await pick(x, guest);
    await guest.click('[data-read]');
    await guest.getByText(x.t('chup.needLogin')).waitFor();
    x.same(asked(x, 'paper').length, 0, 'khách chưa gửi gì');
  }],

  ['Chụp là hiểu: hết lượt, máy chủ lỗi, chưa bật, ảnh không đọc được', async (x) => {
    x.allow(/429|502|503/);
    const page = await x.open('#/chup-la-hieu', { user: WHO.minh });
    x.s.state.paper = { status: 429, json: { error_code: 'too_many' } };
    await read(x, page);
    await page.getByText(x.t('chup.limit')).waitFor();
    x.same(await page.locator('.ch-photos li').count(), 1, 'lỗi thì ảnh vẫn còn để thử lại');
    x.s.state.paper = { status: 502, json: { error_code: 'server' } };
    await page.click('[data-read]');
    await page.getByText(x.t('chup.failed')).waitFor();
    x.s.state.paper = null;
    await page.click('[data-read]');
    await page.getByText(x.t('chup.notReady')).waitFor();
    x.s.state.paper = { json: { ...GIAY, la_gi: 5 } }; // máy chủ trả sai khuôn: web không vẽ bừa
    await page.click('[data-read]');
    await page.getByText(x.t('chup.failed')).waitFor();
    x.s.state.paper = { json: { doc_duoc: false, khong_ro: ['Ảnh quá tối'] } };
    await page.click('[data-read]');
    await page.getByText(x.t('chup.unread')).waitFor();
    await page.getByText('Ảnh quá tối').waitFor();
    x.ok(await page.locator('[data-result]').count() === 0, 'không đọc được thì không có bản giải thích');
  }],

  ['Chụp là hiểu: chữ AI có thẻ HTML chỉ hiện ra là chữ; đổi tiếng thì hỏi bằng tiếng đó', async (x) => {
    const bad = '<img src=x onerror="window.__hong=1"><script>window.__hong=1</script><b>đậm</b>';
    x.s.state.paper = { json: { ...GIAY, la_gi: bad, can_lam: [bad], han: [{ ngay: '2027-01-15', viec: bad }], can_than: [bad], khong_ro: [bad] } };
    const page = await x.open('#/chup-la-hieu', { user: WHO.minh, lang: 'en' });
    await read(x, page);
    await page.locator('[data-result]').waitFor();
    x.same(asked(x, 'paper')[0].to, 'en', 'hỏi bằng tiếng đang dùng');
    x.same(await page.locator('[data-result] :is(img, script, b:not(.ch-day))').count(), 0, 'không có thẻ nào được dựng');
    x.ok((await page.locator('[data-result]').innerText()).includes('<script>'), 'thẻ hiện ra là chữ');
    x.same(await page.evaluate(() => window.__hong ?? 0), 0, 'không có mã nào chạy');
    x.ok((await page.locator('#main').innerText()).includes(x.t('chup.mayBeWrong', {}, 'en')), 'dòng nhắc bằng tiếng Anh');
  }],

  ['Viết giúp thư: chọn loại, kể, nhận thư và bản dịch lại, sao chép', async (x) => {
    x.s.state.letter = { json: THU };
    const page = await x.open('#/viet-thu', { user: WHO.minh });
    x.ok((await page.locator('#main').innerText()).includes(x.t('thu.notLegal')), 'ghi rõ là thư thường');
    x.same(await page.locator('#main a[href="#/co-quan/lao-dong"]').count() > 0 && await page.locator('#main a[href="#/phap-luat"]').count() > 0, true, 'dẫn sang cơ quan và Pháp luật');
    await page.click('[data-write]');
    await page.getByText(x.t('thu.tooShort')).waitFor();
    x.same(asked(x, 'letter').length, 0, 'chưa kể thì chưa gửi');
    await page.click('[data-kind=bao-om]');
    x.same(await page.locator('[data-kind=bao-om]').getAttribute('aria-pressed'), 'true', 'loại đã chọn');
    await page.fill('[name=text]', 'Em bị sốt, xin anh Trần cho nghỉ từ 20/1 đến 22/1, cần gọi em số 6612 3456');
    await page.click('[data-write]');
    await page.locator('[data-out]').waitFor();
    x.same([asked(x, 'letter')[0].kind, asked(x, 'letter')[0].script, asked(x, 'letter')[0].to], ['bao-om', 'hant', 'vi'], 'gửi loại thư, phồn thể mặc định, tiếng dịch lại');
    x.same(await page.locator('[data-out]').innerText(), THU.thu, 'thư tiếng Trung');
    x.same(await page.locator('[data-out]').getAttribute('lang'), 'zh-Hant', 'đánh dấu chữ phồn thể');
    x.same(await page.locator('[data-back]').innerText(), THU.dich_lai, 'bản dịch lại');
    x.ok((await page.locator('#main').innerText()).includes(THU.luu_y[0]), 'điều nên xem lại');
    x.same(await page.locator('[data-letter] [data-action=copy]').getAttribute('data-text'), THU.thu, 'nút sao chép mang đúng lá thư');
    x.same(await page.evaluate(sideways), [], 'không tràn ngang');
    // Giản thể, và thẻ HTML trong thư chỉ là chữ.
    x.s.state.letter = { json: { ...THU, thu: `${THU.thu}<img src=x onerror="window.__hong=1">`, dich_lai: '<b>x</b> xin nghỉ' } };
    await page.click('[data-script=hans]');
    await page.click('[data-write]');
    await page.locator('[data-out][lang=zh-Hans]').waitFor();
    x.same(asked(x, 'letter')[1].script, 'hans', 'gửi kiểu chữ đã chọn');
    x.same(await page.locator('[data-letter] :is(img, b:not(.thu-check b))').count(), 0, 'thẻ trong thư không được dựng');
    x.same(await page.evaluate(() => window.__hong ?? 0), 0, 'không có mã nào chạy');
  }],

  ['Viết giúp thư: việc pháp lý thì chỉ sang cơ quan; hết lượt và lỗi báo đúng; khách phải đăng nhập', async (x) => {
    x.allow(/429|502|503/);
    const page = await x.open('#/viet-thu', { user: WHO.minh });
    const story = 'Em muốn kiện chủ ra tòa vì nợ lương ba tháng nay rồi';
    await page.fill('[name=text]', story);
    x.s.state.letter = { json: { tu_choi: 'phap_ly' } };
    await page.click('[data-write]');
    await page.locator('[data-refused]').waitFor();
    x.ok((await page.locator('[data-refused]').innerText()).includes(x.t('thu.refusedLegal')), 'nói rõ Sen chỉ viết thư thường');
    x.same(await page.locator('[data-refused] a[href="#/co-quan/lao-dong"]').count(), 1, 'dẫn sang Cục Lao động');
    x.s.state.letter = { status: 429, json: { error_code: 'too_many' } };
    await page.click('[data-write]');
    await page.getByText(x.t('thu.limit')).waitFor();
    x.s.state.letter = { status: 502, json: { error_code: 'server' } };
    await page.click('[data-write]');
    await page.getByText(x.t('thu.failed')).waitFor();
    x.s.state.letter = { json: { ...THU, thu: 'no chinese here' } };
    await page.click('[data-write]');
    await page.getByText(x.t('thu.failed')).waitFor();
    x.same(await page.inputValue('[name=text]'), story, 'lời kể vẫn còn');
    const guest = await x.open('#/viet-thu');
    await guest.fill('[name=text]', story);
    const before = asked(x, 'letter').length;
    await guest.click('[data-write]');
    await guest.getByText(x.t('thu.needLogin')).waitFor();
    x.same(asked(x, 'letter').length, before, 'khách chưa gửi gì');
  }],

  ['Chụp là hiểu, Viết giúp thư: web chính đã bật cờ nên mở được trang; xem thử chỉ có kết quả mẫu', async (x) => {
    const demo = await x.open('#/chup-la-hieu', { store: { demo: true } });
    await read(x, demo);
    await demo.locator('[data-result]').waitFor();
    x.ok((await demo.locator('#main').innerText()).includes(x.t('chup.sample')), 'ghi rõ là kết quả mẫu');
    x.same(asked(x, 'paper').length, 0, 'xem thử không gọi máy chủ');
    const paper = await x.open('#/chup-la-hieu', { host: LIVE, user: WHO.minh });
    await paper.locator('[data-stage]').waitFor();
    x.same(await paper.locator('[data-stage]').count(), 1, '#/chup-la-hieu đã mở trên web chính');
    const letter = await x.open('#/viet-thu', { host: LIVE, user: WHO.minh });
    await letter.locator('[data-letter-form]').waitFor();
    x.same(await letter.locator('[data-letter-form]').count(), 1, '#/viet-thu đã mở trên web chính');
  }],
];
