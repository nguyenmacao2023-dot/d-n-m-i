// Bản đồ Macao (#/ban-do): một bản đồ duy nhất, các nhóm địa điểm bật/tắt được, danh sách ở dưới. Trang chi tiết: #/ban-do/:id. Xem docs/BAN-DO.md.
import { canShoot } from '../ui/shot.js';
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName, hasFeature, hasShops, isDemo } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { findSavedSource, quickSavePlace } from '../services/personal-map.js';
import { todayHours } from '../core/hours.js';
import { shopToday } from '../ui/shop.js';
import { topBar, avatar, photo, notFound, notice, emptyState } from '../ui/components.js';
import { buildHash, parseHash, replaceRoute, pageNumber } from '../core/router.js';
import { listStores, getStore, countAdsByArea, listRooms } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { listPlaces, getPlace, canStick } from '../services/places.js';
import { inMacao, loadBus, nearest, metres } from '../services/bus.js';
import { GROUPS, GROUP_IDS, DEFAULT_GROUPS, AD_GROUPS, kindIcon, kindName, showDemo, allPlaces, areaAds, findZone, zoneName, zoneReal, demoPlaces, usefulOffices, isMappable, VIET_CHIPS, KIND_GROUPS, isVietChip, chipFace, kindFace, isViet, inVietChip, roomSpots, vacancies, fromStore, fromPlace, findOnMap, hasSauna, saunaPlaces } from '../services/vn-map.js';
import { logHit } from '../services/shops.js';
import { canClaim, claimState } from '../services/quan.js';
import { openMap, openDirections } from '../ui/directions.js';
import { directionsUrl } from '../ui/actions.js';
import { mountStops } from '../ui/near-stops.js';
import { loadDirectory, pinNote, isShown } from '../services/noi.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { mapTabs } from '../ui/map-tabs.js';
import { mountTips } from '../ui/tips.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { formatPrice, formatDistance as away } from '../core/format.js';
import { stopPhoto } from '../ui/stop-photo.js';

const PAGE = 12;
const RELOAD = 60000; // trang đang mở thì đọc lại mỗi phút, để nơi vừa bị ẩn hoặc xóa không nằm lại trên bản đồ
const PATH = '/ban-do';
const mostSaunas = (p) => p.area === 'peninsula'; // 11 trên 13 chỗ: phóng vào đó thì đọc được tên
const NONE = 'khong'; // ?lop=khong: người dùng đã tắt hết
/* Liên kết cũ ?loai= (một loại) mở đúng nhóm mới. */
const OLD_KINDS = { 'quan-an': ['viet', 'cua-hang'], 'cho-viet': ['viet', 'cua-hang'], 'ho-tro': ['viet'], 'cong-dong': ['viet'], 'cua-hang': ['cua-hang'], 'dich-vu': ['dich-vu'], 'tham-quan': ['du-lich'], 'co-quan': ['co-quan'], 'y-te': ['co-quan'], 'di-lai': ['di-chuyen'], 'nha-tro': ['nha-tro'] };
let here = null; // vị trí người dùng vừa cho xem; chỉ giữ trong lúc mở ứng dụng, không lưu, không gửi đi đâu

const OFFICE_ICON = { [t('gov.type.hospital')]: 'heart-pulse', [t('gov.type.work')]: 'briefcase-business', [t('gov.type.papers')]: 'file-text' };
const STATUS_ICON = { ok: 'badge-check', ref: 'file-text', chua: 'circle-help', dong: 'x', owner: 'badge-check', checked: 'check', community: 'users', demo: 'alert' };
const statusTag = (p) => html`<span class="vm-status is-${p.status}">${icon(STATUS_ICON[p.status])}${t(`vm.status.${p.status}`)}</span>`;
const kindLine = (p) => p.type || kindName(p);
const picture = (p) => (p.owner && !p.photo ? html`<span class="vm-nophoto vm-owner is-${p.tone ?? 'viet'}">${avatar(p.owner.name, '', p.owner.avatar)}</span>` : p.photo ? photo(p.photo, '') : html`<span class="vm-nophoto is-${p.tone ?? p.groups[0]}">${icon(kindIcon(p.kind))}</span>`);
const where = (p) => html`<span class="vm-where">${icon('map-pin')}${AREAS.some((a) => a.id === p.area) ? areaName(p.area) : p.address}${p.far != null && html` · ${away(p.far)}`}</span>`;
const openTag = (p) => p.isOpen !== null && html`<span class="${p.isOpen ? 'is-open' : 'is-closed'}">${t(p.isOpen ? 'filter.open' : 'store.closed')}</span>`;
/* Chưa ghim tọa độ thì mở Google Maps tìm theo địa chỉ, như trang cửa hàng. */
const goButton = (p, cls = 'btn-small btn-primary') => (p.lat !== null ? html`<button class="btn ${cls}" data-go="${p.id}">${icon('navigation')}${t(p.isHome ? 'land.toZone' : 'contact.directions')}</button>`
  : p.address ? html`<a class="btn ${cls}" href="${directionsUrl({ address: p.address, hasMap: false })}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a>` : '');
const moreLink = (p) => html`<a class="btn btn-small btn-quiet" href="${p.href}">${t('vm.details')}</a>`;
const freeRooms = (v) => `${t('shop.map.free', { n: v.n })}${v.from ? ` · ${t('land.from', { price: formatPrice(v.from) })} MOP` : ''}`;
const facts = (p) => html`<b class="vm-name">${p.name}</b><span class="vm-kind">${kindLine(p)}${p.isOpen !== null && html` · ${openTag(p)}`}</span>${where(p)}${p.price && html`<small class="vm-price">${p.price}</small>`}${p.vacancy ? html`<small class="vm-price">${freeRooms(p.vacancy)}</small>` : hasShops && p.vacancy === null && p.source === 'store' && p.kind === 'nha-tro' && html`<small class="muted">${t('shop.map.full')}</small>`}${p.near && html`<small>${pinNote(p)}</small>`}${p.isHome ? html`<small>${t('land.homeShort')}</small>` : statusTag(p)}`;

const card = (p) => html`<article class="card vm-card" data-card="${p.id}">
  ${p.lat !== null ? html`<button class="vm-main" data-pick="${p.id}"><span class="vm-photo">${picture(p)}</span><span class="vm-text">${facts(p)}<span class="sr-only">${t('vm.showOnMap')}</span></span></button>`
    : html`<div class="vm-main"><span class="vm-photo">${picture(p)}</span><span class="vm-text">${facts(p)}<small>${t('vm.noPin')}</small></span></div>`}
  <div class="vm-actions">${moreLink(p)}${goButton(p)}</div></article>`;

const demoNote = () => showDemo && html`<p class="notice notice-warn vm-demo">${icon('alert')}<span><b>${t('vm.status.demo')}.</b> ${t('vm.demoNote')}</span></p>`;

/* Tin trọ, tin việc làm: chỉ có số tin của cả khu vực, bấm vào thì sang danh sách tin. */
const adFacts = (p) => html`<b class="vm-name">${p.name}</b><span class="vm-kind">${t('vm.adCount', { n: p.count })}</span><small>${t('vm.adNote')}</small>`;
/* Phòng trọ theo khu: bấm vào thì mở danh sách phòng của khu đó. */
const roomFacts = (p) => html`<b class="vm-name">${p.name}</b><span class="vm-kind">${t('land.rooms', { n: p.count })}${p.from && ` · ${t('land.from', { price: formatPrice(p.from) })} MOP`}</span><small>${t('vm.adNote')}</small>`;
/* Trạm xe buýt trên bản đồ: tên, mã trạm, các tuyến đi qua, và đường đi tới trạm. */
const stopPins = (bus) => bus.stops.map((s) => ({ id: `tram:${s.id}`, code: s.id, source: 'stop', name: s.name || s.zh, zh: s.zh, lat: s.lat, lng: s.lng, routes: [...new Set(s.routes.map((r) => r.route.id))] }));
const stopFacts = (p, far, isNearest) => html`<div class="vm-pick-main"><span class="vm-nophoto vm-stopface">${icon('bus')}</span><div class="vm-text">${isNearest && html`<span class="vm-status is-checked">${icon('locate-fixed')}${t('vm.busNearest')}</span>`}<b class="vm-name">${p.name}</b><span class="vm-kind" data-stop-code>${t('bus.stopId', { id: p.code })}${far !== null && ` · ${away(far)}`}</span><small lang="zh-Hant">${p.zh}</small></div></div>
  ${stopPhoto(p.code, p.name)}
  <div class="vm-lines"><span>${t('bus.routesHere')}</span>${p.routes.map((id) => html`<a class="bus-no" href="#/xe-buyt/tuyen/${encodeURIComponent(id)}" aria-label="${t('bus.route', { id })}">${id}</a>`)}</div>
  <div class="vm-actions"><button class="btn btn-small btn-primary" data-stop-go="${p.id}">${icon('navigation')}${t('vm.busGo')}</button><a class="btn btn-small btn-quiet" href="#/xe-buyt/tram/${encodeURIComponent(p.code)}">${t('vm.busDetail')}</a></div>`;
const roomRow = (p) => html`<button class="all-link vm-room-row" data-rooms="${p.id}"><span class="all-icon">🏠</span><span><b>${p.name}</b><small>${t('land.rooms', { n: p.count })}${p.from && ` · ${t('land.from', { price: formatPrice(p.from) })} MOP`}</small></span>${icon('chevron-right')}</button>`;
const openRooms = (p) => openSheet(p.name, html`<nav class="menu-list">${p.rooms.slice(0, 40).map((r) => html`<a href="#/tin/${r.id}">${icon('house')}<span>${r.title}${r.price > 0 && html`<small>${formatPrice(r.price)} MOP</small>`}</span>${icon('chevron-right')}</a>`)}</nav><a class="btn btn-quiet btn-block" href="${p.href}">${t('land.roomsAll')}</a>`);
const kindSheet = (muc) => html`<div class="kind-sheet">${KIND_GROUPS.map(([group, tiles]) => html`<h3>${t(`land.group.${group}`)}</h3><div class="kind-grid">${tiles.map(([id, face]) => (id === 'viec-lam' ? html`<a href="#/danh-muc/viec-lam"><i>${face}</i>${t('vm.group.viec-lam')}</a>` : html`<button data-kind="${id}" aria-pressed="${String(id === muc)}"><i>${face}</i>${t(`land.chip.${id}`)}</button>`))}</div>`)}
  <form class="kind-own" data-own><label class="field"><span>${t('land.own')}</span><input name="q" maxlength="60" autocomplete="off" placeholder="${t('land.ownHint')}"></label><button class="btn btn-primary">${t('land.ownGo')}</button></form></div>`;
const adActions = (p) => (p.rooms ? html`<button class="btn btn-small btn-primary" data-rooms="${p.id}">${t('land.roomsGo')}</button>` : html`<a class="btn btn-small btn-primary" href="${p.href}">${t('vm.adGo')}</a>`);

/** Nhóm đang bật khi mở trang: trên địa chỉ trước, rồi tới lựa chọn lần trước trên máy này, rồi tới mặc định. */
function openingGroups({ lop, loai }) {
  const valid = (list) => list.filter((id) => GROUP_IDS.includes(id));
  if (lop !== undefined) { const list = valid(lop.split(',')); if (list.length || lop === NONE) return list; }
  if (OLD_KINDS[loai]) return OLD_KINDS[loai];
  const saved = readStore('map-groups-2', null);
  return Array.isArray(saved) ? valid(saved) : DEFAULT_GROUPS;
}

export async function mapPage() {
  const title = t('vm.title');
  preloadMap();
  // Nhóm đang bật, bộ lọc, nơi đang chọn và số trang đều nằm trên địa chỉ: xem chi tiết rồi quay lại, hoặc gửi liên kết cho người khác, vẫn đúng chỗ.
  // Bản đồ người Việt là cách xem mở sẵn. Địa chỉ có ghi nhóm, hay ?kieu=tat, thì là bản đồ mọi địa điểm.
  const opened = parseHash().query;
  let isVn = opened.lop === undefined && !opened.loai && opened.kieu !== 'tat';
  const state = () => {
    const { khu, q = '', chon = '', vung, xem, muc, xe } = parseHash().query;
    return { xe: xe === '1' ? '1' : '', khu: AREAS.some((a) => a.id === khu) ? khu : '', q: q.slice(0, 60).trim(), vung: findZone(vung)?.id ?? '', chon, xem: pageNumber(xem), muc: isVn && isVietChip(muc) ? muc : '' };
  };
  const quiet = (error) => { console.error(error); return undefined; }; // một nguồn hỏng: vẫn có bản đồ và các nơi khác
  const on = new Set(isVn ? ['viet', ...Object.keys(AD_GROUPS)] : openingGroups(opened));
  let isNamed = parseHash().query.lop !== undefined; // địa chỉ có ghi nhóm hay không
  const wantsAds = () => Object.keys(AD_GROUPS).some((g) => on.has(g));
  let rooms = null; // phòng trọ theo khu, chỉ ở bản đồ người Việt; null: chưa đọc được, khi đó dùng con số theo khu vực lớn
  let free = null; // phòng còn trống của từng chủ trọ, chỉ đọc ở bản đồ người Việt; null: chưa đọc, khi đó không nói là còn hay hết
  const readAds = async () => { const [n, list] = await Promise.all([countAdsByArea(Object.values(AD_GROUPS)).catch(quiet), isVn ? listRooms().catch(quiet) : null]); if (list) { rooms = roomSpots(list); free = vacancies(list); } return n; };
  const allAds = (muc = '') => [...(isVn && rooms ? rooms : []), ...areaAds(counts).filter((p) => (muc ? p.kind === muc && !rooms : !(isVn && rooms && p.kind === 'nha-tro')))];
  const [stores, community, firstCounts, listed] = await Promise.all([listStores().catch(quiet), listPlaces().catch(quiet), wantsAds() ? readAds() : null, loadDirectory().catch(quiet)]); // community null: máy chủ chưa bật phần đề xuất
  let counts = firstCounts; // null: chưa cần đọc, undefined: đọc hỏng
  const failed = !stores || community === undefined || !listed;
  let places = allPlaces(stores ?? [], community ?? []).filter(isShown);
  const asked = [...places, ...allAds()].find((p) => p.id === state().chon); // mở liên kết tới một nơi thuộc nhóm đang tắt: bật nhóm đó cho lần xem này
  if (asked && isVn && asked.source !== 'ads' && !isViet(asked)) { isVn = false; on.clear(); openingGroups(opened).forEach((g) => on.add(g)); }
  if (asked && !isVn && !asked.groups.some((g) => on.has(g))) on.add(asked.groups[0]);
  const pool = (muc) => (isVn ? places.filter((p) => inVietChip(p, muc)) : places);
  const shownGroups = () => (isVn ? null : on); // bản đồ người Việt đã lọc sẵn, không lọc theo nhóm nữa

  const allButton = (label) => html`<button class="btn btn-quiet" data-all>${label}</button>`;
  const empty = ({ khu, q, vung, muc }) => {
    if (isVn) return emptyState({ iconName: 'map-pin', title: t(q || khu || vung ? 'vm.noMatch' : 'vm.none'), text: t(vung || muc ? 'land.beFirst' : 'vm.noneText'), action: html`<div class="btn-row"><a class="btn btn-primary" href="#/de-xuat-dia-diem">${t('sug.titleNew')}</a>${q ? html`<a class="btn btn-quiet" href="${buildHash(PATH, { kieu: 'tat', q })}">${t('land.searchAll')}</a>` : (khu || vung) && html`<button class="btn btn-quiet" data-clear>${t('vm.clearAll')}</button>`}</div>` });
    if (!on.size) return emptyState({ iconName: 'layout-grid', title: t('vm.allOff'), text: t('vm.allOffText'), action: allButton(t('vm.allOn')) });
    const hidden = q ? findOnMap(places, { q, khu, vung }).length : 0; // từ khóa có ở nhóm đang tắt thì nói ra, không để người tìm tưởng là không có
    if (hidden) return emptyState({ iconName: 'search', title: t('vm.noMatch'), text: t('vm.inOff', { n: hidden }), action: allButton(t('vm.allOn')) });
    if (q || khu || vung) return emptyState({ iconName: 'search', title: t('vm.noMatch'), text: t('vm.noMatchText'), action: html`<button class="btn btn-quiet" data-clear>${t('vm.clearAll')}</button>` });
    if ([...on].every((g) => AD_GROUPS[g])) return '';
    return emptyState({ iconName: 'map-pin', title: t('vm.none'), text: t('vm.noneText'), action: html`<a class="btn btn-primary" href="#/xin-lam-thuong-gia">${t('banner.shop.go')}</a>` });
  };
  const adLinks = () => Object.entries(AD_GROUPS).filter(([g]) => on.has(g)).map(([g, slug]) => {
    if (counts === undefined) return html`<p class="notice notice-warn">${icon('wifi-off')}<span>${t('vm.adsBad', { name: t(`vm.group.${g}`) })} <button class="text-btn" data-ads-again>${t('action.retry')}</button></span></p>`;
    const total = Object.values(counts?.[slug] ?? {}).reduce((a, b) => a + b, 0);
    const lost = counts?.[slug]?.[''] ?? 0;
    return html`<a class="all-link" href="#/danh-muc/${slug}"><span class="all-icon">${icon(kindIcon(g))}</span><span><b>${t(`vm.group.${g}`)}: ${t('vm.adCount', { n: total })}</b><small>${t(hasShops && g === 'nha-tro' ? 'shop.map.roomNote' : `vm.adsNote.${g}`)}${lost > 0 && html` ${t('vm.adsNoArea', { n: lost })}`}</small></span>${icon('chevron-right')}</a>`;
  });
  return {
    title, nav: 'home',
    body: html`<div class="vm ${isVn ? 'is-viet-map' : ''}"><h1 class="sr-only">${title}</h1>
      <section class="vm-stage" aria-label="${title}">
        <div class="vm-mapbox">
          <div class="vm-map" data-map><p class="vm-wait" role="status">${t('state.loading')}</p></div>
          <div class="vm-tools"><button data-here>${icon('locate-fixed')}<span>${t('vm.nearMe')}</span></button><button data-whole aria-label="${t('area.all')}">${icon('map-pin')}<span>${t('area.all')}</span></button><button data-bus aria-label="${t('vm.bus')}" aria-pressed="${String(Boolean(state().xe))}">${icon('bus')}<span>${t('vm.bus')}</span></button></div>
          <div class="vm-bad" data-bad role="status" hidden></div>
          <div class="vm-pick" data-chosen aria-live="polite" hidden></div></div>
        <div class="vm-bar"><button class="icon-btn vm-back" data-action="back" data-fallback="#/" aria-label="${t('action.back')}">${icon('chevron-left')}</button>
          <form class="searchbar vm-search" role="search" data-vm-search>${icon('search')}<input type="search" name="q" value="${state().q}" placeholder="${t('vm.placeholder')}" aria-label="${t('vm.placeholder')}" autocomplete="off" maxlength="60"><button type="button" class="vm-x" data-x aria-label="${t('vm.clear')}" ${state().q ? '' : raw('hidden')}>${icon('x')}</button></form></div>
        <div class="vm-tabs-row">${mapTabs(isVn ? 'viet' : 'all')}</div>
        ${isVn && html`<nav class="vm-groups vm-chips" aria-label="${t('vm.ask')}"><button class="vm-group vm-every" data-kinds aria-haspopup="dialog"><i>${icon('layout-grid')}</i><b>${t('land.every', { n: KIND_GROUPS.flatMap(([, tiles]) => tiles).length })}</b></button><span data-chips></span></nav>`}
        <div class="vm-layers" ${isVn ? raw('hidden') : ''} data-layers role="region" aria-labelledby="vmAsk">
          <div class="vm-layers-head">${icon('sliders-horizontal')}<h2 id="vmAsk">${t('vm.ask')}</h2><button data-panel aria-expanded="false" aria-controls="vmGroups"></button></div>
          <div class="vm-groups" id="vmGroups" role="group" aria-labelledby="vmAsk">${GROUPS.map(([id, name]) => html`<button class="vm-group is-${id}" role="switch" data-group="${id}" aria-checked="${String(on.has(id))}"><i>${icon(name)}</i><span><b>${t(`vm.group.${id}`)}</b><small>${t(`vm.groupText.${id}`)}</small></span><em></em></button>`)}</div>
          <div class="vm-all"><button class="btn btn-small btn-primary" data-all>${icon('check')}${t('vm.allOn')}</button><button class="btn btn-small btn-quiet" data-none>${icon('x')}${t('vm.allOffGo')}</button></div>
          <p class="vm-on" data-on role="status"></p></div>
        <div class="vm-here" data-zone-card role="status" hidden></div>
        <p class="notice notice-warn vm-note" data-note role="status" hidden></p>
      </section>
      <div class="vm-sheet">
      <section class="vm-side">
        <div class="vm-head"><p class="bus-hint" data-count role="status"></p><select data-area aria-label="${t('field.area')}">${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`<option value="${a.id}" ${a.id === state().khu ? 'selected' : ''}>${a.name}</option>`)}</select></div>
        ${isVn && community && html`<a class="btn btn-primary btn-block vm-add" href="#/de-xuat-dia-diem">${icon('plus')}${t('sug.titleNew')}</a>`}
        <p class="vm-lead">${t(!isVn ? 'vm.lead' : hasShops ? 'shop.map.lead' : 'land.lead')} <b>${t('vm.shownRule')}</b></p>
        <a class="all-link" href="#/macao-ve-dem/ban-do"><span class="all-icon">${icon('martini')}</span><span><b>${t('nv.mapTitle')}</b><small>${t('nv.entryNote')}</small></span>${icon('chevron-right')}</a>
        <nav class="vm-quick" aria-label="${t('vm.quick')}"><h2>${t('vm.quick')}</h2><div>${usefulOffices().map((p) => html`<a href="${p.href}">${icon(OFFICE_ICON[p.type] ?? 'landmark')}<span>${p.name}</span></a>`)}</div></nav>
        ${demoNote()}
        ${failed && html`<p class="notice notice-warn" data-stores-bad>${icon('wifi-off')}<span>${t('vm.storesBad')} <button class="text-btn" data-action="retry">${t('action.retry')}</button></span></p>`}
        <div class="vm-ads" data-ads></div><div data-list></div></section>
      <details class="card vm-legend"><summary>${t('vm.legend')}${icon('chevron-down')}</summary><ul>${['owner', 'checked', 'ok', 'ref', 'chua', ...(community ? ['community'] : [])].map((s) => html`<li>${statusTag({ status: s })}<span>${t(`vm.about.${s}`)}</span></li>`)}<li>${t('vm.zoneNote')}</li></ul></details>
      ${community && html`<a class="all-link" href="#/de-xuat-dia-diem"><span class="all-icon">${icon('map-pin')}</span><span><b>${t('sug.title')}</b><small>${t('sug.linkText')}</small></span>${icon('chevron-right')}</a>`}
      ${canShoot && html`<a class="all-link" href="#/gop-anh"><span class="all-icon">${icon('image-plus')}</span><span><b>${t('shot.helpTitle')}</b><small>${t('shot.helpText')}</small></span>${icon('chevron-right')}</a>`}
      <a class="all-link" href="#/xin-lam-thuong-gia"><span class="all-icon">${icon('store')}</span><span><b>${t('vm.addTitle')}</b><small>${t('vm.addText')}</small></span>${icon('chevron-right')}</a></div></div>`,
    mount(root) {
      const $ = (s) => root.querySelector(s);
      const input = $('[data-vm-search] input');
      const listBox = $('[data-list]');
      const note = $('[data-note]');
      const chosenBox = $('[data-chosen]');
      const bad = $('[data-bad]');
      const mapBox = $('.vm-mapbox');
      let view = null;
      let chosen = null;
      let found = [];
      let ads = [];
      let stops = []; // trạm xe buýt, rỗng khi chưa bật
      const nearestStop = () => (here && stops.length ? nearest({ stops }, here, 1)[0].stop.id : null);
      const loadStops = async () => {
        const bus = await loadBus().catch((error) => { console.error(error); toast(t('vm.busBad'), 'error'); return null; });
        if (!mapBox.isConnected || !state().xe) return false;
        if (!bus) { save({ xe: '' }); $('[data-bus]').setAttribute('aria-pressed', 'false'); return false; }
        stops = stopPins(bus);
        view?.stops(stops);
        return true;
      };
      const layers = $('[data-layers]');
      const paintPanel = (isOpen = layers.classList.contains('is-open')) => {
        layers.classList.toggle('is-open', isOpen);
        const b = $('[data-panel]');
        b.setAttribute('aria-expanded', String(isOpen));
        b.setAttribute('aria-label', `${t('vm.ask')} ${t('vm.onCount', { n: on.size, all: GROUPS.length })}`);
        b.innerHTML = String(html`${isOpen ? t('action.close') : `${on.size}/${GROUPS.length}`}${icon('chevron-down')}`);
        $('[data-on]').textContent = t('vm.onCount', { n: on.size, all: GROUPS.length });
        root.querySelectorAll('[data-group]').forEach((x) => x.setAttribute('aria-checked', String(on.has(x.dataset.group))));
      };
      /* Bật hoặc tắt nhóm: ghi lên địa chỉ và nhớ trên máy này. */
      const setGroups = async (next) => {
        on.clear();
        GROUP_IDS.filter((g) => next.has(g)).forEach((g) => on.add(g));
        isNamed = true;
        writeStore('map-groups-2', [...on]);
        paintPanel();
        go({});
        if (wantsAds() && !counts) { counts = await readAds(); if (mapBox.isConnected) update(); }
      };

      /* Loại chọn trong bảng đủ loại không có nút sẵn thì hiện thêm nút của nó, để biết đang lọc gì. */
      const paintChips = (muc) => {
        const box = $('[data-chips]');
        if (!box) return;
        const list = VIET_CHIPS.some(([id]) => id === muc) ? VIET_CHIPS : [[muc, chipFace(muc)], ...VIET_CHIPS];
        const held = box.contains(document.activeElement);
        box.innerHTML = String(html`${list.map(([id, face]) => html`<button class="vm-group is-viet" data-muc="${id}" aria-pressed="${String(id === muc)}"><i>${face}</i><b>${t(`land.chip.${id || 'all'}`)}</b></button>`)}`);
        if (held) box.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
      };
      const setKind = (muc) => { pick(null); go({ muc, q: '' }); input.value = ''; $('[data-x]').hidden = true; if (found.length || ads.length) view?.fit(muc === 'sauna' ? mostSaunas : undefined); };
      const openKinds = () => {
        const sheet = openSheet(t('land.ask24'), kindSheet(state().muc), 'is-kinds');
        const box = sheet.querySelector('.kind-sheet');
        box.addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (b) { closeSheet(); setKind(b.dataset.kind); } });
        box.querySelector('[data-own]').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.elements.q.value.trim(); if (!q) return; closeSheet(); input.value = q; go({ q, muc: '' }); });
      };
      const closePanel = () => { if (layers.classList.contains('is-open')) paintPanel(false); };
      const markCard = () => listBox.querySelectorAll('[data-card]').forEach((c) => c.classList.toggle('is-on', c.dataset.card === chosen));
      const paintList = () => {
        const shown = state().xem * PAGE;
        $('[data-count]').textContent = `${t('vm.count', { n: found.length })}${here ? ` · ${t('bus.straight')}` : ''}`;
        $('[data-ads]').innerHTML = String(html`${adLinks()}`);
        const isRooms = state().muc === 'nha-tro';
        // Nhà trọ: phòng theo khu, rồi các chủ trọ đã xác minh.
        if (isRooms) { $('[data-count]').textContent = t('land.rooms', { n: ads.reduce((n, p) => n + p.count, 0) }); $('[data-ads]').innerHTML = String(html`${ads.filter((p) => p.rooms).map(roomRow)}${adLinks().slice(0, 1)}`); listBox.innerHTML = found.length ? String(html`<div class="vm-list">${found.map(card)}</div>`) : ''; markCard(); return; }
        listBox.innerHTML = String(found.length ? html`<div class="vm-list">${found.slice(0, shown).map(card)}</div>
          ${found.length > shown && html`<button class="btn btn-quiet btn-block" data-more>${t('list.more')}</button>`}` : html`${empty(state())}`);
        markCard();
      };
      /* Chọn một nơi chỉ đổi thẻ tóm tắt và lớp CSS, không vẽ lại danh sách. */
      const save = (next) => { const { xem, ...rest } = { ...state(), ...next }; replaceRoute(buildHash(PATH, { kieu: isVn || isNamed ? '' : 'tat', lop: isNamed ? [...on].join(',') || NONE : '', ...rest, xem: xem > 1 ? xem : '' })); };
      const pick = (id, move = false) => {
        const p = [...found, ...ads, ...stops].find((x) => x.id === id);
        const isAd = p?.source === 'ads';
        chosen = p ? id : null;
        if (state().chon !== (chosen ?? '')) save({ chon: chosen });
        chosenBox.hidden = !p;
        chosenBox.innerHTML = p?.source === 'stop' ? String(html`<button class="vm-x" data-unpick aria-label="${t('action.close')}">${icon('x')}</button>${stopFacts(p, here ? metres(here, p) : null, p.id === nearestStop())}`) : p ? String(html`<button class="vm-x" data-unpick aria-label="${t('action.close')}">${icon('x')}</button><div class="vm-pick-main">${isAd ? html`<span class="vm-nophoto is-${p.tone}">${icon(kindIcon(p.kind))}</span>` : html`<span class="vm-photo">${picture(p)}</span>`}<div class="vm-text">${p.rooms ? roomFacts(p) : isAd ? adFacts(p) : facts(p)}${p.today && html`<small class="vm-today"><b>${t('shop.today')}:</b> ${p.today}</small>`}</div></div><div class="vm-actions">${isAd ? adActions(p) : html`${goButton(p, 'btn-small btn-quiet')}${p.source === 'store' && p.kind === 'nha-tro' ? html`<a class="btn btn-small btn-primary" href="#/cua-hang/${p.id}">${t('shop.map.landlord')}${icon('chevron-right')}</a>` : html`<a class="btn btn-small btn-primary" href="${p.href}">${t('vm.seeDetails')}</a>`}`}</div>`) : '';
        mapBox.parentElement.classList.toggle('has-pick', Boolean(p));
        view?.pick(chosen, { move });
        markCard();
      };
      /* Khu đang chọn: cách gọi quen thuộc, tên thật trên biển đường và nút bỏ chọn. */
      const zoneBox = $('[data-zone-card]');
      const paintZone = (vung) => {
        const z = findZone(vung);
        zoneBox.hidden = !z;
        zoneBox.innerHTML = z ? String(html`<span><b>${zoneName(z)}</b><small>${zoneReal(z)}</small></span><i>${t('vm.count', { n: found.length })}</i><button class="vm-x" data-unzone aria-label="${t('vm.zoneOff')}">${icon('x')}</button>`) : '';
      };
      const setZone = (vung) => { pick(null); go({ vung, khu: '' }); };
      /* Phần bản đồ đang bị ô tìm, hàng nhóm, thẻ che ở mỗi cạnh. */
      const isWide = () => matchMedia('(min-width: 860px)').matches;
      const room = () => {
        const card = chosenBox.hidden ? 0 : chosenBox.offsetHeight;
        const top = (isWide() ? 64 : 168) + (zoneBox.hidden ? 0 : 58);
        return isWide() ? { top, bottom: 24, left: card ? 356 : 0 } : { top, bottom: card ? card + 48 : 56, left: 0 };
      };
      const update = () => {
        const { q, khu, vung, muc } = state();
        found = findOnMap(pool(muc), { q, khu, vung, on: shownGroups() }, here).map((p) => ({ ...p, vacancy: free ? free.get(p.id) ?? null : undefined })).map((p) => (isVn ? { ...p, face: kindFace(p.kind), isLabelled: ['place', 'store', 'sauna'].includes(p.source), tone: p.kind === 'sauna' ? 'sauna' : p.kind === 'market' || p.kind === 'rau-thit' ? 'cua-hang' : p.source === 'office' ? 'co-quan' : 'viet' } : p));
        paintChips(muc);
        ads = muc && muc !== 'nha-tro' ? [] : findOnMap(allAds(muc), { q, khu, vung, on }); // số tin là của cả khu vực lớn, không thuộc riêng khu nào
        paintList();
        paintZone(vung);
        view?.show(found, ads, { vung, q, pins: muc === 'sauna' });
        if (chosen && ![...found, ...ads, ...stops].some((p) => p.id === chosen) && !(state().xe && chosen.startsWith('tram:'))) pick(null);
      };
      /* Chỉ vẽ lại khi có gì đổi. Đọc không được thì giữ bản đang có. */
      const last = [stores, community];
      let reading = false;
      const reload = async () => {
        if (reading || document.visibilityState !== 'visible') return;
        reading = true;
        const before = JSON.stringify([...(free ?? [])]); // chủ trọ gạt hết phòng thì số tin theo khu không đổi, phải so cả số chỗ trống
        const [newStores, newCommunity, newCounts] = await Promise.all([listStores({ isFresh: true }).catch(quiet), listPlaces({ isFresh: true }).catch(quiet), wantsAds() ? readAds() : counts]);
        reading = false;
        if (!mapBox.isConnected) return;
        if (newStores) [last[0]] = [newStores];
        if (newCommunity !== undefined) last[1] = newCommunity;
        if (newStores && newCommunity !== undefined) $('[data-stores-bad]')?.remove();
        const next = allPlaces(last[0] ?? [], last[1] ?? []).filter(isShown);
        const isSameAds = (!newCounts || JSON.stringify(newCounts) === JSON.stringify(counts)) && JSON.stringify([...(free ?? [])]) === before;
        if (isSameAds && JSON.stringify(next) === JSON.stringify(places)) return;
        if (newCounts) counts = newCounts;
        const had = chosen;
        places = next;
        update();
        if (had && !chosen) say(t('vm.goneText'));
      };
      const timer60 = setInterval(() => { if (mapBox.isConnected) reload(); else stop(); }, RELOAD);
      const onBack = () => { if (mapBox.isConnected) reload(); else stop(); };
      const stop = () => { clearInterval(timer60); document.removeEventListener('visibilitychange', onBack); };
      document.addEventListener('visibilitychange', onBack);
      const go = (next) => {
        save({ ...next, xem: 1 });
        const { khu, q } = state();
        $('[data-area]').value = khu;
        $('[data-x]').hidden = !q;
        update();
        if ('khu' in next || 'vung' in next || next.q) { if (!state().khu && !state().vung && !state().q) view?.start(); else if (found.length || ads.length || state().vung) view?.fit(); }
      };
      const say = (text) => { note.hidden = !text; note.innerHTML = text ? String(html`${icon('alert')}<span>${text}</span><button class="vm-x" data-note-off aria-label="${t('action.close')}">${icon('x')}</button>`) : ''; };
      note.addEventListener('click', (e) => { if (e.target.closest('[data-note-off]')) { say(''); $('[data-here]').focus({ preventScroll: true }); } });

      let timer;
      input.addEventListener('input', () => { $('[data-x]').hidden = !input.value; clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) go({ q: input.value.trim() }); }, 200); });
      $('[data-vm-search]').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); go({ q: input.value.trim() }); input.blur(); });
      const clear = (next) => { clearTimeout(timer); input.value = ''; go({ q: '', ...next }); };
      $('[data-x]').addEventListener('click', () => { clear(); input.focus(); });
      layers.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.group) { const next = new Set(on); if (!next.delete(b.dataset.group)) next.add(b.dataset.group); setGroups(next); }
        else if ('none' in b.dataset) setGroups(new Set());
        else if ('panel' in b.dataset) { paintPanel(!layers.classList.contains('is-open')); }
      });

      $('[data-area]').addEventListener('change', (e) => go({ khu: e.target.value, vung: '' }));

      /* Chỉ hỏi quyền vị trí khi bấm nút. Từ chối thì bản đồ vẫn dùng được. */
      $('[data-here]').addEventListener('click', (e) => {
        const b = e.currentTarget;
        const fail = (key) => { b.disabled = false; here = null; if (!b.isConnected) return; say(t(key)); view?.here(null); view?.home(); update(); };
        if (!navigator.geolocation) { fail('vm.noGeo'); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          const at = { lat: coords.latitude, lng: coords.longitude };
          if (!inMacao(at)) { fail('vm.outside'); return; }
          b.disabled = false;
          here = at;
          if (!b.isConnected) return;
          say('');
          update();
          view?.here(at);
        }, (error) => fail(error.code === 1 ? 'vm.denied' : 'vm.geoFailed'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
      });
      /* Bật trạm: phóng đủ gần để thấy. Biết người xem đang ở đâu thì chỉ luôn trạm gần nhất. */
      $('[data-bus]').addEventListener('click', async (e) => {
        const b = e.currentTarget;
        const on = !state().xe;
        save({ xe: on ? '1' : '' });
        b.setAttribute('aria-pressed', String(on));
        if (!on) { if (chosen?.startsWith('tram:')) pick(null); stops = []; view?.stops(stops); return; }
        if (!await loadStops()) return;
        const near = nearestStop();
        if (near) pick(near, true); else view?.nearStops();
      });
      $('[data-whole]').addEventListener('click', () => { if (state().vung || state().khu) go({ vung: '', khu: '' }); view?.home(); });
      $('.vm').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('muc' in b.dataset) setKind(b.dataset.muc);
        else if ('kinds' in b.dataset) openKinds();
        else if (b.dataset.rooms) openRooms([...ads, ...(rooms ?? [])].find((p) => p.id === b.dataset.rooms));
        else if (b.dataset.stopGo) { const p = stops.find((x) => x.id === b.dataset.stopGo); openDirections({ lat: p.lat, lng: p.lng, name: p.name }); }
        else if (b.dataset.pick) { pick(b.dataset.pick, true); window.scrollTo({ top: 0, behavior: 'instant' }); }
        else if (b.dataset.go) { const p = places.find((x) => x.id === b.dataset.go); if (hasShops && p.source === 'store') logHit(p.id, 'direction'); openDirections({ lat: p.lat, lng: p.lng, name: p.name }); }
        else if ('unpick' in b.dataset) pick(null);
        else if ('unzone' in b.dataset) setZone('');
        else if ('more' in b.dataset) { save({ xem: state().xem + 1 }); paintList(); }
        else if ('clear' in b.dataset) clear({ khu: '', vung: '' });
        else if ('all' in b.dataset) setGroups(new Set(GROUP_IDS));
        else if ('adsAgain' in b.dataset) { b.disabled = true; readAds().then((x) => { counts = x; if (mapBox.isConnected) update(); }); }
        else if ('mapRetry' in b.dataset) { bad.hidden = true; if (view) view.retry(); else start(); }
      });

      const tiles = (ok) => {
        bad.hidden = ok;
        bad.innerHTML = ok ? '' : String(html`${icon('wifi-off')}<span>${t(view ? 'vm.tilesBad' : 'vm.mapBad')}</span><button class="btn btn-small btn-quiet" data-map-retry>${t('action.retry')}</button>`);
      };
      async function start() {
        try {
          const made = await createMap($('[data-map]'), { onPick: (id) => { closePanel(); pick(id); }, onTiles: tiles, onZone: (id) => { closePanel(); setZone(id); }, room });
          if (!made || !mapBox.isConnected) return;
          view = made;
          $('.vm-wait')?.remove();
          { const { vung, q, muc } = state(); view.show(found, ads, { vung, q, pins: muc === 'sauna' }); }
          if (here) view.here(here);
          if (stops.length) view.stops(stops);
          if (chosen) pick(chosen, true); else if (state().khu || state().vung || state().q) view.fit(); else if (state().muc === 'sauna') view.fit(mostSaunas);
        } catch (error) { console.error(error); if (mapBox.isConnected) tiles(false); }
      }
      if (parseHash().path !== PATH || parseHash().query.loai) { isNamed ||= Boolean(parseHash().query.loai); save({}); } // địa chỉ cũ thành địa chỉ mới
      paintPanel(false);
      update();
      // Trạm đang chọn chỉ mở lại được sau khi đã tải dữ liệu xe buýt; chọn sớm quá thì địa chỉ mất mã trạm.
      const chosenStop = state().xe && state().chon.startsWith('tram:');
      if (state().xe) loadStops().then((ok) => { if (ok && chosenStop) pick(state().chon, true); });
      if (state().chon && !chosenStop) pick(state().chon);
      start();
    },
  };
}

/** Trang chi tiết chung. Cơ quan (#/co-quan/:id) và điểm tham quan (#/dia-diem/:id) đã có trang riêng nên không đi qua đây. */
export async function mapPlacePage({ id }) {
  const demo = demoPlaces().find((p) => p.id === id);
  const sauna = hasSauna ? saunaPlaces().find((p) => p.id === id) : null;
  const [found, place] = demo || sauna ? [] : await Promise.all([getStore(id), getPlace(id)]);
  const store = found && isMappable(found) ? found : null; // cùng điều kiện với bản đồ, mở bằng liên kết cũng không vòng qua được
  const top = { title: t('vm.title'), back: `#${PATH}` };
  const p = demo ?? sauna ?? (store ? fromStore(store) : place && fromPlace(place));
  if (!p) return { title: t('vm.title'), nav: 'home', body: html`${topBar(top)}${notFound(t('place.none'), t(found ? 'vm.notYet' : 'vm.goneText'), ['#/ban-do', t('vm.title')])}${found && html`<nav class="card menu-list"><a href="#/cua-hang/${found.id}">${icon('store')}<span>${t('vm.openStore')}</span>${icon('chevron-right')}</a></nav>`}` };
  // Nhận quán: nơi chưa có chủ thì mời chủ quán nhận; hỏi hỏng thì chỉ thiếu lời mời, trang vẫn chạy.
  const claim = canClaim(p) ? await claimState(p.id).catch((error) => { console.warn(error); return null; }) : null;
  const sticker = place && await canStick(place).catch((error) => { console.warn(error); return false; }); // tem dán cửa; hỏi hỏng thì chỉ thiếu liên kết
  const canSavePin = hasFeature('banDoCaNhan') && p.lat !== null && !(hasShops && p.isHome);
  const heldPin = canSavePin ? await findSavedSource(`#/ban-do/${p.id}`).catch(() => null) : null;
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return {
    title: p.name, nav: 'home',
    body: html`${topBar({ ...top, actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp">
      ${p.photo ? html`<figure class="place-hero">${photo(p.photo, p.name, { eager: true })}</figure>` : html`<div class="vm-hero">${picture(p)}</div>`}
      <h2 class="law-title">${p.name}</h2><p class="muted">${kindLine(p)}${p.isOpen !== null && html` · ${openTag(p)}`}</p>
      <p class="vm-state">${statusTag(p)}<span>${t(hasShops && p.isHome && p.status === 'owner' ? 'shop.map.checkedHome' : place && p.status === 'checked' ? 'vm.about.placeChecked' : `vm.about.${p.status}`)}</span></p>
      ${hasShops && store && shopToday(store)}
      ${p.owner && html`<section class="card near-who"><a class="near-person" href="#/nguoi-dung/${p.owner.id}">${avatar(p.owner.name, '', p.owner.avatar)}<span><b>${p.owner.name}</b><small>${t('land.owner')}</small></span></a>${p.owner.id !== getUser()?.id && html`<button class="btn btn-primary btn-block" data-action="chat" data-user="${p.owner.id}">${icon('message-circle')}${t('land.chat', { name: p.owner.name })}</button>`}</section>`}
      ${p.isHome && html`<p class="notice">🏡 <span>${t('land.homeNote')}</span></p>`}${p.kind === 'chuyen-tien' && html`<p class="notice notice-warn">${icon('alert')}<span>${t('land.moneyNote')}</span></p>`}
      ${p.about && html`<p class="place-about">${p.about}</p>`}
      ${sauna && html`<p class="notice notice-warn">${icon('alert')}<span>${t('vm.saunaNote')}</span></p><p class="place-about">${t('vm.saunaSign')} <b lang="zh-Hant">${p.sign}</b></p>`}
      <div class="btn-row">${p.lat !== null && !(hasShops && p.isHome) && html`<button class="btn btn-quiet" data-spot>${icon('map-pin')}${t('map.view')}</button>`}${goButton(p, 'btn-primary')}</div>
      ${canSavePin && html`<button class="btn btn-quiet btn-block pm-save-btn" data-save-pin data-saved-id="${heldPin?.id ?? ''}">${icon('bookmark')}<span>${t(heldPin ? 'pm.savedLink' : 'pm.savePlace')}</span></button>`}
      <dl class="facts card law-facts">${fact(t('vm.groups'), p.groups.map((g) => t(`vm.group.${g}`)).join(', '))}${fact(t('field.area'), p.area && areaName(p.area))}${fact(t('land.price'), p.price)}${fact(t('land.hours'), p.hours)}${fact(t('place.address'), p.address)}${fact(t('hours.today'), p.openingHours && todayHours(p.openingHours))}</dl>
      ${store && html`<nav class="card menu-list" aria-label="${t('menu.options')}"><a href="#/cua-hang/${p.id}">${icon('store')}<span>${t('vm.openStore')}</span>${icon('chevron-right')}</a><a href="#/cua-hang/${p.id}/lien-he">${icon('phone')}<span>${t('contact.title')}</span>${icon('chevron-right')}</a>
        ${p.ownerId !== getUser()?.id && html`<button data-action="report" data-type="store" data-id="${p.id}">${icon('flag')}<span>${t('vm.report')}</span>${icon('chevron-right')}</button>`}</nav>`}
      ${place && html`<nav class="card menu-list" aria-label="${t('menu.options')}">${sticker && html`<a href="#/to-roi/tem-ban-do/${p.id}">${icon('qr-code')}<span>${t('tem.link')}</span>${icon('chevron-right')}</a>`}<button data-action="report" data-type="place" data-id="${p.id}">${icon('flag')}<span>${t('vm.report')}</span>${icon('chevron-right')}</button>
        ${getUser()?.role === 'admin' && html`<button data-action="ask-hide-place" data-id="${p.id}" data-name="${p.name}">${icon('x')}<span>${t('sug.hide')}</span>${icon('chevron-right')}</button>`}</nav>`}
      ${claim && (claim.claimed ? html`<section class="card cl-ask" data-claimed><p>${icon('badge-check')}<span>${t('claim.taken')}</span></p>${claim.storeId && html`<a class="btn btn-quiet btn-block" href="#/cua-hang/${claim.storeId}">${icon('store')}${t('vm.openStore')}</a>`}</section>`
        : html`<section class="card cl-ask" data-claim-ask><h2>${t(claim.mine?.status === 'pending' ? 'claim.waiting' : 'claim.ask')}</h2><p class="muted">${t(claim.mine?.status === 'pending' ? 'claim.askWaiting' : 'claim.askText')}</p>
          <a class="btn ${claim.mine?.status === 'pending' ? 'btn-quiet' : 'btn-primary'} btn-block" href="#/nhan-quan/${p.id}">${icon('store')}${t(claim.mine?.status === 'pending' ? 'claim.see' : 'claim.mine')}</a>
          ${(isDemo || getUser()?.role === 'admin') && html`<a class="btn btn-quiet btn-block" href="#/to-roi/moi-quan/${p.id}">${icon('qr-code')}${t('invq.link')}</a>`}</section>`)}
      ${demo && notice(t('vm.demoDetail'))}
      <div data-tips></div><section data-stops></section></div>`,
    mount(root) {
      if (!demo && !sauna) mountTips(root.querySelector('[data-tips]'), p);
      if (p.lat === null) return;
      const to = { lat: p.lat, lng: p.lng, name: p.name };
      root.querySelector('[data-spot]')?.addEventListener('click', () => openMap(to));
      root.querySelector('[data-go]').addEventListener('click', () => { if (hasShops && p.source === 'store') logHit(p.id, 'direction'); openDirections(to); });
      root.querySelector('[data-save-pin]')?.addEventListener('click', async (e) => {
        const b = e.currentTarget;
        if (b.dataset.savedId) { location.hash = `#/ban-do-cua-toi?chon=${encodeURIComponent(b.dataset.savedId)}`; return; }
        b.disabled = true;
        const kind = ['quan-an', 'an-uong', 'cafe', 'tra-sua'].includes(p.kind) ? 'quan-quen' : p.kind === 'nha-tro' ? 'nha-o' : 'luu-y';
        const res = await quickSavePlace({ title: p.name, kind, note: p.address || p.about || '', lat: p.lat, lng: p.lng, area: p.area, sourceRef: `#/ban-do/${p.id}` });
        b.disabled = false;
        if (!res.ok) { toast(t(res.error === 'full' ? (res.mode === 'cloud' ? 'pm.err.fullCloud' : 'pm.err.full') : 'pm.err.storage', { max: res.max }), 'error'); return; }
        b.dataset.savedId = res.pin.id;
        b.querySelector('span').textContent = t('pm.savedLink');
        toast(t('pm.savedPlace'));
      });
      if (!(hasShops && p.isHome)) mountStops(root.querySelector('[data-stops]'), p); // làm tại nhà: điểm chỉ là giữa khu, tính trạm xe từ đó là sai
    },
  };
}
