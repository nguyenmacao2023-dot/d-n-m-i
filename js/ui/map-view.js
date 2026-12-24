// Bản đồ tương tác, dùng Leaflet 1.9.4 lưu sẵn trong assets/vendor (BSD-2). Chỉ tải khi mở trang bản đồ, nên không làm chậm trang chủ.
// Ảnh nền từ OpenStreetMap: phải giữ dòng ghi nguồn. Đổi nhà cung cấp: sửa TILES và img-src trong index.html.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { groupPins, kindIcon } from '../services/vn-map.js';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const BY = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const MACAO = [[22.108, 113.528], [22.218, 113.598]];
const LIMIT = [[22.04, 113.44], [22.28, 113.68]];
const CLOSE = 17; // từ mức này không gộp ghim nữa

let ready = null;
function loadLeaflet() {
  ready ??= Promise.all([
    import('../../assets/vendor/leaflet/leaflet.js').then(() => globalThis.leaflet ?? globalThis.L),
    new Promise((done, fail) => {
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'assets/vendor/leaflet/leaflet.css', onload: done, onerror: () => { link.remove(); fail(new Error('leaflet.css')); } });
      document.head.prepend(link); // đứng trước CSS của ứng dụng để ứng dụng chỉnh lại được
    }),
  ]).then(([L]) => L).catch((error) => { ready = null; throw error; });
  return ready;
}

/** Tải sẵn thư viện bản đồ trong lúc chờ dữ liệu. Lỗi thì createMap sẽ tải lại và báo. */
export const preloadMap = () => { loadLeaflet().catch(() => {}); };
let live = null; // mỗi lúc chỉ có một bản đồ
/** onSpot({lat,lng}): chế độ đặt ghim, dùng khi đề xuất địa điểm. onPick(id|null): người dùng bấm ghim, hoặc bấm ra chỗ trống. onTiles(ok): ảnh nền tải được hay không. */
export async function createMap(box, { onPick, onTiles, onSpot }) {
  const L = await loadLeaflet();
  live?.remove();
  live = null;
  if (!box.isConnected) return null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(box, { zoomControl: false, minZoom: 11, maxZoom: 19, maxBounds: LIMIT, maxBoundsViscosity: 0.8, fadeAnimation: !calm, zoomAnimation: !calm, markerZoomAnimation: !calm });
  live = map;
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: 'topright', zoomInTitle: t('vm.zoomIn'), zoomOutTitle: t('vm.zoomOut') }).addTo(map);
  const FIT = { paddingTopLeft: [10, 66], paddingBottomRight: [10, 20], animate: !calm }; // chừa chỗ cho hàng nút phía trên
  map.fitBounds(MACAO, { ...FIT, animate: false });
  const tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: BY }).addTo(map);
  let good = false;
  tiles.on('tileload', () => { if (!good) { good = true; onTiles(true); } });
  tiles.on('tileerror', () => { if (!good) onTiles(false); });

  const pins = L.layerGroup().addTo(map);
  let places = [];
  let ads = []; // số tin theo khu vực: là một con số trên khu vực, không phải ghim
  let chosen = null;
  let me = null;
  let put = null;
  const pin = (p) => {
    const on = p.id === chosen;
    const m = L.marker([p.lat, p.lng], { keyboard: true, zIndexOffset: on ? 1000 : 0, icon: L.divIcon({ className: `vm-pin is-${p.tone} ${on ? 'is-on' : ''}`, html: String(icon(kindIcon(p.kind))), iconSize: [44, 44], iconAnchor: [22, 40] }) });
    m.on('click', () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', p.name);
    m.getElement().dataset.pin = p.id;
  };
  const adMark = (p) => { // nhà trọ bên trái, việc làm bên phải, để không đè lên ghim ở giữa khu vực
    const m = L.marker([p.lat, p.lng], { zIndexOffset: 500, icon: L.divIcon({ className: `vm-ad is-${p.tone} ${p.id === chosen ? 'is-on' : ''}`, html: String(html`<span>${icon(kindIcon(p.kind))}${p.count}</span>`), iconSize: [58, 44], iconAnchor: [p.kind === 'nha-tro' ? 86 : -28, 22] }) });
    m.on('click', () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', `${p.name}: ${t('vm.adCount', { n: p.count })}`);
    m.getElement().dataset.ad = p.id;
  };
  const draw = () => {
    pins.clearLayers();
    ads.forEach(adMark);
    const zoom = map.getZoom();
    const spots = places.filter((p) => p.id !== chosen).map((p) => { const { x, y } = map.project([p.lat, p.lng], zoom); return { x, y, p }; });
    for (const g of zoom >= CLOSE ? spots.map((s) => ({ items: [s] })) : groupPins(spots)) {
      if (g.items.length === 1) { pin(g.items[0].p); continue; }
      const bounds = L.latLngBounds(g.items.map(({ p }) => [p.lat, p.lng]));
      const m = L.marker(bounds.getCenter(), { icon: L.divIcon({ className: 'vm-many', html: String(html`${g.items.length}`), iconSize: [44, 44] }) });
      m.on('click', () => map.setView(bounds.getCenter(), Math.min(CLOSE, Math.max(zoom + 1, map.getBoundsZoom(bounds.pad(0.3)))))).addTo(pins);
      m.getElement().setAttribute('aria-label', t('vm.many', { n: g.items.length }));
    }
    const now = places.find((p) => p.id === chosen);
    if (now) pin(now);
  };
  map.on('zoomend', draw);
  map.on('click', ({ latlng }) => (onSpot ? onSpot({ lat: latlng.lat, lng: latlng.lng }) : onPick(null)));

  return {
    /** Đổi bộ lọc mà mọi kết quả đều nằm ngoài khung đang xem thì lùi về toàn Macao. */
    show(list, areas = []) {
      places = list.filter((p) => p.lat !== null);
      ads = areas;
      draw();
      if (places.length && !places.some((p) => map.getBounds().contains([p.lat, p.lng]))) map.fitBounds(MACAO, FIT);
    },
    /** Đánh dấu một nơi; move: phóng tới đó. below: chiều cao thẻ tóm tắt đang che phía dưới, để ghim luôn nằm trong phần nhìn thấy. */
    pick(id, { move = false, below = 0 } = {}) {
      chosen = id;
      const p = [...places, ...ads].find((x) => x.id === id);
      const zoom = map.getZoom();
      if (p && move) {
        const to = p.source === 'ads' ? Math.max(13, zoom) : Math.max(16, zoom);
        map.setView(map.unproject(map.project([p.lat, p.lng], to).add([0, (below - 100) / 2]), to), to, { animate: !calm });
      } else if (p) map.panInside([p.lat, p.lng], { paddingTopLeft: [30, 112], paddingBottomRight: [30, below + 8], animate: !calm });
      if (map.getZoom() === zoom) draw(); // đổi mức phóng thì zoomend tự vẽ
    },
    here(at) {
      me?.remove();
      me = at && L.marker([at.lat, at.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'vm-me', iconSize: [20, 20] }) }).addTo(map);
      if (at) map.setView([at.lat, at.lng], 15, { animate: !calm });
    },
    spot(at, move) {
      put?.remove();
      // Gần đúng thì vẽ một vùng, không đặt ghim.
      put = at.near ? L.circle([at.lat, at.lng], { radius: 250, interactive: false, color: '#b3261e', weight: 2 }).addTo(map) : L.marker([at.lat, at.lng], { interactive: false, keyboard: false, zIndexOffset: 1000, icon: L.divIcon({ className: 'vm-pin is-on', html: String(icon('map-pin')), iconSize: [44, 44], iconAnchor: [22, 40] }) }).addTo(map);
      if (move) map.setView([at.lat, at.lng], at.near ? 15 : 17, { animate: !calm });
    },
    unspot() { put?.remove(); put = null; },
    home() { map.fitBounds(MACAO, FIT); },
    /** Đưa mọi nơi đang hiện vào khung, dùng khi đổi khu vực. */
    fit() { const all = [...places, ...ads]; map.fitBounds(all.length ? L.latLngBounds(all.map((p) => [p.lat, p.lng])).pad(0.1) : MACAO, { ...FIT, maxZoom: 16 }); },
    resize() { map.invalidateSize({ animate: false }); },
    retry() { good = false; tiles.redraw(); },
  };
}
