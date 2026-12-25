// Cho Claude chạy theo lịch, chỉ trên bản thử nghiệm.
//   node scripts/xu-ly-tin-cho.mjs list           đọc tin chờ chưa có bản viết, ghi ảnh vào /tmp/tin-cho
//   node scripts/xu-ly-tin-cho.mjs save tep.json  lưu bản viết: { "<id>": { verdict, category, ... } }
// Cần biến môi trường QUICK_USER, QUICK_PASS (tài khoản quản trị); sau proxy thì thêm NODE_USE_ENV_PROXY=1.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { splitParts } from './tach-tin.mjs';
import { CATEGORIES } from '../js/data/categories.js';

const URL_ = 'https://orxwmpcytgmdqzpwbwqy.supabase.co';
const KEY = 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'; // khóa công khai, giống trong js/core/config.js

let token = KEY;
async function call(path, body) {
  const res = await fetch(URL_ + path, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const [mode, file] = process.argv.slice(2);
const email = await call('/rest/v1/rpc/login_handle', { p_username: process.env.QUICK_USER });
token = (await call('/auth/v1/token?grant_type=password', { email, password: process.env.QUICK_PASS })).access_token;

if (mode === 'list') {
  const rows = (await call('/rest/v1/rpc/admin_quick_posts', {})).filter((r) => !r.draft);
  const posts = rows.map((r, n) => {
    const dir = `/tmp/tin-cho/${n + 1}`;
    mkdirSync(dir, { recursive: true });
    const files = [...r.shots.map((src, i) => [`man-hinh-${i}`, src]), ...r.images.map((src, i) => [`anh-${i}`, src])].map(([name, src]) => {
      const [, type, data] = /^data:image\/(\w+);base64,(.*)$/.exec(src);
      writeFileSync(`${dir}/${name}.${type}`, Buffer.from(data, 'base64'));
      return `${dir}/${name}.${type}`;
    });
    return { id: r.id, sent_at_utc: r.created_at, body: r.body, files };
  });
  const categories = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, fields: c.fields.map(({ key, label, type, options }) => ({ key, label, type, options })) }));
  console.log(JSON.stringify(posts.length ? { posts, categories } : { posts }));
} else if (mode === 'save') {
  for (const [id, draft] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) {
    if (draft.posts?.length > 1) { await call('/rest/v1/rpc/split_quick_post', { p_id: id, p_parts: splitParts(draft.posts) }); continue; }
    const { shots, ...one } = draft.posts?.[0] ?? draft;
    await call('/rest/v1/rpc/save_quick_draft', { p_id: id, p_draft: one });
  }
  console.log('ok');
}
