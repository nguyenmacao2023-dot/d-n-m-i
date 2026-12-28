// Phòng đang đăng của một chủ trọ, gom theo từng nhà (tên chỗ ở ghi trong tin). Nhà đăng trước đứng trước nên số thứ tự ít đổi.
import { fold } from '../core/format.js';

const isRoom = (l) => l.category === 'tim-tro' && l.attributes?.roomKind !== 'Cần thuê';

export function housesOf(listings) {
  const houses = new Map();
  for (const l of listings.filter(isRoom).sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)))) {
    const name = l.place?.name?.trim() ?? '';
    const pinned = typeof l.place?.lat === 'number';
    // Không đặt tên thì gom theo chỗ ghim (lưới khoảng 100 m), không có ghim mới gom theo khu.
    const key = fold(name).replace(/\s+/g, ' ') || (pinned ? `${l.place.lat.toFixed(3)},${l.place.lng.toFixed(3)}` : `khu:${l.area ?? ''}`);
    const house = houses.get(key) ?? { name, area: l.area ?? '', at: null, rooms: [], free: 0 };
    house.at ??= pinned ? { lat: l.place.lat, lng: l.place.lng, near: Boolean(l.place.near) } : null;
    house.rooms.push(l);
    if (l.available) house.free += 1;
    houses.set(key, house);
  }
  return [...houses.values()];
}
