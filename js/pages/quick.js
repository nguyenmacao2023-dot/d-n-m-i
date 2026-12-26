// Đăng nhanh (#/dang-nhanh) cho người gửi, và danh sách chờ duyệt (#/duyet-tin) cho quản trị viên.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { refresh, navigate } from '../core/router.js';
import { getUser, loadProfile, quickSignIn } from '../services/session.js';
import { cleanSeller, cleanSource, validateListing } from '../services/rules.js';
import { saveListing } from '../services/marketplace.js';
import { getCategory } from '../data/categories.js';
import { prepareQuick, publishInput, afterPublish, learn, lessonStats } from '../services/quick-publish.js';
import { toTell, leftToReview } from '../ui/post-types.js';
import { sendQuick, writeMine, sendShots, unwrittenQuick, listQuick, readQuickDraft, deleteQuick } from '../services/quick.js';
import { duplicateWarnings, ageWarnings } from '../services/quick-rules.js';
import { readGuestDraft, writeGuestDraft, clearGuestDraft } from '../core/draft.js';
import { canInvite, closePush } from '../services/push.js';
import { toast, openSheet } from '../ui/overlay.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { icon } from '../ui/icons.js';
import { photoButton } from '../ui/viewer.js';
import { topBar, notice, emptyState, pushInvite } from '../ui/components.js';

/** Hỏi lại người gửi: nhắn trong web (câu soạn sẵn nằm trong ô nhập, người duyệt tự bấm gửi), hoặc chép để dán nơi khác. */
export function askButtons(message, userId) {
  const chat = userId && userId !== getUser()?.id;
  if (!chat && !message) return '';
  return html`<div class="btn-row ask-row">${chat && html`<button type="button" class="btn btn-small btn-quiet" data-action="chat" data-user="${userId}" data-text="${message ?? ''}">${icon('message-circle')}${t('quick.askChat')}</button>`}
    ${message && html`<button type="button" class="btn btn-small btn-quiet" data-action="copy" data-text="${message}">${icon('copy')}${t('quick.askCopy')}</button>`}</div>`;
}

export async function quickPage(_, query) {
  const title = t('quick.title');
  const account = hasFeature('nhanhTaiKhoan');
  const guest = !isDemo && account && !getUser();
  return {
    title, nav: 'post',
    body: html`${topBar({ title, back: '#/' })}<form class="form card" novalidate data-quick>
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
      const shots = mountPhotos(form.querySelector('[data-shots]'), [], { max: 6, maxSide: 1560, button });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        const body = form.elements.body.value.trim();
        const phone = form.elements.phone.value.replace(/[ .-]/g, '');
        error.textContent = body.length < 10 && !(shots.length && !body) ? t('quick.short') : !(!phone && shots.length) && !/^\+?\d{8,19}$/.test(phone) ? t('quick.badPhone') : '';
        const seller = cleanSeller(form.elements.seller.value);
        const typed = form.elements.source.value.trim();
        const source = cleanSource(typed);
        if (!error.textContent && typed && !source) error.textContent = t('source.bad');
        if (error.textContent) return;
        if (isDemo) { error.textContent = t('form.preview'); return; }
        button.disabled = true;
        try {
          if (account && !getUser()) await quickSignIn();
          await sendQuick({ body, phone, images: [...images], shots: [...shots], seller, source });
          writeMine();
          clearGuestDraft('quick');
          // Câu hỏi lại nằm ở "Yêu cầu đang chờ": không chỉ trước thì người gửi không biết mà tìm.
          const invite = account && await canInvite().catch(() => false);
          form.innerHTML = String(html`<p class="notice" role="status">${t('quick.done')}</p>${account && html`<p data-next>${t('quick.next')}</p>${pushInvite(invite)}<a class="btn btn-primary btn-block" href="#/tai-khoan/tin-nhan">${t('quick.openMessages')}</a>`}<a class="btn ${account ? 'btn-quiet' : 'btn-primary'} btn-block" href="#/">${t('nav.home')}</a>`);
        } catch (failed) { error.textContent = failed.message; button.disabled = false; }
      });
    },
  };
}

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
    const shots = mountPhotos(form.querySelector('[data-shots]'), [], { max: MANY, maxSide: 1560, button });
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
  await Promise.all(rows.filter((r) => r.draft).map(async (r) => {
    const ai = readQuickDraft(r.draft);
    if (ai.verdict !== 'ready' && ai.verdict !== 'ask') return;
    try {
      const made = await prepareQuick(r, ai);
      const input = publishInput(made);
      // Đăng một chạm chỉ cho tin bot xét đăng được, đủ mọi ô và không trùng tin nào.
      const missing = Object.values(validateListing(input, { isNew: true }));
      const ok = ai.verdict === 'ready' && !missing.length && !duplicateWarnings(r, rows).length;
      ready.set(r.id, { made, input, ok, missing });
    } catch (error) { console.warn(error); }
  }));
  const preview = ({ made: { values, images }, missing }) => {
    const place = values.place?.name;
    return html`<div class="quick-preview" data-preview>${images[0] && html`<img src="${images[0]}" alt="" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px">`}
      <h3>${values.title}</h3>${values.price && html`<p><b>${Number(values.price).toLocaleString('vi-VN')} ${values.currency}</b></p>`}
      <p class="muted small">${[getCategory(values.category)?.name, place, values.phone || t('quick.noPhone')].filter(Boolean).join(' · ')}</p>
      <details><summary>${t('quick.readAll')}</summary><p style="white-space:pre-line">${values.description}</p></details>
      ${missing.length > 0 && html`<p class="small" data-missing><b>${t('quick.missing')}</b> ${missing.join(' · ')}</p>`}</div>`;
  };
  // Lời AI nhắc phải nằm ngay trên nút đăng: đăng một chạm thì không mở form sửa, chỗ khác không có lời này.
  const notesOf = (r) => (r.draft ? readQuickDraft(r.draft).warnings : []);
  const card = (r) => html`<article class="card admin-card">
      <p class="muted small">${timeAgo(r.created_at)} · ${r.phone || (r.draft && readQuickDraft(r.draft).phone) || t('quick.noPhone')}${(r.seller || (r.draft && readQuickDraft(r.draft).seller)) && ` · ${r.seller || readQuickDraft(r.draft).seller}`}</p>
      ${cleanSource(r.source) && html`<p><a href="${cleanSource(r.source)}" target="_blank" rel="noopener noreferrer">${t('source.open')}</a></p>`}${r.body && html`<blockquote>${r.body}</blockquote>`}
      ${!r.draft && hasFeature('vietTin') && html`<p class="notice" data-ai><span>${t('quick.waiting')}</span></p>`}
      ${r.draft && html`<p class="small"><b>${readQuickDraft(r.draft).postedAt ? t('quick.postedAt', { time: readQuickDraft(r.draft).postedAt }) : t('quick.postedUnknown')}</b></p>`}
      ${r.draft && html`<p class="notice"><span><b>${t('quick.drafted')}</b> ${t(`quick.verdict.${readQuickDraft(r.draft).verdict}`)}${!ready.has(r.id) && html`<br>${readQuickDraft(r.draft).values.title}`}</span></p>`}
      ${r.draft && readQuickDraft(r.draft).askMessage && html`<p class="notice"><span><b>${t('quick.askThem')}</b><br>${readQuickDraft(r.draft).askMessage}</span></p>`}
      ${ready.has(r.id) && preview(ready.get(r.id))}
      ${askButtons(r.draft && readQuickDraft(r.draft).askMessage, r.user_id)}
      ${r.shots?.length > 0 && html`<p class="muted small quick-shots-note">${t('quick.original')}</p><div class="quick-shots" data-photos>${r.shots.map((src, i) => photoButton(html`<img src="${src}" alt="">`, t('post.photoN', { n: i + 1 })))}</div>`}
      <div class="compose-media">${r.images.map((src) => html`<div><img src="${src}" alt=""></div>`)}</div>
      ${[...duplicateWarnings(r, rows), ...ageWarnings(r)].map((w) => html`<p class="notice notice-warn" data-flag><span>${w}</span></p>`)}
      ${notesOf(r).length > 0 && html`<div class="notice notice-warn" data-notes><div><b>${t('quick.notes')}</b>${notesOf(r).map((w) => html`<p>• ${w}</p>`)}</div></div>`}
      ${ready.get(r.id)?.ok && html`<button type="button" class="btn btn-primary btn-block" data-publish="${r.id}">${t('quick.publishNow')}</button>`}
      <div class="btn-row"><a class="btn btn-small ${ready.get(r.id)?.ok ? 'btn-quiet' : 'btn-primary'}" href="#/dang-tin?nhanh=${r.id}">${t(ready.get(r.id)?.ok ? 'quick.edit' : 'admin.approve')}</a>
        <button class="btn btn-small btn-quiet" data-drop="${r.id}">${t('admin.reject')}</button></div></article>`;
  // Chia theo việc người duyệt phải làm: đăng được, phải hỏi, chờ bot, nên bỏ.
  const groupOf = (r) => { if (!r.draft) return 'waiting'; const { verdict } = readQuickDraft(r.draft); return verdict === 'ready' || verdict === 'ask' ? verdict : 'skip'; };
  const groups = ['ready', 'ask', 'waiting', 'skip'].map((key) => ({ key, list: rows.filter((r) => groupOf(r) === key) })).filter((g) => g.list.length);
  const score = stats?.total > 0 && html`<p class="muted small" data-score>${t('quick.score', { total: stats.total, same: stats.same })}</p>`;
  const many = hasFeature('dangNhanh') && html`<a class="btn btn-quiet btn-block" href="#/nhap-tin">${icon('image-plus')}${t('many.title')}</a><div data-news role="status"></div>`;
  return page([many, ...(rows.length ? [score, ...groups.map(({ key, list }) => html`<section data-group="${key}"><h2 class="quick-group">${t(`quick.group.${key}`)} (${list.length})</h2>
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
    return null;
  };
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-fresh]')) { refresh(); return; }
    const all = e.target.closest('[data-drop-all]');
    if (all && !all.disabled) {
      const ids = [...all.parentElement.querySelectorAll('[data-drop]')].map((x) => x.dataset.drop);
      if (!confirm(t('quick.dropAllAsk', { n: ids.length }))) return;
      all.disabled = true;
      try { for (const id of ids) await deleteQuick(id); } catch (error) { toast(error.message, 'error'); }
      refresh();
      return;
    }
    const go = e.target.closest('[data-publish]');
    if (go) {
      if (go.disabled) return;
      const quick = rows.find((r) => r.id === go.dataset.publish);
      const { input } = ready.get(quick.id);
      if (!confirm(t('quick.publishAsk', { title: input.title }))) return;
      go.disabled = true;
      go.textContent = t('form.uploading');
      try {
        const id = await saveListing(input);
        const other = quick.user_id && quick.user_id !== getUser().id;
        await learn(ready.get(quick.id).made.values, ready.get(quick.id).made.values);
        if (other) toTell.set(id, quick.user_id);
        for (const message of await afterPublish(id, quick, other && !quick.seller && hasFeature('chuyenTin'))) toast(message, 'error');
        toast(t('listing.published'));
        // Tin mình tự đưa lên thì ở lại duyệt tiếp; tin của người khác thì sang trang tin, ở đó có nút báo người gửi.
        if (!other && rows.length > 1) { await takeOut(quick.id); return; }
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
