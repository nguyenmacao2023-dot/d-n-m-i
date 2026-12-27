// Cốc Cốc và các tiện ích chặn quảng cáo giấu mọi khung có tên giống quảng cáo (danh sách EasyList). Tin rao của web không được dính.
import { WHO, TIN } from '../may-chu-gia.mjs';

const HIDDEN = ['is-ad', 'ad-card', 'ad-bar', 'ad-head', 'ad-top', 'ad-body', 'ad-content', 'ad-meta', 'ad-title', 'ad-box', 'ad-item', 'ads', 'advert', 'advertisement', 'banner-ad', 'sponsored'];
const block = (page) => page.addStyleTag({ content: `${HIDDEN.map((c) => `.${c}, #${c}`).join(',')} { display: none !important; }` });

export default [
  ['chặn quảng cáo: mở tin vẫn thấy tiêu đề, giá, nội dung và nút liên hệ', async (x) => {
    const page = await x.open('#/', { user: WHO.minh });
    await block(page);
    await x.go(page, `#/tin/${TIN.xe}`);
    for (const part of ['.detail h1', '.detail-price', '.detail-desc', '.action-bar .btn']) x.ok(await page.locator(part).first().isVisible(), `Bị giấu: ${part}`);
  }],
  ['chặn quảng cáo: người duyệt bấm Xem trước tin vẫn thấy tin', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'nội dung gốc', phone: '66123456', images: [], shots: [], created_at: new Date().toISOString(),
      draft: { verdict: 'ready', category: 'thanh-ly', title: 'Bán vali cỡ lớn', description: 'Vali còn tốt.', price: '200', currency: 'MOP', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] } });
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep, width: 1366, height: 650 });
    await block(page);
    await page.click('[data-see]');
    for (const part of ['h1', '.detail-price', '.detail-desc']) x.ok(await page.locator(`[data-preview] ${part}`).isVisible(), `Bị giấu: ${part}`);
  }],
];
