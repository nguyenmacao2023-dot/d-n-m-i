// Giữ lại các trang vừa xem để khi quay về hiện ngay, trong lúc nội dung mới đang tải.
// Có thao tác ghi nào xảy ra sau đó thì bản giữ lại hết giá trị; chỉ nằm trong bộ nhớ, tải lại trang là mất.
const LIMIT = 20;
const MAX_AGE = 10 * 60000;
const shots = new Map();
let writes = 0;
export const touch = () => { writes += 1; };
export const version = () => writes;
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
