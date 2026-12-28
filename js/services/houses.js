// Phòng đang đăng của một chủ trọ, gom theo từng nhà (tên chỗ ở ghi trong tin). Nhà đăng trước đứng trước nên số thứ tự ít đổi.
import { fold } from '../core/format.js';

const isRoom = (l) => l.category === 'tim-tro' && l.attributes?.roomKind !== 'Cần thuê';

export function housesOf(listings) {
  const houses = new Map();
  for (const l of listings.filter(isRoom).sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)))) {
    const name = l.place?.name?.trim() ?? '';
    const key = fold(name).replace(/\s+/g, ' ') || `khu:${l.area ?? ''}`;
    const house = houses.get(key) ?? { name, area: l.area ?? '', at: null, rooms: [], free: 0 };
    house.at ??= typeof l.place?.lat === 'number' ? { lat: l.place.lat, lng: l.place.lng } : null;
    house.rooms.push(l);
    if (l.available) house.free += 1;
    houses.set(key, house);
  }
  return [...houses.values()];
}
