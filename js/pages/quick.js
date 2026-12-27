// Để mèo viết giúp (#/dang-nhanh) cho người gửi, và danh sách chờ duyệt (#/duyet-tin) cho quản trị viên.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { refresh, navigate } from '../core/router.js';
import { getUser, loadProfile, quickSignIn } from '../services/session.js';
import { cleanSeller, cleanSource, validateListing } from '../services/rules.js';
import { saveListing } from '../services/marketplace.js';
import { getCategory } from '../data/categories.js';
import { prepareQuick, publishInput, afterPublish, learn, lessonStats, recentListings } from '../services/quick-publish.js';
import { toTell, leftToReview } from '../ui/post-types.js';
import { sendQuick, writeMine, sendShots, unwrittenQuick, listQuick, quickPhotos, readQuickDraft, deleteQuick, myQuick, answerQuick, skipQuick, phoneIn } from '../services/quick.js';
import { duplicateWarnings, ageWarnings, postedTwin } from '../services/quick-rules.js';
import { readGuestDraft, writeGuestDraft, clearGuestDraft } from '../core/draft.js';
import { canInvite, closePush } from '../services/push.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';
import { lastCheck } from '../ui/last-check.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { icon } from '../ui/icons.js';
import { photoButton } from '../ui/viewer.js';
import { openPreview } from './listing.js';
import { topBar, notice, emptyState, pushInvite } from '../ui/components.js';

/** Hỏi lại người gửi: nhắn trong web (câu soạn sẵn nằm trong ô nhập, người duyệt tự bấm gửi), hoặc chép để dán nơi khác. */
export function askButtons(message, userId) {
  const chat = userId && userId !== getUser()?.id;
  if (!chat && !message) return '';
  return html`<div class="btn-row ask-row">${chat && html`<button type="button" class="btn btn-small btn-quiet" data-action="chat" data-user="${userId}" data-text="${message ?? ''}">${icon('message-circle')}${t('quick.askChat')}</button>`}
    ${message && html`<button type="button" class="btn btn-small btn-quiet" data-action="copy" data-text="${message}">${icon('copy')}${t('quick.askCopy')}</button>`}</div>`;
}

/** Ô còn thiếu của một bản viết, theo đúng luật của form đăng tin. */
const missingOf = (row) => {
  const ai = readQuickDraft(row.draft);
  if (ai.verdict !== 'ready' && ai.verdict !== 'ask') return { ai, errors: {} };
  return { ai, errors: validateListing(publishInput({ values: { ...ai.values, phone: row.phone || ai.phone }, images: [] }), { isNew: true }) };
};

/** Tin mình đã gửi đang chờ: bot hỏi gì thì trả lời ngay tại đây. Không cho người gửi xem cảnh báo dành cho người duyệt. */
function mountMine(box) {
  closePush('ask');
  let timer = 0;
  let tries = 0;
  const item = (r) => {
    const made = r.draft && missingOf(r);
    // Bot đã hỏi thành câu thì chỉ hiện câu đó: lời của form ("Hãy chọn…") vô nghĩa ở nơi chỉ có một ô trả lời.
    const asks = made && !made.ai.skipped ? (made.ai.askMessage ? [made.ai.askMessage] : Object.values(made.errors)) : [];
    return html`<article class="card admin-card" data-mine="${r.id}" style="margin-bottom:12px"><p><b>${made?.ai.values.title || r.body.slice(0, 80) || t('quick.shot')}</b></p>
      <p class="muted small">${timeAgo(r.created_at)} · ${t(r.draft ? 'quick.mineWaiting' : 'quick.mineWriting')}</p>
      ${asks.length > 0 && r.answers < 3 && html`<form class="form" data-answer="${r.id}"><p class="notice"><span><b>${t('quick.botAsks')}</b><br>${asks.map((a) => html`${a}<br>`)}</span></p>
        <label class="field"><span>${t('quick.reply')}</span><textarea name="answer" rows="2" maxlength="500" required></textarea></label>
        <button class="btn btn-primary btn-block" type="submit">${t('quick.replySend')}</button>
        ${made.ai.askMessage && hasFeature('khoiHoi') && html`<button class="btn btn-quiet btn-block" type="button" data-skip="${r.id}">${t('quick.noMore')}</button>`}</form>`}
      ${made?.ai.skipped && html`<p class="muted small">${t('quick.skipped')}</p>`}
      ${made && !asks.length && r.answers < 3 && html`<details><summary>${t('quick.addMore')}</summary><form class="form" data-answer="${r.id}"><label class="field"><span>${t('quick.addMoreHint')}</span><textarea name="answer" rows="2" maxlength="500" required></textarea></label>
        <button class="btn btn-quiet btn-block" type="submit">${t('quick.replySend')}</button></form></details>`}</article>`;
  };
  const load = async () => {
    const rows = await myQuick().catch(() => []);
    if (!box.isConnected) return;
    // Đang gõ dở thì không vẽ lại, kẻo mất chữ.
    if (![...box.querySelectorAll('textarea')].some((x) => x.value)) box.innerHTML = rows.length ? String(html`<h2 class="quick-group">${t('quick.mine')} (${rows.length})</h2>${rows.map(item)}`) : '';
    clearTimeout(timer);
    if (rows.some((r) => !r.draft) && tries++ < 24) timer = setTimeout(load, 5000);
  };
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target.closest('[data-answer]');
    const answer = form.elements.answer.value.trim();
    const button = form.querySelector('[type=submit]');
    if (!answer || button.disabled) return;
    button.disabled = true;
    try {
      await answerQuick(form.dataset.answer, answer);
      writeMine();
      form.elements.answer.value = '';
      toast(t('quick.replySent'));
      tries = 0;
      await load();
    } catch (error) { toast(error.message, 'error'); button.disabled = false; }
  });
  box.addEventListener('click', async (e) => {
    const skip = e.target.closest('[data-skip]');
    if (!skip || skip.disabled) return;
    skip.disabled = true;
    try {
      await skipQuick(skip.dataset.skip);
      skip.closest('form').elements.answer.value = '';
      toast(t('quick.skippedDone'));
      await load();
    } catch (error) { toast(error.message, 'error'); skip.disabled = false; }
  });
  const watch = () => { tries = 0; return load(); };
  watch();
  return watch;
}

export async function quickPage(_, query) {
  const title = t('quick.title');
  const account = hasFeature('nhanhTaiKhoan');
  const guest = !isDemo && account && !getUser();
  return {
    title, nav: 'post',
    body: html`${topBar({ title, back: '#/dang-tin' })}<div data-mine-list></div><form class="form card" novalidate data-quick>
      <p class="notice">${t(account ? 'quick.intro' : 'quick.introOpen')}</p>
      ${!isDemo && hasFeature('vietTin') && html`<p class="notice" data-ai>${t('quick.aiHelp')}</p>`}
      <div class="field" data-shots><span>${t('quick.shot')}</span>${photoPicker(t('quick.shotAdd'))}<small>${t('quick.shotHint')}</small></div>
      <label class="field"><span>${t('quick.body')}</span><textarea name="body" rows="6" maxlength="3000" placeholder="${t('quick.example')}"></textarea></label>
      <div class="field" data-photos><span>${t('form.photos', { n: 3 })}</span>${photoPicker()}</div>
      <label class="field"><span>${t('source.sellerField')}</span><input name="seller" maxlength="60"></label>
      <label class="field"><span>${t('source.link')}</span><input name="source" type="url" maxlength="500" placeholder="https://www.facebook.com/..."><small>${t('source.hint')}</small></label>
      <label class="field"><span>${t('form.phone')}</span><input name="phone" type="tel" autocomplete="tel" maxlength="20"><small>${t('quick.phoneHint')}</small></label>
      <em class="error" role="alert"></em>
      ${isDemo && notice(t('form.preview'))}
      <button class="btn btn-primary btn-block" type="submit">${t(guest ? 'quick.sendGuest' : 'quick.send')}</button>
      ${guest && html`<p class="muted small quick-note">${t('fast.note')}</p><button type="button" class="text-btn" data-action="login">${t('fast.haveAccount')}</button>`}</form>`,
    mount(root) {
      const form = root.querySelector('[data-quick]');
      const watchMine = !isDemo && getUser() ? mountMine(root.querySelector('[data-mine-list]')) : null;
      // Bấm "Gửi ảnh chụp" thì mở luôn chỗ chọn ảnh, bấm "Dán bài viết" thì vào thẳng ô chữ. Mở lại từ liên kết thì trình duyệt không cho tự mở, người dùng bấm nút như thường.
      if (query.cach === 'chu') requestAnimationFrame(() => form.elements.body.focus({ preventScroll: true })); // sau khi khung trang đặt con trỏ xong
      if (query.cach === 'anh' && navigator.userActivation?.isActive) form.querySelector('[data-shots] input[type=file]').click();
      // Giữ chữ đang gõ trong thẻ này: lỡ bấm ra ngoài rồi quay lại không phải gõ lại.
      const KEPT = ['body', 'phone', 'seller', 'source'];
      const kept = readGuestDraft('quick');
      for (const name of KEPT) if (kept?.[name]) form.elements[name].value = kept[name];
      form.addEventListener('input', () => writeGuestDraft('quick', Object.fromEntries(KEPT.map((name) => [name, form.elements[name].value]))));
      const button = form.querySelector('[type=submit]');
      const error = form.querySelector('[role=alert]');
      const images = mountPhotos(form.querySelector('[data-photos]'), [], { max: 3, maxSide: 960, button });
      // Ảnh màn hình giữ cỡ lớn hơn để chữ còn đọc được, và không quá cỡ AI nhận (để khung cắt khớp điểm ảnh).
      const shots = mountPhotos(form.querySelector('[data-shots]'), [], { max: 6, maxSide: SHOT, button });
      let place = null; // giữ lại khi người gửi quay về sửa bài
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        const body = form.elements.body.value.trim();
        error.textContent = body.length < 10 && !(shots.length && !body) ? t('quick.short') : '';
        const seller = cleanSeller(form.elements.seller.value);
        const typed = form.elements.source.value.trim();
        const source = cleanSource(typed);
        if (!error.textContent && typed && !source) error.textContent = t('source.bad');
        if (error.textContent) return;
        if (isDemo) { error.textContent = t('form.preview'); return; }
        const typedPhone = form.elements.phone.value.trim();
        const told = typedPhone || phoneIn(body);
        const checked = await lastCheck({ phone: told, optional: shots.length > 0, found: !typedPhone && Boolean(told), place: hasFeature('viTriNhanh') ? place : undefined, send: t('quick.send') });
        if (!checked || !form.isConnected) return;
        place = checked.place;
        form.elements.phone.value = checked.phone;
        form.dispatchEvent(new Event('input'));
        const phone = checked.phone.replace(/[ .()-]/g, '');
        button.disabled = true;
        try {
          if (account && !getUser()) await quickSignIn();
          await sendQuick({ body, phone, images: [...images], shots: [...shots], seller, source, place });
          writeMine();
          clearGuestDraft('quick');
          // Bot viết xong thì câu hỏi (nếu có) hiện ngay phía trên, không phải đi tìm.
          if (getUser()) (watchMine ?? mountMine(root.querySelector('[data-mine-list]')))();
          // Câu hỏi lại nằm ở "Yêu cầu đang chờ": không chỉ trước thì người gửi không biết mà tìm.
          const invite = account && await canInvite().catch(() => false);
          form.innerHTML = String(html`<p class="notice" role="status">${t('quick.done')}</p>${account && html`<p data-next>${t('quick.next')}</p>${pushInvite(invite)}<a class="btn btn-primary btn-block" href="#/tai-khoan/tin-nhan">${t('quick.openMessages')}</a>`}<a class="btn ${account ? 'btn-quiet' : 'btn-primary'} btn-block" href="#/">${t('nav.home')}</a>`);
        } catch (failed) { error.textContent = failed.message; button.disabled = false; }
      });
    },
  };
}

/** Ô điền ngay trên thẻ cho một lỗi của form; không điền kiểu này được thì null. */
function fillField(key, input) {
  if (key === 'phone') return { key, label: t('form.phone'), type: 'tel' };
  if (key === 'price') return { key, label: getCategory(input.category)?.priceLabel ?? t('quick.price'), type: 'number' };
  const f = getCategory(input.category)?.fields.find((x) => x.key === key);
  return f && f.type !== 'checks' ? f : null;
}
const fillControl = (f) => html`<label class="field"><span>${f.label}</span>${f.type === 'select'
  ? html`<select name="${f.key}"><option value=""></option>${f.options.map((o) => html`<option value="${o}">${o}</option>`)}</select>`
  : html`<input name="${f.key}" type="${f.type === 'number' ? 'text' : f.type}" ${f.type === 'number' ? html`inputmode="numeric"` : ''} maxlength="120" placeholder="${f.placeholder ?? ''}">`}</label>`;
/** Bản đăng sau khi ghép những ô người duyệt vừa điền. */
function filled(input, card) {
  const out = { ...input, attributes: { ...input.attributes } };
  for (const el of card.querySelectorAll('[data-fill] [name]')) {
    const value = el.value.trim();
    if (el.name === 'phone') out.phone = value.replace(/[ .-]/g, '');
    else if (el.name === 'price') out.price = value.replace(/[ .,]/g, '');
    else out.attributes[el.name] = value;
  }
  return out;
}

const SHOT = 2200; // cạnh dài ảnh chụp màn hình: nhỏ hơn thì bot đọc sai dấu trong tên người
const MANY = 10; // máy chủ giữ tối đa 30 tin không có số điện thoại một ngày
const isAdmin = async () => { if (getUser() && getUser().role !== 'admin') await loadProfile(); return getUser()?.role === 'admin'; };
const adminOnly = () => emptyState({ iconName: 'lock', title: t('admin.only'), text: t('admin.onlyText') });

/** Đưa nhiều bài lên một lượt (#/nhap-tin), cho quản trị viên: mỗi ảnh chụp thành một tin chờ riêng. */
export async function manyQuickPage() {
  const title = t('many.title');
  const page = (body, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/duyet-tin' })}${body}`, mount });
  if (!await isAdmin()) return page(adminOnly());
  return page(html`<form class="form card" novalidate data-many>
      <p class="notice">${t('many.intro')}</p>
      <div class="field" data-shots>${photoPicker(t('many.pick'))}<small>${t('many.hint', { n: MANY })}</small></div>
      <label class="consent"><input type="checkbox" name="allowed"><span>${t('many.allowed')}</span></label>
      <em class="error" role="alert"></em>
      <button class="btn btn-primary btn-block" type="submit">${t('many.send')}</button></form>`, (root) => {
    const form = root.querySelector('[data-many]');
    const button = form.querySelector('[type=submit]');
    const error = form.querySelector('[role=alert]');
    const shots = mountPhotos(form.querySelector('[data-shots]'), [], { max: MANY, maxSide: SHOT, button });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      error.textContent = !shots.length ? t('many.none') : !form.elements.allowed.checked ? t('many.needAllowed') : '';
      if (error.textContent) return;
      const total = shots.length;
      const say = () => { button.textContent = t('many.sending', { n: total - shots.length + 1, total }); };
      button.disabled = true;
      say();
      try {
        // Gửi xong ảnh nào thì bỏ ảnh đó khỏi ô: mất mạng giữa chừng, bấm gửi lại cũng không thành hai tin.
        await sendShots([...shots], () => { shots.shift(); shots.redraw(); if (shots.length) say(); });
        toast(t('many.done', { n: total }));
        if (form.isConnected) navigate('#/duyet-tin');
      } catch (failed) {
        const sent = total - shots.length;
        error.textContent = `${sent ? `${t('many.partly', { n: sent, left: shots.length })} ` : ''}${failed.message}`;
        button.disabled = false;
        button.textContent = t('many.send');
      }
    });
  });
}

export async function reviewQuickPage() {
  const title = t('quick.review');
  let invite = false; // mời quản trị viên bật thông báo trên máy này
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/quan-tri' })}${pushInvite(invite, t('quick.pushTitle'))}${content}`, mount });
  if (!await isAdmin()) return page(adminOnly());
  closePush('quick');
  invite = await canInvite().catch(() => false);
  const rows = await listQuick();
  // Tin bot đã viết: dựng sẵn đúng như khi đăng, để xem và bấm đăng ngay tại danh sách.
  const ready = new Map();
  const stats = await lessonStats();
  const posted = rows.some((r) => r.draft) ? await recentListings() : [];
  const twins = new Map(rows.map((r) => [r.id, postedTwin(r, posted)]));
  /** Dựng bản xem trước cho một tin AI đã viết. Chưa có ảnh thì dựng từ chữ: thẻ hiện đủ ngay, chỉ nút đăng phải chờ ảnh. */
  const prepare = async (r) => {
    const ai = r.draft && readQuickDraft(r.draft);
    if (!ai || (ai.verdict !== 'ready' && ai.verdict !== 'ask')) return;
    const loading = !r.shots;
    try {
      const made = await prepareQuick(loading ? { ...r, images: [], shots: [] } : r, loading ? { ...ai, crops: [] } : ai);
      const input = publishInput(made);
      const errors = validateListing(input, { isNew: true });
      const missing = Object.values(errors);
      const unique = !duplicateWarnings(r, rows).length && !twins.get(r.id);
      // Thiếu vài ô gõ hay chọn được thì điền ngay trên thẻ rồi đăng; thiếu thứ khác thì mở form.
      const fields = Object.keys(errors).map((key) => fillField(key, input));
      const fillable = unique && fields.length > 0 && fields.every(Boolean);
      const ok = unique && ai.verdict === 'ready' && !missing.length;
      ready.set(r.id, { made, input, ok, missing, fillable, fields, loading });
    } catch (error) { console.warn(error); }
  };
  await Promise.all(rows.map(prepare));
  const preview = ({ made: { values, images }, missing, fillable, fields, loading }) => {
    const place = values.place?.name;
    return html`<div class="quick-preview" data-preview><div class="quick-lead">${loading ? icon('image-off') : images[0] && html`<img src="${images[0]}" alt="">`}</div>
      <h3>${values.title}</h3>${values.price && html`<p><b>${Number(values.price).toLocaleString('vi-VN')} ${values.currency}</b></p>`}
      <p class="muted small">${[getCategory(values.category)?.name, place, values.phone || t('quick.noPhone')].filter(Boolean).join(' · ')}</p>
      <details><summary>${t('quick.readAll')}</summary><p style="white-space:pre-line">${values.description}</p></details>
      ${missing.length > 0 && html`<p class="small" data-missing><b>${t(fillable ? 'quick.fill' : 'quick.missing')}</b> ${missing.join(' · ')}</p>`}
      ${fillable && html`<div class="form" data-fill>${fields.map(fillControl)}</div>`}</div>`;
  };
  // Lời AI nhắc phải nằm ngay trên nút đăng: đăng một chạm thì không mở form sửa, chỗ khác không có lời này.
  const notesOf = (r) => (r.draft ? readQuickDraft(r.draft).warnings : []);
  const oneTap = (r) => ready.get(r.id)?.ok || ready.get(r.id)?.fillable;
  const flagsOf = (r) => [...duplicateWarnings(r, rows), ...ageWarnings(r)];
  const card = (r) => html`<article class="card admin-card" data-quick="${r.id}">
      <p class="muted small">${timeAgo(r.created_at)} · ${r.phone || (r.draft && readQuickDraft(r.draft).phone) || t('quick.noPhone')}${(r.seller || (r.draft && readQuickDraft(r.draft).seller)) && ` · ${r.seller || readQuickDraft(r.draft).seller}`}</p>
      ${cleanSource(r.source) && html`<p><a href="${cleanSource(r.source)}" target="_blank" rel="noopener noreferrer">${t('source.open')}</a></p>`}${r.body && html`<blockquote>${r.body}</blockquote>`}
      ${r.place && html`<p class="small" data-pinned>${icon('map-pin')} ${t('check.pinned')}: ${[r.place.name, t(`room.where.${r.place.near ? 'near' : 'exact'}`)].filter(Boolean).join(' · ')}</p>`}
      ${!r.draft && hasFeature('vietTin') && html`<p class="notice" data-ai><span>${t('quick.waiting')}</span></p>`}
      ${r.draft && html`<p class="small"><b>${readQuickDraft(r.draft).postedAt ? t('quick.postedAt', { time: readQuickDraft(r.draft).postedAt }) : t('quick.postedUnknown')}</b></p>`}
      ${r.draft && html`<p class="notice"><span><b>${t('quick.drafted')}</b> ${t(`quick.verdict.${readQuickDraft(r.draft).verdict}`)}${!ready.has(r.id) && html`<br>${readQuickDraft(r.draft).values.title}`}</span></p>`}
      ${r.draft && readQuickDraft(r.draft).askMessage && html`<p class="notice"><span><b>${t('quick.askThem')}</b><br>${readQuickDraft(r.draft).askMessage}</span></p>`}
      ${r.draft && readQuickDraft(r.draft).skipped && html`<p class="small" data-skipped>${t('quick.senderSkipped')}</p>`}
      ${ready.has(r.id) && preview(ready.get(r.id))}
      ${ready.has(r.id) && html`<button type="button" class="btn btn-quiet btn-block" data-look>${t('quick.preview')}</button>`}
      ${askButtons(r.draft && readQuickDraft(r.draft).askMessage, r.user_id)}
      ${!r.shots && html`<p class="muted small quick-shots-note" data-loading>${t(r.failed ? 'quick.photosFailed' : 'quick.photosLoading')} ${r.failed && html`<button type="button" class="btn btn-small btn-quiet" data-again="${r.id}">${t('quick.photosAgain')}</button>`}</p>${!r.body && html`<div class="quick-shots"><div class="quick-wait"></div></div>`}`}
      ${r.shots?.length > 0 && html`<p class="muted small quick-shots-note">${t('quick.original')}</p><div class="quick-shots" data-photos>${r.shots.map((src, i) => photoButton(html`<img src="${src}" alt="">`, t('post.photoN', { n: i + 1 })))}</div>`}
      <div class="compose-media">${(r.images ?? []).map((src) => html`<div><img src="${src}" alt=""></div>`)}</div>
      ${flagsOf(r).map((w) => html`<p class="notice notice-warn" data-flag><span>${w}</span></p>`)}
      ${twins.get(r.id) && html`<p class="notice notice-warn" data-twin><span>${t('quick.twin')} <a href="#/tin/${twins.get(r.id).id}">${twins.get(r.id).title}</a></span></p>`}
      ${notesOf(r).length > 0 && html`<div class="notice notice-warn" data-notes><div><b>${t('quick.notes')}</b>${notesOf(r).map((w) => html`<p>• ${w}</p>`)}</div></div>`}
      ${oneTap(r) && html`<button type="button" class="btn btn-primary btn-block" data-publish="${r.id}"${ready.get(r.id).loading ? html` disabled` : ''}>${t('quick.publishNow')}</button>`}
      <div class="btn-row"><a class="btn btn-small ${oneTap(r) ? 'btn-quiet' : 'btn-primary'}" href="#/dang-tin?nhanh=${r.id}">${t(oneTap(r) ? 'quick.edit' : 'admin.approve')}</a>
        <button class="btn btn-small btn-quiet" data-drop="${r.id}">${t('admin.reject')}</button></div></article>`;
  const sure = () => rows.filter((r) => ready.get(r.id)?.ok && !ready.get(r.id).loading);
  // Có mặt ngay từ đầu, chờ ảnh về đủ mới bấm được: hiện ra sau thì đẩy cả danh sách đi, dễ bấm nhầm.
  const manyButton = () => {
    const able = rows.filter((r) => ready.get(r.id)?.ok);
    const busy = able.some((r) => !r.shots && !r.failed);
    const n = busy ? able.length : sure().length;
    return able.length > 1 ? html`<button type="button" class="btn btn-primary btn-block" data-publish-all${busy || !n ? html` disabled` : ''}>${t('quick.publishAll', { n })}</button>` : '';
  };
  /** Đăng một tin chờ, ghi bài học, trả tin cho người gửi. */
  const publish = async (quick, input) => {
    const id = await saveListing(input);
    const other = quick.user_id && quick.user_id !== getUser().id;
    await learn(ready.get(quick.id).made.values, input);
    if (other) toTell.set(id, quick.user_id);
    for (const message of await afterPublish(id, quick, other && !quick.seller && hasFeature('chuyenTin'))) toast(message, 'error');
    return id;
  };
  // Chia theo việc người duyệt phải làm: đăng được, phải hỏi, chờ bot, nên bỏ.
  const groupOf = (r) => { if (!r.draft) return 'waiting'; const { verdict } = readQuickDraft(r.draft); return verdict === 'ready' || verdict === 'ask' ? verdict : 'skip'; };
  const groups = ['ready', 'ask', 'waiting', 'skip'].map((key) => ({ key, list: rows.filter((r) => groupOf(r) === key) })).filter((g) => g.list.length);
  const score = stats?.total > 0 && html`<p class="muted small" data-score>${t('quick.score', { total: stats.total, same: stats.same })}</p>`;
  const many = hasFeature('dangNhanh') && html`<a class="btn btn-quiet btn-block" href="#/nhap-tin">${icon('image-plus')}${t('many.title')}</a><div data-news role="status"></div>`;
  return page([many, ...(rows.length ? [score, ...groups.map(({ key, list }) => html`<section data-group="${key}"><h2 class="quick-group">${t(`quick.group.${key}`)} (${list.length})</h2>
      ${key === 'ready' && html`<div data-many-slot>${manyButton()}</div>`}
      ${key === 'skip' && html`<button type="button" class="btn btn-small btn-quiet" data-drop-all>${t('quick.dropAll', { n: list.length })}</button>`}${list.map(card)}</section>`)]
    : [emptyState({ iconName: 'flag', title: t('quick.none'), text: '' })])],
  (root, signal) => {
  watchDrafts(root.querySelector('[data-news]'), rows);
  // Bỏ một thẻ khỏi danh sách tại chỗ: không phải tải lại ảnh của mọi tin còn lại.
  const takeOut = (id) => {
    rows.splice(rows.findIndex((r) => r.id === id), 1);
    const at = root.querySelector(`[data-drop="${id}"]`)?.closest('article');
    const group = at?.closest('[data-group]');
    at?.remove();
    const left = group?.querySelectorAll('article').length;
    if (!rows.length || !group) return refresh();
    if (!left) group.remove(); else group.querySelector('h2').textContent = `${t(`quick.group.${group.dataset.group}`)} (${left})`;
    const all = group.querySelector('[data-drop-all]');
    if (all) all.textContent = t('quick.dropAll', { n: left });
    offerMany();
    return null;
  };
  const offerMany = () => { const slot = root.querySelector('[data-many-slot]'); if (slot) slot.innerHTML = String(manyButton()); };
  /** Vẽ lại một thẻ tại chỗ. Đang đọc cả tin hay đang điền dở thì giữ nguyên. */
  const redraw = (r) => {
    const at = () => root.querySelector(`[data-quick="${r.id}"]`);
    const old = at();
    if (!old || signal.aborted) return;
    const fill = old.querySelector('[data-fill]');
    const typing = fill?.contains(document.activeElement) ? document.activeElement : null;
    const open = old.querySelector('details')?.open;
    old.outerHTML = String(card(r));
    if (open) at().querySelector('details')?.setAttribute('open', '');
    if (fill) at().querySelector('[data-fill]')?.replaceWith(fill);
    typing?.focus({ preventScroll: true });
  };
  /** Ảnh của một tin về tới thì vẽ lại đúng thẻ đó. Hỏng thì mời tải lại, các tin khác vẫn đi tiếp. */
  const loadPhotos = async (r) => {
    try {
      Object.assign(r, await quickPhotos(r.id));
      if (signal.aborted) return;
      await prepare(r);
    } catch (error) { console.warn(error); r.failed = true; }
    redraw(r);
    offerMany();
  };
  // Tải theo đúng thứ tự trên màn hình, ba tin một lúc.
  const queue = groups.flatMap((g) => g.list);
  const next = async () => { for (let r = queue.shift(); r && !signal.aborted; r = queue.shift()) await loadPhotos(r); };
  for (let i = 0; i < 3; i++) next();
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-fresh]')) { refresh(); return; }
    // Chạm nút, ảnh hay tiêu đề đều mở bản xem trước, kèm những ô vừa điền.
    if (e.target.closest('[data-look], .quick-lead, .quick-preview h3')) {
      const at = e.target.closest('[data-quick]');
      const { made, input } = ready.get(at.dataset.quick);
      openPreview(filled(input, at), made.images, getUser().displayName);
      return;
    }
    const again = e.target.closest('[data-again]');
    if (again) { const r = rows.find((x) => x.id === again.dataset.again); r.failed = false; redraw(r); loadPhotos(r); return; }
    const all = e.target.closest('[data-drop-all]');
    if (all && !all.disabled) {
      const ids = [...all.parentElement.querySelectorAll('[data-drop]')].map((x) => x.dataset.drop);
      if (!confirm(t('quick.dropAllAsk', { n: ids.length }))) return;
      all.disabled = true;
      try { for (const id of ids) await deleteQuick(id); } catch (error) { toast(error.message, 'error'); }
      refresh();
      return;
    }
    const many = e.target.closest('[data-publish-all]');
    if (many && !many.disabled) {
      pickMany(sure().map((r) => ({ id: r.id, title: ready.get(r.id).input.title, price: ready.get(r.id).input.price, currency: ready.get(r.id).input.currency, notes: [...flagsOf(r), ...notesOf(r)] })), async (ids) => {
        many.disabled = true;
        many.textContent = t('form.uploading');
        let done = 0;
        try { for (const id of ids) { await publish(rows.find((r) => r.id === id), ready.get(id).input); done += 1; } } catch (error) { toast(error.message, 'error'); }
        if (done) toast(t('quick.publishedN', { n: done }));
        refresh();
      });
      return;
    }
    const go = e.target.closest('[data-publish]');
    if (go) {
      if (go.disabled) return;
      const quick = rows.find((r) => r.id === go.dataset.publish);
      const input = filled(ready.get(quick.id).input, go.closest('article'));
      const errors = Object.values(validateListing(input, { isNew: true }));
      if (errors.length) { toast(errors.join(' · '), 'error'); return; }
      if (!confirm(t('quick.publishAsk', { title: input.title }))) return;
      go.disabled = true;
      go.textContent = t('form.uploading');
      try {
        const id = await publish(quick, input);
        toast(t('listing.published'));
        // Tin mình tự đưa lên thì ở lại duyệt tiếp; tin của người khác thì sang trang tin, ở đó có nút báo người gửi.
        const other = quick.user_id && quick.user_id !== getUser().id;
        if (!other && rows.length > 1) {
          go.closest('[data-group]').insertAdjacentHTML('beforebegin', String(html`<p class="notice" data-posted><span>${t('listing.published')}: <a class="text-link" href="#/tin/${id}">${input.title}</a></span></p>`));
          await takeOut(quick.id);
          return;
        }
        leftToReview.set(id, rows.length - 1);
        navigate(`#/tin/${id}`);
      } catch (error) { toast(error.message, 'error'); go.disabled = false; go.textContent = t('quick.publishNow'); }
      return;
    }
    const b = e.target.closest('[data-drop]');
    if (!b || b.disabled) return;
    b.disabled = true;
    const sender = rows.find((r) => r.id === b.dataset.drop)?.user_id;
    try {
      await deleteQuick(b.dataset.drop);
      await takeOut(b.dataset.drop);
      // Bỏ tin rồi thì người gửi không biết: mời nhắn, lý do để người duyệt tự viết.
      if (sender && sender !== getUser()?.id) openSheet(t('quick.tellRejected'), html`<button type="button" class="btn btn-primary btn-block" data-action="chat" data-user="${sender}" data-text="${t('quick.rejectedText')}">${icon('message-circle')}${t('quick.tell')}</button>`);
    } catch (error) { toast(error.message, 'error'); b.disabled = false; }
  }, { signal });
  });
}

/** Đăng nhiều tin một lượt: tin nào AI hay web có nhắc thì không chọn sẵn, người duyệt đọc lời nhắc rồi mới tự chọn. */
function pickMany(list, publish) {
  const form = openSheet(t('quick.publishAll', { n: list.length }), html`<form class="quick-pick">
    ${list.some((x) => x.notes.length) && html`<p class="muted small">${t('quick.pickNote')}</p>`}
    ${list.map((x) => html`<label class="consent"><input type="checkbox" value="${x.id}"${x.notes.length ? '' : html` checked`}><span><b>${x.title}</b>${x.price && html`<br>${Number(x.price).toLocaleString('vi-VN')} ${x.currency}`}${x.notes.map((w) => html`<small>• ${w}</small>`)}</span></label>`)}
    <button type="submit" class="btn btn-primary btn-block"></button></form>`).querySelector('form'); // không gắn vào bảng trượt: bảng dùng lại mãi nên sự kiện sẽ chồng lên nhau
  const button = form.querySelector('[type=submit]');
  const chosen = () => [...form.querySelectorAll('input:checked')].map((x) => x.value);
  const count = () => { button.disabled = !chosen().length; button.textContent = t('quick.pickSend', { n: chosen().length }); };
  form.addEventListener('change', count);
  form.addEventListener('submit', (e) => { e.preventDefault(); const ids = chosen(); if (!ids.length) return; closeSheet(); publish(ids); });
  count();
}

/** Đang có tin chờ AI viết thì hỏi lại đều đặn. Trang chưa có gì để xem thì tự mở lại, đang xem dở thì chỉ hiện nút. */
function watchDrafts(box, rows) {
  const fresh = () => rows.filter((r) => !r.draft && Date.now() - Date.parse(r.created_at) < 600000).map((r) => r.id);
  if (!hasFeature('vietTin') || !box || !fresh().length) return;
  const timer = setInterval(async () => {
    if (!box.isConnected || !fresh().length) { clearInterval(timer); return; }
    if (document.hidden) return;
    const still = await unwrittenQuick().catch(() => null); // mất mạng thì lần sau hỏi lại
    if (!still || !box.isConnected) return;
    const n = fresh().filter((id) => !still.includes(id)).length;
    if (!n) return;
    if (rows.every((r) => !r.draft)) { clearInterval(timer); refresh(); return; }
    box.innerHTML = String(html`<button type="button" class="btn btn-primary btn-block" data-fresh>${t('many.fresh', { n })}</button>`);
  }, 6000);
}
