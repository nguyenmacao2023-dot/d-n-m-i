// Khách chưa đăng nhập chỉ thấy tên của người có hồ sơ công khai và đang có tin, bài công khai (supabase/proposals/authors_private.sql).
// Hoa: hồ sơ riêng tư, có một tin rao. Sếp: hồ sơ công khai, chưa đăng gì. Lan, Minh: công khai, có tin và bài.
import { WHO, TIN, POST } from '../may-chu-gia.mjs';

const open = (x, hash, options = {}) => { x.s.state.hasPrivateAuthors = true; return x.open(hash, options); };
const main = (page) => page.locator('#main').innerText();

export default [
  ['khách: tin của hồ sơ riêng tư hiện dưới tên chung, đăng nhập rồi mới thấy tên', async (x) => {
    const page = await open(x, `#/tin/${TIN.hoa}`);
    await page.locator('.tin-seller').waitFor();
    x.same((await page.locator('.tin-seller b').first().innerText()).trim(), x.t('member'), 'Tên người đăng với khách');
    x.ok(!(await main(page)).includes('Lê Hoa'), 'Khách vẫn đọc được tên của hồ sơ riêng tư');
    const minh = await open(x, `#/tin/${TIN.hoa}`, { user: WHO.minh });
    await minh.locator('.tin-seller').waitFor();
    x.same((await minh.locator('.tin-seller b').first().innerText()).trim(), 'Lê Hoa', 'Tên người đăng với thành viên');
  }],
  ['khách: trang hồ sơ của người riêng tư hoặc chưa đăng gì chỉ mời đăng nhập, không lộ tên', async (x) => {
    const page = await open(x, `#/nguoi-dung/${WHO.hoa}`);
    await page.getByText(x.t('person.signIn')).waitFor();
    x.ok(!(await main(page)).includes('Lê Hoa') && !(await main(page)).includes('Lời giới thiệu riêng'), 'Lộ tên hoặc lời giới thiệu của hồ sơ riêng tư');
    x.same((await page.locator('.person-head h2').innerText()).trim(), x.t('member'), 'Tên trên trang hồ sơ');
    await x.go(page, `#/nguoi-dung/${WHO.sep}`);
    await page.getByText(x.t('person.signIn')).waitFor();
    x.ok(!(await main(page)).includes('Quản Trị Viên'), 'Lộ tên của người chưa đăng gì');
    x.same(await page.locator('#main [data-action=chat]').count(), 0, 'Còn nút nhắn tin');
  }],
  ['khách: người có tin và bài công khai vẫn hiện tên như cũ', async (x) => {
    const page = await open(x, `#/nguoi-dung/${WHO.lan}`);
    await page.locator('.person-head h2').waitFor();
    x.same((await page.locator('.person-head h2').innerText()).trim(), 'Nguyễn Thị Lan', 'Tên trên trang hồ sơ');
    x.ok((await main(page)).includes('Bán đồ cũ ở Taipa'), 'Mất lời giới thiệu của hồ sơ công khai');
    await x.go(page, `#/bai/${POST.hoi}`);
    await page.locator('.post-author').first().waitFor();
    x.ok((await page.locator('.post-author').first().innerText()).includes('Trần Minh'), 'Mất tên tác giả bài công khai');
    await x.go(page, `#/tin/${TIN.xe}`);
    await page.locator('.tin-seller').waitFor();
    x.ok((await page.locator('.tin-seller').innerText()).includes('Nguyễn Thị Lan'), 'Mất tên người bán');
  }],
  ['thành viên đã đăng nhập thấy tên mọi người như trước', async (x) => {
    const page = await open(x, `#/nguoi-dung/${WHO.sep}`, { user: WHO.minh });
    await page.locator('.person-head h2').waitFor();
    x.same((await page.locator('.person-head h2').innerText()).trim(), 'Quản Trị Viên', 'Tên trên trang hồ sơ');
    await x.go(page, `#/nguoi-dung/${WHO.hoa}`);
    await page.getByText(x.t('person.private')).waitFor();
    x.same((await page.locator('.person-head h2').innerText()).trim(), 'Lê Hoa', 'Tên của hồ sơ riêng tư với thành viên');
  }],
  ['database chưa chạy bản vá: khách thấy như cũ, trang không hỏng', async (x) => {
    x.s.state.hasPrivateAuthors = false;
    const page = await x.open(`#/nguoi-dung/${WHO.hoa}`);
    await page.getByText(x.t('person.private')).waitFor();
    x.same((await page.locator('.person-head h2').innerText()).trim(), 'Lê Hoa', 'Tên của hồ sơ riêng tư');
  }],
];
