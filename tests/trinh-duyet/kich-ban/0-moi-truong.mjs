// Trang mở từ địa chỉ nào thì được nối tới đâu. Đây là thử trên bản giả lập, không thay cho việc xem mạng trên Preview thật.
import { STAGING, PRODUCTION, TIN } from '../may-chu-gia.mjs';

const PAGES = ['#/kham-pha?tab=mua-ban', `#/tin/${TIN.xe}`, '#/cua-hang'];
const forced = (page) => page.evaluate(async (host) => {
  const f = await fetch(`https://${host}/rest/v1/listings?select=id`).then(() => 'đi được', () => 'bị chặn');
  const img = await new Promise((done) => { const i = new Image(); i.onload = () => done('đi được'); i.onerror = () => done('bị chặn'); i.src = `https://${host}/storage/v1/object/public/a/b.png`; });
  return [f, img];
}, PRODUCTION);
const blocked = async (x, page) => { x.allow(/Content Security Policy|violates the document/); const before = x.problems.length; x.same(await forced(page), ['bị chặn', 'bị chặn'], 'Cố gọi thẳng database thật'); x.same(x.problems.length, before, 'Số yêu cầu lọt ra khỏi trình duyệt'); };

export default [
  ['Preview chính thức chỉ nối staging, gọi thẳng Production thì trình duyệt chặn', async (x) => {
    const page = await x.open('#/', { host: 'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app' });
    for (const p of PAGES) await x.go(page, p);
    x.ok(x.s.log.length > 0, `Không có yêu cầu nào tới ${STAGING}`);
    await blocked(x, page);
  }],
  ...['d-n-m-i-a1b2c3d4e-nguyenmacao.vercel.app', 'd-n-m-i-git-main-nguyenmacao.vercel.app', 'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app.gia-mao.com'].map((host) => [`Địa chỉ ngoài danh sách không nối database nào: ${host}`, async (x) => {
    x.allow(/./); // trang không tải được dữ liệu nên có báo lỗi; điều cần thử là không có yêu cầu nào đi ra
    const page = await x.open('#/', { host });
    for (const p of PAGES) await x.go(page, p);
    x.same(x.s.log.length, 0, 'Số yêu cầu tới database');
    x.ok(await page.getByText(x.t('error.noDatabase')).first().isVisible(), 'Không nói cho người xem biết bản này chưa nối dữ liệu');
    await blocked(x, page);
  }]),
];
