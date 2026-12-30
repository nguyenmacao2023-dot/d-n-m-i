// Trang quán làm sẵn:
//   #/quan-cua-toi/tuan  "Quán của bạn tuần này": số của 7 ngày, so với 7 ngày trước, khách đọc bằng tiếng gì, Sen gợi ý. Chỉ chủ cửa hàng xem được.
//   #/nhan-quan/:id      "Đây là quán của tôi": chủ quán gửi yêu cầu nhận một nơi đã có trên bản đồ; quản trị viên duyệt mới gắn (supabase/proposals/nhan_quan.sql).
// Lời gợi ý là chữ soạn sẵn theo luật trong js/core/bao-cao-quan.js, không dùng AI. Số quá nhỏ thì không khoe số.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { isDemo, areaName, hasShops } from '../core/config.js';
import { macaoToday, formatNumber } from '../core/format.js';
import { suggest, trend } from '../core/bao-cao-quan.js';
import { buildHash, refresh } from '../core/router.js';
import { hasClaims, myShops, weekOf, claimState, sendClaim, dropClaim, claimPhone, CLAIM_LIMITS } from '../services/quan.js';
import { getPlace } from '../services/places.js';
import { demoPlaces, fromPlace, kindName } from '../services/vn-map.js';
import { getUser, canOpenStore, AuthRequiredError } from '../services/session.js';
import { icon } from '../ui/icons.js';
import { openGate } from '../ui/auth.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notFound, notice, sampleNotice } from '../ui/components.js';

const PATH = '/quan-cua-toi/tuan';
const SEN = html`<img src="assets/brand/sen-chao.svg" alt="" width="76" height="76">`;

/* ---------------------------------------------------------------- Quán của bạn tuần này */
/** Mỗi gợi ý: nơi bấm tới. Chế độ Xem thử chỉ có biểu mẫu cửa hàng và tờ rơi, nên chỉ gợi ý mấy việc làm được ở đó. */
const TIP_LINK = {
  hours: (id) => `#/cua-hang/${id}/sua`, photo: (id) => `#/cua-hang/${id}/sua?muc=anh-bia`, verify: (id) => `#/cua-hang/${id}`, pin: (id) => `#/cua-hang/${id}/sua`,
  boost: (id) => `#/cua-hang/${id}`, prices: (id) => `#/cua-hang/${id}/trang`, today: (id) => `#/cua-hang/${id}/trang`, flyer: (id) => `#/to-roi/cua-hang/${id}`,
};
const DEMO_TIPS = ['hours', 'photo', 'flyer'];
/* Quán mẫu không có nút sửa nên cứ cho thấy đủ loại gợi ý. */
const tipsFor = (s, isSample) => suggest(s, macaoToday()).filter((id) => hasShops || isSample || DEMO_TIPS.includes(id));
/** isSample: quán mẫu không phải của người xem nên không có nút sửa. */
const tipCard = (s, ids, isSample) => html`<section class="card bq-tips" data-bq-tips><h2><span aria-hidden="true">💡</span>${t('bq.tips')}</h2>
  <ul>${ids.map((id) => html`<li data-tip="${id}"><p><b>${t(`bq.tip.${id}.title`)}</b> ${t(`bq.tip.${id}.text`)}</p>
    ${!isSample && html`<a class="btn ${id === ids[0] ? 'btn-primary' : 'btn-quiet'} btn-block" href="${TIP_LINK[id](s.id)}">${t(`bq.tip.${id}.go`)}</a>`}</li>`)}</ul></section>`;

const delta = (now, before) => { const kind = trend(now, before); return html`<dd class="bq-delta bq-${kind}">${t(`bq.trend.${kind}`, { n: formatNumber(Math.abs(now - before)) })}</dd>`; };
const tiles = (r) => html`<dl class="bq-nums" data-bq-nums>${['views', 'contacts', 'directions'].map((k) => html`<div data-num="${k}"><dt>${t(`bq.${k}`)}</dt><dd><b>${formatNumber(r.now[k])}</b></dd>${delta(r.now[k], r.before[k])}</div>`)}</dl>`;
/* Cột lượt xem từng ngày: chỉ để thấy ngày nào đông; con số đã ghi ở trên nên người dùng trình đọc màn hình không mất gì. */
const bars = (days) => { const top = Math.max(...days, 1); return html`<div class="bq-days" aria-hidden="true">${days.map((n) => html`<i style="height:${Math.max(6, Math.round((n * 100) / top))}%"></i>`)}</div><p class="muted bq-days-note">${t('bq.days')}</p>`; };
const langName = (id) => t(`bq.lang.${id}`);
const langCard = (langs) => langs.length > 0 && html`<section class="card bq-langs" data-bq-langs><h2>${t('bq.langs')}</h2>
  <div class="bq-bar" aria-hidden="true">${langs.map((l, i) => html`<i class="bq-c${i}" style="flex-grow:${l.share}"></i>`)}</div>
  <ul>${langs.map((l, i) => html`<li><i class="bq-c${i}" aria-hidden="true"></i><span>${langName(l.id)}</span><b>${l.share}%</b></li>`)}</ul>
  <p class="muted bq-note">${t('bq.langsNote')}</p></section>`;

const picker = (stores, id) => stores.length > 1 && html`<nav class="feed-tabs bq-pick" aria-label="${t('store.mine')}">${stores.map((s) => html`<a data-replace href="${buildHash(PATH, { quan: s.id })}" ${s.id === id ? html`aria-current="true"` : ''}><span>${s.name}</span></a>`)}</nav>`;

export async function weekPage(_, query = {}) {
  const title = t('bq.title');
  const page = (content, back = '#/tai-khoan/cua-hang') => ({ title, nav: 'profile', body: html`${topBar({ title, back })}<div class="bq">${content}</div>` });
  if (!getUser()) return page(guestState(t('bq.guest')));
  const { stores, sample } = await myShops();
  const asked = typeof query.quan === 'string' ? query.quan : '';
  // Chỉ cửa hàng của chính người xem. Mã của quán người khác thì không hiện gì của quán đó; database cũng không trả số liệu cho người không phải chủ.
  if (asked && !stores.some((s) => s.id === asked)) {
    return page(html`${emptyState({ iconName: 'lock', title: t('bq.notYours'), text: t('bq.notYoursText'), action: stores.length > 0 && html`<a class="btn btn-primary" data-replace href="#${PATH}">${t('bq.openMine')}</a>` })}`);
  }
  const s = stores.find((x) => x.id === asked) ?? stores[0] ?? sample;
  if (!s) {
    return page(emptyState({ iconName: 'store', title: t('bq.none'), text: t('bq.noneText'),
      action: html`<a class="btn btn-primary" href="${canOpenStore() ? '#/mo-cua-hang' : '#/xin-lam-thuong-gia'}">${t(canOpenStore() ? 'store.open' : 'merchant.title')}</a>` }));
  }
  const isSample = s === sample;
  if (s.isHidden) return page(html`${picker(stores, s.id)}${notice(t('store.hidden'))}`, `#/cua-hang/${s.id}`);
  const r = await weekOf(s.id);
  const ids = tipsFor(s, isSample);
  return page(html`${picker(stores, s.id)}
    ${isSample && html`<p class="notice" data-bq-sample>${icon('info')}<span>${t('bq.sample')}</span></p>`}
    <div class="bq-hero">${SEN}<div><p class="bq-shop">${s.name}</p>
      <h2 data-bq-head>${r.isSmall ? t('bq.small') : t('bq.head', { n: formatNumber(r.now.views) })}</h2></div></div>
    ${r.isSmall
    ? html`<section class="card bq-grow" data-bq-small><h2>${t('bq.grow')}</h2><p>${t('bq.growText')}</p>
        <ol>${['share', 'post', 'qr'].map((k) => html`<li>${t(`bq.grow.${k}`)}</li>`)}</ol>
        ${!isSample && html`<a class="btn btn-primary btn-block" href="#/to-roi/cua-hang/${s.id}">${icon('qr-code')}${t('bq.tip.flyer.go')}</a><a class="btn btn-quiet btn-block" href="#/dang-tin?store=${s.id}">${icon('plus')}${t('nav.post')}</a>`}</section>`
    : html`${tiles(r)}${bars(r.days)}${langCard(r.langs)}`}
    ${tipCard(s, ids.filter((id) => !(r.isSmall && id === 'flyer')).slice(0, 2), isSample)}
    ${isSample ? html`<a class="btn btn-primary btn-block" href="#/mo-cua-hang">${icon('plus')}${t('store.open')}</a>` : html`<a class="btn btn-quiet btn-block" href="#/cua-hang/${s.id}">${icon('store')}${t('vm.openStore')}</a>`}
    <p class="muted bq-note">${t('bq.note')}</p>${sampleNotice()}`, isSample ? '#/tai-khoan/cua-hang' : `#/cua-hang/${s.id}`);
}

/* ---------------------------------------------------------------- Nhận quán */
const findPlace = async (id) => { const demo = demoPlaces().find((p) => p.id === id); if (demo) return demo; const row = await getPlace(id); return row && fromPlace(row); };
const placeCard = (p) => html`<a class="card cl-place" href="#/ban-do/${p.id}"><b>${p.name}</b><span class="muted">${[kindName(p), p.area && areaName(p.area), p.address].filter(Boolean).join(' · ')}</span></a>`;
const steps = () => html`<ol class="cl-steps">${[1, 2, 3].map((n) => html`<li>${t(`claim.step.${n}`)}</li>`)}</ol>`;

export async function claimPage({ id }) {
  const title = t('claim.title');
  const back = `#/ban-do/${id}`;
  const page = (content, mount) => ({ title, nav: null, body: html`${topBar({ title, back })}<div class="cl">${content}</div>`, mount });
  if (!hasClaims()) return page(notFound(title, t('claim.err.off')));
  const p = await findPlace(id);
  if (!p) return page(notFound(t('place.none'), t('vm.goneText')));
  const state = await claimState(id);
  if (!state) return page(html`${placeCard(p)}${notice(t('claim.err.off'))}`);
  if (state.claimed || p.owner) {
    return page(html`${placeCard(p)}<p class="notice" data-claim-taken>${icon('info')}<span>${t('claim.taken')}</span></p>
      ${state.storeId && html`<a class="btn btn-primary btn-block" href="#/cua-hang/${state.storeId}">${icon('store')}${t('vm.openStore')}</a>`}`);
  }
  if (!getUser()) return page(html`${placeCard(p)}<section class="card cl-how"><h2>${t('claim.how')}</h2>${steps()}</section><div data-claim-guest>${guestState(t('claim.guest'))}</div>`);
  if (state.mine?.status === 'pending') {
    return page(html`${placeCard(p)}<section class="card cl-how" data-claim-wait><h2>${icon('clock')}${t('claim.waiting')}</h2><p>${t(isDemo ? 'claim.waitingDemo' : 'claim.waitingText')}</p>
      <button class="btn btn-quiet btn-block" data-claim-drop>${t('claim.drop')}</button></section>`, (root, signal) => {
      root.querySelector('[data-claim-drop]').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        try { await dropClaim(id); toast(t('claim.dropped')); } catch (error) { toast(error.message, 'error'); }
        refresh();
      }, { signal });
    });
  }
  const { stores } = await myShops();
  const open = stores.filter((s) => !s.isHidden);
  return page(html`${placeCard(p)}
    ${state.mine?.status === 'rejected' && html`<p class="notice notice-warn" data-claim-no>${icon('alert')}<span><b>${t('claim.rejected')}</b> ${state.mine.reply}</span></p>`}
    <section class="card cl-how"><h2>${t('claim.how')}</h2>${steps()}</section>
    <form class="form" data-claim novalidate>
      <label class="field"><span>${t('claim.phone')}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="+853 6000 0000" aria-describedby="err-claim"><small>${t('claim.phoneHint')}</small></label>
      ${open.length > 0 && html`<label class="field"><span>${t('claim.store')}</span><select name="store">${open.map((s) => html`<option value="${s.id}">${s.name}</option>`)}</select><small>${t('claim.storeHint')}</small></label>`}
      <label class="field"><span>${t('claim.note')}</span><textarea name="note" rows="3" maxlength="${CLAIM_LIMITS.note}"></textarea><small>${t('claim.noteHint')}</small></label>
      <em class="error" id="err-claim" role="alert"></em>
      <button class="btn btn-primary btn-block">${t('claim.send')}</button>
      <p class="muted cl-note">${t(open.length ? 'claim.after' : 'claim.afterNoStore')}</p></form>${sampleNotice()}`,
  (root, signal) => {
    const form = root.querySelector('[data-claim]');
    const error = form.querySelector('.error');
    const button = form.querySelector('.btn-primary');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      const phone = claimPhone(form.elements.phone.value);
      setInvalid(form.elements.phone, !phone);
      error.textContent = phone ? '' : t('claim.err.phone');
      if (!phone) { form.elements.phone.focus(); return; }
      button.disabled = true;
      try {
        await sendClaim({ placeId: id, phone, note: form.elements.note.value, storeId: form.elements.store?.value || null });
        toast(t(isDemo ? 'claim.sentDemo' : 'claim.sent'));
        form.remove(); // còn biểu mẫu thì trang không tự vẽ lại (để khỏi mất chữ đang gõ)
        refresh();
      } catch (err) {
        // Phiên hết hạn giữa chừng: mời đăng nhập lại, chữ đã gõ vẫn còn trong biểu mẫu.
        if (err instanceof AuthRequiredError) openGate(t('claim.guest'), () => {});
        else error.textContent = err.message;
        button.disabled = false;
      }
    }, { signal });
  });
}
