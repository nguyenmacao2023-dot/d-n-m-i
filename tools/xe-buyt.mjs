// Tạo assets/data/bus.json từ bộ dữ liệu mở OneDirect Open Data (Apache-2.0).
// Cách chạy: tải routes.json, stops.json, route-stops.json, schedules.json (thư mục bus/) và manifest.json về một thư mục rồi:
//   node tools/xe-buyt.mjs <thư mục đó>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name) => JSON.parse(readFileSync(join(process.argv[2], `${name}.json`), 'utf8'));
const [routes, stops, order, times, manifest] = ['routes', 'stops', 'route-stops', 'schedules', 'manifest'].map(read);
const used = new Set(order.map((r) => r.stopId));
const list = stops.filter((s) => used.has(s.stopId));
const at = new Map(list.map((s, i) => [s.stopId, i]));
const missing = order.filter((r) => !at.has(r.stopId));
if (missing.length) throw new Error(`Thiếu trạm: ${missing.map((r) => r.stopId).join(', ')}`);
const seen = (rows) => [...new Map(rows.map((r) => [JSON.stringify(r), r])).values()];

const out = {
  version: manifest.version,
  stops: list.map((s) => [s.stopId, s.nameZh, Number(s.coordinates.latitude.toFixed(6)), Number(s.coordinates.longitude.toFixed(6))]),
  routes: routes.map((r) => ({
    id: r.routeId, name: r.nameZh, loop: r.routeType === 'circular',
    dirs: r.directions.map((d) => ({ from: d.origin, to: d.destination, stops: order.filter((o) => o.routeId === r.routeId && o.directionIndex === d.directionIndex).sort((a, b) => a.sequence - b.sequence).map((o) => at.get(o.stopId)) })),
    // [kỳ, giờ đầu, giờ cuối, giãn cách ít nhất, nhiều nhất]; chỉ có [kỳ] nghĩa là kỳ đó không chạy.
    times: seen(times.filter((s) => s.routeId === r.routeId).map((s) => (s.noService ? [s.servicePeriod] : [s.servicePeriod, s.start, s.end, s.minFrequencyMinutes, s.maxFrequencyMinutes]))),
  })),
};
writeFileSync(new URL('../assets/data/bus.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`${out.routes.length} tuyến, ${out.stops.length} trạm, bản ${out.version}`);
