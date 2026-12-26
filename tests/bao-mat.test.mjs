// Kiểm thử bảo mật phía giao diện, hàm Vercel và bản vá Edge Function. Chạy: node --test tests/bao-mat.test.mjs   (không gọi mạng)
// Phân quyền trong database kiểm riêng: bash supabase/tests/run_local.sh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { html, safeUrl } from '../js/core/html.js';
import { score } from '../js/services/ranking.js';

process.env.VERCEL_ENV = 'production';
const { default: page } = await import('../api/page.mjs?bao-mat');
const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const scripts = readdirSync(new URL('js', root), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
const ID = '11111111-1111-4111-8111-111111111111';

test('chữ người dùng nhập không thành thẻ HTML hay thuộc tính', () => {
  assert.equal(String(html`<a title="${'" onclick="x'}">${'<img src=x onerror=x>'}${['<b>']}</a>`), '<a title="&quot; onclick=&quot;x">&lt;img src=x onerror=x&gt;&lt;b&gt;</a>');
  for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example', '']) assert.equal(safeUrl(bad), null, bad);
});
test('không chạy mã từ chuỗi, không có trình xử lý viết thẳng trong thẻ', () => {
  for (const file of scripts) assert.doesNotMatch(read(file), /\beval\(|new Function\(|document\.write\(|\son(click|error|load|input|submit)="/, file);
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(read('index.html'))[1];
  assert.doesNotMatch(policy, /script-src|unsafe-eval/); // script theo default-src 'self'
  for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) assert.ok(policy.includes(rule), rule);
  assert.match(read('vercel.json'), /frame-ancestors 'none'/);
});
test('ảnh thẻ chia sẻ không trỏ ra ngoài kho ảnh', async () => {
  const old = globalThis.fetch;
  const view = async (path) => {
    globalThis.fetch = async () => ({ ok: true, json: async () => [{ title: 'Tin', listing_images: [{ storage_path: path, sort_order: 0 }] }] });
    const out = { setHeader() {}, end(body) { this.body = body; } };
    await page({ method: 'GET', url: `/api/page?kind=tin&id=${ID}`, headers: {} }, out);
    return /og:image" content="([^"]*)"/.exec(out.body)[1];
  };
  try {
    assert.match(await view('u/1.jpg'), /\/object\/public\/listing-images\/u\/1\.jpg$/);
    assert.match(await view('u/../../../../../auth/v1/x'), /\/assets\/brand\/chia-se\.jpg$/);
  } finally { globalThis.fetch = old; }
});

// Chạy đúng hàm "account" đã vá trong Node, kho ảnh giả có thư mục con.
const EDGE = `
const files = new Set(['me/a.jpg', 'me/con/b.jpg', 'me/con/sau/c.jpg', 'khac/d.jpg']); let removed = false; let handle;
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'sb_thu' })[k] }, serve: (fn) => { handle = fn; } };
const me = { id: 'me', app_metadata: { providers: ['google'] }, last_sign_in_at: new Date().toISOString() };
globalThis.fetch = async (url, o) => {
  const path = url.slice(8); const body = o.body && JSON.parse(o.body); let data = [];
  if (path === '/auth/v1/user') data = me;
  else if (path.startsWith('/storage/v1/object/list/listing-images')) { const seen = new Map(); for (const f of files) if (f.startsWith(body.prefix)) { const [name, more] = f.slice(body.prefix.length).split('/'); seen.set(name, { name, id: more ? null : 'x' }); } data = [...seen.values()]; }
  else if (path === '/storage/v1/object/listing-images') body.prefixes.forEach((f) => files.delete(f));
  else if (path.startsWith('/auth/v1/admin/users/')) removed = true;
  else if (path.includes('/rpc/account_throttle')) data = true;
  return new Response(JSON.stringify(data));
};
await import(process.argv[1]);
const r = await handle(new Request('http://x', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify({ action: 'delete' }) }));
console.log(JSON.stringify({ status: r.status, removed, left: [...files] }));`;
const runEdge = (file) => JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--experimental-transform-types', '--input-type=module', '-e', EDGE, file], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n').pop());
test('bản vá "account": xóa tài khoản dọn cả thư mục con, không đụng tệp người khác', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ctm-'));
  try {
    const path = 'supabase/functions/account/index.ts';
    cpSync(new URL(path, root), join(dir, path), { recursive: true });
    if (!read(path).includes('removeFolder')) execFileSync('git', ['apply', new URL('supabase/proposals/account_subfolders.patch', root).pathname], { cwd: dir, env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } });
    assert.deepEqual(runEdge(join(dir, path)), { status: 200, removed: true, left: ['khac/d.jpg'] });
  } finally { rmSync(dir, { recursive: true }); }
});

/* Hai lỗi tìm thấy khi rà soát, đã sửa. */
const LINK = `
const store = { 'ctm17:auth': JSON.stringify({ access_token: 'cua-toi', refresh_token: 'r', expiresAt: Date.now() + 9e6, user: { id: 'toi' } }) };
const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
set('location', { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', pathname: '/', hash: '', search: '' });
set('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
set('window', { addEventListener() {} }); set('document', { addEventListener() {} }); set('navigator', { onLine: true });
set('fetch', async () => new Response(JSON.stringify({ id: 'ke-gui-link', email: 'x@example.com' })));
const api = await import(process.argv[1]);
await api.readEmailLink('#access_token=t&refresh_token=r&expires_in=3600&type=recovery');
console.log(api.currentAuth().user.id);`;
test('liên kết người khác gửi không âm thầm đổi phiên đang đăng nhập', () => {
  const who = execFileSync(process.execPath, ['--input-type=module', '-e', LINK, new URL('js/services/supabase.js', root).href]).toString().trim();
  assert.equal(who, 'toi');
});
test('số lượt thích âm không làm hỏng thứ tự dòng tin', () => {
  assert.ok(Number.isFinite(score({ author: {}, likeCount: -5, commentCount: 0, createdAt: new Date().toISOString() })));
});
test('Vercel chỉ bỏ qua các nhánh làm việc claude/: main và preview-ui vẫn dựng', () => {
  assert.deepEqual(JSON.parse(read('vercel.json')).git, { deploymentEnabled: { 'claude/*': false } });
});
