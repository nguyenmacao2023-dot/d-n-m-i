// Nhận ra câu hỏi về cách dùng ứng dụng, để Sen giải thích chứ không đi tra phòng, tra việc.
// Câu nói lạ, không khớp cụm chữ nào thì AI tự hiểu rồi chọn trong mục lục (tools/sen-kien-thuc.mjs), ứng dụng hiện các bước của mục đó: byCode.
import { fold } from './format.js';
import { openHowTo } from '../data/cach-dung.js';
import { isEmergency, inDespair } from './sen-nhanh.js';

const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
/** ".*(an|xoa)" phải bắt đầu ở đầu một chữ, kẻo "ẩn" khớp vào đuôi chữ "cần", "quán". */
export const wholeWords = (words) => words.replace(/\.\*\((?=[a-z(])/g, '.*(?<![a-z0-9])(');
const reOf = (words) => new RegExp(`(?<![a-z0-9])(?:${wholeWords(words)})(?![a-z0-9])`, 'g');
const ASK = openHowTo().map((d) => ({ d, re: reOf(d.deep ? `${d.ask}|${d.deep}` : d.ask), deep: d.deep && reOf(d.deep) }));
const lengthOf = (said, re) => Math.max(0, ...[...said.matchAll(re)].map((m) => m[0].trim().length));

// Tên mục, tách ở dấu phẩy, bỏ phần sau dấu hai chấm: "Xóa, tạm ẩn, đánh dấu đã bán" → "xoa tam an…" không tính, "danh dau da ban" thì có.
const AROUND = /^(?:(?:cho (?:em|minh|toi|tui) hoi|sen|oi|em|minh|toi|tui|hoi|muon|can|biet|chi(?! duong)|giup|gium|voi|cach|lam|sao|the|nao|de|o|cho nao|dau|trong|app|ung dung) )*|(?: (?:o|cho nao|dau|trong|app|ung dung|lam|sao|the|nao|kieu|gi|vay|a|nha|nhe|ha|nhi|voi|giup|minh|em|toi|tui))*$/g;
const bare = (said) => said.replace(AROUND, '');
const TITLES = new Map(ASK.flatMap(({ d }) => d.title.split(':')[0].split(/[,;]/).map((name) => name.trim().toLowerCase().normalize('NFC')).flatMap((name, i) => {
  const said = plain(name);
  const size = bare(said).split(' ').length;
  return size > 2 ? [[said, { d }], [bare(said), { d }]] : size === 2 && !i ? [[said, { d, name }], [bare(said), { d, name }]] : [];
})));
/** Đọc đúng tên một mục hướng dẫn, chỉ thêm chữ hỏi ở hai đầu ("làm sao để dùng bản đồ"). Tên chỉ hai chữ thì phải đúng dấu, hoặc hỏi rõ là làm sao: "chợ đỏ ở đâu" không phải "cho đồ". */
function titled(text) {
  const said = plain(text);
  const hit = TITLES.get(said) ?? TITLES.get(bare(said));
  if (!hit?.name) return hit?.d;
  return text.toLowerCase().normalize('NFC').includes(hit.name) || (plain(text) === text.toLowerCase().trim() && /^(.* )?(cach|lam sao|muon)\b|\btrong (app|ung dung)$/.test(said)) ? hit.d : undefined;
}

/** Mục hướng dẫn đúng nhất cho câu này; không phải hỏi về ứng dụng thì null. */
export function aboutApp(text) {
  if (isEmergency(text) || inDespair(text)) return null;
  const said = plain(text);
  const own = titled(text);
  if (own) return own;
  const typed = text.toLowerCase().normalize('NFC');
  return ASK.filter(({ d }) => !d.not?.test(typed)).map(({ d, re }) => ({ d, n: lengthOf(said, re) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0]?.d ?? null;
}

// Hỏi cách làm, hỏi chỗ bấm, hay nói gọn "xóa tin": các bước soạn sẵn trả lời trọn. Hỏi "có … không", "là gì", "bao nhiêu" thì để AI đọc mục đó rồi trả lời thẳng câu hỏi.
const DEEPER = /\b(la (gi|sao)|(duoc|phai|dung) (khong|chua)|co .* (khong|chua)|bao (nhieu|lau|gio)|may|tai sao|vi sao|neu|hay la|khac gi)\b|\bkhong$/;
// "báo cho em nha được không": nhờ cho lịch sự, không phải hỏi có làm được không.
const POLITE = /\b((?:bao|nhac|nhan) (?:cho )?(?:em|minh|toi|tui))(?: (?:nha|nhe|voi|a|luon))* duoc (?:khong|hong|hem|ko)$/;
const FILL = new Set('a ay ban bam bang bi biet cach cai can cho chi chinh cho cua cung da dang dau di do duoc em gi giup gium gio ha hoi huong dan kieu lai lam luon ma minh moi mot muon nao nay nha nhe nhi o oi phai ra roi sao sen the thi toi tui u vao vay ve voi vo xin'.split(' '));
/** Câu này chỉ hỏi đúng cách làm việc của mục `d`, không kèm chuyện gì khác: đáp ngay được, khỏi chờ AI. */
export function onlyHow(text, d) {
  const said = plain(text).replace(POLITE, '$1');
  if (titled(text) === d) return true;
  const { re, deep } = ASK.find((x) => x.d === d);
  if (DEEPER.test(said) || (deep && said.search(deep) >= 0)) return false;
  return said.replace(re, ' ').split(' ').every((w) => !w || FILL.has(w));
}
/** AI ghi "cách: sua-tin" → mục đó. Tính năng chưa mở thì mục "chua-…" cùng mã, nói là chưa có. */
export function byCode(look) {
  const code = look.match(/^cách: ?([a-z-]+)$/)?.[1];
  return code ? ASK.map((x) => x.d).find((d) => d.id === code || d.id === `chua-${code}`) ?? null : null;
}
