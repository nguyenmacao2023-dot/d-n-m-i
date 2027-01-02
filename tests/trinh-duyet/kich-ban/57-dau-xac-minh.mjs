// Dấu xác minh của cửa hàng: đổi số điện thoại, địa chỉ, nghề hay dời ghim cũng mất dấu, không chỉ đổi tên (supabase/proposals/badge_reset.sql).
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const row = (x) => x.s.db.stores.find((r) => r.id === STORE);
const edit = async (x, options = {}) => { x.s.state.hasBadgeReset = options.old !== true; const page = await x.open(`#/cua-hang/${STORE}/sua`, { user: WHO.quan, ...options }); await page.locator('[data-store] [name=name]').waitFor(); return page; };
const save = async (x, page, done) => { await page.locator('[data-store] [type=submit]').click(); await x.until(done, 'Chưa lưu được cửa hàng'); };

export default [
  ['quán đã xác minh: biểu mẫu báo trước những thay đổi làm mất dấu', async (x) => {
    const page = await edit(x);
    x.same((await page.locator('[data-store] [data-field=name] small').innerText()).trim(), x.t('store.editVerified'), 'Lời báo dưới ô tên');
  }],
  ['web chính đã có bản vá: báo đủ các thay đổi làm mất dấu', async (x) => {
    const page = await edit(x, { host: LIVE });
    x.same((await page.locator('[data-store] [data-field=name] small').innerText()).trim(), x.t('store.editVerified'), 'Lời báo dưới ô tên');
  }],
  ['đổi số điện thoại thì mất dấu xác minh và thôi nổi', async (x) => {
    Object.assign(row(x), { boost_until: new Date(Date.now() + 3600000).toISOString() });
    const page = await edit(x);
    await page.locator('[data-store] [name=phone]').fill('+853 6399 0000');
    await save(x, page, () => row(x).phone.replace(/\D/g, '') === '85363990000');
    x.same([row(x).is_verified, row(x).boost_until], [false, null], 'Đổi số mà còn dấu');
  }],
  ['đổi địa chỉ cũng mất dấu', async (x) => {
    const page = await edit(x);
    await page.locator('[data-store] [name=address]').fill('Rua do Regedor 9');
    await save(x, page, () => row(x).address === 'Rua do Regedor 9');
    x.same(row(x).is_verified, false, 'Đổi địa chỉ mà còn dấu');
  }],
  ['sửa mô tả hay viết lại số điện thoại khác kiểu thì dấu còn nguyên', async (x) => {
    const page = await edit(x);
    await page.locator('[data-store] [name=description]').fill('Phở bò, phở gà, mở từ sáng sớm');
    await page.locator('[data-store] [name=phone]').fill('+85363331111');
    await save(x, page, () => row(x).description === 'Phở bò, phở gà, mở từ sáng sớm');
    x.same(row(x).is_verified, true, 'Sửa mô tả mà mất dấu');
  }],
  ['database chưa chạy bản vá: đổi số điện thoại vẫn giữ dấu như cũ', async (x) => {
    const page = await edit(x, { old: true });
    await page.locator('[data-store] [name=phone]').fill('+853 6399 0000');
    await save(x, page, () => row(x).phone.replace(/\D/g, '') === '85363990000');
    x.same(row(x).is_verified, true, 'Bộ giả không giống database cũ');
  }],
];
