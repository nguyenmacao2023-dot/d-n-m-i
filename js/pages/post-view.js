// Trang một bài viết (#/bai/:id), trang viết và sửa bài.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { goBack, refresh, parseHash, replaceRoute } from '../core/router.js';
import { visit } from '../core/fresh.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openLogin, openGate } from '../ui/auth.js';
import { getPost, listComments, addComment, createPost, updatePost } from '../services/social.js';
import { validatePost, TOPICS, VISIBILITY, LIMITS } from '../services/rules.js';
import { paintAnonAuthor } from '../services/admin.js';
import { isDemo, hasFeature } from '../core/config.js';
import { readDraft, writeDraft, clearDraft, recallDraft, writeGuestDraft, readGuestDraft, clearGuestDraft } from '../core/draft.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { quickCard } from '../ui/post-types.js';
import { topBar, guestState, notFound, notice, emptyState } from '../ui/components.js';
import { postCard, commentThread } from '../ui/social.js';
import { videoField, mountVideoField } from '../ui/video-field.js';
import { hasVideo } from '../services/video.js';
import { toast } from '../ui/overlay.js';
import { withRef } from '../services/links.js';
import { fillLinkCards } from '../ui/link-card.js';
import { openLinkPicker, attachedChip } from '../ui/link-picker.js';

// Khách mở liên kết của bài giới hạn người xem: mời đăng nhập. Câu chữ giống nhau cho bài bị xóa và bài bị giới hạn, để không lộ bài có tồn tại hay không.
const guestGone = () => emptyState({ iconName: 'lock', title: t('post.unavailable'), text: t('post.guestUnavailable'), action: html`<div class="btn-row"><button class="btn btn-primary" data-action="login">${t('login.title')}</button><a class="btn btn-quiet" href="#/kham-pha?tab=mua-ban">${t('listing.others')}</a></div>` });
let replying = null; // đang trả lời ai, giữ trong một lượt xem
export async function postPageView({ id }) {
  const [post, comments] = await Promise.all([getPost(id), listComments(id).catch((error) => { console.warn(error); return null; })]); // bình luận hỏng thì vẫn đọc được bài
  if (!post) return { title: t('post.title'), nav: 'explore', body: html`${topBar({ title: t('post.title'), back: '#/kham-pha' })}${getUser() ? notFound(t('post.unavailable'), t('post.unavailableText')) : guestGone()}` };
  const shown = comments?.reduce((n, c) => n + (c.status === 'published') + c.replies.length, 0) ?? post.commentCount; // đếm đúng số câu đọc được: ẩn một câu gốc thì các câu trả lời của nó cũng không hiện
  const asking = post.topic === 'question';
  const noun = asking ? t('comment.answers') : t('comment.comments');
  return {
    title: t('post.by', { name: post.author.name }), nav: 'explore',
    body: html`${topBar({ title: t('post.title'), back: '#/kham-pha' })}
      <div class="post-page">${postCard(post, { full: true })}
        ${post.isAnon && !isDemo && getUser()?.role === 'admin' && html`<p class="notice" data-anon-who hidden></p>`}
        <section aria-label="${t('comment.comments')}"><h2 class="comments-title">${noun} (${shown})</h2>
          ${!comments ? html`<p class="muted" role="alert">${t('comment.failed')} <button class="text-btn" data-action="retry">${t('action.retry')}</button></p>` : comments.length ? html`<ul class="comments">${comments.map(commentThread)}</ul>` : html`<p class="muted">${asking ? t('question.none') : t('comment.none')}</p>`}</section></div>
      <div class="comment-bar">${getUser() ? html`<form data-comment-form>
          <p class="replying" hidden><span></span><button type="button" class="post-more" data-cancel-reply aria-label="${t('comment.cancelReply')}">${icon('x')}</button></p>
          <div class="attach-row"><button type="button" class="chip" data-attach>${icon('m-plus')}${t('attach.add')}</button><div class="attach-chip" data-attached hidden></div></div>
          <div><textarea name="content" rows="1" maxlength="${LIMITS.comment}" placeholder="${asking ? t('comment.writeAnswer') : t('comment.writePlaceholder')}" aria-label="${t('comment.write')}"></textarea>
          <button class="send" aria-label="${t('comment.send')}">${icon('send')}</button></div>
          ${!isDemo && hasFeature('anDanh') && html`<label class="check anon-box anon-check"><input type="checkbox" name="anonymous" ${anonOn.has(id) ? 'checked' : ''}><span>${t('anon.comment')}</span></label>`}</form>`
        : html`<button class="btn btn-primary btn-block" data-action="gate" data-text="${t('comment.login')}">${t('comment.login')}</button>`}</div>`,
    mount(root) {
      paintAnonAuthor(root.querySelector('[data-anon-who]'), 'post', id, t('anon.who'));
      fillLinkCards(root);
      const form = root.querySelector('[data-comment-form]');
      const { query } = parseHash();
      if (query.viet) replaceRoute(`#/bai/${id}`); // chỉ tự mở bàn phím một lần
      if (!form) return;
      // Khung viết cao thấp tùy lúc (đang trả lời, đã chọn mục gắn): chừa chỗ đúng bằng nó để câu cuối không bị che.
      new ResizeObserver(([entry], self) => {
        const bar = form.closest('.comment-bar');
        if (!bar?.isConnected) { self.disconnect(); document.body.style.removeProperty('--bar'); return; }
        document.body.style.setProperty('--bar', `${Math.round(entry.borderBoxSize[0].blockSize)}px`);
      }).observe(form.closest('.comment-bar'));
      const input = form.elements.content;
      const banner = form.querySelector('.replying');
      let parentId = null;
      const setReply = (parent, name) => { parentId = parent; replying = parent && { post: id, visit: visit(), parent, name }; banner.hidden = !parent; banner.firstElementChild.textContent = parent ? t('comment.replyingTo', { name }) : ''; };
      // Mục đã chọn để gắn. Trang tự vẽ lại giữa chừng thì vẫn còn.
      const paintAttach = () => { const box = document.querySelector('[data-comment-form] [data-attached]'); if (!box) return; box.hidden = kept?.key !== id; box.innerHTML = String(attachedChip(box.hidden ? null : kept)); };
      paintAttach();
      form.querySelector('[data-attach]').addEventListener('click', () => openLinkPicker({ mine: !form.elements.anonymous?.checked, onPick: (picked) => { kept = { key: id, ...picked }; paintAttach(); } }));
      form.querySelector('[data-attached]').addEventListener('click', (e) => { if (e.target.closest('[data-attach-remove]')) { kept = null; paintAttach(); } });
      // Ẩn danh mà gắn đồ của mình thì lộ tên: bỏ mục đó ra.
      form.elements.anonymous?.addEventListener('change', (e) => { if (e.target.checked) { anonOn.add(id); if (kept?.mine) { kept = null; paintAttach(); } } else anonOn.delete(id); });
      const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight + 2, 130)}px`; };
      input.addEventListener('input', grow);
      root.querySelectorAll('[data-reply]').forEach((b) => b.addEventListener('click', () => { setReply(b.dataset.reply, b.dataset.name); input.focus(); }));
      form.querySelector('[data-cancel-reply]').addEventListener('click', () => { setReply(null); input.focus(); });
      if (replying?.post === id && replying.visit === visit()) setReply(replying.parent, replying.name); // trang tự vẽ lại giữa chừng thì vẫn là đang trả lời
      if (query.viet) input.focus({ preventScroll: true });
      let sending = false;
      let clientId = crypto.randomUUID();
      // Lần gửi trước chưa rõ tới nơi hay chưa: { content, anonymous, parentId, at }.
      // Gửi ẩn danh bị mất câu trả lời rồi bỏ tích gửi lại (hoặc ngược lại) thì máy chủ coi là hai câu khác nhau, vì mã
      // chống gửi trùng của bình luận ẩn danh cất ở bảng riêng (anonymous_posts_kin.sql). Gửi theo cách khác thì xem
      // lại danh sách bình luận trước: câu cũ đã tới nơi thì thôi, không gửi nữa.
      let unknown = null;
      const alreadyThere = async ({ content, parentId: to, at }) => (await listComments(id).catch(() => []))
        .flatMap((c) => [c, ...c.replies])
        .some((c) => c.isMine && c.status === 'published' && c.parentId === to && c.content === content && Date.parse(c.createdAt) >= at - 60000);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (sending) return;
        sending = true;
        const sent = input.value;
        const tag = kept?.key === id ? kept : null;
        const content = withRef(sent, tag?.url ?? '');
        const anonymous = Boolean(form.elements.anonymous?.checked);
        try {
          const retryOtherWay = unknown && unknown.anonymous !== anonymous && unknown.content === content && unknown.parentId === parentId;
          if (retryOtherWay && await alreadyThere(unknown)) { // câu trước đã tới nơi dù máy này báo lỗi
            unknown = null;
            clientId = crypto.randomUUID();
            setReply(null);
            if (kept === tag) kept = null;
            if (input.value === sent) { input.value = ''; input.blur(); }
            await refresh();
            toast(t(isDemo ? 'comment.savedDemo' : 'comment.saved'));
            return;
          }
          const c = await addComment({ postId: id, parentId, content, clientId, anonymous });
          unknown = null;
          clientId = crypto.randomUUID();
          setReply(null);
          if (kept === tag) kept = null; // mục gắn thêm trong lúc chờ thì để cho câu sau
          if (input.value === sent) { input.value = ''; input.blur(); } // đang gõ câu tiếp trong lúc chờ thì giữ nguyên
          await refresh();
          document.querySelector(`[data-comment="${c.id}"]`)?.scrollIntoView({ block: 'center' });
          toast(t(isDemo ? 'comment.savedDemo' : 'comment.saved'));
        } catch (error) {
          if (error.code === 'sent-before') { clientId = crypto.randomUUID(); unknown = null; toast(error.message, 'error'); refresh(); }
          else if (error instanceof AuthRequiredError) openGate(t('comment.login'));
          else { unknown = { content, anonymous, parentId, at: Date.now() }; toast(error.message, 'error'); }
        } finally { sending = false; }
      });
    },
  };
}

let kept = null; // { key: mã bài, url, title, mine }

/** Những bài đang chọn bình luận ẩn danh: trang vẽ lại thì lựa chọn vẫn còn, để câu sau không lỡ hiện tên. */
const anonOn = new Set();

const choices = (name, options, value) => html`<div class="checks" role="radiogroup">${Object.entries(options).map(([k, label]) => html`<label class="check"><input type="radio" name="${name}" value="${k}" ${k === value ? 'checked' : ''}><span>${label}</span></label>`)}</div>`;

const posted = new Set(); // mã những bài đã đăng xong trong lần mở trang này
function composePage(post, { draft = null, wasSent = false } = {}) {
  const title = post ? t('post.edit') : t('post.community');
  const userId = getUser()?.id; // trống: khách viết trước, bấm Đăng mới hỏi tài khoản
  return {
    title, nav: 'explore',
    body: html`${topBar({ title, back: '#/kham-pha', closeIcon: true })}
      ${!post && html`${quickCard()}<nav class="feed-tabs two" aria-label="${t('post.kind')}"><a aria-current="true"><span>${t('post.community')}</span></a><a data-replace href="#/dang-tin"><span>${t('listing.kind')}</span></a></nav>`}
      <form class="form card compose" novalidate>
        <label class="field" data-field="content"><span class="sr-only">${t('post.content')}</span><textarea name="content" rows="6" maxlength="${LIMITS.post}" placeholder="${t('post.placeholder')}">${post?.content ?? draft?.content ?? ''}</textarea><small class="counter"></small><em class="error"></em></label>
        ${!userId && html`<p class="notice">${t('post.guestFirst')}</p>`}<div data-media ${post?.isAnon ? 'hidden' : ''}>${photoPicker()}${userId && hasVideo() && videoField()}</div>
        ${!post && !isDemo && hasFeature('anDanh') && html`<div class="field"><label class="check anon-box"><input type="checkbox" name="anonymous" value="1" ${draft?.anonymous ? 'checked' : ''}><span>${t('anon.post')}</span></label><small>${t('anon.hint')}</small></div>`}
        ${post?.isAnon && html`<p class="notice">${t('anon.editing')}</p>`}
        <fieldset class="group"><legend>${t('post.kind')}</legend>${choices('topic', TOPICS, post?.topic ?? draft?.topic ?? 'share')}</fieldset>
        <fieldset class="group" data-who ${post?.isAnon ? 'hidden' : ''}><legend>${t('post.whoSees')}</legend>${choices('visibility', VISIBILITY, post?.visibility ?? draft?.visibility ?? 'public')}</fieldset>
        ${isDemo && notice(t('post.demo'))}
        <button class="btn btn-primary btn-block" type="submit">${post ? t('post.saveChanges') : t('post.publish')}</button></form>`,
    mount(root) {
      const form = root.querySelector('form.compose');
      const input = form.elements.content;
      const button = form.querySelector('[type=submit]');
      const count = () => { form.querySelector('.counter').textContent = `${input.value.length}/${LIMITS.post}`; };
      const setError = (text = '') => { form.querySelector('.error').textContent = text; setInvalid(input, Boolean(text)); };
      input.addEventListener('input', () => { count(); setError(); });
      const media = mountPhotos(form, post?.media ?? draft?.images ?? [], { max: LIMITS.images, button, onAdd: () => setError() });
      const video = mountVideoField(form, button, post && { post: post.id });
      // Ẩn danh thì chỉ có chữ và ai cũng xem được.
      const secret = () => Boolean(form.elements.anonymous?.checked);
      const paintAnon = () => { if (post) return; form.querySelector('[data-media]').hidden = secret(); form.querySelector('[data-who]').hidden = secret(); };
      form.elements.anonymous?.addEventListener('change', paintAnon);
      paintAnon();
      let draftId = draft?.draftId ?? crypto.randomUUID(); // nháp giữ luôn mã: gửi lại sau khi tải lại trang không sinh bài thứ hai
      let isSent = draft?.isSent ?? false; // đã bấm gửi mà chưa rõ tới nơi hay chưa
      if (wasSent) { clearDraft('post'); toast(t('draft.wasSent')); }
      let saved = false;
      const keepDraft = () => { if (!post && !saved && form.isConnected) { const { content, topic, visibility } = Object.fromEntries(new FormData(form)); if (!userId) writeGuestDraft('post', { content, topic, visibility, draftId, anonymous: secret() }); else if (content || readDraft('post', userId)) writeDraft('post', userId, { anonymous: secret(), content, topic, visibility, draftId, isSent }); } };
      form.addEventListener('input', keepDraft);
      const send = () => { if (form.isConnected) form.requestSubmit(); };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        if (posted.has(draftId)) draftId = crypto.randomUUID(); // bài mang mã này đã đăng xong: đây là bài mới, không ghi đè bài đó
        const { content, topic, visibility } = Object.fromEntries(new FormData(form));
        const anonymous = secret();
        const value = { content, topic, visibility: anonymous ? 'public' : visibility, media: anonymous ? [] : [...media], draftId, anonymous };
        const errors = validatePost(value);
        if (Object.keys(errors).length) { setError(Object.values(errors)[0]); input.focus(); return; }
        if (!getUser() && !post) { writeGuestDraft('post', { content, topic, visibility, draftId, anonymous, images: [...media] }); openGate(t('post.gate'), send, '#/viet-bai'); return; }
        button.disabled = true;
        isSent = true;
        keepDraft();
        try {
          await video?.upload();
          if (post) { await updatePost(post.id, value); await video?.save({ post: post.id }); toast(t(isDemo ? 'post.changesSavedDemo' : 'post.changesSaved')); if (form.isConnected) goBack(`#/bai/${post.id}`); }
          else { const created = await createPost(value); await video?.save({ post: created.id }); saved = true; posted.add(created.id); clearDraft('post'); clearGuestDraft('post'); toast(t(isDemo ? 'post.savedDemo' : 'post.saved')); if (form.isConnected) { scrollTo({ top: 0, behavior: 'instant' }); replaceRoute(`#/bai/${created.id}`); refresh(); } } // đã sang trang khác thì chỉ báo, không kéo về
        } catch (error) { if (error instanceof AuthRequiredError && form.isConnected) openLogin(); else toast(error.message, 'error'); button.disabled = false; }
      });
      count();
    },
  };
}

export async function writePage() {
  const guest = readGuestDraft('post');
  if (!getUser()) return composePage(null, { draft: guest });
  if (guest?.content) { clearGuestDraft('post'); const { images, ...text } = guest; writeDraft('post', getUser().id, text); return composePage(null, { draft: guest }); }
  return composePage(null, await recallDraft('post', getUser().id, getPost, (sent, draft) => sent.content === draft.content.trim()));
}
export async function editPage({ id }) {
  if (!getUser()) return { title: t('post.edit'), nav: 'explore', body: html`${topBar({ title: t('post.edit'), back: '#/kham-pha' })}${guestState(t('post.guestEdit'))}` };
  const post = await getPost(id);
  if (!post?.isMine || post.type !== 'community') return { title: t('post.edit'), nav: 'explore', body: html`${topBar({ title: t('post.edit'), back: '#/kham-pha' })}${notFound(t('post.cannotEdit'), t('post.cannotEditText'))}` };
  if (post.status === 'hidden') return { title: t('post.edit'), nav: 'explore', body: html`${topBar({ title: t('post.edit'), back: `#/bai/${id}` })}${notFound(t('post.cannotEdit'), t('post.state.hidden'))}` }; // database không nhận bản sửa của bài đang bị ẩn
  if (post.photosMissing) throw new Error(t('error.network')); // chưa tải được ảnh cũ thì không mở form, để lưu lại không làm mất ảnh
  return composePage(post);
}
