// Xóa tài khoản mà mất câu trả lời: lần sau biết phiên không còn thì nháp trên máy cũng phải được dọn.
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['xóa tài khoản mất câu trả lời: bấm lại, hoặc tải lại trang, đều dọn nháp; phiên hết hạn thường thì giữ nháp', async (x) => {
    x.allow(/functions\/v1\/account/, /ERR_FAILED/, /401/);
    const draft = { userId: WHO.lan, values: { title: 'Nháp của tôi' } };
    for (const [lose, reload] of [[true, false], [true, true], [false, false]]) {
      const page = await x.open('#/xoa-tai-khoan', { user: WHO.lan, store: { 'draft:listing': draft } });
      let calls = 0;
      await page.route('**/functions/v1/account', (route) => {
        calls += 1;
        if (lose && calls === 1) return route.abort('failed');
        return route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, json: { code: 'sign_in' } });
      });
      const send = async () => {
        await page.fill('[data-delete] [name=password]', 'mat-khau-gi-do');
        if (!await page.isChecked('[data-delete] [name=sure]')) await page.check('[data-delete] [name=sure]');
        await page.click('[data-delete] .btn-danger');
      };
      await send();
      if (lose) {
        await page.locator('[data-delete] [data-problem]').filter({ hasText: x.t('error.network') }).waitFor();
        if (reload) await page.evaluate(() => localStorage.removeItem('ctm17:auth')); // máy chủ đã bỏ phiên của tài khoản đã xóa
        if (reload) { await page.reload(); await x.ready(page); } else await send();
      }
      await page.locator('[data-delete]').waitFor({ state: 'detached' });
      const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:draft:listing')));
      x.same(kept, lose ? null : draft, lose ? (reload ? 'Nháp còn sau khi tải lại' : 'Nháp còn sau khi bấm lại') : 'Mất nháp khi chỉ hết phiên');
      await page.context().close();
    }
  }],
];
