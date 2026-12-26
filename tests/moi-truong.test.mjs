// Địa chỉ nào được nối database nào. Kiểm thử logic, không gọi mạng thật. Chạy: node --test tests/moi-truong.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { databaseFor, hasFeature, PROJECTS, SUPABASE_URL } from '../js/core/config.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const LIVE = 'https://oblkqkabncxrkmldsckv.supabase.co';
const STAGING = 'https://orxwmpcytgmdqzpwbwqy.supabase.co';
const SITE = 'd-n-m-i-tau.vercel.app';
const PREVIEW = 'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app';
const DENIED = [
  'd-n-m-i-a1b2c3d4e-nguyenmacao.vercel.app', 'd-n-m-i-87djf85mu-nguyenmacao.vercel.app', // mã triển khai ngẫu nhiên
  'd-n-m-i-git-main-nguyenmacao.vercel.app', 'd-n-m-i-git-khac-nguyenmacao.vercel.app', 'd-n-m-i-nguyenmacao.vercel.app', 'd-n-m-i.vercel.app', // nhánh khác, bí danh khác
  `${PREVIEW}.evil.com`, `evil-${PREVIEW}`, `x.${PREVIEW}`, `${SITE}.evil.com`, `evil-${SITE}`, `x.${SITE}`, 'd-n-m-i-git-preview-ui-evil.vercel.app', 'localhost.evil.com', // giả mạo
  `${SITE}.`, SITE.toUpperCase(), ` ${SITE}`, `${SITE}:443`, 'nguyenmacao2023-dot.github.io', 'chototmacao.com', '192.168.1.5',
  '', undefined, null, 'constructor', '__proto__', 'toString',
];

test('website chính thức dùng dự án thật; Preview chính thức và máy lập trình dùng staging', () => {
  assert.equal(databaseFor(SITE).url, LIVE);
  for (const host of [PREVIEW, 'localhost', '127.0.0.1', '[::1]']) assert.equal(databaseFor(host).url, STAGING, host);
});
test('tính năng chờ database: bản thử luôn có; web chính chỉ có khi được bật; tên lạ thì không', () => {
  for (const name of ['dangNhanh', 'vietTin', 'anDanh', 'vietGiup', 'dich']) { assert.equal(hasFeature(name, 'staging'), true); assert.equal(typeof hasFeature(name, 'live'), 'boolean'); }
  assert.equal(hasFeature('khong-co', 'live'), false);
});
test('tên máy lạ, giả mạo hoặc trống: không có database nào', () => { for (const host of DENIED) assert.deepEqual(databaseFor(host), { name: '', url: '', key: '' }, String(host)); assert.equal(SUPABASE_URL, ''); });
test('thiếu hoặc sai cấu hình: không nối, không rơi về dự án thật', () => {
  const [url, key] = PROJECTS.staging;
  for (const staging of [undefined, [], [url], ['', key], [url, ''], [url, 'khoa-khac'], [`${url}.evil.com`, key], ['http://orxwmpcytgmdqzpwbwqy.supabase.co', key], PROJECTS.live]) assert.equal(databaseFor(PREVIEW, { live: PROJECTS.live, staging }).url, '', JSON.stringify(staging));
  assert.equal(databaseFor(SITE, { staging: PROJECTS.staging }).url, '');
});

// Chạy đúng tầng mạng của ứng dụng trong một tiến trình riêng cho mỗi tên máy, có sẵn phiên đăng nhập, ghi lại mọi địa chỉ nó định gọi.
const PROBE = `
const [host, root] = process.argv.slice(1); const asked = []; const codes = [];
const store = { 'ctm17:auth': JSON.stringify({ access_token: 'a', refresh_token: 'r', expiresAt: Date.now() + 9e6, user: { id: 'u' } }) };
const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
set('location', { hostname: host, host, origin: 'https://' + host, pathname: '/', hash: '#/', search: '', href: 'https://' + host + '/', assign: (u) => asked.push(u) });
set('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
set('window', { addEventListener() {} }); set('document', { addEventListener() {}, visibilityState: 'visible' }); set('navigator', { onLine: true });
set('fetch', async (u) => { asked.push(String(u)); return new Response('[]', { status: 200 }); });
set('XMLHttpRequest', class { upload = {}; open(m, u) { asked.push(u); } setRequestHeader() {} send() { this.status = 200; this.onload(); } });
set('WebSocket', class { constructor(u) { asked.push(u); } send() {} close() {} });
const api = await import(root + 'js/services/supabase.js');
const go = async (fn) => { try { await fn(); codes.push('ok'); } catch (error) { codes.push(error.code ?? String(error)); } };
await go(() => api.select('listings', [['select', 'id']])); await go(() => api.insert('listings', {})); await go(() => api.update('listings', [], {})); await go(() => api.remove('listings', [])); await go(() => api.rpc('x', {}));
await go(() => api.uploadFile('b', 'p', new Blob(['x']))); await go(() => api.uploadWithProgress('b', 'p', new Blob(['x']))); await go(() => api.startOAuth('google')); await go(() => api.oauthProviders()); await go(() => api.pushKey());
(await import(root + 'js/services/realtime.js')).initRealtime?.(); await new Promise((r) => setTimeout(r, 50));
console.log(JSON.stringify({ asked, codes })); process.exit(0);`;
const probe = async (host) => JSON.parse((await promisify(execFile)(process.execPath, ['--input-type=module', '-e', PROBE, host, new URL('../', import.meta.url).href])).stdout.trim().split('\n').pop());

test('tầng mạng: Preview chính thức chỉ gọi staging, website thật chỉ gọi dự án thật', async () => {
  const [preview, site] = await Promise.all([probe(PREVIEW), probe(SITE)]);
  for (const [{ asked }, project] of [[preview, STAGING], [site, LIVE]]) {
    assert.ok(asked.length >= 10, `đã thử đủ đường: ${asked.length}`);
    assert.ok(asked.some((u) => u.startsWith('wss:')), 'có kênh tức thì');
    for (const u of asked) assert.equal(new URL(u).hostname, new URL(project).hostname, u);
  }
});
test('tầng mạng: địa chỉ Vercel ngẫu nhiên, nhánh khác, giả mạo không gửi yêu cầu nào', async () => {
  for (const { asked, codes } of await Promise.all(['d-n-m-i-a1b2c3d4e-nguyenmacao.vercel.app', 'd-n-m-i-git-main-nguyenmacao.vercel.app', `${PREVIEW}.evil.com`].map(probe))) {
    assert.deepEqual(asked, []);
    assert.ok(codes.length === 10 && codes.every((c) => c === 'blocked'), codes.join());
  }
});

test('hàm máy chủ chọn theo VERCEL_ENV; thiếu hoặc lạ thì không đọc database', async () => {
  const old = { fetch: globalThis.fetch, error: console.error, env: process.env.VERCEL_ENV };
  console.error = () => {};
  try {
    for (const [env, project] of [['production', LIVE], ['preview', STAGING], ['development', null], ['', null], ['constructor', null], [undefined, null]]) {
      if (env === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = env;
      const { default: handler } = await import(`../api/page.mjs?thu=${env}`);
      const asked = [];
      globalThis.fetch = async (u) => { asked.push(String(u)); return { ok: true, json: async () => [] }; };
      for (const url of ['/api/page?kind=tin&id=11111111-1111-4111-8111-111111111111', '/sitemap.xml']) {
        const out = { setHeader() {}, end() {} };
        await handler({ method: 'GET', url, headers: { host: SITE } }, out); // tên miền chính thức cũng không đổi được kết quả
        if (!project) assert.equal(out.statusCode, 200);
      }
      assert.ok(project ? asked.length === 3 && asked.every((u) => u.startsWith(`${project}/`)) : asked.length === 0, `${env}: ${asked}`);
    }
  } finally { globalThis.fetch = old.fetch; console.error = old.error; if (old.env === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = old.env; }
});

test('lớp CSP trong boot.js chạy trước ứng dụng và không cho phép dự án thật; mã giao diện không chứa khóa bí mật', () => {
  const boot = read('js/boot.js');
  const rule = /if \(location\.hostname !== '([^']+)'\) \{([^]*?)\n\}/.exec(boot);
  assert.equal(rule[1], SITE);
  assert.doesNotMatch(rule[2], /oblkqkabncxrkmldsckv|\*\.supabase/);
  assert.ok(rule[2].includes(new URL(STAGING).hostname));
  assert.ok(boot.indexOf('document.head.append(rule)') < boot.indexOf("import('./"));
  for (const file of ['js/core/config.js', 'js/boot.js', 'api/page.mjs']) assert.doesNotMatch(read(file), /sb_secret_|service_role[^ ]|eyJ[\w-]{20}/, file);
});
