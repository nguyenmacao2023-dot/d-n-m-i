// Thao tác dùng chung cho các bài về tin đăng. Tìm ô theo name, nút theo chữ hoặc vai, không theo lớp css.
import { readFile } from 'node:fs/promises';
import { Failure, LIVE } from './khung.mjs';

export const main = (page, sel) => page.locator(`#main ${sel}`).first();
/** Ngày yyyy-mm-dd theo giờ Macao, cách hôm nay n ngày. */
export const day = (n) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10);
/** Ngày như người Việt đọc, có hoặc không có số 0 đứng trước. */
export const readable = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new RegExp(`\\b0?${d}[/.-]0?${m}[/.-]${y}\\b`); };
export const has = (text, part) => (part instanceof RegExp ? part.test(text) : text.toLocaleLowerCase('vi').includes(part.toLocaleLowerCase('vi')));

/** Điền một ô bất kể nó là chữ, danh sách chọn, nút tròn hay ô đánh dấu. Ô chọn nhiều nhận mảng; ô bật tắt nhận true/false. */
export async function put(form, name, value) {
  const box = form.locator(`[name="${name}"]`);
  await box.first().waitFor({ state: 'attached', timeout: 1500 }).catch(() => { throw new Failure(`Form không có ô [name=${name}]`); });
  const [tag, type] = await box.first().evaluate((e) => [e.tagName, e.type]);
  if (tag === 'SELECT') {
    const list = await box.first().locator('option').evaluateAll((o) => o.map((e) => e.value));
    if (!list.includes(value)) throw new Failure(`Ô ${name} không có lựa chọn "${value}", chỉ có: ${list.join(' | ')}`);
    await box.first().selectOption(value);
  } else if (['checkbox', 'radio'].includes(type)) {
    const flag = typeof value === 'boolean';
    for (const v of [value].flat()) {
      const one = flag ? box.first() : form.locator(`[name="${name}"][value="${v}"]`);
      if (!await one.count()) throw new Failure(`Ô ${name} không có lựa chọn "${v}"`);
      if (await one.isChecked() === (flag ? v : true)) continue;
      const label = form.locator('label').filter({ has: one.page().locator(flag ? `[name="${name}"]` : `[name="${name}"][value="${v}"]`) });
      await ((await label.count()) ? label.first() : one).click();
    }
  } else await box.first().fill(String(value));
}
export async function putAll(form, values) { for (const [name, value] of Object.entries(values)) await put(form, name, value); }
/** Mọi giá trị form đang giữ, để so trước và sau. */
export const snapshot = (form) => form.evaluate((f) => { const out = {}; for (const [k, v] of new FormData(f)) if (typeof v === 'string') (out[k] ??= []).push(v); return out; });
/** Tên các ô đang có lời báo lỗi. */
export const wrongFields = (form) => form.locator('[data-field]').evaluateAll((list) => list.filter((e) => e.querySelector('.error')?.textContent.trim()).map((e) => e.dataset.field).sort());
export const seen = (form, name) => form.locator(`[name="${name}"]`).first().isVisible();

export const saves = (x) => x.s.calls(/rpc\/save_listing/);
export const row = (x, id) => x.s.db.listings.find((l) => l.id === id);
/** Bấm gửi, đợi máy chủ nhận đúng một lần và trang tin mở ra. Trả về { id, data } như máy chủ nhận. */
export async function send(x, page) {
  const before = saves(x).length;
  const form = page.locator('form[data-post]');
  await form.locator('[type=submit]').click();
  await x.until(async () => saves(x).length > before || (await wrongFields(form).catch(() => [])).length, 'Bấm gửi mà không có gì xảy ra');
  if (saves(x).length === before) throw new Failure(`Bị chặn ở ô: ${await wrongFields(form)}`);
  const { p_id: id, p_data: data } = saves(x).at(-1).body;
  await main(page, `[data-action=manage-listing][data-id="${id}"]`).waitFor(); // trang tin của mình, không phải form vừa gửi còn nằm đó
  x.same(await page.evaluate(() => location.hash), `#/tin/${id}`, 'Địa chỉ sau khi gửi');
  x.same(saves(x).length, before + 1, 'Số lần gửi');
  return { id, data };
}
/** Mở form đăng tin ở một danh mục, điền sẵn các ô chung hợp lệ. */
export async function newPost(x, page, category, more = {}) {
  if (!await page.evaluate(() => location.hash.startsWith('#/dang-tin'))) await x.go(page, '#/dang-tin?cach=tu-dien');
  const form = page.locator('form[data-post]');
  await form.locator('[name=category]').selectOption(category);
  await x.more(form);
  await putAll(form, { title: 'Tin thử của người dùng', description: 'Mô tả đủ dài để đăng được tin này.', phone: '+853 6200 2222', ...more });
  return form;
}
/** Từ trang tin của mình, bấm Sửa. */
export async function openEdit(page, id) { await main(page, `a[href="#/tin/${id}/sua"]`).click(); const form = page.locator('form[data-post]'); await form.waitFor(); return form; }

const cards = (page) => page.locator('#main [data-results] a[href^="#/tin/"]').evaluateAll((a) => [...new Set(a.map((e) => e.hash.slice(6)))].sort());
/** Danh sách kết quả phải đúng bằng các tin này, không thừa không thiếu. */
export async function shows(x, page, ids, what) {
  const name = (key) => row(x, key)?.title ?? key;
  const want = [...ids].sort();
  let got = [];
  await x.until(async () => { got = await cards(page); return JSON.stringify(got) === JSON.stringify(want); }, '').catch(() => { throw new Failure(`${what}: cần [${want.map(name).join('; ')}], thấy [${got.map(name).join('; ')}]`); });
}
export async function openFilters(page) { await main(page, '[data-open-filters]').click(); const form = page.locator('#sheet[open] [data-filter-form]'); await form.waitFor(); return form; }
export async function filter(page, values) {
  const form = await openFilters(page);
  await putAll(form, values);
  await form.locator('button:not([type=button])').click();
  await form.waitFor({ state: 'hidden' });
}
export async function clearFilters(page) { const form = await openFilters(page); await form.locator('[data-clear]').click(); await form.waitFor({ state: 'hidden' }); }
export const queryOf = (page) => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] ?? '')));
/** Chữ người dùng thấy ở một thẻ tin, trong danh sách. */
export async function cardText(page, id) { const card = page.locator('#main article').filter({ has: page.locator(`a[href="#/tin/${id}"]`) }).first(); await card.waitFor(); return card.innerText(); }
export const mainText = (page) => page.locator('#main').innerText();
export async function manage(page, id) { await main(page, `[data-action=manage-listing][data-id="${id}"]`).click(); await page.locator('#sheet[open] [data-action=ask-delete]').waitFor(); return page.locator('#sheet[open]'); }

/** Mở web chính với một tính năng bị tắt (như khi phải gỡ gấp): chỉ đổi một chữ trong LIVE_READY. */
export async function openWithout(x, name, hash, options) {
  const page = await x.open('#/quyen', { host: LIVE, ...options });
  const code = await readFile(new URL('../../js/core/config.js', import.meta.url), 'utf8');
  x.ok(code.includes(`${name}: true`), `config.js phải đang bật ${name}`);
  await page.route('**/js/core/config.js*', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: code.replace(`${name}: true`, `${name}: false`) }));
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.reload();
  return page;
}
