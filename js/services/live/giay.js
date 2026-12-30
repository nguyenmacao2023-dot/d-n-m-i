// "Chụp là hiểu" và "Viết giúp thư" trên dữ liệu thật: gọi Edge Function doc-giay, viet-thu. Người gọi phải đăng nhập.
import * as api from '../supabase.js';
import { macaoToday } from '../../core/format.js';
import { OFFICES } from '../../data/gov-places.js';
import { listArticles } from '../../data/law.js';

/** Cơ quan AI được chọn: bỏ công viên, và gửi kèm tên chữ Hán vì giấy tờ thường ghi tên đó. */
export const officeChoices = () => OFFICES.filter((p) => !p.reused && !p.types.every((x) => x === 'park')).slice(0, 80)
  .map((p) => ({ id: p.id, name: [p.zh, p.code, p.names?.[0]].filter(Boolean).join(' · ') }));
/** Bài pháp luật Macao còn dùng được. */
export const lawChoices = () => listArticles(macaoToday(), { country: 'mo' }).filter((a) => a.status !== 'past').slice(0, 150).map((a) => ({ id: a.id, name: a.title }));

const coded = (error) => { throw Object.assign(error, { code: error.status === 429 ? 'too_many' : error.status === 401 ? 'sign_in' : [404, 503].includes(error.status) ? 'not_ready' : error.code || 'server' }); };

export async function readPaper(photos, lang, signal) {
  const [offices, laws] = [officeChoices(), lawChoices()];
  // Người dùng bấm Dừng, hoặc quá 95 giây (hàm tự bỏ cuộc sau 75 giây): đằng nào cũng thôi chờ.
  const late = AbortSignal.timeout(95000);
  const stop = { signal: signal ? AbortSignal.any([signal, late]) : late };
  const answer = await api.readPaper({ photos, to: lang, offices, laws }, stop).catch(coded);
  return { answer, offices: offices.map((x) => x.id), laws: laws.map((x) => x.id) };
}

export async function writeLetter(body) {
  return { answer: await api.writeLetter(body).catch(coded) };
}
