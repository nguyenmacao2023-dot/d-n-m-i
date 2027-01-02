// Model gọi qua nơi bán lại không bị ép theo khuôn: đọc JSON trong câu trả lời và chỉ giữ đúng những trường, kiểu mà web dùng.
import { assessListingRisk } from '../../../js/core/rui-ro.js';

const RISK_NOTES = {
  forbidden_service: 'Có dấu hiệu hàng hoặc dịch vụ bị cấm.',
  passport_trafficking: 'Dấu hiệu lừa việc làm hoặc buôn người (giữ hộ chiếu, mời sang nước khác).',
  upfront_job_fee: 'Đòi trả tiền để được đi làm: người tuyển thật không thu phí.',
};

const AREAS = ['', 'peninsula', 'taipa', 'cotai', 'coloane'];
const VERDICTS = ['ready', 'ask', 'not_listing', 'reject'];
const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);
const objects = (v) => list(v).filter((x) => x && typeof x === 'object');

// Bài hay ghi "vào ở 1/1" không kèm năm, AI dễ điền năm cũ: ngày sắp tới mà đã lùi quá một tháng thì là năm sau.
const AHEAD = ['moveIn', 'wantFrom', 'travelDate'];
function nextDate(key, value, sentAt) {
  const [, year, rest] = /^(\d{4})(-\d\d-\d\d)$/.exec(value) ?? [];
  if (!AHEAD.includes(key) || !rest || !(Date.parse(value) < Date.parse(sentAt) - 30 * 86400000)) return value;
  const next = `${Number(year) + 1}${rest}`;
  return Date.parse(next) - Date.parse(sentAt) < 366 * 86400000 ? next : value;
}

// "1k6" là 1600, nhưng AI đôi khi nhân nghìn hai lần (1600000). Chữ trong bài có ghi kiểu này thì lấy theo chữ.
const SHORT = /(?<![\p{L}\d.,])(\d{1,3})k(\d)?(?![\p{L}\d])/giu;
function fixThousand(price, source) {
  const n = Number(price.replace(/\D/g, ''));
  const hit = [...source.matchAll(SHORT)].map(([, a, b = 0]) => a * 1000 + b * 100).find((v) => v && n === v * 1000);
  return hit ? String(hit) : price;
}
const WRONG_K = 'Sen đọc nhầm giá ghi tắt (kiểu 1k6) thành tiền Việt, đã sửa lại ô giá. Xem lại giá trong phần mô tả.';

// Bài bán nhiều món: AI đôi khi tự cộng giá thành một tổng mà người bán không hề nói. Tổng tự cộng thì bỏ trống, giá từng món vẫn giữ.
const digits = (v) => Number(v.replace(/\D/g, ''));
function withoutSum(price, items, source) {
  const total = items.reduce((sum, i) => sum + digits(i.price), 0);
  return items.length > 1 && total && digits(price) === total && !source.replace(/(\d)[.,](?=\d{3})/g, '$1').includes(String(total)) ? '' : price;
}

// Bài đã báo hết hàng thì không được cho đăng ngay, dù AI chấm "ready". Chỉ bắt cụm nói dứt khoát, chừa câu hỏi và phủ định.
const GONE = /(?<!\p{L})(?<!(?:chưa|không|nếu|khi|là|sẽ)\s)(?:đã (?:bán|cho thuê|thuê|pass|tuyển đủ|có người (?:lấy|thuê|mua))|bán rồi|cho thuê rồi|hết (?:hàng|phòng)|tuyển đủ rồi)(?!\p{L})(?!\s+(?:được|\d|cho|hơn|qua|từ|là|thì|hoặc|trả|gọi|ib|inbox))/iu;
const GONE_ASK = 'Chào bạn, bài của bạn có ghi là đã hết. Bạn còn không ạ, để mình đăng giúp lên web?';
const GONE_NOTE = 'Bài gốc báo đã bán hoặc đã hết, hỏi lại trước khi đăng.';

// Bài tố một người lừa đảo: đăng ra là bôi nhọ, lại kèm số và mặt người ta. Không bao giờ cho đăng ngay, và không lấy số người bị tố làm số liên hệ.
const ACCUSE = /(?<!(?:không|chống|tránh|phòng|chẳng|đừng)\s)(?<!\p{L})(?:lừa (?:đảo|em|mình|tôi|chị|anh|tao|bạn|tiền|cọc|mất|lấy|\d)|bị lừa|kẻ lừa|quỵt|bùng (?:tiền|nợ|cọc)|chiếm đoạt)/iu;
const ACCUSE_NOTE = 'Bài tố cáo một người, có thể là bôi nhọ: không nên đăng.';

// Đồ nhặt được: tên trên giấy tờ là của người khác, đăng ra thì kẻ gian nhận vơ được. Bỏ cụm "tên NGUYEN VAN A".
const FOUND = /nhặt được|đánh rơi|thất lạc/i;
const hideName = (v, all) => (FOUND.test(all) ? v.replace(/[ ,]*(?:(?:mang|ghi|có|đứng) )?tên(?: là|:)? ["“]?\p{Lu}[\p{L}]*(?: \p{Lu}[\p{L}]*)+["”]?/gu, '').replace(/ (?:anh|chị|bạn|em|cô|chú|bác|ông|bà) \p{Lu}\p{L}+(?: \p{Lu}\p{L}+)*/gu, ' chủ đồ') : v);

// Web hiện số riêng: bỏ dòng chỉ để ghi số ("Liên hệ: 6655 1203") nếu AI vẫn chép vào mô tả. Dòng có nội dung khác thì giữ.
const contactLine = /^[\s•*-]*(?:(?:liên hệ|lh|gọi|đt|sđt|điện thoại|số điện thoại|zalo|whatsapp|inbox|hoặc|qua|số|mình|:|\/|,|\.)\s*)*\+?\d(?:[ .-]?\d){7,}[\s.]*$/iu;
const noContact = (v) => v.split('\n').filter((line) => !contactLine.test(line)).join('\n').trim();

// Câu người gửi trả lời bot được nối vào bài gốc kèm nhãn. AI hay chép cả nhãn vào mô tả: bỏ nhãn, giữ nội dung họ nói.
const noLabel = (v) => v.replace(/^[ \t•*-]*Người gửi trả lời[ \t]*:[ \t]*/gimu, '');
// Người gửi đã điền số ở ô riêng thì lời kêu thiếu số là sai.
const NO_PHONE = /(?:thiếu|chưa có|không có|không ghi|chưa ghi|không để|không thấy|không rõ)[^.;]*(?:số điện thoại|sđt|số liên hệ)/iu;

// Bài hay viết số bằng chữ để né Facebook: "sáu sáu năm năm 1407". Đủ 8 chữ số, bắt đầu bằng 6 thì là số Macao.
const WORDS = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const SPELT = new RegExp(`(?<![\\p{L}\\d])(?:(?:${Object.keys(WORDS).join('|')})(?!\\p{L})|\\d)(?:[ .,-]*(?:(?:${Object.keys(WORDS).join('|')})(?!\\p{L})|\\d)){7,}`, 'giu');
function speltPhone(v) {
  for (const [part] of v.matchAll(SPELT)) {
    const number = part.toLowerCase().replace(/\p{L}+/gu, (w) => WORDS[w]).replace(/\D/g, '');
    if (/\p{L}/u.test(part) && /^6\d{7}$/.test(number)) return { part, number };
  }
  return null;
}
// Bỏ cả câu có số viết bằng chữ khỏi mô tả, giữ các câu khác.
const noSpelt = (v) => { const hit = speltPhone(v); return hit ? v.split('\n').map((line) => (line.includes(hit.part) ? line.split(/(?<=[.!?])\s+/).filter((said) => !said.includes(hit.part)).join(' ') : line)).filter(Boolean).join('\n') : v; };

/** Trả về các bài đã làm sạch, hoặc null nếu câu trả lời không đọc được. */
export function readPosts(reply, slugs, shotCount, sentAt = new Date().toISOString(), hasPhone = false) {
  let posts;
  let seen;
  try { ({ posts, thay: seen } = JSON.parse(String(reply).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[^{]*/, '').replace(/[^}]*$/, ''))); } catch { return null; }
  posts = objects(posts);
  if (!posts.length) return null;
  const shot = (i) => Number.isInteger(i) && i >= 0 && i < shotCount;
  const source = (p) => [p.title, p.description, ...objects(p.items).map((i) => i.name)].map(text).join('\n');
  const isWrongK = (p) => [p.price, ...objects(p.items).map((i) => i.price)].map(text).some((v) => fixThousand(v, source(p)) !== v);
  const items = (p) => objects(p.items).map((i) => ({ name: text(i.name), price: fixThousand(text(i.price), source(p)), unit: text(i.unit), photo: Number(i.photo) || 0 }));
  const gone = (p) => p.verdict === 'ready' && GONE.test(`${text(p.title)}\n${text(p.description)}\n${text(p.goc)}`);
  const accuse = (p) => ACCUSE.test(`${source(p)}\n${text(p.goc)}`);
  // Vừa rao vừa nhắc chuyện lừa đảo thì để người duyệt xem; chỉ có tố cáo thì loại.
  const blamed = (p) => accuse(p) && (!slugs.includes(p.category) || ['tin-tuc-luat', 'rao-vat'].includes(p.category));
  const riskOf = (p) => assessListingRisk({
    title: text(p.title),
    description: `${text(p.description)}\n${text(p.goc)}`,
    category: slugs.includes(p.category) ? p.category : '',
    price: Number(text(p.price).replace(/\D/g, '')) || null,
    currency: text(p.currency) || 'MOP',
  });
  const count = Math.min(10, list(seen).map(text).filter(Boolean).length);
  const out = posts.map((p) => {
    const risk = riskOf(p);
    const highNotes = risk.level === 'high' ? risk.flags.filter((f) => f.severity === 'high').map((f) => RISK_NOTES[f.code]).filter(Boolean) : [];
    const baseWarnings = [...(accuse(p) ? [ACCUSE_NOTE] : []), ...(gone(p) ? [GONE_NOTE] : []), ...(isWrongK(p) ? [WRONG_K] : []), ...list(p.warnings).map(text).filter((w) => w && !(hasPhone && NO_PHONE.test(w)) && !(/^6\d{7}$/.test(text(p.phone).replace(/\D/g, '')) && /chữ số/.test(w)))];
    const warnings = [...highNotes.filter((n) => !baseWarnings.includes(n)), ...baseWarnings];
    return {
      verdict: risk.level === 'high' ? 'reject' : accuse(p) && ['ready', 'ask'].includes(p.verdict) ? (blamed(p) ? 'reject' : 'ask') : gone(p) ? 'ask' : VERDICTS.includes(p.verdict) ? p.verdict : 'ask',
      ask_message: text(p.ask_message) || (gone(p) ? GONE_ASK : ''), posted_at: text(p.posted_at), seller: /ẩn danh|anonymous|匿名/i.test(text(p.seller)) ? '' : text(p.seller), phone: blamed(p) ? '' : speltPhone(text(p.phone))?.number || text(p.phone).replace(/[^\d+ .-]/g, '').trim() || (speltPhone(`${text(p.description)}\n${text(p.goc)}\n${list(p.warnings).map(text).join('\n')}`)?.number ?? ''),
      category: slugs.includes(p.category) ? p.category : '',
      title: hideName(text(p.title), source(p)), description: noContact(noSpelt(noLabel(hideName(text(p.description), source(p))))), price: withoutSum(fixThousand(text(p.price), source(p)), items(p), source(p)), currency: isWrongK(p) ? 'MOP' : text(p.currency) || 'MOP',
      area: AREAS.includes(text(p.area).toLowerCase()) ? text(p.area).toLowerCase() : '',
      items: items(p),
      attributes: objects(p.attributes).map((a) => ({ key: text(a.key), value: Array.isArray(a.value) ? a.value.map(text).join(', ') : nextDate(text(a.key), text(a.value), sentAt) })),
      // Số Macao đủ 8 chữ số mà AI vẫn kêu thiếu chữ số thì bỏ lời kêu đó.
      warnings,
      crops: objects(p.crops).filter((c) => shot(c.shot) && [c.x1, c.y1, c.x2, c.y2].every(Number.isFinite) && c.x2 > c.x1 && c.y2 > c.y1)
        .map(({ shot: s, x1, y1, x2, y2 }) => ({ shot: s, x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2) })),
      shots: list(p.shots).filter(shot), goc: text(p.goc), ...(p.lot_vao === true && { lot_vao: true }),
    };
  });
  // Số bài AI đếm được, để biết nó có bỏ sót bài nào không.
  return Object.defineProperty(out, 'count', { value: count });
}

/** AI thấy nhiều bài hơn số bài nó viết: số bài bị bỏ sót. */
export const missed = (posts) => Math.max(0, (posts?.count ?? 0) - (posts?.length ?? 0));
/** Hỏi lại vẫn thiếu thì nói thẳng cho người duyệt, và không coi lần gửi này là chỉ có một bài. */
export function noteMissed(posts) {
  const n = missed(posts);
  if (n) posts[0] = { ...posts[0], more: true, warnings: [`Ảnh có ${posts.count} bài nhưng Sen mới viết được ${posts.length}: xem ảnh gốc, gửi riêng bài còn thiếu.`, ...posts[0].warnings] };
  return posts;
}
