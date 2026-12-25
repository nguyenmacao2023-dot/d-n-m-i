// Trang duyệt tin đăng nhanh: chia nhóm, nút hỏi lại người đăng.
import { WHO } from '../may-chu-gia.mjs';

const row = (body, draft) => ({ id: crypto.randomUUID(), body, phone: '66123456', images: [], shots: [], created_at: new Date().toISOString(), draft });
const draft = (verdict, ask_message = '') => ({ verdict, ask_message, category: 'thanh-ly', title: `Tin ${verdict}`, description: 'Mô tả.', price: '', currency: 'MOP', area: '', attributes: [], warnings: [] });

export default [
  ['chia nhóm, hỏi qua WhatsApp, bỏ cả nhóm không nên đăng', async (x) => {
    x.s.quick.push(row('a', draft('reject')), row('b', draft('ask', 'Bạn bán giá bao nhiêu?')), row('c', draft('ready')), row('d', draft('not_listing')), row('e'));
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.locator('[data-group]').first().waitFor();
    x.same(await page.locator('[data-group]').evaluateAll((list) => list.map((g) => g.dataset.group)), ['ready', 'ask', 'waiting', 'skip'], 'Thứ tự nhóm');
    x.same(await page.locator('[data-group=ask] a[href^="https://wa.me/"]').getAttribute('href'), `https://wa.me/85366123456?text=${encodeURIComponent('Bạn bán giá bao nhiêu?')}`, 'Liên kết WhatsApp');
    page.once('dialog', (d) => d.accept());
    await page.click('[data-drop-all]');
    await x.until(() => x.s.quick.length === 3, 'Chưa bỏ đúng hai tin');
    await page.locator('[data-group=skip]').waitFor({ state: 'detached' });
    await page.click('[data-group=ask] a[href^="#/dang-tin?nhanh="]');
    await page.locator('form [data-action=copy]').waitFor();
  }],
];
