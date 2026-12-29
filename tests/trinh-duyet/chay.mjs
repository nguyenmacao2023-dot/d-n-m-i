// Chạy bộ thử trong trình duyệt với Supabase giả (may-chu-gia.mjs). Không gọi database thật, không cần mạng.
// node tests/trinh-duyet/chay.mjs [thư mục gốc cần thử] [lọc theo tên] [--anh=<thư mục lưu ảnh của bài hỏng>] [--phan=1/3: chỉ chạy phần thứ nhất trong ba phần, để chạy song song]
// [--thu-lai: bài hỏng được chạy lại một lần, từng bài một; đạt thì ghi là chập chờn. Dùng cho máy chậm của GitHub]
import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, loadApp, createTest, OFFLINE, Failure } from './khung.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);
const shots = args.find((a) => a.startsWith('--anh='))?.slice(6) ?? null;
const rest = args.filter((a) => !a.startsWith('--'));
const root = resolve(rest[0] && existsSync(join(rest[0], 'index.html')) ? rest.shift() : join(here, '../..'));
const filter = rest.join(' ').toLowerCase();
const LIMIT = 90000; // một bài treo không được giữ cả bộ
if (!existsSync(join(root, 'js/main.js'))) { console.error(`Không thấy ứng dụng ở ${root}`); process.exit(2); }

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
  console.error('Thiếu Playwright. Cài trên máy (không thêm vào kho): npm install -g playwright && npx playwright install chromium, rồi đặt NODE_PATH=$(npm root -g).');
  process.exit(2);
}

const started = Date.now();
const app = await loadApp(root);
const cases = [];
for (const file of readdirSync(join(here, 'kich-ban')).filter((f) => f.endsWith('.mjs')).sort()) {
  const list = (await import(new URL(`./kich-ban/${file}`, import.meta.url).href)).default;
  for (const [name, run] of list) { const full = `${file.slice(0, -4)}: ${name}`; if (full.toLowerCase().includes(filter)) cases.push({ name: full, run }); }
}
const [part, parts] = (args.find((a) => a.startsWith('--phan='))?.slice(7) ?? '1/1').split('/').map(Number);
cases.splice(0, cases.length, ...cases.filter((_, i) => i % parts === part - 1));
if (!cases.length) { console.error(`Không có bài nào khớp "${filter}"`); process.exit(2); }

const http = await serve(root);
const origin = `http://127.0.0.1:${http.address().port}`;
const browser = await chromium.launch({ args: OFFLINE });
console.log(`Thử ${root}\n${cases.length} bài, ${origin}, database: giả lập\n`);
const failed = [];
const queue = [...cases];
async function worker(note = '') {
  for (let c = queue.shift(); c; c = queue.shift()) {
    const test = createTest({ browser, app, origin });
    const from = Date.now();
    let error = null;
    let timer;
    try {
      const work = Promise.resolve(c.run(test));
      work.catch(() => {}); // hết giờ thì lỗi về sau của bài đó không làm sập bộ chạy
      await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Failure(`Quá ${LIMIT / 1000} giây`)), LIMIT); })]);
    } catch (e) { error = e; }
    clearTimeout(timer);
    await test.finish(Boolean(error), c.name, shots);
    const why = [...(error ? [error instanceof Failure ? error.message : (error.stack ?? String(error)).split('\n').slice(0, 9).join('\n')] : []), ...test.problems];
    console.log(`${why.length ? 'FAIL' : 'PASS'} ${note}${c.name} (${Date.now() - from} ms)${why.map((w) => `\n     ${w.replace(/\n/g, '\n     ')}`).join('')}${test.shots.map((p) => `\n     ảnh: ${p}`).join('')}`);
    if (why.length) failed.push(c.name);
  }
}
await Promise.all([1, 2, 3].map(() => worker()));
const flaky = [];
if (args.includes('--thu-lai') && failed.length) {
  const again = failed.splice(0);
  console.log(`\nChạy lại ${again.length} bài hỏng, từng bài một:`);
  queue.push(...cases.filter((c) => again.includes(c.name)));
  await worker('(chạy lại) ');
  flaky.push(...again.filter((name) => !failed.includes(name)));
}
await browser.close();
http.close();
console.log(`\n${cases.length - failed.length}/${cases.length} đạt, ${failed.length} hỏng, ${((Date.now() - started) / 1000).toFixed(1)} giây`);
failed.sort().forEach((name) => console.log(`  hỏng: ${name}`));
flaky.sort().forEach((name) => console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : '  '}chập chờn (chạy lại thì đạt): ${name}`));
process.exit(failed.length ? 1 : 0);
