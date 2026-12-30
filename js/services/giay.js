// "Chụp là hiểu" và "Viết giúp thư": cửa vào cho giao diện. Tự chọn live/ (gọi Edge Function) hoặc demo/ (kết quả mẫu cố định, không gọi AI).
// Không lưu gì ở đây ngoài việc người dùng đã đồng ý gửi ảnh: ảnh và bản giải thích chỉ nằm trong bộ nhớ của trang đang mở.
import { readStore, writeStore } from '../core/storage.js';
import { isDemo, hasFeature } from '../core/config.js';
import { readPaper as checkPaper, goodPhoto, MAX_PHOTOS } from '../core/doc-giay.js';
import { readLetter as checkLetter, LETTER_KINDS, SCRIPTS, MIN_STORY, MAX_STORY } from '../core/viet-thu.js';

/** Trên web chính bật bằng LIVE_READY.chupHieu, LIVE_READY.vietThu (js/core/config.js). Chế độ xem thử luôn có, vì chỉ là mẫu. */
export const paperOn = () => isDemo || hasFeature('chupHieu');
export const letterOn = () => isDemo || hasFeature('vietThu');

// Mã người đã đồng ý gửi ảnh cho AI, để người dùng chung máy phải tự đồng ý lại. Đổi nơi nhận ảnh thì đổi tên khóa này để hỏi lại mọi người.
const CONSENT = 'chup-dong-y-anthropic';
export const hasConsent = (userId) => Boolean(userId) && readStore(CONSENT, null) === userId;
export const setConsent = (userId) => writeStore(CONSENT, userId);

const impl = () => (isDemo ? import('./demo/giay.js') : import('./live/giay.js'));
const fail = (code, status = 0) => Object.assign(new Error(code), { code, status });

/**
 * photos: 1–3 ảnh đã thu nhỏ (data URL). Chưa đồng ý thì không gửi gì. Trả về bản giải thích đã kiểm (js/core/doc-giay.js), kèm isSample ở chế độ xem thử.
 * Lỗi mang code: consent, bad_photo, too_many, not_ready, sign_in, network, server.
 */
export async function explainPaper(photos, lang, { userId, signal } = {}) {
  if (!paperOn()) throw fail('not_ready', 503);
  if (!hasConsent(userId)) throw fail('consent');
  if (!Array.isArray(photos) || !photos.length || photos.length > MAX_PHOTOS || !photos.every(goodPhoto)) throw fail('bad_photo', 413);
  const { readPaper } = await impl();
  const { answer, offices, laws, isSample = false } = await readPaper(photos, lang, signal);
  // Kiểm lại ở máy: mã cơ quan, mã bài chỉ được là thứ ứng dụng đang có; sai dạng thì coi như máy chủ lỗi.
  const out = checkPaper(answer, { offices, laws });
  if (!out) throw fail('server', 502);
  return { ...out, isSample };
}

/** kind: một trong LETTER_KINDS. script: hant | hans. Trả về { tu_choi } hoặc { thu, dich_lai, luu_y, thieu_so }, kèm isSample ở chế độ xem thử. */
export async function writeLetter({ kind, text, script, lang }) {
  if (!letterOn()) throw fail('not_ready', 503);
  const story = String(text ?? '').trim();
  if (!LETTER_KINDS.includes(kind) || !SCRIPTS.includes(script) || story.length < MIN_STORY) throw fail('bad_request', 400);
  if (story.length > MAX_STORY) throw fail('too_long', 413);
  const { writeLetter: write } = await impl();
  const { answer, isSample = false } = await write({ kind, text: story, script, to: lang });
  const out = checkLetter(answer); // máy chủ đã đặt số về chỗ cũ
  if (!out) throw fail('server', 502);
  const missing = Array.isArray(answer.thieu_so) ? answer.thieu_so.filter((x) => typeof x === 'string').slice(0, 5) : [];
  return { ...out, ...(!out.tu_choi && { thieu_so: missing }), isSample };
}
