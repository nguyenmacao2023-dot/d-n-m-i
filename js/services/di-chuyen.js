// Dịch vụ gợi ý đi lại đa phương thức tại Macao: tải bus.json khi cần và rơi về đi bộ + LRT nếu thiếu mạng.
import { loadBus } from './bus.js';
import { macaoNow } from './xe-gio.js';
import { compareTransitOptions } from '../core/di-chuyen.js';

export { compareTransitOptions };

/** Lập phương án đi lại tối ưu giữa hai tọa độ { lat, lng } tại Macao. */
export async function planMultimodalTrip(from, to, { when = macaoNow(), maxOptions = 5 } = {}) {
  const bus = await loadBus().catch(() => null);
  return compareTransitOptions({ from, to, bus, when, maxOptions });
}
