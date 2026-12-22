// Trang một bài viết (#/bai/:id), trang viết và sửa bài.
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { goBack, refresh, parseHash, replaceRoute } from '../core/router.js';
import { getUser } from '../services/session.js';
import { getPost, listComments, addComment, createPost, updatePost, validatePost, TOPICS, VISIBILITY, LIMITS } from '../services/social.js';
import { topBar, guestState, notFound, notice } from '../ui/components.js';
import { postCard, commentThread } from '../ui/social.js';
import { shrinkImage } from '../ui/image.js';
import { toast } from '../ui/overlay.js';

export async function postPageView({ id }) {
  const post = await getPost(id);
  if (!post) return { title: 'Bài viết', nav: 'explore', body: html`${topBar({ title: 'Bài viết', back: '#/kham-pha' })}${notFound('Không xem được bài này', 'Bài có thể đã bị xóa, bị ẩn hoặc chỉ dành cho người theo dõi.')}` };
  const comments = await listComments(id);
  const asking = post.topic === 'question';
  const noun = asking ? 'Câu trả lời' : 'Bình luận';
  return {
    title: `Bài của ${post.author.name}`, nav: 'explore',
    body: html`${topBar({ title: 'Bài viết', back: '#/kham-pha' })}
      <div class="post-page">${postCard(post, { full: true })}
        <section aria-label="Bình luận"><h2 class="comments-title">${noun} (${post.commentCount})</h2>
          ${comments.length ? html`<ul class="comments">${comments.map(commentThread)}</ul>` : html`<p class="muted">${asking ? 'Chưa ai trả lời. Bạn biết thì chỉ giúp nhé.' : 'Chưa có bình luận. Hãy là người đầu tiên.'}</p>`}</section></div>
      <div class="comment-bar">${getUser() ? html`<form data-comment-form>
          <p class="replying" hidden><span></span><button type="button" class="post-more" data-cancel-reply aria-label="Hủy trả lời">${icon('x')}</button></p>
          <div><textarea name="content" rows="1" maxlength="${LIMITS.comment}" placeholder="${asking ? 'Viết câu trả lời...' : 'Viết bình luận...'}" aria-label="Viết bình luận"></textarea>
          <button class="send" aria-label="Gửi bình luận">${icon('send')}</button></div></form>`
        : html`<button class="btn btn-primary btn-block" data-action="login">Đăng nhập để bình luận</button>`}</div>`,
    mount(root) {
      const form = root.querySelector('[data-comment-form]');
      const { query } = parseHash();
      if (query.viet) replaceRoute(`#/bai/${id}`); // chỉ tự mở bàn phím một lần
      if (!form) return;
      const input = form.elements.content;
      const banner = form.querySelector('.replying');
      let parentId = null;
      const setReply = (parent, name) => { parentId = parent; banner.hidden = !parent; banner.firstElementChild.textContent = parent ? `Đang trả lời ${name}` : ''; };
      const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight + 2, 130)}px`; };
      input.addEventListener('input', grow);
      root.querySelectorAll('[data-reply]').forEach((b) => b.addEventListener('click', () => { setReply(b.dataset.reply, b.dataset.name); input.focus(); }));
      form.querySelector('[data-cancel-reply]').addEventListener('click', () => { setReply(null); input.focus(); });
      if (query.viet) input.focus({ preventScroll: true });
      let sending = false;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (sending) return;
        sending = true;
        try {
          const c = await addComment({ postId: id, parentId, content: input.value });
          input.blur();
          await refresh();
          document.querySelector(`[data-comment="${c.id}"]`)?.scrollIntoView({ block: 'center' });
          toast('Đã lưu bình luận trên máy này');
        } catch (error) { toast(error.message, 'error'); } finally { sending = false; }
      });
    },
  };
}

const choices = (name, options, value) => html`<div class="checks" role="radiogroup">${Object.entries(options).map(([k, label]) => html`<label class="check"><input type="radio" name="${name}" value="${k}" ${k === value ? 'checked' : ''}><span>${label}</span></label>`)}</div>`;

function composePage(post) {
  const title = post ? 'Sửa bài viết' : 'Bài cộng đồng';
  const media = [...(post?.media ?? [])];
  return {
    title, nav: 'explore',
    body: html`${topBar({ title, back: '#/kham-pha', closeIcon: true })}
      ${!post && html`<nav class="feed-tabs two" aria-label="Loại bài"><a aria-current="true"><span>Bài cộng đồng</span></a><a data-replace href="#/dang-tin"><span>Tin rao vặt</span></a></nav>`}
      <form class="form card compose" novalidate>
        <label class="field" data-field="content"><span class="sr-only">Nội dung</span><textarea name="content" rows="6" maxlength="${LIMITS.post}" placeholder="Bạn muốn chia sẻ gì với cộng đồng?">${post?.content ?? ''}</textarea><small class="counter"></small><em class="error"></em></label>
        <div class="compose-media" data-previews></div>
        <label class="btn btn-quiet pick">${icon('image-plus')}Thêm ảnh<input type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
        <fieldset class="group"><legend>Loại bài</legend>${choices('topic', TOPICS, post?.topic ?? 'share')}</fieldset>
        <fieldset class="group"><legend>Ai xem được</legend>${choices('visibility', VISIBILITY, post?.visibility ?? 'public')}</fieldset>
        ${notice('Bản demo: bài chỉ lưu trên máy này, người khác chưa thấy.')}
        <button class="btn btn-primary btn-block" type="submit">${post ? 'Lưu thay đổi' : 'Đăng bài'}</button></form>`,
    mount(root) {
      const form = root.querySelector('form.compose');
      const input = form.elements.content;
      const box = form.querySelector('[data-previews]');
      const picker = form.querySelector('.pick input');
      const button = form.querySelector('[type=submit]');
      const count = () => { form.querySelector('.counter').textContent = `${input.value.length}/${LIMITS.post}`; };
      const draw = () => {
        box.innerHTML = String(html`${media.map((src, i) => html`<div><img src="${src}" alt="Ảnh ${i + 1}"><button type="button" class="icon-btn" data-remove="${i}" aria-label="Bỏ ảnh ${i + 1}">${icon('x')}</button></div>`)}`);
        form.querySelector('.pick').hidden = media.length >= LIMITS.images;
      };
      const setError = (text = '') => { form.querySelector('.error').textContent = text; input.toggleAttribute('aria-invalid', Boolean(text)); };
      input.addEventListener('input', () => { count(); setError(); });
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { media.splice(Number(b.dataset.remove), 1); draw(); } });
      picker.addEventListener('change', async () => {
        const files = [...picker.files];
        picker.value = '';
        button.disabled = true;
        for (const file of files) {
          if (media.length >= LIMITS.images) { toast(`Mỗi bài tối đa ${LIMITS.images} ảnh`, 'error'); break; }
          try { media.push(await shrinkImage(file)); setError(); } catch (error) { toast(`${file.name}: ${error.message}`, 'error'); }
        }
        button.disabled = false;
        draw();
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        const { content, topic, visibility } = Object.fromEntries(new FormData(form));
        const value = { content, topic, visibility, media: [...media] };
        const errors = validatePost(value);
        if (Object.keys(errors).length) { setError(Object.values(errors)[0]); input.focus(); return; }
        button.disabled = true;
        try {
          if (post) { await updatePost(post.id, value); toast('Đã lưu thay đổi trên máy này'); goBack(`#/bai/${post.id}`); }
          else { const created = await createPost(value); toast('Đã lưu bài trên máy này'); replaceRoute(`#/bai/${created.id}`); refresh(); }
        } catch (error) { toast(error.message, 'error'); button.disabled = false; }
      });
      count();
      draw();
    },
  };
}

export async function writePage() {
  if (!getUser()) return { title: 'Bài cộng đồng', nav: 'explore', body: html`${topBar({ title: 'Bài cộng đồng', back: '#/kham-pha', closeIcon: true })}${guestState('Đăng nhập để chia sẻ với cộng đồng.')}` };
  return composePage(null);
}
export async function editPage({ id }) {
  const post = await getPost(id);
  if (!post?.isMine || post.type !== 'community') return { title: 'Sửa bài viết', nav: 'explore', body: html`${topBar({ title: 'Sửa bài viết', back: '#/kham-pha' })}${notFound('Không sửa được bài này', 'Bạn chỉ sửa được bài của chính mình.')}` };
  return composePage(post);
}
