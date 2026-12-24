// Bản đồ người Việt (#/ban-do) và Bản đồ Macao (#/ban-do-macao) dùng chung trang này: bản đồ ở trên, danh sách ở dưới. Trang chi tiết chung: #/ban-do/:id. Xem docs/BAN-DO.md.
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { todayHours } from '../core/hours.js';
import { topBar, photo, notFound, notice, emptyState } from '../ui/components.js';
import { buildHash, parseHash, replaceRoute, pageNumber } from '../core/router.js';
import { listStores, getStore } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { listPlaces, getPlace } from '../services/places.js';
import { inMacao } from '../services/bus.js';
import { KINDS, kindIcon, showDemo, allPlaces, demoPlaces, usefulOffices, pendingShops, isMappable, servesVietnamese, fromStore, fromPlace, findOnMap } from '../services/vn-map.js';
import { openMap, openDirections } from '../ui/directions.js';
import { directionsUrl } from '../ui/actions.js';
import { mountStops } from '../ui/near-stops.js';
import { createMap, preloadMap } from '../ui/map-view.js';

const PAGE = 12;
const RELOAD = 60000; // trang đang mở thì đọc lại mỗi phút, để nơi vừa bị ẩn hoặc xóa không nằm lại trên bản đồ
const PATHS = { viet: '/ban-do', macao: '/ban-do-macao' };
const TITLES = { viet: 'vm.title', macao: 'mm.title' };
let here = null; // vị trí người dùng vừa cho xem; chỉ giữ trong lúc mở ứng dụng, không lưu, không gửi đi đâu

const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', lang === 'vi' ? ',' : '.')} km`);
const OFFICE_ICON = { [t('gov.type.hospital')]: 'heart-pulse', [t('gov.type.work')]: 'briefcase-business', [t('gov.type.papers')]: 'file-text' };
const STATUS_ICON = { owner: 'badge-check', checked: 'check', listed: 'info', community: 'users', demo: 'alert' };
const statusTag = (p) => html`<span class="vm-status is-${p.status}">${icon(STATUS_ICON[p.status])}${t(`vm.status.${p.status}`)}</span>`;
const kindLine = (p) => (p.type && p.type !== t(`vm.kind.${p.kind}`) ? p.type : t(`vm.kind.${p.kind}`));
const picture = (p) => (p.photo ? photo(p.photo, '') : html`<span class="vm-nophoto is-${p.kind}">${icon(kindIcon(p.kind))}</span>`);
const where = (p) => html`<span class="vm-where">${icon('map-pin')}${p.area ? areaName(p.area) : p.address}${p.far != null && html` · ${away(p.far)}`}</span>`;
const openTag = (p) => p.isOpen !== null && html`<span class="${p.isOpen ? 'is-open' : 'is-closed'}">${t(p.isOpen ? 'filter.open' : 'store.closed')}</span>`;
/* Chưa ghim tọa độ thì mở Google Maps tìm theo địa chỉ, như trang cửa hàng. */
const goButton = (p, cls = 'btn-small btn-primary') => (p.lat !== null ? html`<button class="btn ${cls}" data-go="${p.id}">${icon('navigation')}${t('contact.directions')}</button>`
  : p.address ? html`<a class="btn ${cls}" href="${directionsUrl({ address: p.address, hasMap: false })}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a>` : '');
const moreLink = (p) => html`<a class="btn btn-small btn-quiet" href="${p.href}">${t('vm.details')}</a>`;
const facts = (p) => html`<b class="vm-name">${p.name}</b><span class="vm-kind">${kindLine(p)}${p.isOpen !== null && html` · ${openTag(p)}`}</span>${where(p)}${statusTag(p)}`;

const card = (p) => html`<article class="card vm-card" data-card="${p.id}">
  ${p.lat !== null ? html`<button class="vm-main" data-pick="${p.id}" aria-label="${t('vm.showOnMap', { name: p.name })}"><span class="vm-photo">${picture(p)}</span><span class="vm-text">${facts(p)}</span></button>`
    : html`<div class="vm-main"><span class="vm-photo">${picture(p)}</span><span class="vm-text">${facts(p)}<small>${t('vm.noPin')}</small></span></div>`}
  <div class="vm-actions">${moreLink(p)}${goButton(p)}</div></article>`;

const demoNote = () => showDemo && html`<p class="notice notice-warn vm-demo">${icon('alert')}<span><b>${t('vm.status.demo')}.</b> ${t('vm.demoNote')}</span></p>`;

export const mapPage = () => pageOf('viet');
export const macaoMapPage = () => pageOf('macao');

async function pageOf(map) {
  const isMacao = map === 'macao';
  const path = PATHS[map];
  const title = t(TITLES[map]);
  const kinds = KINDS[map];
  preloadMap();
  // Bộ lọc, nơi đang chọn và số trang đều nằm trên địa chỉ: xem chi tiết rồi quay lại, hoặc gửi liên kết cho người khác, vẫn đúng chỗ.
  const state = () => {
    const { loai, khu, q = '', chon = '', xem } = parseHash().query;
    return { loai: kinds.some(([id]) => id === loai) ? loai : '', khu: AREAS.some((a) => a.id === khu) ? khu : '', q: q.slice(0, 60).trim(), chon, xem: pageNumber(xem) };
  };
  const quiet = (error) => { console.error(error); return undefined; }; // một nguồn hỏng: vẫn có bản đồ và các nơi khác
  const [stores, community] = await Promise.all([listStores().catch(quiet), listPlaces().catch(quiet)]); // community null: máy chủ chưa bật phần đề xuất
  const failed = !stores || community === undefined;
  let places = allPlaces(stores ?? [], community ?? [], map);
  let waiting = isMacao ? 0 : pendingShops(stores ?? []).length;
  const waitingNote = () => (waiting ? html`<a class="vm-waiting" href="#/ban-do-macao">${icon('info')}<span>${t('vm.waiting', { n: waiting })}</span>${icon('chevron-right')}</a>` : '');
  const chip = (id, name, label) => html`<button class="chip" data-kind="${id}" ${id === state().loai ? raw('aria-current="true"') : ''}>${icon(name)}${label}</button>`;
  const empty = ({ loai, khu, q }) => (q || khu || (isMacao && !loai) ? emptyState({ iconName: 'search', title: t('vm.noMatch'), text: t('vm.noMatchText'), action: html`<button class="btn btn-quiet" data-clear>${t('vm.clearAll')}</button>` })
      : emptyState({ iconName: 'map-pin', title: t('vm.none'), text: t('vm.noneText'), action: html`<a class="btn btn-primary" href="#/xin-lam-thuong-gia">${t('banner.shop.go')}</a>` }));
  return {
    title, nav: 'home',
    body: html`${topBar({ title })}<div class="vm">
      <form class="searchbar vm-search" role="search" data-vm-search>${icon('search')}<input type="search" name="q" value="${state().q}" placeholder="${t(isMacao ? 'mm.placeholder' : 'vm.placeholder')}" aria-label="${t(isMacao ? 'mm.placeholder' : 'vm.placeholder')}" autocomplete="off" maxlength="60"><button type="button" class="vm-x" data-x aria-label="${t('vm.clear')}" ${state().q ? '' : raw('hidden')}>${icon('x')}</button></form>
      <div class="chips vm-kinds" role="group" aria-label="${t('place.type')}">${chip('', 'layout-grid', t('vm.kind.all'))}${kinds.map(([id, name]) => chip(id, name, t(`vm.kind.${id}`)))}</div>
      ${demoNote()}
      <div class="vm-cols"><section class="vm-mapbox" aria-label="${title}">
        <div class="vm-map" data-map><p class="vm-wait" role="status">${t('state.loading')}</p></div>
        <div class="vm-tools"><button data-here>${icon('locate-fixed')}<span>${t('vm.nearMe')}</span></button><button data-big aria-pressed="false">${icon('map-pin')}<span>${t('map.big')}</span></button></div>
        <div class="vm-bad" data-bad role="status" hidden></div>
        <div class="vm-pick" data-chosen aria-live="polite" hidden></div></section>
      <section class="vm-side">${!isMacao && html`<nav class="vm-quick" aria-label="${t('vm.quick')}"><h2>${t('vm.quick')}</h2><div>${usefulOffices().map((p) => html`<a href="${p.href}">${icon(OFFICE_ICON[p.type] ?? 'landmark')}<span>${p.name}</span></a>`)}</div></nav>`}
        <div class="vm-head"><p class="bus-hint" data-count role="status"></p><select data-area aria-label="${t('field.area')}">${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`<option value="${a.id}" ${a.id === state().khu ? 'selected' : ''}>${a.name}</option>`)}</select></div>
        <p class="notice notice-warn" data-note role="status" hidden></p>
        ${failed && html`<p class="notice notice-warn" data-stores-bad>${icon('wifi-off')}<span>${t('vm.storesBad')} <button class="text-btn" data-action="retry">${t('action.retry')}</button></span></p>`}
        <div data-list></div><div data-waiting>${waitingNote()}</div></section></div>
      <details class="card vm-legend"><summary>${t('vm.legend')}${icon('chevron-down')}</summary><ul>${['owner', 'checked', ...(community && !isMacao ? ['community'] : [])].map((s) => html`<li>${statusTag({ status: s })}<span>${t(`vm.about.${s}`)}</span></li>`)}</ul></details>
      <a class="all-link" href="${isMacao ? '#/ban-do' : '#/ban-do-macao'}"><span class="all-icon">${icon('map-pin')}</span><span><b>${t(isMacao ? 'vm.title' : 'mm.title')}</b><small>${t(isMacao ? 'mm.toViet' : 'mm.toMacao')}</small></span>${icon('chevron-right')}</a>
      ${!isMacao && html`<a class="all-link" href="#/danh-muc/tim-tro"><span class="all-icon">${icon('house')}</span><span><b>${t('vm.roomsGo')}</b><small>${t('vm.noRooms')}</small></span>${icon('chevron-right')}</a>`}
      ${community && html`<a class="all-link" href="#/de-xuat-dia-diem"><span class="all-icon">${icon('map-pin')}</span><span><b>${t('sug.title')}</b><small>${t('sug.linkText')}</small></span>${icon('chevron-right')}</a>`}
      <a class="all-link" href="#/xin-lam-thuong-gia"><span class="all-icon">${icon('store')}</span><span><b>${t('vm.addTitle')}</b><small>${t('vm.addText')}</small></span>${icon('chevron-right')}</a></div>`,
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

      const markCard = () => listBox.querySelectorAll('[data-card]').forEach((c) => c.classList.toggle('is-on', c.dataset.card === chosen));
      const paintList = () => {
        const shown = state().xem * PAGE;
        $('[data-count]').textContent = `${t('vm.count', { n: found.length })}${here ? ` · ${t('bus.straight')}` : ''}`;
        listBox.innerHTML = String(found.length ? html`<div class="vm-list">${found.slice(0, shown).map(card)}</div>
          ${found.length > shown && html`<button class="btn btn-quiet btn-block" data-more>${t('list.more')}</button>`}` : empty(state()));
        markCard();
      };
      /* Chọn một nơi chỉ đổi thẻ tóm tắt và lớp CSS, không vẽ lại danh sách. */
      const save = (next) => { const { xem, ...rest } = { ...state(), ...next }; replaceRoute(buildHash(path, { ...rest, xem: xem > 1 ? xem : '' })); };
      const pick = (id, move = false) => {
        const p = found.find((x) => x.id === id);
        chosen = p ? id : null;
        if (state().chon !== (chosen ?? '')) save({ chon: chosen });
        chosenBox.hidden = !p;
        chosenBox.innerHTML = p ? String(html`<button class="vm-x" data-unpick aria-label="${t('action.close')}">${icon('x')}</button><div class="vm-text">${facts(p)}</div><div class="vm-actions">${moreLink(p)}${goButton(p)}</div>`) : '';
        view?.pick(chosen, { move, below: p ? chosenBox.offsetHeight + 26 : 0 });
        markCard();
      };
      const update = () => {
        found = findOnMap(places, state(), here);
        paintList();
        view?.show(found);
        if (chosen && !found.some((p) => p.id === chosen)) pick(null);
      };
      /* Chỉ vẽ lại khi có gì đổi. Đọc không được thì giữ bản đang có. */
      const last = [stores, community];
      let reading = false;
      const reload = async () => {
        if (reading || document.visibilityState !== 'visible') return;
        reading = true;
        const [newStores, newCommunity] = await Promise.all([listStores({ isFresh: true }).catch(quiet), listPlaces({ isFresh: true }).catch(quiet)]);
        reading = false;
        if (!mapBox.isConnected) return;
        if (newStores) [last[0]] = [newStores];
        if (newCommunity !== undefined) last[1] = newCommunity;
        if (newStores && newCommunity !== undefined) $('[data-stores-bad]')?.remove();
        const next = allPlaces(last[0] ?? [], last[1] ?? [], map);
        waiting = isMacao ? 0 : pendingShops(last[0] ?? []).length;
        $('[data-waiting]').innerHTML = String(waitingNote());
        if (JSON.stringify(next) === JSON.stringify(places)) return;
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
        const { loai, khu, q } = state();
        $('[data-area]').value = khu;
        root.querySelectorAll('[data-kind]').forEach((b) => (b.dataset.kind === loai ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        $('[data-x]').hidden = !q;
        update();
        if ('khu' in next) view?.fit();
      };
      const say = (text) => { note.hidden = !text; note.innerHTML = text ? String(html`${icon('alert')}<span>${text}</span>`) : ''; };

      let timer;
      input.addEventListener('input', () => { $('[data-x]').hidden = !input.value; clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) go({ q: input.value.trim() }); }, 200); });
      $('[data-vm-search]').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); go({ q: input.value.trim() }); input.blur(); });
      const clear = (next) => { clearTimeout(timer); input.value = ''; go({ q: '', ...next }); };
      $('[data-x]').addEventListener('click', () => { clear(); input.focus(); });
      $('.vm-kinds').addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (b) go({ loai: b.dataset.kind }); });

      $('[data-area]').addEventListener('change', (e) => go({ khu: e.target.value }));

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
      $('[data-big]').addEventListener('click', (e) => {
        const big = mapBox.classList.toggle('is-big');
        e.currentTarget.setAttribute('aria-pressed', String(big));
        e.currentTarget.querySelector('span').textContent = t(big ? 'vm.smaller' : 'map.big');
        view?.resize();
      });
      $('.vm').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.pick) { pick(b.dataset.pick, true); mapBox.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }
        else if (b.dataset.go) { const p = places.find((x) => x.id === b.dataset.go); openDirections({ lat: p.lat, lng: p.lng, name: p.name }); }
        else if ('unpick' in b.dataset) pick(null);
        else if ('more' in b.dataset) { save({ xem: state().xem + 1 }); paintList(); }
        else if ('clear' in b.dataset) clear({ loai: '', khu: '' });
        else if ('mapRetry' in b.dataset) { bad.hidden = true; if (view) view.retry(); else start(); }
      });

      const tiles = (ok) => {
        bad.hidden = ok;
        bad.innerHTML = ok ? '' : String(html`${icon('wifi-off')}<span>${t(view ? 'vm.tilesBad' : 'vm.mapBad')}</span><button class="btn btn-small btn-quiet" data-map-retry>${t('action.retry')}</button>`);
      };
      async function start() {
        try {
          const made = await createMap($('[data-map]'), { onPick: (id) => pick(id), onTiles: tiles });
          if (!made || !mapBox.isConnected) return;
          view = made;
          $('.vm-wait')?.remove();
          view.show(found);
          if (here) view.here(here);
          if (chosen) pick(chosen, true); else if (state().khu) view.fit();
        } catch (error) { console.error(error); if (mapBox.isConnected) tiles(false); }
      }
      const row = $('.vm-kinds');
      const on = row.querySelector('[aria-current]');
      if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 60; // mở từ liên kết có sẵn bộ lọc thì thấy ngay loại đang chọn
      update();
      if (state().chon) pick(state().chon);
      start();
    },
  };
}

/** Trang chi tiết chung. Cơ quan (#/co-quan/:id) và điểm tham quan (#/dia-diem/:id) đã có trang riêng nên không đi qua đây. ?tu=macao: mở từ Bản đồ Macao. */
export async function mapPlacePage({ id }, { tu } = {}) {
  const demo = demoPlaces().find((p) => p.id === id);
  const [found, place] = demo ? [] : await Promise.all([getStore(id), getPlace(id)]);
  const store = found && isMappable(found) ? found : null; // cùng điều kiện với hai bản đồ, mở bằng liên kết cũng không vòng qua được
  const map = tu === 'macao' || (store && !servesVietnamese(store)) ? 'macao' : 'viet';
  const top = { title: t(TITLES[map]), back: `#${PATHS[map]}` };
  const p = demo ?? (store ? fromStore(store) : place && fromPlace(place));
  if (!p) return { title: t('vm.title'), nav: 'home', body: html`${topBar(top)}${notFound(t('place.none'), t(found ? 'vm.notYet' : 'vm.goneText'))}${found && html`<nav class="card menu-list"><a href="#/cua-hang/${found.id}">${icon('store')}<span>${t('vm.openStore')}</span>${icon('chevron-right')}</a></nav>`}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return {
    title: p.name, nav: 'home',
    body: html`${topBar({ ...top, actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp">
      ${p.photo ? html`<figure class="place-hero">${photo(p.photo, p.name, { eager: true })}</figure>` : html`<div class="vm-hero">${picture(p)}</div>`}
      <h2 class="law-title">${p.name}</h2><p class="muted">${kindLine(p)}${p.isOpen !== null && html` · ${openTag(p)}`}</p>
      <p class="vm-state">${statusTag(p)}<span>${t(place && p.status === 'checked' ? 'vm.about.placeChecked' : `vm.about.${p.status}`)}</span></p>
      ${p.about && html`<p class="place-about">${p.about}</p>`}
      <div class="btn-row">${p.lat !== null && html`<button class="btn btn-quiet" data-spot>${icon('map-pin')}${t('map.view')}</button>`}${goButton(p, 'btn-primary')}</div>
      <dl class="facts card law-facts">${fact(t('field.area'), p.area && areaName(p.area))}${fact(t('place.address'), p.address)}${fact(t('hours.today'), p.openingHours && todayHours(p.openingHours))}</dl>
      ${store && html`<nav class="card menu-list" aria-label="${t('menu.options')}"><a href="#/cua-hang/${p.id}">${icon('store')}<span>${t('vm.openStore')}</span>${icon('chevron-right')}</a><a href="#/cua-hang/${p.id}/lien-he">${icon('phone')}<span>${t('contact.title')}</span>${icon('chevron-right')}</a>
        ${p.ownerId !== getUser()?.id && html`<button data-action="report" data-type="store" data-id="${p.id}">${icon('flag')}<span>${t('vm.report')}</span>${icon('chevron-right')}</button>`}</nav>`}
      ${place && html`<nav class="card menu-list" aria-label="${t('menu.options')}"><button data-action="report" data-type="place" data-id="${p.id}">${icon('flag')}<span>${t('vm.report')}</span>${icon('chevron-right')}</button>
        ${getUser()?.role === 'admin' && html`<button data-action="admin-hide" data-type="place" data-id="${p.id}" data-to="1">${icon('x')}<span>${t('sug.hide')}</span>${icon('chevron-right')}</button>`}</nav>`}
      ${demo && notice(t('vm.demoDetail'))}
      <section data-stops></section></div>`,
    mount(root) {
      if (p.lat === null) return;
      const to = { lat: p.lat, lng: p.lng, name: p.name };
      root.querySelector('[data-spot]').addEventListener('click', () => openMap(to));
      root.querySelector('[data-go]').addEventListener('click', () => openDirections(to));
      mountStops(root.querySelector('[data-stops]'), p);
    },
  };
}
