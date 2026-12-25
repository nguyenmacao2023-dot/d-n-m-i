// Chuông báo của tìm kiếm đã lưu. Bật chuông thì điều kiện của đúng tìm kiếm đó nằm trong tài khoản, để database so với tin mới và báo ra điện thoại; tắt là xóa.
// Tìm kiếm không bật chuông thì vẫn chỉ nằm trên máy (core/mine.js). Bảng và phần so: supabase/proposals/saved_searches.sql.
import { isDemo } from '../core/config.js';
import { adoptSearches } from '../core/mine.js';
import { getUser, requireUser, onSessionChange } from './session.js';
import * as api from './supabase.js';

let told = null; // Promise<Set|null>, hỏi một lần rồi giữ trong lúc mở trang
onSessionChange(() => { told = null; });

/** Địa chỉ các tìm kiếm đang bật chuông. null: không bật được lúc này (khách, xem thử, mất mạng, hoặc database chưa có phần này). Tìm kiếm bật chuông ở máy khác thì được thêm vào danh sách của máy này. */
export function toldSearches() {
  if (isDemo || !getUser()) return Promise.resolve(null);
  const mine = (told ??= api.select('saved_searches', [['select', 'hash,created_at'], ['order', 'created_at.desc']]).then((rows) => {
    if (told === mine) adoptSearches(rows.map((r) => ({ hash: r.hash, at: r.created_at })));
    return new Set(rows.map((r) => r.hash));
  }).catch((error) => { if (told === mine && error.status !== 404) told = null; return null; })); // 404: chưa có bảng, khỏi hỏi lại; lỗi khác thì lần sau hỏi lại
  return mine;
}

/** rule: điều kiện do ruleOf (search-rule.js) soạn. */
export async function setTold(hash, on, rule = null) {
  const me = requireUser();
  if (on) await api.insert('saved_searches', { user_id: me.id, hash, rule }).catch((error) => { if (error.code !== '23505') throw error; }); // đã bật ở máy khác
  else await api.remove('saved_searches', [['hash', `eq.${hash}`]], 'hash');
  const now = await told;
  if (now) told = Promise.resolve(new Set(on ? [...now, hash] : [...now].filter((x) => x !== hash)));
}
