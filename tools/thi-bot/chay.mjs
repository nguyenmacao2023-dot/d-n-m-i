// Cho bot làm bộ đề trên database THỬ NGHIỆM rồi chấm. Trước đó các bài phải nằm sẵn trong quick_posts với mã 0b07e5a0-…-<số bài>.
// Cách chạy: BOT_USER=… BOT_PASS=… node tools/thi-bot/chay.mjs <địa chỉ chạy web ở máy> <tệp kết quả> [số bài…]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { DE } from './de.mjs';

const { chromium } = createRequire(import.meta.url)(`${process.env.NODE_PATH}/playwright`);
const [url, out, ...only] = process.argv.slice(2);
const wanted = DE.map((_, i) => i + 1).filter((n) => !only.length || only.includes(String(n)));
const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } });
const page = await (await browser.newContext()).newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(async (who) => (await import('/js/services/session.js')).signIn(who), { username: process.env.BOT_USER, password: process.env.BOT_PASS });
const results = await page.evaluate(async (numbers) => {
  const api = await import('/js/services/supabase.js');
  const { CATEGORIES } = await import('/js/data/categories.js');
  const { readQuickDraft } = await import('/js/services/quick.js');
  const { publishInput } = await import('/js/services/quick-publish.js');
  const { validateListing } = await import('/js/services/rules.js');
  const categories = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, fields: c.fields.map(({ key, label, type, options }) => ({ key, label, type, options })) }));
  const out = {};
  const queue = [...numbers];
  await Promise.all([1, 2, 3].map(async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      try {
        const raw = await api.writePost({ id: `0b07e5a0-0000-4000-8000-${String(n).padStart(12, '0')}`, categories });
        if (raw.split) { out[n] = { split: raw.split }; continue; }
        const ai = readQuickDraft(raw);
        const missing = Object.keys(validateListing(publishInput({ values: { ...ai.values, phone: ai.phone }, images: [] }), { isNew: true }));
        out[n] = { raw, got: { verdict: ai.verdict, ...ai.values, phone: ai.phone }, missing };
      } catch (error) { out[n] = { error: `${error.status ?? ''} ${error.message}` }; }
    }
  }));
  return out;
}, wanted);
await browser.close();
writeFileSync(out, JSON.stringify(results, null, 1));

let right = 0; let total = 0; let perfect = 0;
for (const n of wanted) {
  const [, want] = DE[n - 1];
  const { got, split, error } = results[n] ?? {};
  const wrong = [];
  const check = (name, ok, seen) => { total += 1; if (ok) right += 1; else wrong.push(`${name}=${JSON.stringify(seen) ?? '(trống)'}`); };
  if (error) check('lỗi', false, error);
  else if (want.n) check('tách', split === want.n, split);
  else if (!got) check('tách nhầm', false, split);
  else {
    check('kết luận', want.d.includes(got.verdict), got.verdict);
    if (want.c) check('danh mục', got.category === want.c, got.category);
    if (want.p !== undefined) check('giá', String(got.price) === want.p, got.price);
    if (want.m) check('tiền', got.currency === want.m, got.currency);
    if (want.k) check('khu', got.area === want.k, got.area);
    if (want.t !== undefined) check('số', got.phone === want.t, got.phone);
    for (const [key, part] of Object.entries(want.a ?? {})) {
      const value = [].concat(got.attributes?.[key] ?? '').join(', ');
      check(key, value !== '' && value.includes(part), value);
    }
    if (want.ask) check('hỏi lại', Boolean(results[n].raw.ask_message), '');
  }
  if (!wrong.length) perfect += 1;
  else console.log(`bài ${n}: ${wrong.join(' | ')}`);
}
console.log(`\n${perfect}/${wanted.length} bài đúng hết; ${right}/${total} ý đúng (${Math.round((right / total) * 100)}%)`);
