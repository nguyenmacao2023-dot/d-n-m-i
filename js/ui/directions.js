// Hộp "Chỉ đường": hỏi điểm đi rồi vẽ đường ngay trong ứng dụng (đi bộ, xe buýt, ô tô). Không cần Google Maps, không gửi điểm đi cho ai.
// Google Maps và ứng dụng bản đồ trong máy chỉ là lựa chọn thêm. Liên kết ra ngoài luôn có đủ điểm đi: để trống thì Google tự đoán vị trí máy,
// đoán ra ngoài Macao (tắt định vị, dùng VPN) thì báo "nằm ngoài phạm vi chỉ đường" và hiện bản đồ một nơi khác.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from './icons.js';
import { clockIn } from '../core/format.js';
import { openSheet } from './overlay.js';
import { loadBus, findBus, directRoutes, transferRoutes, inMacao, readable, metres } from '../services/bus.js';
import { findPlaces } from '../data/places.js';

const MODES = [['transit', 'bus'], ['walking', 'footprints'], ['driving', 'navigation']];
/* Nơi hay bắt đầu đi: chữ trên biển trạm, tọa độ lấy từ chính dữ liệu trạm. */
const STARTS = ['關閘總站', '外港碼頭', '澳門機場', '氹仔客運碼頭', '新馬路／大豐', '港珠澳大橋邊檢大樓'];
const point = ({ lat, lng }) => `${lat},${lng}`;
/** Xem một điểm: không cần điểm đi nên không bao giờ rơi vào lỗi ngoài phạm vi. */
export const spotUrl = (to) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point(to))}`;
/** Chỉ đường: từ và tới đều phải có. `from` là tọa độ, hoặc chữ người dùng gõ (thêm "Macau" để Google không tìm sang nước khác). */
export function routeUrl(from, to, mode) {
  if (!inMacao(to)) return null;
  const origin = from?.text ? `${from.text}, Macau` : from && inMacao(from) ? point(from) : null;
  return origin && `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', origin, destination: point(to), travelmode: mode })}`;
}

const FAR_WALK = 3000; // đi bộ xa hơn chừng này thì gợi ý xe buýt
const CLOSE_BY = 900; // gần hơn chừng này thì mở sẵn cách đi bộ
let start = null; // điểm đi đã chọn, giữ trong lúc mở ứng dụng; không lưu, không gửi đi đâu
const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
/** Ứng dụng bản đồ có sẵn trong máy: Android tự hỏi mở bằng ứng dụng nào, iPhone mở Apple Maps. */
function phoneUrl(from, to, mode) {
  if (/android/i.test(navigator.userAgent)) return `geo:${point(to)}?q=${encodeURIComponent(`${point(to)}(${to.name.replace(/[()]/g, ' ')})`)}`;
  if (!/iPhone|iPad|Macintosh/.test(navigator.userAgent)) return null;
  return `https://maps.apple.com/?${new URLSearchParams({ ...(from && !from.text && { saddr: point(from) }), daddr: point(to), dirflg: { transit: 'r', walking: 'w', driving: 'd' }[mode] })}`;
}
const two = (stop) => (stop.name ? html`<b>${stop.name}</b> <small lang="zh-Hant">${stop.zh}</small>` : html`<b lang="zh-Hant">${stop.zh}</b>`);

let view = null; // bản đồ đang mở; mỗi lúc chỉ một, đóng bảng thì gỡ
let watching = null;
const drop = () => { view?.remove(); view = null; if (watching !== null) navigator.geolocation.clearWatch(watching); watching = null; };
/** Gắn bản đồ vào bảng vừa mở. Bảng đóng hoặc đổi nội dung thì gỡ bản đồ và ngừng theo dõi vị trí. */
async function mountMap(sheet, options) {
  drop();
  const box = sheet.querySelector('[data-route-map]');
  const frame = box.parentElement;
  const tidy = () => { if (sheet.open && box.isConnected) return; sheet.removeEventListener('close', tidy); if (!document.querySelector('[data-route-map]')) drop(); };
  sheet.addEventListener('close', tidy);
  const { routeMap } = await import('./route-map.js'); // trang đăng tin cũng dùng tệp này nên chỉ tải mã bản đồ khi mở bảng
  if (!box.isConnected) return null;
  const mine = await routeMap(box, { ...options, onTiles: (ok) => { const note = frame.nextElementSibling; if (note?.matches('[data-tiles]')) note.hidden = ok; } });
  if (!mine) return null;
  if (!sheet.open || !box.isConnected) { mine.remove(); return null; }
  view = mine;
  box.querySelector('.vm-wait')?.remove();
  frame.querySelector('[data-map-size]').addEventListener('click', (e) => { const big = frame.classList.toggle('is-big'); e.currentTarget.setAttribute('aria-pressed', String(big)); mine.resize(); });
  return mine;
}
const mapBox = () => html`<div class="vm-mapbox dir-map"><div class="vm-map" data-route-map tabindex="-1"><p class="vm-wait" role="status">${t('state.loading')}</p></div>
    <button type="button" class="dir-size" data-map-size aria-pressed="false" aria-label="${t('dir.big')}">${icon('maximize')}</button></div><p class="muted small" data-tiles hidden>${t('dir.tilesBad')}</p>`;

let engine = null; // bộ tìm đường và mạng đường, chỉ tải khi mở hộp này
const loadEngine = () => { engine ??= import('../services/duong-di.js').then(async (m) => ({ ...m, roads: await m.loadRoads() })).catch((error) => { engine = null; throw error; }); return engine; };

/** Chuyến xe buýt -> các dải vẽ lên bản đồ và quãng đi bộ thật. */
function drawTrip(e, from, to, trip) {
  const rides = trip.next ? [trip, trip.next] : [trip];
  const walks = [[from, trip.on], ...(trip.next && trip.off !== trip.next.on ? [[trip.off, trip.next.on]] : []), [rides.at(-1).off, to]].map(([a, b]) => ({ a, b, route: e.findRoute(e.roads, a, b, 'walking') }));
  const lines = rides.map((r, i) => { const found = e.busLine(e.roads, r.route.dirs[r.dir].stops.slice(r.seq, r.seq + r.stops + 1)); return { kind: found.guessed ? 'guess' : i ? 'bus2' : 'bus', points: found.points }; });
  return { lines: [...walks.map((w) => (w.route ? { kind: 'walk', points: w.route.points } : { kind: 'gap', points: [w.a, w.b] })), ...lines], stops: rides.flatMap((r) => [r.on, r.off]), walk: walks.reduce((n, w) => n + (w.route?.total ?? metres(w.a, w.b)), 0) };
}

/** track(): hỏi chỗ mới của người đang đi, null là không còn được thấy (kèm lời báo lost). note: lời dặn hiện trên cùng. */
export function openDirections(to, { mode = 'transit', track = null, note = '', lost = '' } = {}) {
  if (!inMacao(to)) { openSheet(t('contact.directions'), html`<p class="notice notice-warn">${icon('alert')}<span>${t('dir.noPoint')}</span></p>`); return; }
  const state = { mode, picked: false, note: '', trip: 0 };
  let bus = null;
  let offices = null; // cơ quan, bệnh viện, công viên: chỉ tải khi mở hộp này
  let e = null;
  const failed = { bus: false, roads: false }; // phần nào chưa tải được
  let trips = [];
  const sheet = openSheet(t('dir.title', { name: to.name }), html`<div class="dir" data-dir>${note && html`<p class="notice" data-dir-note role="status">${icon('info')}<span>${note}</span></p>`}
    <p class="dir-h" id="dir-from">${t('dir.from')}</p>
    <div class="chips dir-starts"><button class="chip" data-dir-here>${icon('locate-fixed')}${t('dir.here')}</button><span data-dir-quick></span></div>
    <label class="bus-to">${icon('search')}<input type="search" data-dir-q placeholder="${t('dir.type')}" aria-labelledby="dir-from" autocomplete="off" maxlength="80"></label>
    <div data-dir-found aria-live="polite"></div>
    <div data-dir-top aria-live="polite"></div>
    ${mapBox()}
    <div data-dir-out aria-live="polite"></div></div>`);
  const box = sheet.querySelector('[data-dir]');
  const alive = () => box.isConnected && sheet.open;
  const input = box.querySelector('[data-dir-q]');
  const found = box.querySelector('[data-dir-found]');
  let map = null;

  const placeOf = (r, stop) => html`${two(stop)} ${r.bay && stop.bays.length > 1 && html`<small>${r.bay}</small>`}`;
  const tripRow = (r, i) => html`<li class="${i === state.trip ? 'is-on' : ''}"><button type="button" data-dir-trip="${i}" aria-pressed="${String(i === state.trip)}"><span class="dir-nos"><b class="bus-no">${r.route.id}</b>${r.next && html`${icon('arrow-right')}<b class="bus-no is-2">${r.next.route.id}</b>`}</span>
      <span class="dir-legs"><span>${t('dir.on')} ${placeOf(r, r.on)} <small>${t('dir.walk', { m: away(r.walkOn) })}</small></span>
      ${r.next && html`<span>${t('dir.change', { no: r.next.route.id })} ${two(r.next.on)}</span>`}
      <span>${t('dir.off')} ${two((r.next ?? r).off)} <small>${t('dir.walk', { m: away(r.walkOff) })} · ${t('bus.stops', { n: r.stops + (r.next?.stops ?? 0) })}</small></span>
      ${r.idle && html`<small class="dir-idle">${icon('clock')}${t('dir.idle')}</small>`}</span></button>
    ${i === state.trip && html`<p class="dir-links">${[r, r.next].filter(Boolean).map((x) => html`<a class="text-btn" href="#/xe-buyt/tuyen/${encodeURIComponent(x.route.id)}${x.dir ? '?chieu=1' : ''}" data-action-close>${t('dir.times', { no: x.route.id })}</a>`)}</p>`}</li>`;
  const stepRow = (s) => html`<li><span class="dir-turn is-${s.turn || 'go'}">${icon(s.turn ? 'arrow-up' : 'map-pin')}</span><span>${t(`dir.turn.${s.turn || 'go'}`, { name: s.name || t(state.mode === 'walking' ? 'dir.path' : 'dir.street') })}</span><b>${away(s.metres)}</b></li>`;

  /* Tìm đường theo cách đi đang chọn: trả về phần chữ, và những gì cần vẽ. */
  const plan = () => {
    if (state.mode === 'transit') {
      if (!bus) return { text: html`<p class="bus-hint">${t(failed.bus ? 'dir.failed' : 'dir.finding')}</p>` };
      const clock = clockIn('Asia/Macau');
      const direct = directRoutes(bus, start, to, 5, clock);
      // Không có tuyến thẳng nào đang chạy thì tìm thêm cách đổi xe; cách đi được ngay bây giờ đứng trước.
      const changing = direct.some((x) => !x.idle) ? [] : transferRoutes(bus, start, to, 3, clock);
      trips = [...direct, ...changing].sort((a, b) => a.idle - b.idle);
      if (!trips.length) return { text: html`<p class="notice">${icon('info')}<span>${t(metres(start, to) < CLOSE_BY ? 'dir.busNear' : 'dir.noBus')}</span></p>` };
      state.trip = Math.min(state.trip, trips.length - 1);
      const shown = e && drawTrip(e, start, to, trips[state.trip]);
      return { ...shown, text: html`<h3 class="dir-h">${t(!changing.length ? 'dir.direct' : direct.length ? 'dir.buses' : 'dir.transfer')}</h3><ul class="dir-trips">${trips.map(tripRow)}</ul>${shown && html`<p class="bus-hint">${t('dir.walkAll', { m: away(shown.walk) })}</p>`}<p class="bus-hint">${t('dir.directHint')}</p>` };
    }
    if (!e) return { text: html`<p class="bus-hint">${t(failed.roads ? 'dir.failed' : 'dir.finding')}</p>` };
    const route = e.findRoute(e.roads, start, to, state.mode);
    if (!route) return { text: html`<p class="notice">${icon('info')}<span>${t(state.mode === 'walking' ? 'dir.noWalk' : 'dir.noCar')}</span></p>` };
    const walks = state.mode === 'walking';
    const main = route.points.slice(1, -1);
    return { lines: [{ kind: 'gap', points: route.points.slice(0, 2) }, { kind: 'gap', points: route.points.slice(-2) }, { kind: walks ? 'walk' : 'car', points: main }],
      text: html`<p class="dir-sum"><b>${away(route.total)}</b> <span>${t(walks ? 'dir.walkSum' : 'dir.carSum', { n: route.minutes })}</span></p>
        ${walks && route.total > FAR_WALK && html`<p class="notice">${icon('bus')}<span>${t('dir.far')}</span></p>`}
        <details class="dir-steps" open><summary>${t('dir.steps')}${icon('chevron-down')}</summary><ol>${e.stepsOf(route).map(stepRow)}<li><span class="dir-turn is-end">${icon('check')}</span><span>${t('dir.arrive', { name: to.name })}</span></li></ol></details>` };
  };
  /* keep: người kia vừa nhích, giữ nguyên chỗ người xem đang phóng to hay kéo tới. */
  const paint = ({ keep = false } = {}) => {
    if (!alive()) return;
    const typed = Boolean(start?.text);
    const url = start && routeUrl(start, to, state.mode);
    const phone = phoneUrl(start, to, state.mode);
    box.querySelector('[data-dir-here]').setAttribute('aria-pressed', String(Boolean(start?.isHere)));
    box.querySelectorAll('.dir-starts [data-lat]').forEach((b) => b.setAttribute('aria-pressed', String(!start?.isHere && Number(b.dataset.lat) === start?.lat && Number(b.dataset.lng) === start?.lng)));
    box.querySelector('[data-dir-top]').innerHTML = String(html`${state.note && html`<p class="notice notice-warn">${icon('alert')}<span>${state.note}</span></p>`}
      ${start ? html`<p class="dir-start">${icon('map-pin')}<span>${t('dir.chosen')} <b>${start.name}</b></span></p>` : html`<p class="bus-hint">${t('dir.pick')}</p>`}
      <div class="chips chips-fit" role="group" aria-label="${t('dir.mode')}">${MODES.map(([id, i]) => html`<button class="chip" data-dir-mode="${id}" ${id === state.mode ? raw('aria-current="true"') : ''}>${icon(i)}${t(`dir.${id}`)}</button>`)}</div>`);
    const now = start && !typed ? plan() : {};
    box.querySelector('[data-dir-out]').innerHTML = String(html`${typed ? html`<p class="notice">${icon('info')}<span>${t('dir.typed')}</span></p>` : now.text}
      ${now.lines && html`<p class="bus-hint">${now.lines.some((l) => l.kind === 'guess') && html`${t('dir.guess')} `}${t('dir.source')}</p>`}
      <h3 class="dir-h">${t('dir.others')}</h3>
      <div class="btn-row dir-apps"><a class="btn btn-quiet" data-dir-go href="${url || spotUrl(to)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}Google Maps${icon('external-link')}</a>${phone && html`<a class="btn btn-quiet" data-dir-app href="${phone}">${icon('map-pin')}${t('dir.phoneApp')}</a>`}</div>`);
    map?.show({ from: typed ? null : start, to, lines: now.lines, stops: now.stops, keep });
  };
  const choose = (next) => {
    start = next;
    Object.assign(state, { note: '', trip: 0 });
    if (!next.isHere && watching !== null) { navigator.geolocation.clearWatch(watching); watching = null; }
    if (!state.picked && !next.text && state.mode === 'transit' && metres(next, to) < CLOSE_BY) state.mode = 'walking';
    input.value = '';
    found.innerHTML = '';
    paint();
  };

  /* Gợi ý lấy từ địa điểm và trạm có sẵn tọa độ; không khớp thì vẫn cho dùng nguyên chữ đã gõ. */
  const suggest = () => {
    const q = input.value.trim();
    if (!q) { found.innerHTML = ''; return; }
    const places = [...new Map([...findPlaces(q).slice(0, 3), ...(offices?.(q) ?? []).filter((p) => p.lat).slice(0, 3)].map((p) => [p.id, p])).values()];
    const stops = bus ? findBus(bus, q).stops.slice(0, 5) : [];
    found.innerHTML = String(html`<div class="dir-list">${places.map((p) => html`<button data-lat="${p.lat}" data-lng="${p.lng}" data-name="${p.name}">${icon('landmark')}<span><b>${p.name}</b> <small lang="zh-Hant">${p.names?.zh ?? p.zh}</small></span></button>`)}${stops.map((s) => html`<button data-lat="${s.lat}" data-lng="${s.lng}" data-name="${s.name || s.zh}">${icon('bus')}<span>${two(s)}</span></button>`)}<button data-text="${q}">${icon('search')}<span>${t('dir.useText', { q })}</span></button></div>`);
  };

  /* Đang đi thì chấm xanh chạy theo. Chỉ vẽ trên máy, đóng bảng là ngừng. */
  const follow = () => {
    if (watching !== null || !start?.isHere) return;
    watching = navigator.geolocation.watchPosition(({ coords }) => { const p = { lat: coords.latitude, lng: coords.longitude }; if (alive() && inMacao(p)) map?.here(p); }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
  };

  /* quiet: tự lấy vị trí lúc mở bảng (người dùng đã cho phép từ trước); hỏng thì im lặng để họ tự chọn. */
  const hereBtn = box.querySelector('[data-dir-here]');
  const locate = (quiet = false) => {
    const fail = (key) => { hereBtn.disabled = false; if (quiet || !alive()) return; state.note = t(key); paint(); };
    if (!navigator.geolocation) { fail('dir.noGeo'); return; }
    hereBtn.disabled = true;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!alive()) return;
      const here = { lat: Number(coords.latitude.toFixed(5)), lng: Number(coords.longitude.toFixed(5)), name: t('dir.here'), isHere: true };
      if (!inMacao(here)) { if (start?.isHere) start = null; fail('dir.outside'); return; }
      hereBtn.disabled = false;
      if (quiet && start && !start.isHere) return; // trong lúc chờ họ đã chọn nơi khác
      choose(here);
      follow();
    }, (error) => fail(error.code === 1 ? 'dir.denied' : 'dir.geoFailed'), { enableHighAccuracy: true, timeout: 12000, maximumAge: quiet ? 60000 : 0 });
  };

  if (track) {
    const tick = setInterval(async () => {
      if (!alive()) { clearInterval(tick); return; }
      if (document.hidden) return;
      const next = await track().catch(() => undefined); // mất mạng: giữ chỗ cũ, lần sau hỏi lại
      if (next === undefined || !alive()) return;
      if (!next) { clearInterval(tick); box.querySelector('[data-dir-note] span').textContent = lost; return; }
      if (metres(next, to) < 20) return;
      to = { ...to, ...next };
      paint({ keep: true });
    }, 9000);
  }
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 150); });
  input.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter') return; ev.preventDefault(); clearTimeout(timer); suggest(); found.querySelector('button')?.click(); });
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button, a');
    if (!b) return;
    if (b.dataset.dirMode) { Object.assign(state, { mode: b.dataset.dirMode, picked: true, trip: 0 }); paint(); return; }
    if (b.dataset.dirTrip) { state.trip = Number(b.dataset.dirTrip); paint(); box.querySelector(`[data-dir-trip="${state.trip}"]`)?.focus({ preventScroll: true }); return; }
    if (b.dataset.text) { choose({ text: b.dataset.text, name: b.dataset.text }); return; }
    if (b.dataset.lat) { choose({ lat: Number(b.dataset.lat), lng: Number(b.dataset.lng), name: b.dataset.name }); return; }
    if ('actionClose' in b.dataset) { sheet.close(); return; }
    if (!('dirHere' in b.dataset)) return;
    locate();
  });
  paint();
  mountMap(sheet, { onSpot: (p) => { if (inMacao(p)) choose({ ...p, name: t('dir.mapPoint') }); } }).then((m) => { map = m; if (m) { paint(); follow(); } }, (error) => { console.warn(error); if (alive()) box.querySelector('.dir-map').hidden = true; });
  if (!start || start.isHere) navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted' && alive()) locate(true); }, () => {});
  loadEngine().then((m) => { e = m; paint(); }, (error) => { console.warn(error); failed.roads = true; paint(); });
  import('../data/gov-places.js').then((m) => { offices = m.officesNamed; if (alive() && input.value) suggest(); }, () => {});
  loadBus().then((data) => {
    bus = data;
    if (!alive()) return;
    box.querySelector('[data-dir-quick]').outerHTML = String(html`${STARTS.map((zh) => bus.stops.find((s) => s.zh.startsWith(zh))).filter((s) => s && Math.abs(s.lat - to.lat) + Math.abs(s.lng - to.lng) > 0.002).map((s) => html`<button class="chip" data-lat="${s.lat}" data-lng="${s.lng}" data-name="${s.name || s.zh}">${(readable(s.zh.split('／')[0]) || s.zh).split(',')[0].replace(/ \(.*\)$/, '')}</button>`)}`);
    if (input.value) suggest();
    paint();
  }, () => { failed.bus = true; paint(); }); // không tải được tuyến xe: vẫn xem được đường đi bộ, ô tô và mở ứng dụng khác
}

/* ---- Bản đồ một điểm. Nút chỉ đường mở hộp ở trên. ---- */
export function openMap({ lat, lng, name, text = '', mode }) {
  const el = openSheet(name, html`${mapBox()}
    ${text && html`<p class="sheet-text">${text}</p>`}
    <div class="btn-row"><a class="btn btn-quiet" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${t('map.big')}</a><button class="btn btn-primary" data-directions>${icon('navigation')}${t('contact.directions')}</button></div>`);
  mountMap(el, {}).then((m) => m?.show({ to: { lat, lng } }), (error) => console.warn(error));
  el.querySelector('[data-directions]').addEventListener('click', () => openDirections({ lat, lng, name }, { mode }));
}
