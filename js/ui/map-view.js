// Bản đồ tương tác: Leaflet 1.9.4 (BSD-2) lo ghim và thao tác; MapLibre GL 5.24.2 (BSD-3) vẽ nền pastel từ OpenFreeMap. Đều lưu trong assets/vendor, chỉ tải khi mở trang bản đồ.
// Máy không có WebGL2 hoặc OpenFreeMap hỏng: tự về ảnh nền OpenStreetMap. Cả hai đều phải giữ dòng ghi nguồn. Nơi cấp nền phải có trong CSP ở index.html và js/boot.js.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { avatar } from './components.js';
import { formatPrice } from '../core/format.js';
import { AREAS } from '../core/config.js';
import { ZONES } from '../data/khu-vuc.js';
import { groupPins, kindIcon, zoneOf, zoneName } from '../services/vn-map.js';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const PASTEL = `<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> ${OSM}`;
const MACAO = [[22.108, 113.528], [22.218, 113.598]];
const START = [[22.1815, 113.5295], [22.2165, 113.5615]]; // lúc mở: bán đảo, vừa đủ to để đọc tên khu
export const LIMIT = [[22.04, 113.44], [22.28, 113.68]];
const CLOSE = 17; // từ mức này không gộp ghim nữa
const NAMES = 13; // từ mức này hiện tên từng khu; xa hơn chỉ hiện bốn khu vực lớn
const PINS = 15; // từ mức này hiện ghim thay cho tên khu
const STOPS = 15; // từ mức này hiện chấm trạm xe buýt, xa hơn thì đè kín nhau
const AREA_AT = { peninsula: [22.1985, 113.5445], taipa: [22.1575, 113.5575], cotai: [22.1435, 113.5635], coloane: [22.1225, 113.5650] };
const TONES = ['#e07b39', '#4a80d4', '#2f9e70', '#cf5a90', '#b08a2e', '#8a66cc', '#2c95a3'];
const WAIT = 9000; // nền pastel chưa hiện gì sau chừng này thì dùng ảnh nền cũ

const addStyle = (href) => new Promise((done, fail) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: done, onerror: () => { link.remove(); fail(new Error(href)); } });
  document.head.prepend(link); // đứng trước CSS của ứng dụng để ứng dụng chỉnh lại được
});
let ready = null;
export function loadLeaflet() {
  ready ??= Promise.all([
    import('../../assets/vendor/leaflet/leaflet.js').then(() => globalThis.leaflet ?? globalThis.L),
    addStyle('assets/vendor/leaflet/leaflet.css'),
  ]).then(([L]) => L).catch((error) => { ready = null; throw error; });
  return ready;
}
const hasGl = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; } };
let pastel = null;
/** Phần vẽ nền pastel, hoặc null khi máy không vẽ được. */
function loadPastel() {
  pastel ??= (async () => {
    if (!hasGl()) return null;
    const [L, , { mapStyle }] = await Promise.all([loadLeaflet(), import('../../assets/vendor/maplibre/maplibre-gl.js'), import('../data/map-style.js')]);
    globalThis.L = L; // leaflet-maplibre-gl.js tìm Leaflet ở đây
    globalThis.maplibregl.setWorkerUrl(new URL('../../assets/vendor/maplibre/maplibre-gl-worker.js', import.meta.url).href);
    await import('../../assets/vendor/maplibre/leaflet-maplibre-gl.js');
    return () => L.maplibreGL({ style: mapStyle(lang), attributionControl: false, fadeDuration: 0, padding: 0.15 });
  })().catch((error) => { console.warn('Không tải được nền pastel', error); pastel = null; return null; });
  return pastel;
}

/** Nền bản đồ, chỉ một lớp tại một thời điểm. images: dùng ảnh OpenStreetMap (lúc đặt ghim, vì có số nhà và tên tòa nhà), còn lại dùng nền pastel. */
export function groundOf(L, map, { images = false, isLive, onTiles }) {
  let ground = null;
  let good = false;
  let giveUp;
  const shown = () => { if (!good) { good = true; clearTimeout(giveUp); onTiles(true); } };
  const clear = () => { clearTimeout(giveUp); const old = ground; ground = null; good = false; old?.remove(); }; // gỡ nền cũ trước: lúc gỡ, MapLibre cũng báo mất WebGL
  const useImages = () => {
    if (!isLive()) return;
    clear();
    ground = L.tileLayer(TILES, { maxZoom: 19, attribution: OSM }).addTo(map);
    ground.on('tileload', shown);
    ground.on('tileerror', () => { if (!good) onTiles(false); });
  };
  const usePastel = async () => {
    const make = await loadPastel();
    if (!isLive()) return;
    if (!make) { useImages(); return; }
    try {
      clear();
      const mine = make().addTo(map);
      ground = mine;
      map.attributionControl.addAttribution(PASTEL);
      mine.on('remove', () => map.attributionControl.removeAttribution(PASTEL));
      const gl = mine.getMaplibreMap();
      const drop = () => { if (!good && ground === mine) useImages(); };
      gl.on('sourcedata', (e) => { if (ground === mine && e.tile?.state === 'loaded') shown(); });
      gl.on('error', drop); // hỏng trước khi hiện được gì mới đổi nền; về sau thiếu vài mảnh thì thôi
      gl.getCanvas().addEventListener('webglcontextlost', () => { if (ground === mine) useImages(); });
      giveUp = setTimeout(drop, WAIT);
    } catch (error) { console.warn('Không vẽ được nền pastel', error); useImages(); }
  };
  const start = () => { if (images) useImages(); else usePastel(); };
  start();
  return { retry() { clear(); start(); } };
}

/** Tải sẵn thư viện bản đồ trong lúc chờ dữ liệu. Lỗi thì createMap sẽ tải lại và báo. */
export const preloadMap = () => { loadLeaflet().catch(() => {}); loadPastel(); };
let live = null; // mỗi lúc chỉ có một bản đồ
/** onSpot({lat,lng}): chế độ đặt ghim, dùng khi đề xuất địa điểm. Có cả onSpot và onZone thì đặt ghim trên bản đồ pastel đã chia khu: bấm tên khu để phóng tới, bấm chỗ khác để cắm. onPick(id|null): người dùng bấm ghim, hoặc bấm ra chỗ trống. onTiles(ok): nền tải được hay không.
    onZone(id): bấm vào một khu; có hàm này thì bản đồ chia khu và mở ở bán đảo. room(): phần bị ô tìm, thẻ… che ở mỗi cạnh, tính bằng điểm ảnh. */
export async function createMap(box, { onPick, onTiles, onSpot, onZone, room = () => ({ top: 56, bottom: 10, left: 0 }) }) {
  const L = await loadLeaflet();
  live?.remove();
  live = null;
  if (!box.isConnected) return null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(box, { zoomControl: false, zoomSnap: onZone ? 0.25 : 1, minZoom: 11, maxZoom: 19, maxBounds: LIMIT, maxBoundsViscosity: 0.8, fadeAnimation: !calm, zoomAnimation: !calm, markerZoomAnimation: !calm });
  live = map;
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: onZone ? 'bottomright' : 'topright', zoomInTitle: t('vm.zoomIn'), zoomOutTitle: t('vm.zoomOut') }).addTo(map);
  const fitTo = (bounds, more = {}) => { const { top, bottom, left } = room(); map.fitBounds(bounds, { paddingTopLeft: [10 + left, 10 + top], paddingBottomRight: [10, 10 + bottom], animate: !calm, ...more }); };
  fitTo(onZone ? START : MACAO, { animate: false, maxZoom: 14.25 });

  const ground = groundOf(L, map, { images: Boolean(onSpot) && !onZone, isLive: () => live === map, onTiles });

  const zones = L.layerGroup().addTo(map);
  const busStops = L.layerGroup().addTo(map);
  let stops = [];
  const names = L.layerGroup().addTo(map);
  const pins = L.layerGroup().addTo(map);
  const people = L.layerGroup().addTo(map); // người đang chia sẻ ở Quanh đây
  const walkers = new Map();
  let zone = ''; // khu đang chọn
  let isSearching = false; // đang tìm thì luôn hiện ghim
  let places = [];
  let ads = []; // số tin theo khu vực: là một con số trên khu vực, không phải ghim
  let chosen = null;
  let me = null;
  let put = null;
  /* Leaflet chỉ gửi "click" khi bấm chuột hay chạm. Ghim, cụm và tên khu là nút, nên Enter và phím cách cũng phải chạy. */
  const onPress = (m, go) => m.on('click', go).on('keypress', (e) => { if (['Enter', ' '].includes(e.originalEvent.key)) { L.DomEvent.stop(e); go(); } });
  const pin = (p, dx = 0) => {
    const on = p.id === chosen;
    const m = L.marker([p.lat, p.lng], { keyboard: true, zIndexOffset: on ? 1000 : 0, icon: L.divIcon({ className: p.owner ? `vm-man ${on ? 'is-on' : ''}` : `vm-pin is-${p.tone} ${on ? 'is-on' : ''}`, html: String(html`${p.owner ? avatar(p.owner.name, '', p.owner.avatar) : p.face ? html`<span class="vm-face">${p.face}</span>` : icon(kindIcon(p.kind))}${p.isLabelled && html`<b class="vm-label">${p.name}</b>`}`), iconSize: [44, 44], iconAnchor: [22 - dx, 40] }) });
    onPress(m, () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', p.name);
    m.getElement().dataset.pin = p.id;
  };
  /* Nơi đang cho nổi: ghim tròn phát sáng kèm tên. Xa quá (dưới mức NAMES) thì chỉ đếm ★ ở khu vực. */
  const litPins = () => places.filter((p) => p.boost && (map.getZoom() >= NAMES || showsPins()));
  const litPin = (p, dx = 0) => {
    const free = p.vacancy && [t('shop.map.free', { n: p.vacancy.n }), p.vacancy.from && t('land.from', { price: formatPrice(p.vacancy.from) })].filter(Boolean).join(' · ');
    const m = L.marker([p.lat, p.lng], { keyboard: true, zIndexOffset: p.id === chosen ? 1200 : 900, icon: L.divIcon({ className: `vm-boost ${p.id === chosen ? 'is-on' : ''}`, html: String(html`<span class="vm-boost-face">${p.face ?? '★'}</span><span class="vm-boost-tag"><b>${p.name} ✔</b>${free && html`<small>${free}</small>`}</span>`), iconSize: [50, 50], iconAnchor: [25 - dx, 25] }) });
    onPress(m, () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', `${p.name} (${t('shop.map.lit')})`);
    m.getElement().dataset.pin = p.id;
  };
  /* Nhiều nơi cùng nổi sát nhau: nhãn nào đè lên ghim hay nhãn khác thì ẩn đi, nơi đang chọn được giữ trước. Phóng to là hiện lại. */
  const tidyTags = () => {
    const all = [...box.querySelectorAll('.vm-boost')].sort((a, b) => b.classList.contains('is-on') - a.classList.contains('is-on'));
    const taken = all.map((el) => ({ el, r: el.querySelector('.vm-boost-face').getBoundingClientRect() }));
    for (const el of all) {
      const tag = el.querySelector('.vm-boost-tag');
      const r = tag.getBoundingClientRect();
      if (taken.some((b) => b.el !== el && r.left < b.r.right && r.right > b.r.left && r.top < b.r.bottom && r.bottom > b.r.top)) tag.hidden = true;
      else taken.push({ el, r });
    }
  };
  const roomMark = (p) => { // phòng trọ của một khu: đặt giữa khu, ghi số phòng và giá thấp nhất
    const m = L.marker([p.lat, p.lng], { zIndexOffset: 500, icon: L.divIcon({ className: `vm-room ${p.id === chosen ? 'is-on' : ''}`, html: String(html`<span><b>🏠 ${t('land.rooms', { n: p.count })}</b>${p.from && html`<small>${t('land.from', { price: formatPrice(p.from) })}</small>`}</span>`), iconSize: [96, 46], iconAnchor: [48, 23] }) });
    onPress(m, () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', `${p.name}: ${t('land.rooms', { n: p.count })}`);
    m.getElement().dataset.ad = p.id;
  };
  const adMark = (p) => {
    if (p.rooms) { roomMark(p); return; } // nhà trọ bên trái, việc làm bên phải, để không đè lên ghim ở giữa khu vực
    const m = L.marker([p.lat, p.lng], { zIndexOffset: 500, icon: L.divIcon({ className: `vm-ad is-${p.tone} ${p.id === chosen ? 'is-on' : ''}`, html: String(html`<span>${icon(kindIcon(p.kind))}${p.count}</span>`), iconSize: [58, 44], iconAnchor: [p.kind === 'nha-tro' ? 86 : -28, 22] }) });
    onPress(m, () => onPick(p.id)).addTo(pins);
    m.getElement().setAttribute('aria-label', `${p.name}: ${t('vm.adCount', { n: p.count })}`);
    m.getElement().dataset.ad = p.id;
  };
  /* Trạm xe buýt: chỉ vẽ trạm trong khung đang xem, nằm dưới ghim địa điểm; trạm đang chọn thì nổi lên trên. */
  const drawStops = () => {
    const held = document.activeElement?.dataset?.stop;
    busStops.clearLayers();
    if (map.getZoom() < STOPS) return;
    const seen = map.getBounds().pad(0.15);
    for (const s of stops.filter((x) => x.id === chosen || seen.contains([x.lat, x.lng]))) {
      const m = L.marker([s.lat, s.lng], { keyboard: true, zIndexOffset: s.id === chosen ? 1100 : -1000, icon: L.divIcon({ className: `vm-stop ${s.id === chosen ? 'is-on' : ''}`, html: String(html`<span>${icon('bus')}</span>`), iconSize: [32, 32] }) });
      onPress(m, () => onPick(s.id)).addTo(busStops);
      m.getElement().setAttribute('aria-label', `${s.name} ${s.code}`);
      m.getElement().dataset.stop = s.id;
      if (held === s.id) m.getElement().focus({ preventScroll: true });
    }
  };
  map.on('moveend', drawStops);
  const showsPins = () => !onZone || isSearching || Boolean(zone) || map.getZoom() >= PINS;
  const shapes = !onZone ? [] : ZONES.map((z, i) => {
    const shape = L.polygon(z.ring, { color: '#6d7c8b', weight: 1, dashArray: '4 3', fillColor: TONES[z.mau ?? i % TONES.length], fillOpacity: 0.16, smoothFactor: 0.6 }).addTo(zones);
    shape.on('click', (ev) => { if (onSpot) return; L.DomEvent.stop(ev); if (chosen || z.id === zone || (showsPins() && !zone)) onPick(null); else onZone(z.id); });
    return [z, shape];
  });
  const paintZones = () => shapes.forEach(([z, shape]) => {
    const on = z.id === zone;
    shape.setStyle({ color: on ? '#08764d' : '#6d7c8b', weight: on ? 2.5 : 1, dashArray: on ? null : '4 3', opacity: on || !showsPins() ? 1 : 0.3, fillOpacity: showsPins() ? (on ? 0.1 : 0.03) : 0.16 });
    if (on) shape.bringToFront();
  });
  /* Tên khu kèm số địa điểm. Chữ tự né nhau và né số tin; hết chỗ thì bỏ số, vẫn không vừa thì ẩn chữ, khu vẫn bấm được. */
  const SHIFTS = [[0, 0], [0, -13], [0, 13], [-16, 0], [16, 0], [-16, -13], [16, -13], [-16, 13], [16, 13], [0, -24], [0, 24], [-34, 0], [34, 0], [-30, 22], [30, 22], [-30, -22], [30, -22]];
  const drawNames = () => {
    names.clearLayers();
    if (!onZone || showsPins()) return;
    const count = (test) => places.filter(test).length;
    const stars = (test) => places.filter((p) => p.boost && test(p)).length;
    const list = map.getZoom() < NAMES
      ? AREAS.map((a) => ({ id: `area:${a.id}`, name: a.short ?? a.name, at: AREA_AT[a.id], n: count((p) => p.area === a.id), lit: stars((p) => p.area === a.id), go: () => fitTo(L.latLngBounds(ZONES.filter((z) => z.area === a.id).flatMap((z) => z.ring)), { maxZoom: 14.25 }) }))
      : ZONES.map((z) => ({ id: z.id, name: zoneName(z), at: z.at, n: count((p) => zoneOf(p) === z.id), lit: stars((p) => zoneOf(p) === z.id), go: () => (onSpot ? fitTo(z.ring, { maxZoom: 16 }) : onZone(z.id)) }));
    const taken = ads.map((p) => { const { x, y } = map.latLngToLayerPoint([p.lat, p.lng]); if (p.rooms) return [x - 48, y - 23, x + 48, y + 23]; const left = x - (p.kind === 'nha-tro' ? 86 : -28); return [left, y - 17, left + 58, y + 17]; });
    for (const p of litPins()) { const { x, y } = map.latLngToLayerPoint([p.lat, p.lng]); taken.push([x - 70, y - 28, x + 70, y + 66]); }
    const hits = (r) => taken.some((b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]);
    for (const it of list.sort((a, b) => b.n - a.n)) {
      const m = L.marker(it.at, { keyboard: true, zIndexOffset: 200, icon: L.divIcon({ className: `vm-zone ${it.id.startsWith('area:') ? 'is-area' : ''}`, html: String(html`<span><b>${it.name}</b>${it.n > 0 && html`<i>${it.n}</i>`}${it.lit > 0 && html`<em>★${it.lit}</em>`}</span>`), iconSize: [0, 0] }) }).addTo(names);
      const el = m.getElement();
      el.dataset.zone = it.id;
      el.setAttribute('aria-label', it.n ? `${it.name}: ${t('vm.count', { n: it.n })}` : it.name);
      onPress(m, it.go);
      const box = el.firstElementChild;
      const { x, y } = map.latLngToLayerPoint(it.at);
      const place = () => {
        const [w, h] = [box.offsetWidth / 2 + 1, box.offsetHeight / 2 - 1];
        const free = SHIFTS.map(([dx, dy]) => [dx, dy, [x + dx - w, y + dy - h, x + dx + w, y + dy + h]]).find(([, , r]) => !hits(r));
        if (!free) return false;
        taken.push(free[2]);
        box.style.translate = `calc(-50% + ${free[0]}px) calc(-50% + ${free[1]}px)`;
        return true;
      };
      if (place()) continue;
      box.querySelector('i')?.remove();
      if (!place()) m.remove();
    }
  };
  const draw = () => {
    drawStops();
    const held = box.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null; // vẽ lại thì nút đang được chọn bằng bàn phím bị thay mới
    pins.clearLayers();
    paintZones();
    drawNames();
    const zoom = map.getZoom();
    const lit = litPins();
    // Ô số phòng nằm sát nơi đang nổi thì tạm ẩn để khỏi rối; phóng to là tách ra.
    const near = lit.map((p) => map.latLngToLayerPoint([p.lat, p.lng]));
    ads.filter((p) => p.id === chosen || !near.some(({ x, y }) => { const at = map.latLngToLayerPoint([p.lat, p.lng]); return Math.abs(at.x - x) < 120 && at.y - y > -52 && at.y - y < 90; })).forEach(adMark);
    for (const g of groupPins(lit.map((p) => ({ ...map.project([p.lat, p.lng], zoom), p })), 60)) g.items.forEach(({ p }, i) => litPin(p, (i - (g.items.length - 1) / 2) * 56));
    tidyTags();
    const visible = (showsPins() ? places : places.filter((p) => !zoneOf(p) && zoom >= NAMES)).filter((p) => !lit.includes(p)); // nơi không thuộc khu nào (sân bay, đảo cửa khẩu) thì vẫn có ghim
    const spots = visible.filter((p) => p.id !== chosen || zoom >= CLOSE).map((p) => { const { x, y } = map.project([p.lat, p.lng], zoom); return { x, y, p }; });
    for (const g of groupPins(spots, zoom >= CLOSE ? 24 : 46)) {
      if (g.items.length === 1) { pin(g.items[0].p); continue; }
      if (zoom >= CLOSE) { g.items.forEach(({ p }, i) => pin(p, (i - (g.items.length - 1) / 2) * 40)); continue; } // cùng một tòa nhà: xếp cạnh nhau để ghim nào cũng bấm được
      const bounds = L.latLngBounds(g.items.map(({ p }) => [p.lat, p.lng]));
      const m = L.marker(bounds.getCenter(), { icon: L.divIcon({ className: 'vm-many', html: String(html`${g.items.length}`), iconSize: [44, 44] }) });
      onPress(m, () => map.setView(bounds.getCenter(), Math.min(CLOSE, Math.max(zoom + 1, map.getBoundsZoom(bounds.pad(0.3)))))).addTo(pins);
      m.getElement().setAttribute('aria-label', t('vm.many', { n: g.items.length }));
    }
    const now = places.find((p) => p.id === chosen);
    if (now && !lit.includes(now) && !(zoom >= CLOSE && visible.includes(now))) pin(now);
    if (held) [...box.querySelectorAll(`[data-${held[0]}]`)].find((e) => e.dataset[held[0]] === held[1])?.focus({ preventScroll: true });
  };
  map.on('zoomstart', () => walkers.forEach((m) => m.getElement()?.classList.remove('is-gliding'))); // phóng bản đồ thì hình nhảy theo ngay
  /* Lời nói không được che mặt người khác hay đè lên lời khác: chỗ nào chật thì ẩn lời, bấm vào hình vẫn đọc được. Mình và người đang đi được giữ trước. */
  const tidy = () => {
    const all = [...walkers.values()].map((m) => { const at = map.latLngToLayerPoint(m.getLatLng()); return { m, x: at.x, y: at.y - m.up * 100, chat: m.getElement()?.querySelector('.near-chat') }; }).filter((n) => n.chat);
    const sizes = all.map((n) => [n.chat.offsetWidth / 2, n.chat.offsetHeight]);
    const rank = (n) => (n.m.getElement().classList.contains('is-mine') ? 0 : n.m.getElement().classList.contains('is-live') ? 1 : 2);
    const kept = [];
    all.map((n, i) => ({ ...n, w: sizes[i][0], h: sizes[i][1] })).sort((a, b) => rank(a) - rank(b)).forEach((n) => {
      const top = n.y - 30 - n.h;
      const hides = all.some((o) => o.m !== n.m && Math.abs(o.x - n.x) < n.w + 25 && o.y + 25 > top && o.y - 25 < n.y - 30)
        || kept.some((o) => Math.abs(o.x - n.x) < n.w + o.w && o.y - 30 > top && o.y - 30 - o.h < n.y - 30);
      n.chat.classList.toggle('is-tucked', hides);
      if (!hides) kept.push(n);
    });
  };
  map.on('zoomend', () => { draw(); tidy(); });
  map.on('click', ({ latlng }) => (onSpot ? onSpot({ lat: latlng.lat, lng: latlng.lng }) : onPick(null)));

  return {
    /** Đổi bộ lọc mà mọi kết quả đều nằm ngoài khung đang xem thì đưa kết quả vào khung. */
    show(list, areas = [], { vung = '', q = '', pins: always = false } = {}) {
      places = list.filter((p) => p.lat !== null);
      ads = areas;
      zone = vung;
      isSearching = Boolean(q) || always; // always: loại ít chỗ, hiện ghim ngay chứ không chỉ con số theo khu
      draw();
      if (places.length && !places.some((p) => map.getBounds().contains([p.lat, p.lng]))) this.fit();
    },
    /** Bật (danh sách) hay tắt (rỗng) các trạm xe buýt. */
    stops(list) { stops = list; drawStops(); },
    /** Phóng đủ gần để thấy trạm, quanh điểm cho sẵn hoặc giữa khung đang xem. */
    nearStops(at) { map.setView(at ? [at.lat, at.lng] : map.getCenter(), Math.max(map.getZoom(), 16), { animate: !calm }); },
    /** Đánh dấu một nơi; move: phóng tới đó, đặt ghim vào giữa phần không bị che. */
    pick(id, { move = false } = {}) {
      chosen = id;
      const p = [...places, ...ads, ...stops].find((x) => x.id === id);
      const zoom = map.getZoom();
      const { top, bottom, left } = room();
      if (p && move) {
        const to = p.source === 'ads' ? Math.max(13, zoom) : Math.max(p.isHome ? 14 : 16, zoom); // làm tại nhà thì không phóng sát như thể đó là nhà họ
        map.setView(map.unproject(map.project([p.lat, p.lng], to).add([-left / 2, (bottom - top) / 2]), to), to, { animate: !calm });
      } else if (p) map.panInside([p.lat, p.lng], { paddingTopLeft: [30 + left, 56 + top], paddingBottomRight: [30, 8 + bottom], animate: !calm });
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
    /** Người ở Quanh đây. list: [{ id, lat, lng, name, body, content }]; cùng một ô thì xếp chồng lên nhau để ai cũng bấm được. Người đã có trên bản đồ thì trượt sang chỗ mới, không vẽ lại từ đầu. */
    bubbles(list, onTap) {
      const seen = new Map();
      const here = list.filter((n) => n.lat !== null); // đang tạm ẩn vì ở gần nhà: không có điểm nào để vẽ
      for (const [id, m] of walkers) if (!here.some((n) => n.id === id)) { m.remove(); walkers.delete(id); }
      for (const n of here) {
        const key = `${n.lat},${n.lng}`;
        const up = seen.get(key) ?? 0;
        seen.set(key, up + 1);
        const text = String(n.content);
        const kind = `near-bubble ${n.isMine ? 'is-mine' : ''} ${n.isLive ? 'is-live' : ''} ${n.isStill ? 'is-still' : ''}`;
        let m = walkers.get(n.id);
        if (!m) {
          m = L.marker([n.lat, n.lng], { keyboard: true, icon: L.divIcon({ className: '' }) }).addTo(people); // hình thật gắn ngay bên dưới
          onPress(m, () => onTap(n.id));
          walkers.set(n.id, m);
        }
        m.up = up;
        m.setZIndexOffset(800 - up);
        if (m.shows !== `${kind}|${up}|${text}`) {
          const held = m.getElement()?.contains(document.activeElement);
          m.setIcon(L.divIcon({ className: kind, html: text, iconSize: [56, 56], iconAnchor: [28, 28 + up * 100] }));
          m.shows = `${kind}|${up}|${text}`;
          const el = m.getElement();
          el.dataset.near = n.id;
          el.setAttribute('aria-label', `${n.name}: ${n.body}`);
          if (held) el.focus({ preventScroll: true });
        }
        const was = m.getLatLng();
        if (was.lat !== n.lat || was.lng !== n.lng) {
          const el = m.getElement();
          if (!calm) { el.classList.add('is-gliding'); clearTimeout(m.glide); m.glide = setTimeout(() => el.classList.remove('is-gliding'), 1300); }
          m.setLatLng([n.lat, n.lng]);
        }
      }
      tidy();
    },
    /** Đưa một điểm vào giữa. */
    look(at, zoom = 14.5) { map.setView([at.lat, at.lng], zoom, { animate: !calm }); },
    /** Gom mấy điểm vào khung, chừa chỗ phía trên cho lời nói của từng người. */
    gather(all) { map.fitBounds(L.latLngBounds(all.map((p) => [p.lat, p.lng])), { paddingTopLeft: [80, 115], paddingBottomRight: [80, 40], maxZoom: 14.5, animate: false }); },
    unspot() { put?.remove(); put = null; },
    home() { fitTo(MACAO); },
    start() { fitTo(START, { maxZoom: 14.25 }); },
    /** Đưa khu đang chọn, hoặc mọi nơi đang hiện, vào khung. */
    fit(main = () => true) { // main: vào khung những chỗ này trước; không có chỗ nào khớp thì lấy tất cả
      const first = places.filter(main);
      const all = [...(first.length ? first : places), ...ads];
      const z = ZONES.find((x) => x.id === zone);
      fitTo(z ? z.ring : all.length ? L.latLngBounds(all.map((p) => [p.lat, p.lng])).pad(0.1) : MACAO, { maxZoom: z ? 16 : 14.5 }); // chỉ có một, hai chỗ thì vẫn thấy tên khu xung quanh
    },
    resize() { map.invalidateSize({ animate: false }); },
    retry: ground.retry,
  };
}
