// Nhắc hạn giấy tờ: đếm ngày và tạo tệp lịch (.ics). Không đọc ghi dữ liệu, không chứa chữ hiển thị.
const DAY = 86400000;
const at = (day) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day, n) => new Date(at(day) + n * DAY).toISOString().slice(0, 10);
/** Số ngày từ hôm nay tới ngày hết hạn; âm là đã qua. Hai ngày đều là ngày ở Macao dạng 2027-01-15. */
export const daysLeft = (day, today) => Math.round((at(day) - at(today)) / DAY);

/** Loại giấy tờ và số ngày cần nhắc trước. the-lao-dong: hồ sơ gia hạn nộp trong 60 ngày trước khi hết hạn (việc 'the-xanh-gia-han' trong data/gov-tasks.js). Các loại khác là số ngày hợp lý để kịp chuẩn bị, không phải quy định. */
export const PAPERS = [
  { id: 'the-lao-dong', lead: 60, task: 'the-xanh-gia-han' }, { id: 'ho-chieu', lead: 180 }, { id: 'luu-tru', lead: 30, task: 'xin-o-them' },
  { id: 'hop-dong-lam', lead: 60 }, { id: 'hop-dong-nha', lead: 30 }, { id: 'bang-lai', lead: 60 }, { id: 'khac', lead: 30 },
];
export const paperKind = (id) => PAPERS.find((p) => p.id === id) ?? PAPERS.at(-1);
/** 'past' đã hết hạn, 'soon' đã tới lúc lo, 'ok' còn lâu. */
export const paperState = (p, today) => { const n = daysLeft(p.date, today); return n < 0 ? 'past' : n <= paperKind(p.kind).lead ? 'soon' : 'ok'; };

/** Các ngày cần nhắc, chỉ từ hôm nay trở đi: [ngày, còn bao nhiêu ngày]. */
export function remindDays(p, today) {
  const { lead } = paperKind(p.kind);
  return [...new Set([lead, 30, 7, 0])].filter((n) => n <= lead).map((n) => [addDays(p.date, -n), n]).filter(([day]) => day >= today);
}

const escape = (text) => String(text).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
/** Mỗi dòng tối đa 75 byte, dòng nối bắt đầu bằng khoảng trắng; không cắt giữa một chữ nhiều byte. */
function fold(line) {
  const bytes = new TextEncoder();
  const out = [];
  let now = '';
  let size = 0;
  for (const ch of line) {
    const n = bytes.encode(ch).length;
    if (size + n > 73) { out.push(now); now = ''; size = 0; }
    now += ch;
    size += n;
  }
  return [...out, now].join('\r\n ');
}
/** Tệp lịch: mỗi lần nhắc là một sự kiện cả ngày, vì nhiều ứng dụng lịch bỏ phần chuông của tệp nhập vào. events: [{ uid, day, title, note }]. */
export function calendarFile(events, stamp = new Date()) {
  const now = `${stamp.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const plain = (day) => day.replaceAll('-', '');
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cho Viet Macao//Nhac han giay to//VI', 'CALSCALE:GREGORIAN',
    ...events.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.uid}@cho-viet-macao`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${plain(e.day)}`, `DTEND;VALUE=DATE:${plain(addDays(e.day, 1))}`, `SUMMARY:${escape(e.title)}`, `DESCRIPTION:${escape(e.note)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(e.title)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT']),
    'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}
