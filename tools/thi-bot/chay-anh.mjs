// Dựng ảnh giả, gửi qua Đăng nhanh trên database THỬ NGHIỆM, cho bot đọc, chấm, rồi xóa hết tin thi.
// Cách chạy: BOT_USER=… BOT_PASS=… node tools/thi-bot/chay-anh.mjs <địa chỉ chạy web ở máy> <thư mục kết quả> [số bài…]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ANH } from './anh.mjs';

const { chromium } = createRequire(import.meta.url)(`${process.env.NODE_PATH}/playwright`);
const [url, dir, ...only] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const SCALE = Number(process.env.SCALE ?? 2.4); // ảnh thật được thu về cạnh dài 2200, rộng khoảng 990
const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } });
const draw = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: SCALE });
const page = await (await browser.newContext()).newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(async (who) => (await import('/js/services/session.js')).signIn(who), { username: process.env.BOT_USER, password: process.env.BOT_PASS });

let right = 0; let total = 0; let perfect = 0; let count = 0;
const overlap = (a, b) => { const w = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1); const h = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1); const s = (r) => (r.x2 - r.x1) * (r.y2 - r.y1); return w > 0 && h > 0 ? (w * h) / (s(a) + s(b) - w * h) : 0; };
const photo = (html) => html.replace(/\{\{ảnh:([\w-]+)\}\}/g, (_, f) => `data:image/jpeg;base64,${readFileSync(new URL(`../../assets/photos/${f}.jpg`, import.meta.url)).toString('base64')}`);
const exams = ANH.map((exam, i) => ({ exam, i })).filter(({ i }) => !only.length || only.includes(String(i + 1)));
for (const e of exams) {
  e.shots = []; e.real = [];
  for (const [n, markup] of e.exam.shots.entries()) {
    await draw.setContent(photo(markup), { waitUntil: 'load' });
    e.real.push(...await draw.evaluate(([shot, k]) => [...document.querySelectorAll('[data-hinh]')].map((el) => { const r = el.getBoundingClientRect(); return { shot, x1: r.left * k, y1: r.top * k, x2: r.right * k, y2: Math.min(r.bottom, innerHeight) * k }; }), [n, SCALE]));
    const file = await draw.screenshot({ type: 'jpeg', quality: 82, path: `${dir}/bai-${e.i + 1}-${n}.jpg` });
    e.shots.push(`data:image/jpeg;base64,${file.toString('base64')}`);
  }
}
// Gửi lần lượt rồi cho bot đọc cùng lúc. Tin tách ra nhận theo giờ gửi (giờ gốc cộng vài phần nghìn giây).
const answers = await page.evaluate(async (all) => {
  const q = await import('/js/services/quick.js');
  const api = await import('/js/services/supabase.js');
  const { snapCrops, cropShots, dropTwins, findCrops } = await import('/js/services/quick.js');
  const { CATEGORIES } = await import('/js/data/categories.js');
  const categories = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, fields: c.fields.map(({ key, label, type, options }) => ({ key, label, type, options })) }));
  const seen = new Set((await q.listQuick()).map((r) => r.id));
  const mine = [];
  const out = [];
  try {
    for (const shots of all) {
      await q.sendQuick({ body: '', phone: '', images: [], shots, seller: '', source: '' });
      const row = (await q.listQuick()).find((r) => !seen.has(r.id) && r.shots?.[0] === shots[0]); // có thể có người khác cũng đang gửi thử
      seen.add(row.id); mine.push(row);
    }
    const next = mine.map((row, n) => ({ row, n }));
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (let e = next.shift(); e; e = next.shift()) {
        try {
          const raw = await api.writePost({ id: e.row.id, categories });
          const at = Date.parse(e.row.created_at);
          const rows = raw.split ? (await q.listQuick()).filter((r) => Date.parse(r.created_at) - at >= 0 && Date.parse(r.created_at) - at < 12).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)) : [{ draft: raw, shots: e.row.shots }];
          out[e.n] = { drafts: await Promise.all(rows.map(async (r) => { const crops = r.draft.alone && !r.draft.crops.length && ['ready', 'ask'].includes(r.draft.verdict) ? await findCrops(r.shots) : await snapCrops(r.shots, r.draft.crops, r.draft.alone); return { ...r.draft, said: r.draft.crops, crops, kept: (await dropTwins(await cropShots(r.shots, crops))).images.length }; })) };
        } catch (error) { out[e.n] = { error: `${error.status ?? ''} ${error.message}` }; }
      }
    }));
  } finally {
    const times = mine.map((r) => Date.parse(r.created_at));
    for (const r of await q.listQuick()) if (times.some((at) => Date.parse(r.created_at) - at >= 0 && Date.parse(r.created_at) - at < 12) && !r.body) await q.deleteQuick(r.id);
  }
  return out;
}, exams.map((e) => e.shots));
for (const [n, { exam, i, real }] of exams.entries()) {
  count += 1;
  const { drafts, error } = answers[n];
  writeFileSync(`${dir}/bai-${i + 1}.json`, JSON.stringify({ drafts, error, real }, null, 1));
  const wrong = [];
  const check = (name, ok, seen) => { total += 1; if (ok) right += 1; else wrong.push(`${name}=${JSON.stringify(seen) ?? '(trống)'}`); };
  check('số tin', drafts?.length === exam.want.length, error ?? drafts?.length);
  // Thứ tự tin tách ra không quan trọng: ghép theo số điện thoại, không có thì theo thứ tự.
  for (const [x, want] of exam.want.entries()) {
    const got = (want.t && drafts?.find((d) => d.phone === want.t)) || drafts?.[x];
    if (!got) continue;
    const at = exam.want.length > 1 ? `tin ${x + 1} ` : '';
    check(`${at}kết luận`, want.d.includes(got.verdict), got.verdict);
    if (want.c) check(`${at}danh mục`, want.c.split('|').includes(got.category), got.category);
    if (want.p !== undefined) check(`${at}giá`, want.p.split('|').includes(got.price), got.price);
    if (want.t !== undefined) check(`${at}số`, got.phone.replace(/\D/g, '') === want.t, got.phone);
    if (want.s !== undefined) check(`${at}người bán`, got.seller === want.s, got.seller);
    if (want.k) check(`${at}khu`, got.area === want.k, got.area);
    if (want.items) check(`${at}số món`, [want.items].flat().includes(got.items.length), got.items.length);
    if (want.prices) check(`${at}giá món`, want.prices.every((p, k) => got.items[k]?.price === p), got.items.map((x) => `${x.name} ${x.price}`));
    if (want.crops !== undefined) check(`${at}số khung`, got.crops.length === want.crops, got.crops.length);
    if (want.crops && exam.want.length === 1) check(`${at}khung đúng chỗ`, real.every((r) => got.crops.some((c) => c.shot === r.shot && overlap(c, r) >= 0.75)), real.map((r) => Math.max(0, ...got.crops.filter((c) => c.shot === r.shot).map((c) => overlap(c, r))).toFixed(2)));
    if (typeof want.when === 'string') check(`${at}giờ gốc`, got.posted_at.includes(want.when), got.posted_at);
    if (typeof want.when === 'number') { const hour = 16 - want.when; // đồng hồ trong ảnh là 16:42
      check(`${at}giờ gốc`, new RegExp(`\\b0?${hour}(:|h| giờ)`).test(got.posted_at), got.posted_at); }
    if (want.cur) check(`${at}tiền`, got.currency === want.cur, got.currency);
    if (want.hide) check(`${at}giấu tên`, !want.hide.test(`${got.title} ${got.description}`), got.description);
    if (want.title) check(`${at}tiêu đề`, want.title.test(got.title), got.title);
    if (want.once) check(`${at}không lặp ảnh`, got.kept === 1, got.kept);
    if (want.note) check(`${at}nhắc phần thiếu`, want.note.test(`${got.ask_message} ${got.warnings.join(' ')}`), got.warnings);
    for (const [key, part] of Object.entries(want.a ?? {})) { const v = got.attributes.find((x) => x.key === key)?.value ?? ''; check(`${at}${key}`, v.includes(part), v); }
  }
  if (wrong.length) console.log(`ảnh ${i + 1} (${exam.name}): ${wrong.join(' | ')}`); else perfect += 1;
}
await browser.close();
console.log(`\n${perfect}/${count} bài đúng hết; ${right}/${total} ý đúng (${Math.round((right / total) * 100)}%)`);
