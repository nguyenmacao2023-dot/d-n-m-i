// Giữ lại các trang vừa xem để khi quay về hiện ngay, trong lúc nội dung mới đang tải.
// Có thao tác ghi nào xảy ra sau đó thì bản giữ lại hết giá trị; chỉ nằm trong bộ nhớ, tải lại trang là mất.
const LIMIT = 20;
const MAX_AGE = 10 * 60000;
const shots = new Map();
let writes = 0;
export const touch = () => { writes += 1; };
export const version = () => writes;
// Một lượt xem: từ lúc mở một trang, hoặc bắt đầu tìm, tới lúc sang trang khác.
// Danh sách mà người khác có thể đổi bất cứ lúc nào (cửa hàng) chỉ được dùng lại trong cùng một lượt.
let visits = 0;
export const newVisit = () => { visits += 1; };
export const visit = () => visits;
export function keepShot(hash, shot) {
  shots.delete(hash);
  shots.set(hash, { ...shot, writes, at: Date.now() });
  if (shots.size > LIMIT) shots.delete(shots.keys().next().value);
}
/** who: người dùng và khu vực lúc xem. Khác đi thì không dùng lại. */
export function recallShot(hash, who) {
  const shot = shots.get(hash);
  return shot && shot.writes === writes && shot.who === who && Date.now() - shot.at < MAX_AGE ? shot : null;
}

// Tin rao vừa hiện trong một danh sách: bấm vào thì trang tin vẽ ngay bằng bản này trong lúc hỏi bản mới (pages/listing.js).
// Cùng luật với bản giữ lại: có lượt ghi chen vào, đổi người hoặc quá hạn thì thôi. Lấy ra là hết, không dùng hai lần.
const rows = new Map();
export function keepRows(list, who) {
  for (const row of list) { rows.delete(row.id); rows.set(row.id, { row, who, writes, at: Date.now() }); }
  while (rows.size > 200) rows.delete(rows.keys().next().value);
}
export function takeRow(id, who) {
  const kept = rows.get(id);
  rows.delete(id);
  return kept && kept.writes === writes && kept.who === who && Date.now() - kept.at < MAX_AGE ? kept.row : null;
}
