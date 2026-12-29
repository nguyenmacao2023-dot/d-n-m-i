// Bản đồ nhỏ trong bảng Chỉ đường và bảng xem một điểm: cùng nền với Bản đồ Macao, vẽ đường đi, điểm đi, điểm đến, trạm lên xuống và chỗ người đang đi.
import { t } from '../core/i18n.js';
import { icon } from './icons.js';
import { loadLeaflet, groundOf, LIMIT } from './map-view.js';

const at = ({ lat, lng }) => [lat, lng];
/* Mỗi loại đường: màu và nét. Đi bộ là chấm tròn, phần ngoài đường đã vẽ là nét mảnh, chỗ chỉ nối thẳng thì đứt đoạn. */
const LINE = {
  walk: { color: '#1f6fe0', weight: 6, dashArray: '1 10' }, car: { color: '#1f6fe0', weight: 6 },
  bus: { color: '#0b7a4c', weight: 6 }, bus2: { color: '#b4531b', weight: 6 }, guess: { color: '#0b7a4c', weight: 4, dashArray: '8 9' }, gap: { color: '#5b6b7d', weight: 3, dashArray: '2 7' },
};

/** onSpot({lat,lng}): người dùng chạm vào bản đồ để chọn chỗ đang đứng. onTiles(ok): nền tải được hay không. */
export async function routeMap(box, { onSpot = null, onTiles = () => {} } = {}) {
  const L = await loadLeaflet();
  if (!box.isConnected) return null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(box, { zoomControl: false, minZoom: 11, maxZoom: 19, maxBounds: LIMIT, maxBoundsViscosity: 0.8, fadeAnimation: !calm, zoomAnimation: !calm, markerZoomAnimation: !calm });
  let isLive = true;
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: 'topright', zoomInTitle: t('vm.zoomIn'), zoomOutTitle: t('vm.zoomOut') }).addTo(map);
  map.setView([22.19, 113.545], 14, { animate: false });
  groundOf(L, map, { isLive: () => isLive && box.isConnected, onTiles });
  if (onSpot) map.on('click', ({ latlng }) => onSpot({ lat: Number(latlng.lat.toFixed(5)), lng: Number(latlng.lng.toFixed(5)) }));
  const drawn = L.layerGroup().addTo(map);
  let me = null;
  let bounds = null;
  const mark = (p, className, svg, size, anchor) => L.marker(at(p), { interactive: false, keyboard: false, icon: L.divIcon({ className, html: svg ? String(icon(svg)) : '', iconSize: size, iconAnchor: anchor }) }).addTo(drawn);
  const fit = () => { if (bounds) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 17, animate: false }); };
  return {
    /** lines: [{ kind, points }]; stops: các trạm lên, đổi và xuống xe. */
    show({ from = null, to, lines = [], stops = [], keep = false }) {
      drawn.clearLayers();
      for (const { points } of lines) L.polyline(points.map(at), { color: '#fff', weight: 10, opacity: 0.9, interactive: false, lineCap: 'round', lineJoin: 'round' }).addTo(drawn);
      for (const { kind, points } of lines) L.polyline(points.map(at), { ...LINE[kind], interactive: false, lineCap: 'round', lineJoin: 'round', className: `rm-line is-${kind}` }).addTo(drawn);
      stops.forEach((s) => mark(s, 'rm-stop', 'bus', [26, 26], [13, 13]));
      if (from) mark(from, 'rm-from', '', [22, 22], [11, 11]);
      if (to.face) L.marker(at(to), { interactive: false, keyboard: false, zIndexOffset: 800, icon: L.divIcon({ className: 'rm-face', html: to.face, iconSize: [48, 48], iconAnchor: [24, 24] }) }).addTo(drawn); // người: hình của họ thay cho ghim
      else mark(to, 'vm-pin is-on rm-to', 'map-pin', [44, 44], [22, 40]);
      bounds = L.latLngBounds([to, ...(from ? [from] : []), ...lines.flatMap((l) => l.points)].map(at));
      if (!keep || !map.getBounds().contains(at(to))) fit(); // người kia đi ra ngoài khung thì mới vẽ lại khung
    },
    /** Chỗ người dùng đang đứng, cập nhật trong lúc đi. Chỉ vẽ trên máy. */
    here(p) { if (me) me.setLatLng(at(p)); else me = L.marker(at(p), { interactive: false, keyboard: false, zIndexOffset: 900, icon: L.divIcon({ className: 'vm-me', iconSize: [20, 20] }) }).addTo(map); },
    resize() { map.invalidateSize({ animate: false }); fit(); },
    remove() { isLive = false; map.remove(); },
  };
}
