// Thiệp của Sen (#/thiep): chọn dịp và tiếng, lời nhắn riêng, ảnh xuất ra, đường dẫn chia sẻ và bản người nhận mở. Mọi thứ chạy trên máy, không gọi database.
import { LIVE } from '../khung.mjs';

const NOTE = 'Gửi mẹ: con ở Macao vẫn khỏe, Tết này con nhớ nhà lắm.';
/** Đợi tấm thiệp vẽ xong đúng dịp, đúng tiếng; trả về chữ mô tả cho máy đọc màn hình. */
async function drawn(page, dip, tieng) {
  await page.waitForFunction(([d, g]) => { const c = document.querySelector('#main [data-card]'); return c && (!d || (c.dataset.dip === d && c.dataset.tieng === g)) && c.dataset.drawn; }, [dip, tieng]);
  return page.locator('#main [data-card]').getAttribute('aria-label');
}
/** Đợi lượt vẽ kế tiếp xong (sau khi gõ lời nhắn). */
const redrawn = async (page, act) => { const before = await page.locator('#main [data-card]').getAttribute('data-drawn'); await act(); await page.waitForFunction((b) => document.querySelector('#main [data-card]').dataset.drawn !== b, before); };
/** Đọc một ảnh thiệp (đường dẫn blob của nút Lưu ảnh, hoặc tệp đã đưa cho bảng chia sẻ): kích thước thật, số màu khác nhau (ảnh trống chỉ có một màu),
    số điểm sáng trong vùng chữ (có lời nhắn thì nhiều hơn hẳn) và số điểm sáng ở sát mép (phải bằng 0: chữ không được chạm mép). */
const look = (page, shared = null) => page.evaluate(async (at) => {
  const a = document.querySelector('#main [data-save]');
  const image = new Image();
  image.src = at === null ? a.href : URL.createObjectURL(window.sharedFiles[at]);
  await image.decode();
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  c.drawImage(image, 0, 0);
  const d = c.getImageData(0, 0, w, h).data;
  const white = (x, y) => { const i = (y * w + x) * 4; return d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232; };
  const colors = new Set();
  for (let y = 20; y < h; y += 45) for (let x = 20; x < w; x += 45) { const i = (y * w + x) * 4; colors.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); }
  let [bright, edge] = [0, 0];
  for (let y = 480; y < 1226; y += 2) { for (let x = 90; x < w - 90; x += 2) if (white(x, y)) bright += 1; for (const x of [44, 52, 60, w - 60, w - 52, w - 44]) if (white(x, y)) edge += 1; }
  return { width: w, height: h, colors: colors.size, bright, edge, name: a?.download };
}, shared);
const saved = (page) => look(page);
/** Thay navigator.share bằng bản ghi lại lời gọi, vì máy thử không có bảng chia sẻ. files: máy có gửi được tệp không. */
const fakeShare = (files) => `window.shared = []; window.sharedFiles = []; navigator.canShare = (d) => ${files} && Boolean(d?.files?.length); navigator.share = async (d) => { window.sharedFiles.push(...(d.files ?? [])); window.shared.push({ title: d.title ?? '', text: d.text ?? '', url: d.url ?? '', files: (d.files ?? []).map((f) => [f.name, f.type, f.size]) }); };`;
const noShare = 'delete Navigator.prototype.share; delete Navigator.prototype.canShare;';

export default [
  ['Thiệp của Sen: sáu dịp, năm thứ tiếng; chọn dịp và tiếng thì thiệp đổi theo; lời nhắn hiện trên thiệp, có đếm chữ và giới hạn', async (x) => {
    const page = await x.open('#/thiep', { width: 390, before: fakeShare(true) });
    x.same(await page.locator('#main button[data-dip]').allTextContents(), ['Tết Nguyên đán', 'Năm mới', 'Lebaran', 'Giáng sinh', 'Sinh nhật', 'Cảm ơn']);
    x.same(await page.locator('#main button[data-tieng]').allTextContents(), ['Tiếng Việt', '简体中文', '繁體中文', 'Indonesia', 'Filipino', 'English']);
    x.same(await page.locator('#main button[data-tieng][aria-pressed=true]').getAttribute('data-tieng'), 'vi', 'Mặc định là tiếng của giao diện');
    await page.locator('#main [data-dip=tet]').click();
    x.ok((await drawn(page, 'tet', 'vi')).includes('Chúc mừng năm mới'), 'Tết, tiếng Việt');
    await page.locator('#main [data-tieng=id]').click();
    x.ok((await drawn(page, 'tet', 'id')).includes('Selamat Tahun Baru Imlek'), 'Tết, tiếng Indonesia');
    await page.locator('#main [data-dip=lebaran]').click();
    x.ok((await drawn(page, 'lebaran', 'id')).includes('Selamat Idul Fitri'), 'Lebaran, tiếng Indonesia');
    await page.locator('#main [data-tieng=zh-CN]').click();
    x.ok((await drawn(page, 'lebaran', 'zh-CN')).includes('开斋节快乐'), 'Lebaran, tiếng Trung');
    await page.locator('#main button[data-tieng=zh-TW]').click();
    x.ok((await drawn(page, 'lebaran', 'zh-TW')).includes('開齋節快樂'), 'Lebaran, chữ phồn thể');
    x.ok((await page.locator('#main [data-link]').getAttribute('data-text')).endsWith('#/thiep?dip=lebaran&tieng=zh-TW'), 'Đường dẫn thiệp phồn thể');
    await page.locator('#main [data-dip=giang-sinh]').click(); await page.locator('#main [data-tieng=tl]').click();
    x.ok((await drawn(page, 'giang-sinh', 'tl')).includes('Maligayang Pasko'), 'Giáng sinh, tiếng Filipino');
    await page.locator('#main [data-dip=sinh-nhat]').click(); await page.locator('#main [data-tieng=en]').click();
    x.ok((await drawn(page, 'sinh-nhat', 'en')).includes('Happy birthday'), 'Sinh nhật, tiếng Anh');
    x.same(await page.locator('#main button[data-dip][aria-pressed=true]').count(), 1, 'Chỉ một dịp đang chọn');
    x.same(await page.locator('#main button[data-tieng][aria-pressed=true]').count(), 1, 'Chỉ một tiếng đang chọn');
    // Màu thiệp đổi theo dịp: điểm ảnh góc trên của Sinh nhật khác của Tết.
    const corner = () => page.locator('#main [data-card]').evaluate((c) => [...c.getContext('2d').getImageData(60, 700, 1, 1).data].slice(0, 3).join());
    const birthday = await corner();
    await page.locator('#main [data-dip=tet]').click(); await drawn(page, 'tet', 'en');
    x.ok(birthday !== await corner(), `Màu thiệp không đổi theo dịp: ${birthday}`);
    await redrawn(page, () => page.fill('#main textarea[name=note]', NOTE));
    x.ok((await drawn(page, 'tet', 'en')).includes(NOTE), 'Lời nhắn có trong mô tả thiệp');
    x.same(await page.locator('#main [data-count]').innerText(), x.t('thiep.count', { n: [...NOTE].length, max: 120 }));
    x.same(await page.locator('#main textarea[name=note]').getAttribute('maxlength'), '120');
    x.same(await page.locator('#main textarea[name=note]').getAttribute('required'), null, 'Lời nhắn không bắt buộc');
    // Rời trang rồi quay lại: thiệp đang soạn còn nguyên; không có gì ghi xuống máy.
    await x.go(page, '#/song-o-macao'); await x.go(page, '#/thiep');
    x.same(await page.locator('#main textarea[name=note]').inputValue(), NOTE, 'Quay lại trang mất lời nhắn');
    x.same(await page.locator('#main button[data-dip][aria-pressed=true]').getAttribute('data-dip'), 'tet');
    x.same(await page.evaluate((note) => Object.keys(localStorage).filter((k) => localStorage.getItem(k).includes(note.slice(0, 12)) || /thiep/.test(k)), NOTE), [], 'Lời nhắn không được ghi xuống máy');
  }],
  ['Thiệp của Sen: ảnh xuất ra 1080×1350, không trống; lời nhắn dài nhất, chuỗi không dấu cách và mã HTML đều không tràn khung, không thành thẻ', async (x) => {
    const page = await x.open('#/thiep', { width: 360, before: fakeShare(true) });
    await page.locator('#main [data-dip=tet]').click(); await drawn(page, 'tet', 'vi');
    const plain = await saved(page);
    x.same([plain.width, plain.height, plain.name], [1080, 1350, 'thiep-cua-sen.jpg']);
    x.ok(plain.colors >= 25 && plain.bright > 100, `Ảnh trống hoặc không có chữ: ${plain.colors} màu, ${plain.bright} điểm sáng`);
    x.same(plain.edge, 0, 'Chữ chạm mép thiệp');
    x.same(await page.locator('#main [data-card]').evaluate((c) => [c.width, c.height]), [1080, 1350], 'Khung xem trước');
    for (const note of ['Ấ'.repeat(120), 'W'.repeat(120), '謝'.repeat(120), `<img src=x onerror="window.hacked=1"><b>đậm</b> ${'chúc mừng '.repeat(9)}`]) {
      await redrawn(page, () => page.fill('#main textarea[name=note]', note));
      const shot = await saved(page);
      x.same([shot.width, shot.height], [1080, 1350], note.slice(0, 8));
      x.same(shot.edge, 0, `Lời nhắn tràn ra mép thiệp: ${note.slice(0, 8)}`);
      x.ok(shot.bright > plain.bright * 1.5, `Lời nhắn không được vẽ lên ảnh: ${note.slice(0, 8)} (${shot.bright} so với ${plain.bright})`);
    }
    x.same(await page.evaluate(() => [window.hacked ?? null, document.querySelectorAll('#main .thiep img, #main .thiep b:not(.count)').length]), [null, 0], 'Lời nhắn bị chèn thành HTML');
    x.same(await page.locator('#main textarea[name=note]').evaluate((e) => e.value.length), 120, 'Ô nhập giữ đúng giới hạn');
    x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Tràn ngang 360');
    const box = await page.locator('#main [data-card]').boundingBox();
    x.ok(box.width <= 360 && Math.abs(box.height / box.width - 1.25) < 0.02, `Khung thiệp méo: ${box.width}×${box.height}`);
    for (const b of await page.locator('#main .thiep :is(button, a.btn)').all()) { const r = await b.boundingBox(); x.ok(r.height >= 44, `Vùng chạm thấp ${r.height}: ${await b.innerText()}`); }
  }],
  ['Thiệp của Sen: Gửi đưa tệp ảnh cho bảng chia sẻ; đường dẫn chỉ có dịp và tiếng, không có lời nhắn; máy không gửi được tệp thì gửi đường dẫn; không có gì thì ẩn nút', async (x) => {
    const page = await x.open('#/thiep', { before: fakeShare(true) });
    await page.locator('#main [data-dip=lebaran]').click(); await page.locator('#main [data-tieng=id]').click(); await drawn(page, 'lebaran', 'id');
    await page.fill('#main textarea[name=note]', NOTE);
    await page.locator('#main [data-send]').click(); // bấm ngay khi vừa gõ: ảnh gửi đi vẫn phải có lời nhắn
    await page.waitForFunction(() => window.shared.length === 1);
    const [sent] = await page.evaluate(() => window.shared);
    x.same(sent.files.map(([name, type]) => [name, type]), [['thiep-cua-sen.jpg', 'image/jpeg']], 'Gửi tệp ảnh');
    const [file, shown] = [await look(page, 0), await saved(page)];
    x.same([file.width, file.height], [1080, 1350], 'Tệp gửi đi');
    x.ok(file.bright === shown.bright && file.bright > 2500, `Tệp gửi đi phải là ảnh mới nhất, đã có lời nhắn: ${file.bright} so với ${shown.bright}`);
    const link = await page.locator('#main [data-link]').getAttribute('data-text');
    x.ok(link.endsWith('#/thiep?dip=lebaran&tieng=id'), link);
    x.ok(sent.text.includes(link) && sent.text.includes('Selamat Idul Fitri'), sent.text);
    for (const text of [link, sent.text, sent.url, await page.evaluate(() => location.href)]) x.ok(!/Macao|khỏe|kh%E1|me%3A|G%E1%BB%ADi|loi|note/i.test(text.replace(/^https?:\/\/[^#]+/, '')), `Lời nhắn lọt vào đường dẫn: ${text}`);
    await page.locator('#main [data-link]').click();
    x.same(await page.evaluate(() => navigator.clipboard.readText()), link, 'Chép đường dẫn');
    await page.context().close();

    const linkOnly = await x.open('#/thiep', { before: fakeShare(false) });
    await linkOnly.locator('#main [data-dip=cam-on]').click(); await drawn(linkOnly, 'cam-on', 'vi');
    await linkOnly.fill('#main textarea[name=note]', NOTE);
    await linkOnly.locator('#main [data-send]').click();
    await linkOnly.waitForFunction(() => window.shared.length === 1);
    const [byLink] = await linkOnly.evaluate(() => window.shared);
    x.same(byLink.files, [], 'Máy không gửi được tệp');
    x.ok(byLink.url.endsWith('#/thiep?dip=cam-on&tieng=vi') && byLink.text === 'Xin cảm ơn', JSON.stringify(byLink));
    await linkOnly.context().close();

    const none = await x.open('#/thiep', { before: noShare });
    await drawn(none);
    x.same(await none.locator('#main [data-send]').isHidden(), true, 'Máy không có chia sẻ thì ẩn nút Gửi');
    x.same(await none.locator('#main [data-save]').isVisible(), true, 'Vẫn lưu được ảnh');
    x.same((await saved(none)).width, 1080);
  }],
  ['Thiệp của Sen: người nhận mở đường dẫn thấy đúng thiệp và nút Làm thiệp của bạn; đường dẫn lạ không gây lỗi; có lối vào ở Đời sống và Tất cả chức năng; web chính cũng mở được', async (x) => {
    const page = await x.open('#/thiep?dip=giang-sinh&tieng=tl', { lang: 'en', width: 360, before: fakeShare(true) });
    x.ok((await drawn(page)).includes('Maligayang Pasko'), 'Thiệp người nhận thấy');
    x.same(await page.locator('#main :is(textarea, [data-send], [data-save], button[data-dip])').count(), 0, 'Bản người nhận không có phần soạn');
    x.same(await page.locator('#main [data-make]').innerText(), x.t('thiep.make', {}, 'en'));
    x.ok(await page.locator('#main [data-card]').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 997) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); return seen.size > 20; }), 'Thiệp người nhận trống');
    x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Tràn ngang 360');
    await page.locator('#main [data-make]').click();
    await page.waitForFunction(() => location.hash === '#/thiep');
    await drawn(page, 'giang-sinh', 'en');
    x.same(await page.locator('#main button[data-dip][aria-pressed=true]').getAttribute('data-dip'), 'giang-sinh', 'Bắt đầu từ dịp vừa xem');
    x.same(await page.locator('#main textarea[name=note]').inputValue(), '');
    // Đường dẫn bị sửa: mã dịp lạ thì ra trang soạn thiệp, mã tiếng lạ thì thiệp tiếng Việt; lời nhắn nhét vào đường dẫn bị bỏ qua.
    await x.go(page, '#/thiep?dip=sinh-nhat&tieng=zh-TW');
    x.ok((await drawn(page, 'sinh-nhat', 'zh-TW')).includes('生日快樂'), 'Người nhận mở thiệp phồn thể');
    await x.go(page, '#/thiep?dip=%3Cscript%3E&tieng=id');
    x.same(await page.locator('#main button[data-dip]').count(), 6, 'Mã dịp lạ');
    await x.go(page, '#/thiep?dip=tet&tieng=xx&loi=%3Cb%3Ehack%3C%2Fb%3E');
    x.same(await drawn(page), x.t('thiep.alt', { wish: 'Chúc mừng năm mới' }, 'en'), 'Mã tiếng lạ; lời nhắn trong đường dẫn không được vẽ');
    await page.context().close();

    const app = await x.open('#/song-o-macao');
    await app.locator('#main .tl-list a[href="#/thiep"]').click();
    await app.waitForFunction(() => location.hash === '#/thiep');
    x.same(await app.locator('#nav a[aria-current]').getAttribute('href'), '#/song-o-macao', 'Thanh dưới đánh dấu Đời sống');
    await x.go(app, '#/danh-muc');
    x.same(await app.locator('#main a.func[href="#/thiep"]').innerText(), 'Thiệp của Sen');
    await app.context().close();

    const live = await x.open('#/thiep', { host: LIVE, before: fakeShare(true) });
    await drawn(live);
    x.same((await saved(live)).width, 1080, 'Web chính');
    await x.go(live, '#/danh-muc');
    x.same(await live.locator('#main a.func[href="#/thiep"]').count(), 1, 'Lối vào trên web chính');
  }],
  ['Thiệp của Sen: năm ngôn ngữ giao diện, nền tối, cỡ chữ Rất to ở 360px: không tràn, chữ từ 14px, không lọt khóa từ điển', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/thiep', { lang, width: 360, store: { theme: 'dark', textSize: 'rat-to' }, before: fakeShare(true) });
      await drawn(page);
      x.same(await page.locator('#main h1').innerText(), x.t('thiep.title', {}, lang), lang);
      x.ok(!/thiep\.[a-zA-Z]/.test(await page.locator('#main').innerText()), `${lang}: lọt khóa từ điển`);
      x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${lang}: tràn ngang`);
      const small = await page.locator('#main .thiep :is(p, span, small, button, a, h2, textarea)').evaluateAll((all) => all.filter((e) => e.offsetParent && e.innerText?.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.innerText.slice(0, 20)} ${getComputedStyle(e).fontSize}`));
      x.same(small, [], `${lang}: chữ nhỏ hơn 14px`);
      const cut = await page.locator('#main .thiep :is(.chip, .btn)').evaluateAll((all) => all.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText));
      x.same(cut, [], `${lang}: chữ trên nút bị cắt`);
      await page.context().close();
    }
  }],
];
