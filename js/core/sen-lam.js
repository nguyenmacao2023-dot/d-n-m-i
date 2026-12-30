// Nhận ra câu nhờ Sen làm giùm một việc trong ứng dụng: gia hạn tin, đánh dấu tin đã xong, lưu tin vừa xem, báo khi có tin mới, ghi hạn giấy tờ.
// Sen không tự làm: chỉ soạn sẵn rồi đưa nút, người dùng bấm thì mới làm. Câu hỏi cách làm ("gia hạn tin làm sao") vẫn để phần hướng dẫn trả lời.
import { fold } from './format.js';
import { dataKind, filtersOf, jobWanted, paperKind } from './sen-nhanh.js';

const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
const ME = '(?:minh|toi|tui|em|chi|anh)';
const HELP = '(?:giup|gium|dum|ho|cho)';
const HOW = /\b(lam sao|lam the nao|the nao|cach|o dau|cho nao|duoc khong|co duoc|bao nhieu|may ngay|mat phi|ton tien|la gi|la sao|tai sao|vi sao|sao lai)\b/;
const PAPERS = /\b(the xanh|the lao dong|blue card|visa|ho chieu|tam tru|luu tru|bang lai|hop dong|giay phep)\b/;
const ORDER = { 1: 1, 2: 2, 3: 3, mot: 1, nhat: 1, 'dau tien': 1, 'dau': 1, hai: 2, nhi: 2, ba: 3 };
/** Các chữ còn lại sau khi bỏ chữ đệm, để tìm đúng tin trong các tin của mình. */
const about = (said, drop) => said.replace(drop, ' ').split(' ').filter((w) => w.length > 1 && !/^(sen|oi|minh|toi|tui|em|giup|gium|dum|ho|cho|cai|tin|bai|cua|roi|nha|nhe|di|voi|la|da|them|lai|mon|do|nay|kia|a)$/.test(w));

/** Lấy lại đúng mấy chữ đó trong câu gốc, còn nguyên dấu. */
function keep(text, part) {
  if (!part) return '';
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const plainWords = words.map((w) => fold(w));
  const want = part.split(' ');
  const at = plainWords.findIndex((_, i) => want.every((w, k) => plainWords[i + k] === w));
  return at < 0 ? part : words.slice(at, at + want.length).join(' ');
}

function day(text) {
  const said = fold(text);
  const m = said.match(/\b(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(20\d\d)\b/) ?? said.match(/\b(?:ngay |mung |mong )?(\d{1,2}) thang (\d{1,2})(?: nam)? (20\d\d)\b/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCDate() === d && date.getUTCMonth() === mo - 1 ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
}

/** { kind: 'renew' | 'sold', words } | { kind: 'save', pick } | { kind: 'watch', … } | { kind: 'paper', paper, date } | null. */
export function doAsked(text) {
  const said = plain(text);
  if (!said || said.split(' ').length > 22) return null;
  // "nhắc mình thẻ xanh hết hạn ngày 12/5/2027"
  const date = day(text);
  const paper = date && /\b(nhac|ghi|luu|nho|them)\b/.test(said) && /\bhet han\b/.test(said) && paperKind(text);
  if (paper) return { kind: 'paper', paper, date };
  if (HOW.test(said) || /\b(ha|chua|khong|ko|hong|a ha|phai khong)$/.test(said)) return null;
  // "có phòng ở Taipa dưới 4000 thì báo mình", "báo mình khi có việc phụ bếp"
  const wanted = said.match(new RegExp(`^(?:sen oi )?(?:(?:khi nao|bao gio|luc nao|neu|he|ma) )?co (.+?) (?:moi )?(?:thi |la )?(?:bao|nhac|nhan|keu|hu)(?: (?:cho|lai|voi))? ${ME}\\b`))?.[1]
    ?? said.match(new RegExp(`^(?:sen oi )?(?:bao|nhac|nhan|keu)(?: cho)? ${ME} (?:khi|luc|neu|he)(?: nao)? co (.+?)(?: (?:moi|nha|nhe|voi|di|sen))*$`))?.[1];
  if (wanted) {
    if (/^(gi|tin nhan|thong bao|ai (nhan|goi|hoi|tim)|nguoi (nhan|goi|hoi))\b/.test(wanted)) return null;
    const kind = /^(tin )?(phong|tro|nha|cho o)\b/.test(wanted) ? 'room' : /^(tin )?(viec|cong viec|tuyen)\b/.test(wanted) ? 'job' : dataKind(wanted);
    const filters = filtersOf(wanted);
    if (kind === 'room') return { kind: 'watch', category: 'tim-tro', ...filters };
    if (kind === 'job') {
      const trade = wanted.replace(/^(tin )?(viec lam|cong viec|viec|tuyen)( lam)? ?/, '').replace(/\b(o |tai |ben )?(taipa|dam tu|cotai|coloane|ban dao|macao|macau)\b.*$/, '').replace(/\b(luong|duoi|tren|toi da|khoang|tam) .*$/, '').trim();
      return { kind: 'watch', category: 'viec-lam', q: (trade && jobWanted(`tìm việc ${keep(text, trade)}`)) || '', ...filters };
    }
    const item = wanted.replace(/^(ai|nguoi|tin|bai)( nao)? (dang )?(ban|thanh ly|cho|rao) /, '').replace(/^(tin|mon|cai|chiec|do) /, '').replace(/ (cu|re|tot|nao|moi|dang ban)$/g, '').trim();
    return item && item.split(' ').length <= 4 && !PAPERS.test(item) && !/^(gi|gi do|tin nhan|thong bao|bao|mua|tin|ai|chuyen gi|tin moi|gi moi|khuyen mai|su kien|le|luong|tien|xe|xe buyt|nguoi|khach|hang)$/.test(item) ? { kind: 'watch', category: '', q: keep(text, item) } : null;
  }
  // "gia hạn tin tủ lạnh giùm mình"
  if (/\bgia han\b/.test(said) && /\b(tin|bai)\b/.test(said) && !PAPERS.test(said)) return { kind: 'renew', words: about(said, /\bgia han\b/) };
  // "tin tủ lạnh bán rồi", "đánh dấu tin phòng đã cho thuê"
  const done = /\b(tin|bai)\b.*\b(ban (duoc )?roi|da ban|ban xong|ban mat roi|cho thue roi|da cho thue|co nguoi (thue|lay|mua|nhan) roi|tuyen (du|duoc|xong)( nguoi)?( roi)?|da tuyen|xong roi|khong can nua)\b|\bdanh dau\b.*\b(da ban|da xong|ban roi|xong)\b/;
  if (done.test(said) && (new RegExp(`\\b(tin|bai)( cua)? ${ME}\\b|\\b${ME} (da |vua |moi )?(ban|cho thue|tuyen)\\b|\\bdanh dau\\b|\\b${HELP}\\b`).test(said) || /^(sen oi )?(tin|bai) /.test(said))) {
    return { kind: 'sold', words: about(said, /\b(ban (duoc )?roi|da ban|ban xong|ban mat roi|cho thue roi|da cho thue|co nguoi (thue|lay|mua|nhan) roi|tuyen (du|duoc|xong)( nguoi)?( roi)?|da tuyen|xong roi|khong can nua|danh dau|da xong)\b/g) };
  }
  // "lưu tin thứ hai giùm mình", "lưu cái đó lại"
  const save = said.match(new RegExp(`^(?:sen oi )?(?:luu|tha tim|giu)(?: lai)?(?: ${HELP})?(?: ${ME})?(?: (?:cai|tin|phong|viec|mon))?(?: (?:thu|so))? ?(1|2|3|mot|nhat|dau tien|dau|hai|nhi|ba|do|nay|kia|vua roi)?(?: (?:lai|${HELP}|${ME}|nha|nhe|di|voi|sen))*$`));
  if (save && /\b(cai|tin|phong|viec|mon|do|nay|kia|vua roi|thu|so)\b/.test(said)) return { kind: 'save', pick: ORDER[save[1]] ?? 0 };
  return null;
}
