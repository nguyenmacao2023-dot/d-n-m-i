// Nhận ra chuyện bà con hay hỏi (lương, tăng ca, ngày lễ, thuê nhà, tiền xe...) để Sen đáp ngay bằng ý soạn sẵn trong js/data/hoi-dap.js.
import { fold } from './format.js';
import { wholeWords } from './sen-app.js';
import { FACTS } from '../data/hoi-dap.js';

// Một người mà nhiều cách gọi: "sếp", "bà chủ", "công ty", "chỗ làm" đều là chủ; "mấy bữa" là mấy ngày. Chữ đệm "thì", "mà" bỏ đi cho dễ khớp.
const plain = (text) => fold(text.normalize('NFC').replace(/(?<!(?:ở|tại|trong|ngay|gần) )chỗ làm/giu, 'chủ').replace(/(?<!\p{L})cò(?: việc)?(?: làm)?(?!\p{L})/giu, 'môi giới')).replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/\b(?:ong|ba|co|ben|nguoi|anh|chi) chu\b/g, 'chu').replace(/\b(?:sep|cty|quan ly|cong ty(?! (?:moi gioi|xuat khau|dua))|(?<!(?:cua|ngan|nha|mua|gui|giao|ban|dat|tra|nhan|doi|mang|khach) )hang(?= (?:co|cho|tra|khong|phai|duoi) ))\b/g, 'chu')
  .replace(/\bchu (?:em|minh|tui|toi|chi|con|chau)\b(?! (?:gai|trai))/g, 'chu').replace(/\b(may|nhieu|\d+|mot|hai|ba|vai) (?:bua|hom)\b/g, '$1 ngay')
  .replace(/(?<!sieu )\b(?:thi|ma)\b(?! (?:cao|tuy)\b)/g, ' ').replace(/ +/g, ' ').trim();
const reOf = (words) => new RegExp(`(?<![a-z0-9])(?:${wholeWords(words)})(?![a-z0-9])`, 'g');
const ASK = FACTS.map((f) => ({ f, re: reOf(f.ask), not: f.not && reOf(f.not) }));
// Nhờ dịch, tìm việc, tìm phòng, đăng tin: chữ có trùng cũng là chuyện khác.
const OTHER = /(?<![a-z0-9])(?:nguoi ban xu|app|ung dung|tieng (?:quang|trung|hoa|anh|viet)|dich (?:gium|giup|cau|ho|sang)|(?<!tra )noi (?:sao|the nao)|tim (?:viec|phong|nha|nguoi|cho)|dang (?:tin|bai|ban)|can (?:ban|mua|tuyen|tim)|cho thue(?! (?:nua|tiep|lai))|tuyen (?:nguoi|dung))(?![a-z0-9])/;
/** Ý soạn sẵn hợp nhất với câu này; không phải chuyện nào trong đó thì null. */
export function factAsked(text, loose = false) {
  const said = plain(text);
  const long = said.replace(/^(?:(?:da|e|alo|chao|be|sen|oi|a) )*(?:(?:moi nguoi|ca nha|cac ban|anh chi|co ai biet) )?(?:(?:cho|xin) (?:(?:em|minh|toi|tui|con|chau) )?hoi )?/, '').split(' ').length;
  // Kể dài, hay có lương của riêng mình: để AI đọc luật rồi tính cho đúng người đó. `loose`: AI bận, có ý gần đúng cũng hơn không.
  if (OTHER.test(said) || long > 26 || (!loose && (long > 15 || (long > 10 && /\b\d{4,}\b/.test(said) && /\bluong\b/.test(said))))) return null;
  const typed = text.toLowerCase().normalize('NFC');
  const marked = fold(typed) !== typed;
  return ASK.map(({ f, re, not }) => ({ f, n: (not && said.search(not) >= 0) || (marked && f.mark && !f.mark.test(typed)) ? 0 : Math.max(0, ...[...said.matchAll(re)].map((m) => m[0].trim().length)) }))
    .filter((x) => x.n).sort((a, b) => b.n - a.n)[0]?.f ?? null;
}
