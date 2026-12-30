// Chuẩn hóa số điện thoại của bốn nơi bà con hay gặp: Macao +853, Việt Nam +84, Trung Quốc +86, Hồng Kông +852.
// Dùng cho trang Kiểm tra lừa đảo: cùng một số, gõ kiểu nào cũng phải ra một dạng, không thì tra không thấy lời người khác đã báo.
// Database kiểm lại đúng mẫu này (private.scam_phone trong supabase/proposals/scam_reports.sql).
const PLACES = [
  { code: '853', own: /^\d{8}$/, groups: [4, 4] },
  { code: '852', own: /^[2-9]\d{7}$/, groups: [4, 4] },
  { code: '84', own: /^[1-9]\d{8,9}$/, groups: [3, 3, 4] },
  { code: '86', own: /^[1-9]\d{9,10}$/, groups: [3, 4, 4] },
];
/** Số gõ thiếu mã nước: đoán theo dáng. Số 8 chữ số bắt đầu bằng 6 có ở cả Macao lẫn Hồng Kông: coi là Macao, người dùng thấy số đã chuẩn hóa nên sửa được. */
const GUESS = [
  [/^0([1-9]\d{8})$/, '84'], // 09xx xxx xxx
  [/^(1[3-9]\d{9})$/, '86'],
  [/^((?:6|28|88)\d{6,7})$/, '853'],
  [/^([59]\d{7})$/, '852'],
];
/**
 * '+85366123456' hoặc null khi không ra số của bốn nơi trên.
 * Nhận khoảng trắng, chấm, gạch, ngoặc; "00" thay cho "+"; số Việt Nam có số 0 đầu ("+84 0912…", "0912…").
 */
export function normalizePhone(text) {
  const typed = String(text ?? '').normalize('NFKC').trim(); // NFKC: chữ số toàn chiều rộng của bàn phím Trung
  if (/[^\d\s.()\-–+]/.test(typed)) return null;
  const digits = typed.replace(/\D/g, '');
  const full = (rest) => { // rest: mã nước liền với số
    for (const { code, own } of PLACES) {
      if (!rest.startsWith(code)) continue;
      const line = code === '84' ? rest.slice(code.length).replace(/^0/, '') : rest.slice(code.length);
      if (own.test(line)) return `+${code}${line}`;
    }
    return null;
  };
  if (typed.startsWith('+')) return typed.indexOf('+', 1) < 0 ? full(digits) : null;
  if (typed.includes('+')) return null;
  if (digits.startsWith('00')) return full(digits.slice(2));
  for (const [shape, code] of GUESS) { const m = shape.exec(digits); if (m && PLACES.find((p) => p.code === code).own.test(m[1])) return `+${code}${m[1]}`; }
  return full(digits); // "853 6612 3456", "84912345678"
}
/** '+853 6612 3456': cách viết cho người đọc. Số chưa chuẩn hóa thì trả lại nguyên văn. */
export function showPhone(phone) {
  const place = PLACES.find((p) => String(phone).startsWith(`+${p.code}`));
  if (!place) return String(phone ?? '');
  let line = phone.slice(place.code.length + 1);
  const parts = [];
  place.groups.forEach((size, i) => { const take = i === place.groups.length - 1 ? line.length : size; if (line) parts.push(line.slice(0, take)); line = line.slice(take); });
  return `+${place.code} ${parts.join(' ')}`;
}

/** Từ bao nhiêu tài khoản khác nhau báo (đã duyệt) thì mới hiện cảnh báo. Database tự giữ ngưỡng này; giao diện chỉ dùng để nói cho người dùng biết và cho chế độ Xem thử. */
export const SCAM_MIN = 3;
export const SCAM_KINDS = ['coc', 'phi-viec', 'giay-to', 'chuyen-khoan', 'hang', 'khac'];
/** Kết quả tra, đã lọc: dưới ngưỡng hay dữ liệu lạ thì coi như chưa ai báo. */
export function scamVerdict(row) {
  const count = Number.isInteger(row?.count) ? row.count : 0;
  const kinds = Array.isArray(row?.kinds) ? row.kinds.filter((k) => SCAM_KINDS.includes(k)) : [];
  const warned = count >= SCAM_MIN;
  return { warned, count: warned ? count : 0, kinds: warned ? kinds : [], days: Number.isInteger(row?.days) ? row.days : 90, mine: row?.mine === true };
}
