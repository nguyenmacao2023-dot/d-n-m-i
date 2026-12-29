// Tàu điện (LRT) Macao: 15 ga, số ga, số phút và giá vé giữa hai ga, tính như bảng của hãng (https://www.mlm.com.mo/tc/route.html, đọc ngày 29/12/2026).
import { fold } from '../core/format.js';

export const RAIL_PAGE = 'https://www.mlm.com.mo/tc/route.html';
/* line: thứ tự trên tuyến Taipa; `off`: ga nhánh, đổi tàu ở ga nào của tuyến Taipa. ways: cách bà con gọi, viết không dấu. */
export const STATIONS = [
  { id: 'barra', line: 0, name: 'Barra', lat: 22.18366, lng: 113.52942, ways: ['a ma', 'ma cac', 'ba ra'] },
  { id: 'ocean', line: 1, name: 'Ocean', lat: 22.15806, lng: 113.54162, ways: ['ocean gardens', 'hai duong', 'dai duong'] },
  { id: 'jockey-club', line: 2, name: 'Jockey Club', lat: 22.15711, lng: 113.54725, ways: ['truong dua ngua', 'dua ngua'] },
  { id: 'stadium', line: 3, name: 'Stadium', lat: 22.15438, lng: 113.55187, ways: ['san van dong', 'van dong truong'] },
  { id: 'pai-kok', line: 4, name: 'Pai Kok', lat: 22.15101, lng: 113.5547, ways: ['galaxy', 'bai giac'] },
  { id: 'cotai-west', line: 5, name: 'Cotai West', lat: 22.14504, lng: 113.55785, ways: ['cotai tay', 'venetian', 'londoner'] },
  { id: 'lotus', line: 6, name: 'Lotus', lat: 22.13904, lng: 113.5593, ways: ['hoa sen', 'lien hoa'] },
  { id: 'union-hospital', line: 7, name: 'Union Hospital', lat: 22.13811, lng: 113.5633, ways: ['hiep hoa', 'benh vien hiep hoa', 'benh vien union', 'benh vien dao'] },
  { id: 'east-asian-games', line: 8, name: 'East Asian Games', lat: 22.14241, lng: 113.56864, ways: ['dong a van', 'dong a', 'city of dreams', 'studio city'] },
  { id: 'cotai-east', line: 9, name: 'Cotai East', lat: 22.14828, lng: 113.56915, ways: ['cotai dong', 'wynn palace', 'mgm cotai'] },
  { id: 'must', line: 10, name: 'MUST', lat: 22.153, lng: 113.57064, ways: ['khoa dai', 'dai hoc khoa hoc', 'dai hoc khoa hoc ky thuat'] },
  { id: 'airport', line: 11, name: 'Airport', lat: 22.15942, lng: 113.57466, ways: ['san bay', 'phi truong', 'san bay macau', 'san bay macao'] },
  { id: 'taipa-ferry-terminal', line: 12, name: 'Taipa Ferry Terminal', lat: 22.16304, lng: 113.57386, ways: ['ben pha taipa', 'ben pha', 'pha taipa', 'ben pha tam tu', 'taipa ferry'] },
  { id: 'hengqin', line: 6, off: 'lotus', name: 'Hengqin', lat: 22.14158, lng: 113.54504, ways: ['hoanh cam', 'cua khau hoanh cam', 'hoanh cam chu hai'] },
  { id: 'seac-pai-van', line: 7, off: 'union-hospital', name: 'Seac Pai Van', lat: 22.13143, lng: 113.56157, ways: ['thach bai loan', 'seak pai van', 'thach bai van'] },
];
const byId = new Map(STATIONS.map((s) => [s.id, s]));
const FARES = [6, 8, 10, 12]; // vé một lượt người lớn: tới 3 ga, 4–6, 7–9, từ 10 ga

/** Từ ga này tới ga kia: { from, to, count, minutes, fare, change: [ga đổi tàu] }. */
export function railTrip(fromId, toId) {
  const [a, b] = [byId.get(fromId), byId.get(toId)];
  const change = [a.off, b.off].filter((id) => id && id !== fromId && id !== toId);
  const [low, high] = [Math.min(a.line, b.line), Math.max(a.line, b.line)];
  let count = high - low + (low === 0 && high > 0 ? 1 : 0); // Barra – Ocean qua biển, tính hai ga
  let minutes = (high - low) * 2 + (low === 0 && high > 0 ? 3 : 0);
  if (low < 7 && high > 7) count -= 1; // chỉ đi ngang Union Hospital thì ga đó không tính tiền
  for (const end of [a, b]) if (end.off === 'lotus') { count += 2; minutes += 2; } else if (end.off) { count += 1; minutes += 2; }
  if (a.off && b.off && a.off !== b.off) minutes = count * 2; // Hoành Cầm – Thạch Bài Loan: hãng tính mỗi ga hai phút
  return { from: a, to: b, count, minutes, fare: FARES[count <= 3 ? 0 : count <= 6 ? 1 : count <= 9 ? 2 : 3], change: [...new Set(change)] };
}
const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(?:(?:nha )?ga|tram)(?: tau(?: dien)?| lrt)? /, '');
/** "ga cotai tây", "sân bay" → ga đó; không gọi tên ga nào thì null. */
const sameButOne = (a, b) => { // khác nhau một chữ cái: "Lotu", "Stadiu", "MUSST"
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
};
export const stationNamed = (text) => {
  const said = plain(text);
  const called = (s) => [fold(s.name), ...s.ways];
  const near = () => { const list = STATIONS.filter((s) => called(s).some((name) => sameButOne(name, said))); return list.length === 1 ? list[0] : null; };
  return STATIONS.find((s) => called(s).includes(said)) ?? near();
};
