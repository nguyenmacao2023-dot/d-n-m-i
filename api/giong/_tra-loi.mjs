// Tạo tiếng nói cho Sen. Chỉ người đã đăng nhập và còn lượt trong ngày mới dùng được (hàm use_voice trong database),
// vì quá hạn mức miễn phí thì Vercel khóa mọi hàm của web. Nạp bộ giọng cũng tốn hạn mức đó: người lạ không làm nạp được. Không ghi câu chữ vào nhật ký, không lưu tệp tiếng.
import { toWords } from './_chu.mjs';

// Giống api/page.mjs: bản thử chỉ chạm database thử. Khóa publishable được phép công khai.
const PROJECTS = {
  production: ['https://oblkqkabncxrkmldsckv.supabase.co', 'sb_publishable_6872Y3Nku_u7YNSCLwxslQ_Gkx6E5Qq'],
  preview: ['https://orxwmpcytgmdqzpwbwqy.supabase.co', 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'],
};
const LONGEST = 300; // js/core/cat-cau.js cắt ngắn hơn mức này
const answer = (response, status, body, headers = {}) => {
  response.statusCode = status;
  for (const [k, v] of Object.entries({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json; charset=utf-8', ...headers })) response.setHeader(k, v);
  response.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const textOf = (request) => { try { const b = request.body; const { text } = typeof b === 'string' ? JSON.parse(b) : b ?? {}; return typeof text === 'string' ? text.trim() : ''; } catch { return ''; } };

export function createHandler({ load, ask = fetch, env = process.env.VERCEL_ENV }) {
  const [url, key] = Object.hasOwn(PROJECTS, env ?? '') ? PROJECTS[env] : [];
  let engine = null;
  let warm = false; // bộ giọng đã nạp xong trên máy chủ này
  const ready = () => (engine ??= load().then((made) => { warm = true; return made; }, (error) => { engine = null; throw error; }));
  // Chưa nạp thì hỏi máy chủ đăng nhập trước: mã bịa không được khởi động bộ giọng. Nạp rồi thì use_voice tự kiểm.
  const member = async (token) => {
    const who = await ask(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) });
    if (who.status >= 500) throw new Error(`user ${who.status}`);
    return who.ok;
  };
  return async function handler(request, response) {
    if (!['GET', 'POST'].includes(request.method)) return answer(response, 405, { code: 'method' });
    try {
      const isWake = request.method === 'GET'; // mở bảng Sen thì gọi trước, câu đầu khỏi chờ khởi động
      const text = isWake ? '' : textOf(request);
      if (!isWake && (!/[\p{L}\d]/u.test(text) || text.length > LONGEST)) return answer(response, 400, { code: 'bad_request' });
      const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1];
      if (!token) return answer(response, 401, { code: 'sign_in' });
      if (!url) return answer(response, 503, { code: 'not_ready' });
      if (!warm && !await member(token)) return answer(response, 401, { code: 'sign_in' });
      if (isWake) { const { took } = await ready(); return answer(response, 200, { ready: true, took }); }
      const voice = await ready(); // chưa có giọng thì khỏi trừ lượt
      const allowed = await ask(`${url}/rest/v1/rpc/use_voice`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_chars: text.length }), signal: AbortSignal.timeout(4000) });
      if (!allowed.ok) {
        const { code } = await allowed.json().catch(() => ({}));
        return code === 'PT429' ? answer(response, 429, { code: 'limit' }) : answer(response, allowed.status >= 500 ? 503 : 403, { code: 'denied' });
      }
      const began = Date.now();
      const sound = await voice.say(toWords(text));
      return answer(response, 200, sound, { 'Content-Type': 'audio/mpeg', 'Server-Timing': `tao;dur=${Date.now() - began}` });
    } catch (error) {
      console.error('giong:', String(error?.message ?? error).slice(0, 160));
      return answer(response, 503, { code: 'not_ready' });
    }
  };
}
