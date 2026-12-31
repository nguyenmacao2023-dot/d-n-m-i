// "Nơi nói tiếng của bạn" (#/noi-tieng-ban): nơi ở Macao có người nói tiếng Việt, Indonesia, Filipino, Anh, Phổ thông.
// Trang KHÔNG gắn nhãn "nói tiếng X" cho nơi nào mà dữ liệu không nói vậy. Dữ liệu dùng tới, tất cả đã có trên web:
//   - Tiếng Việt: nơi của bản đồ người Việt do người Việt mở (cửa hàng trên chợ) hoặc bà con mách; đây là SUY LUẬN và trang nói rõ như vậy.
//   - Lãnh sự: js/data/lanh-su.js, nơi phục vụ công dân từng nước; lời dịch năm thứ tiếng nằm ở js/i18n (ntb.c.*), tests/cuoi-tuan-noi-tieng.test.mjs so bản tiếng Việt với sổ gốc.
//   - Các tiếng khác: chỉ khi chủ cửa hàng hoặc người mách đã tick (supabase/proposals/noi_tieng.sql, cờ noiTieng). Chưa có thì trang nói rõ là chưa có.
// Luật gắn nhãn, lọc, xếp ở js/core/noi-tieng.js. Trang không tự xin quyền vị trí: đã cho từ trước thì xếp gần trước, chưa thì có nút để người dùng tự bấm.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { parseHash, buildHash, replaceRoute } from '../core/router.js';
import { TONGUES, tongueOf, tonguesAt, listFor, catsIn, sortPlaces, consulTongue } from '../core/noi-tieng.js';
import { CONSULS } from '../data/lanh-su.js';
import { listStores } from '../services/marketplace.js';
import { listPlaces } from '../services/places.js';
import { allPlaces, kindName } from '../services/vn-map.js';
import { isShown } from '../services/noi.js';
import { inMacao, metres } from '../services/bus.js';
import { listSpoken, hasSaid } from '../services/noi-tieng.js';
import { TONGUE_NAMES, TONGUE_TAGS } from '../ui/noi-tieng.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { openDirections } from '../ui/directions.js';
import { toast } from '../ui/overlay.js';

const PATH = '/noi-tieng-ban';
const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ['vi', 'id'].includes(lang) ? ',' : '.')} km`);
const mapUrl = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
const tag = (text, tone = '') => html`<span class="ct-tag ${tone}">${text}</span>`;
const quiet = (error) => { console.error(error); return null; };

/** Vị trí chỉ lấy khi người dùng ĐÃ cho phép từ trước ở tính năng khác (bản đồ, xe buýt…); không bao giờ làm hiện hộp xin quyền. */
async function grantedPosition() {
  const state = (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state;
  return state === 'granted' ? askPosition() : null;
}
const askPosition = () => new Promise((done) => {
  if (!navigator.geolocation) { done(null); return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => { const at = { lat: coords.latitude, lng: coords.longitude }; done(inMacao(at) ? at : null); }, () => done(null), { timeout: 6000, maximumAge: 120000 });
});

/** Thẻ một nơi của bản đồ. Nhãn nói rõ vì sao web cho là nói được tiếng đang chọn. */
const placeCard = ({ place: p, why, far }, tongue, others) => html`<article class="card ct-card ntb-card ${why === 'viet' ? '' : 'is-said'}" data-card="${p.id}" data-why="${why}">
  <div class="ct-main"><h3><a href="${p.href}">${p.name}</a></h3>
    <p class="ct-meta">${[p.type || kindName(p), AREAS.some((a) => a.id === p.area) ? areaName(p.area) : '', far != null ? t('ntb.away', { far: away(far) }) : ''].filter(Boolean).join(' · ')}</p></div>
  <p class="ct-tags">${tag(why === 'viet' ? t('ntb.why.viet') : t('ntb.why.said', { tongue: TONGUE_NAMES[tongue] }), 'is-free')}${others.length > 0 && tag(t('ntb.also', { list: others.map((x) => TONGUE_NAMES[x]).join(', ') }))}${p.status === 'demo' && tag(t('vm.status.demo'), 'is-demo')}</p>
  <div class="ct-acts">${p.lat != null && html`<button class="btn btn-primary" data-go="${p.id}">${icon('navigation')}<span>${t('contact.directions')}</span></button>`}<a class="btn btn-quiet" href="${p.href}">${t('vm.details')}</a></div></article>`;
/** Thẻ lãnh sự: địa chỉ và số điện thoại lấy thẳng từ sổ; giờ làm việc và việc nhận làm là bản dịch của đúng dòng trong sổ. */
const consulCard = ({ place: c }) => html`<article class="card ct-card ntb-card is-consul" data-card="consul-${c.id}" data-why="consul">
  <div class="ct-main"><h3>${t(`ntb.c.${c.id}.name`)}</h3><p class="ct-meta">${c.address}</p></div>
  <p class="ct-tags">${tag(t(`ntb.c.${c.id}.for`), 'is-free')}</p>
  <ul class="ntb-facts"><li>${icon('clock')}<span>${t(`ntb.c.${c.id}.hours`)}</span></li><li>${icon('file-text')}<span>${t(`ntb.c.${c.id}.does`)}</span></li>${c.more.map((_, i) => html`<li>${icon('info')}<span>${t(`ntb.c.${c.id}.more${i + 1}`)}</span></li>`)}</ul>
  <div class="ct-acts"><a class="btn btn-primary" href="${mapUrl(c.address)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}<span>${t('contact.directions')}</span></a><a class="btn btn-quiet" href="tel:${c.tel.replace(/\s/g, '')}">${icon('phone')}<span>${c.tel}</span></a></div>
  <a class="ev-source" href="${c.src}" target="_blank" rel="noopener noreferrer">${t('ntb.source')}${icon('external-link')}</a></article>`;
/** Mục 'cn' của sổ không phải một nơi: là lời giải thích vì sao không có lãnh sự và giấy tờ làm ở đâu. */
const noConsul = (c) => html`<section class="card ntb-info" data-info="${c.id}"><h3>${t(`ntb.c.${c.id}.name`)}</h3>
  <ul class="ntb-facts">${c.more.map((_, i) => html`<li>${icon('info')}<span>${t(`ntb.c.${c.id}.more${i + 1}`)}</span></li>`)}</ul>
  <a class="ev-source" href="${c.src}" target="_blank" rel="noopener noreferrer">${t('ntb.source')}${icon('external-link')}</a></section>`;

export async function tonguesPage(_, query = {}) {
  const [stores, community, { spoken }, first] = await Promise.all([listStores().catch(quiet), listPlaces().catch(quiet), listSpoken(), grantedPosition().catch(() => null)]);
  const failed = !stores;
  // Chỉ lấy nơi mà bản đồ người Việt đang hiện, để hai trang không nói khác nhau.
  const places = allPlaces(stores ?? [], community ?? []).filter(isShown).filter((p) => ['store', 'place', 'demo'].includes(p.source));
  let here = first;
  let tongue = TONGUES.includes(query.tieng) ? query.tieng : tongueOf(lang);
  let cat = '';
  const has = hasSaid();

  const view = () => {
    const all = listFor(tongue, { places, spoken, consuls: CONSULS, hasSaid: has });
    const cats = catsIn(all);
    if (cat && !cats.includes(cat)) cat = '';
    const shown = sortPlaces(all.filter((x) => !cat || x.cat === cat), here, metres);
    const info = CONSULS.filter((c) => !c.address && consulTongue(c.id) === tongue);
    const name = TONGUE_NAMES[tongue];
    return html`${pageHead(t('ntb.title'), bellButton())}
      <p class="ct-when">${t('ntb.lead')}</p>
      <div class="chips chips-wrap thiep-chips ntb-tongues" role="group" aria-label="${t('ntb.pick')}">${TONGUES.map((id) => html`<button class="chip" data-tongue="${id}" aria-pressed="${String(id === tongue)}" lang="${TONGUE_TAGS[id]}">${TONGUE_NAMES[id]}</button>`)}</div>
      ${cats.length > 1 && html`<div class="chips chips-wrap thiep-chips ntb-cats" role="group" aria-label="${t('ntb.kind')}"><button class="chip" data-cat="" aria-pressed="${String(!cat)}">${t('ct.f.all')}</button>${cats.map((c) => html`<button class="chip" data-cat="${c}" aria-pressed="${String(c === cat)}">${t(`ntb.cat.${c}`)}</button>`)}</div>`}
      ${failed && html`<p class="notice notice-warn" data-failed>${icon('wifi-off')}<span>${t('ntb.failed')}</span></p>`}
      ${tongue === 'vi' && all.some((x) => x.why === 'viet') && html`<p class="notice ntb-note" data-viet-note>${icon('info')}<span>${t('ntb.vietNote')}</span></p>`}
      ${shown.length > 0 && html`<p class="ntb-sort" data-sort="${here ? 'near' : 'area'}"><span>${t(here ? 'ntb.sortNear' : 'ntb.sortArea', { n: shown.length })}</span>${!here && html`<button class="text-btn" data-near>${icon('locate-fixed')}${t('ntb.nearMe')}</button>`}</p>`}
      <div class="ntb-list" data-list>${shown.map((x) => (x.why === 'consul' ? consulCard(x) : placeCard(x, tongue, tonguesAt(x.place, spoken[x.place.id], has).map((y) => y.tongue).filter((y) => y !== tongue))))}</div>
      ${info.map(noConsul)}
      ${!all.some((x) => x.why !== 'consul') && html`<section class="card ntb-empty" data-empty><img src="assets/brand/sen-chao.svg" alt="" width="72" height="72"><h2>${t('ntb.none', { tongue: name })}</h2><p>${t(has ? 'ntb.noneOn' : 'ntb.noneOff')}</p>
        ${has && html`<a class="btn btn-primary" href="#/de-xuat-dia-diem">${icon('map-pin')}${t('sug.titleNew')}</a>`}</section>`}
      ${tongue === 'vi' && html`<p class="muted ct-note" data-no-consul>${t('ntb.noConsulVi')}</p>`}
      <a class="tl-row ct-more" href="#/ban-do">${icon('m-map')}<span>${t('ntb.toMap')}</span>${icon('chevron-right')}</a>
      <p class="muted ct-about-page">${t('ntb.about')}</p>`;
  };

  return {
    title: t('ntb.title'), nav: 'living',
    body: html`<div class="ct ntb" data-ntb>${view()}</div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-ntb]');
      const paint = () => { if (box.isConnected) box.innerHTML = String(view()); };
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.tongue) { tongue = b.dataset.tongue; cat = ''; replaceRoute(buildHash(PATH, { ...parseHash().query, tieng: tongue === tongueOf(lang) ? '' : tongue })); paint(); return; }
        if (b.dataset.cat !== undefined) { cat = b.dataset.cat; paint(); return; }
        if (b.dataset.near !== undefined) { // người dùng tự bấm: lúc này mới hỏi vị trí
          b.disabled = true;
          here = await askPosition();
          if (!here) toast(t('ntb.noGeo'), 'error');
          paint();
          return;
        }
        if (b.dataset.go) { const p = places.find((x) => x.id === b.dataset.go); if (p) openDirections({ lat: p.lat, lng: p.lng, name: p.name }); }
      }, { signal });
    },
  };
}
