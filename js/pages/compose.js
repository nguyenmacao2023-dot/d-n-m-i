// Đăng tin cùng Sen (#/dang-tin, #/dang-nhanh): gõ vài chữ hay gửi ảnh chụp bài, Sen viết thành tin,
// người đăng xem trước, sửa rồi mới gửi vào hàng chờ duyệt. Sen không đọc được ảnh chụp thì gửi thẳng ảnh, quản trị viên xem sau.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { AREAS, CURRENCIES, isDemo, hasFeature } from '../core/config.js';
import { CATEGORIES, getCategory } from '../data/categories.js';
import { getUser, quickSignIn } from '../services/session.js';
import { cleanSeller, cleanSource } from '../services/rules.js';
import { findZone, zoneOf, zoneName } from '../services/vn-map.js';
import { sendQuick, writeMine, helpWrite, phoneIn, findCrops, cropShots, dropTwins } from '../services/quick.js';
import { approvedBody, guessTyped, missingTips } from '../services/quick-rules.js';
import { openPreview, tipsBox } from './listing.js';
import { readGuestDraft, writeGuestDraft, clearGuestDraft } from '../core/draft.js';
import { canInvite } from '../services/push.js';
import { lastCheck } from '../ui/last-check.js';
import { Recognition, dictate } from '../ui/hear.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { smallPhoto } from '../ui/viet-ho.js';
import { needRow } from '../ui/post-types.js';
import { icon } from '../ui/icons.js';
import { topBar, notice, pushInvite } from '../ui/components.js';
import { mountMine } from './quick.js';

const SHOT = 2200; // cạnh dài ảnh chụp màn hình: nhỏ hơn thì bot đọc sai dấu trong tên người
const KINDS = [['tim-tro', 'rooms'], ['viec-lam', 'jobs'], ['thanh-ly', 'sale'], ['gui-do', 'send'], ['', 'other']];
const KEPT = ['body', 'phone', 'seller', 'source'];
const digits = (v) => v.replace(/[ .,]/g, '');
const bare = (phone) => phone.replace(/[ .()-]/g, '');
const EYES = 3; // máy chủ nhận tối đa ba ảnh mỗi lần
const EXAMPLES = { 'tim-tro': 'rooms', 'viec-lam': 'jobs', 'thanh-ly': 'sale', 'gui-do': 'send' };

/** Ảnh chụp gửi Sen đọc: đủ rõ chữ mà vẫn dưới mức máy chủ nhận. */
async function forEyes(src) {
  for (const side of [1600, 1200, 900]) {
    const out = await smallPhoto(src, side);
    if (out.length < 880000) return out;
  }
  return smallPhoto(src, 720);
}
/** Cắt ảnh đồ, phòng ra khỏi ảnh chụp bài. Không cắt được thì thôi, người đăng tự thêm ảnh. */
async function cutPhotos(shots) {
  try {
    const { images } = await dropTwins(await cropShots(shots, await findCrops(shots)));
    return await Promise.all(images.slice(0, EYES).map((src) => smallPhoto(src, 960)));
  } catch (error) { console.warn(error); return []; }
}
/** Một bài viết sơ sài và một bài viết chi tiết, để thấy bài nào lên kệ trông đẹp hơn. */
const examples = (kind) => {
  const key = `compose.ex.${EXAMPLES[kind] ?? 'other'}`;
  return html`<div class="advice-ex is-poor" data-example><small>${t('compose.poor')}</small><b>${t(`${key}.poor`)}</b><span>${t('compose.exPoorDesc')}</span></div>
    <div class="advice-ex" data-example><small>${t('compose.rich')}</small><b>${t(`${key}.rich`)}</b><span>${t(`${key}.detail`)}</span></div>`;
};

const pick = (key, label, hint) => photoPicker(html`<span><b>${t(label)}</b><small>${t(hint)}</small></span>`);

export async function composePage(_, query) {
  const title = t('nav.post');
  const account = hasFeature('nhanhTaiKhoan');
  const guest = !isDemo && account && !getUser();
  return {
    title, nav: 'post',
    body: html`${topBar({ title, back: '#/' })}<div class="compose-sent" data-sent role="status"></div><div data-mine-list></div><form class="compose" novalidate data-quick data-compose>
      <div class="sen-say"><img src="assets/brand/sen-chao.svg" alt="" width="56" height="56"><p data-say role="status" ${!isDemo && hasFeature('vietTin') ? html`data-ai` : ''}></p></div>
      <section data-step="write">
        <div class="chips compose-kinds" role="group" aria-label="${t('category.label')}">${KINDS.map(([slug, key]) => html`<button type="button" class="chip" data-kind="${slug}" aria-pressed="false">${t(`compose.kind.${key}`)}</button>`)}</div>
        <div class="compose-box">
          <textarea name="body" rows="3" maxlength="3000" aria-label="${t('compose.textLabel')}" placeholder="${t('compose.example')}"></textarea>
          ${Recognition && html`<div class="compose-tool"><button type="button" class="pick compose-mic" data-mic aria-pressed="false">${icon('mic')}<span><b data-mic-label>${t('sen.press')}</b><small data-mic-hint>${t('compose.micHint')}</small></span></button><p class="muted small compose-mic-note" data-mic-note role="status" hidden>${t('compose.micNote')}</p></div>`}
          <div class="compose-tool" data-photos>${pick('photos', 'compose.photos', 'compose.photosHint')}</div>
          <div class="compose-tool" data-shots>${pick('shots', 'compose.shots', 'compose.shotsHint')}</div>
        </div>
        <p class="notice" data-shot-note hidden>${icon('info')}<span>${t('compose.shotsNote')}</span></p>
        <details class="compose-advice" data-advice><summary>${icon('info')}${t('compose.advice')}</summary>
          <div data-examples></div><p class="muted small">${t('compose.adviceText')}</p>
          <button type="button" class="btn btn-quiet btn-block" data-write-self>${icon('pencil')}${t('compose.writeSelf')}</button></details>
      </section>
      <section data-step="reading" hidden><div class="compose-reading"><img data-reading-shot alt="">
        <ul><li data-cut-step>${icon('check')}${t('compose.stepCut')}</li><li>${icon('sparkles')}${t('compose.stepWrite')}</li></ul></div></section>
      <section data-step="review" data-review hidden>
        <div class="compose-card">
          <label class="compose-field is-title"><span>${t('compose.title')}</span><textarea name="title" rows="1" maxlength="120"></textarea></label>
          <label class="compose-field"><span data-price-label></span><input name="price" inputmode="numeric" maxlength="16" placeholder="${t('compose.priceNone')}"></label>
          <div data-phone-slot></div>
        </div>
        <div class="compose-cover" data-cover></div>
        <p class="muted small compose-cut" data-cut-note hidden>${t('compose.cutNote')}</p>
        <div class="compose-said"><b>${t('compose.desc')}</b><p data-said></p></div>
        <div data-warnings></div>
        <details class="compose-more compose-rest" data-rest><summary>${icon('pencil')}${t('compose.rest')}${icon('chevron-down')}</summary><div>
          <label class="compose-field"><span>${t('compose.desc')}</span><textarea name="description" rows="5" maxlength="2600"></textarea></label>
          <div class="compose-cover" data-cover-more></div>
          <label class="compose-field"><span>${t('category.label')}</span><select name="category"><option value="">${t('compose.anyCat')}</option>${CATEGORIES.map((c) => html`<option value="${c.slug}">${c.name}</option>`)}</select></label>
          <div class="compose-row"><label class="compose-field"><span>${t('field.area')}</span><select name="area"><option value=""></option>${AREAS.map((a) => html`<option value="${a.id}">${a.name}</option>`)}</select></label>
            <label class="compose-field is-small"><span>${t('field.currency')}</span><select name="currency">${CURRENCIES.map((c) => html`<option>${c}</option>`)}</select></label></div>
          <div class="compose-facts" data-facts></div>
          <div data-tips-slot></div>
          ${hasFeature('viTriNhanh') && html`<div class="place-set" data-place-set role="status"></div><button type="button" class="btn btn-quiet btn-block" data-place>${icon('map-pin')}${t('check.placeOnly')}</button>`}
          <div data-link-slot></div>
          <div class="chips compose-again" role="group" aria-label="${t('help.again')}" data-again></div>
          <button type="button" class="btn btn-quiet btn-block" data-see-shelf>${icon('eye')}${t('compose.see')}</button>
          <button type="button" class="text-btn" data-edit-typed>${icon('chevron-left')}${t('compose.editTyped')}</button>
        </div></details>
      </section>
      <section data-contact hidden>
        <label class="field"><span data-phone-label></span><input name="phone" type="tel" autocomplete="tel" maxlength="20" placeholder="+853 6xxx xxxx"><small data-phone-note></small></label>
      </section>
      <details class="compose-more" data-more hidden><summary>${t('compose.link')}</summary>
        <p class="muted small">${t('compose.linkHint')}</p>
        <label class="field"><span>${t('source.link')}</span><input name="source" type="url" maxlength="500" placeholder="https://www.facebook.com/..."></label>
        <label class="field"><span>${t('source.sellerField')}</span><input name="seller" maxlength="60"></label></details>
      ${isDemo && notice(t('form.preview'))}
      <div class="compose-dock" data-dock><em class="error" role="alert"></em><button class="btn btn-primary btn-block compose-send" type="submit"></button></div>
      ${guest && html`<div class="compose-guest" data-guest><p class="muted small quick-note">${t('fast.note')}</p><button type="button" class="text-btn" data-action="login">${t('fast.haveAccount')}</button></div>`}
      <p class="muted small compose-after" data-after></p>
      <section data-step="write">
        <a class="btn btn-quiet btn-block" data-self href="#/dang-tin?cach=tu-dien">${icon('pencil')}${t('compose.self')}</a>
        <div class="compose-help"><h2>${t('compose.help')}</h2><ol><li>${t('compose.help1')}</li><li>${t('compose.help2')}</li><li>${t('compose.help3')}</li></ol></div>
        <details class="compose-need"><summary>${t('pw.need')}</summary>${needRow()}</details>
        <p class="compose-also">${t('pw.also')} <a class="text-link" href="#/viet-bai">${t('pw.story')}</a> <a class="text-link" href="#/de-xuat-dia-diem">${t('pw.place')}</a></p>
      </section></form>`,
    mount(root) {
      const form = root.querySelector('[data-quick]');
      const $ = (selector) => form.querySelector(selector);
      const field = (name) => form.elements[name];
      const watchMine = !isDemo && getUser() ? mountMine(root.querySelector('[data-mine-list]')) : null;
      const kept = readGuestDraft('quick');
      for (const name of KEPT) if (kept?.[name]) field(name).value = kept[name];
      const button = $('[type=submit]');
      const error = $('[role=alert]');
      const images = mountPhotos($('[data-photos]'), [], { max: 3, maxSide: 960, button });
      // Ảnh màn hình giữ cỡ lớn hơn để chữ còn đọc được, và không quá cỡ AI nhận (để khung cắt khớp điểm ảnh).
      const shots = mountPhotos($('[data-shots]'), [], { max: 6, maxSide: SHOT, button });
      let step = 'write';
      let kind = '';
      let place = null; // giữ lại khi người gửi quay về sửa bài
      let busy = false;
      let attributes = {};
      let written = false; // Sen đã viết được hay chỉ là chữ của người gửi
      let failure = '';
      let fromText = false; // số lấy từ chữ đã gõ, người gửi chưa tự điền: bảng hỏi lại nói rõ
      let fromShots = false; // bản đang xem do Sen đọc từ ảnh chụp
      let unread = false; // Sen không đọc được ảnh chụp: gửi thẳng ảnh như trước
      let fromRead = false; // số do Sen đọc trong ảnh
      const cuts = new Set(); // ảnh Sen cắt, bỏ đi khi chọn lại ảnh chụp
      const canRead = !isDemo && hasFeature('vietGiup');
      let hearing = null; // đang nghe người đăng nói

      const grow = () => form.querySelectorAll('[data-review] textarea').forEach((el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; });
      const label = (i, key) => String(html`${i && icon(i)}${t(key)}`);
      const reads = () => canRead && shots.length > 0 && !unread;
      function paint() {
        const review = step === 'review';
        const writing = step === 'write';
        const sending = writing && shots.length > 0 && !reads();
        form.querySelectorAll('[data-step]').forEach((s) => { s.hidden = s.dataset.step !== step; });
        $('[data-shot-note]').hidden = !sending;
        $('[data-contact]').hidden = $('[data-more]').hidden = !review && !sending;
        $('[data-phone-note]').textContent = t(review ? 'compose.phoneNote' : 'quick.phoneHint');
        $('[data-after]').textContent = review ? t('compose.review') : sending || step === 'reading' ? ''
          : reads() ? [t('compose.readNote'), shots.length > EYES && t('compose.readOnly3')].filter(Boolean).join(' ') : t('compose.note');
        const say = (head, text) => String(html`<b>${t(head)}</b><br>${text}`);
        $('[data-say]').innerHTML = step === 'reading' ? say('compose.reading', t('compose.readingText'))
          : writing ? say('compose.hello', t(Recognition ? 'compose.helloTalk' : 'compose.helloText'))
          : fromShots ? say('compose.readDone', t('compose.readDoneText'))
          : written ? say('compose.done', t('compose.doneText')) : say('compose.own', failure || t('compose.ownText'));
        if (!busy) button.innerHTML = review ? label('check', 'quick.send')
          : sending ? label('', !isDemo && account && !getUser() ? 'quick.sendGuest' : 'compose.sendShots') : label('sparkles', reads() ? 'compose.read' : 'compose.write');
        $('[data-dock]').hidden = step === 'reading';
        $('[data-cut-note]').hidden = !(review && fromShots && (cuts.size || !images.length));
        $('[data-cut-note]').textContent = t(cuts.size ? 'compose.cutNote' : 'compose.noCut');
        $('[data-edit-typed]').innerHTML = label('chevron-left', fromShots ? 'compose.repick' : 'compose.editTyped');
        if ($('[data-guest]')) $('[data-guest]').hidden = Boolean(getUser()) || step === 'reading';
        paintPhone();
        paintTips();
        paintSaid();
      }
      /** Chữ để đọc ở bước xem lại, luôn khớp với các ô trong phần sửa thêm. */
      const paintSaid = () => {
        $('[data-said]').textContent = field('description').value.trim();
        $('[data-price-label]').textContent = t('compose.priceIn', { unit: field('currency').value });
      };
      const paintPhone = () => { $('[data-contact]').toggleAttribute('data-missing', step === 'review' && !field('phone').value.trim()); $('[data-phone-label]').textContent = t(step !== 'review' ? 'form.phone' : !field('phone').value.trim() ? 'compose.phoneMissing' : fromRead ? 'compose.phoneRead' : 'form.phone'); };
      const entered = () => ({ category: field('category').value, title: field('title').value.trim(), description: field('description').value.trim(),
        price: digits(field('price').value), currency: field('currency').value, area: field('area').value, attributes });
      const paintTips = () => { $('[data-tips-slot]').innerHTML = String(step === 'review' && fromShots ? tipsBox(missingTips(field('category').value, entered(), images.length)) : ''); };
      const paintFacts = () => {
        const fields = getCategory(field('category').value)?.fields ?? [];
        $('[data-facts]').innerHTML = String(html`${fields.filter((f) => attributes[f.key]?.length).map((f) => html`<button type="button" class="chip" data-fact="${f.key}" aria-label="${t('compose.removeFact', { name: f.label })}">${f.label}: ${[attributes[f.key]].flat().map((v) => term(v)).join(', ')}${icon('x')}</button>`)}`);
      };
      const facts = () => (getCategory(field('category').value)?.fields ?? []).filter((f) => attributes[f.key]?.length).map((f) => [f.label, [attributes[f.key]].flat().join(', ')]);
      /** Chữ của chính người gửi, cho lúc Sen không viết được hoặc khi muốn lấy lại. */
      const mine = () => ({ ...guessTyped(field('body').value.trim()), description: field('body').value.trim() });

      const warn = (warnings = []) => { $('[data-warnings]').innerHTML = String(warnings.length ? html`<div class="notice notice-warn"><div>${warnings.map((w) => html`<p>• ${w}</p>`)}</div></div>` : ''); };
      function fill(values, warnings = []) {
        attributes = { ...values.attributes };
        field('category').value = values.category || kind;
        field('title').value = values.title ?? '';
        field('description').value = values.description ?? '';
        field('price').value = values.price ?? '';
        field('currency').value = values.currency || 'MOP';
        field('area').value = values.area ?? '';
        warn(warnings);
        paintFacts();
      }
      function show(next) {
        step = next;
        error.textContent = '';
        // Ô ảnh đi theo người đăng: lúc xem lại vẫn bỏ được ảnh cắt chưa đúng hay thêm ảnh khác.
        // Chưa có ảnh nào thì nút thêm ảnh nằm trong phần sửa thêm, để ba ô chính không bị đẩy xuống.
        if (next === 'review') $(images.length || fromShots ? '[data-cover]' : '[data-cover-more]').append($('[data-photos]'));
        else $('[data-shots]').before($('[data-photos]'));
        if (next === 'review') { $('[data-phone-slot]').append($('[data-contact]')); $('[data-link-slot]').append($('[data-more]')); $('[data-rest]').open = false; }
        else $('[data-dock]').before($('[data-contact]'), $('[data-more]'));
        paint();
        if (next === 'review') {
          const typed = field('body').value.trim();
          $('[data-again]').innerHTML = String(written ? html`${['short', 'full', 'warm'].map((s) => html`<button type="button" class="chip" data-style="${s}">${t(`help.style.${s}`)}</button>`)}${(!fromShots || typed) && html`<button type="button" class="chip" data-mine-words>${t('compose.mine')}</button>`}` : '');
          grow();
        }
        scrollTo(0, 0);
      }

      async function write(style = '') {
        if (busy) return;
        const typed = field('body').value.trim();
        error.textContent = !style && typed.length < 5 && !images.length ? t('compose.empty') : '';
        if (error.textContent) return;
        busy = true;
        const was = button.innerHTML;
        button.disabled = true;
        button.textContent = t('help.working');
        form.querySelectorAll('[data-again] button').forEach((b) => { b.disabled = true; });
        try {
          if (account && !isDemo && !getUser()) await quickSignIn(); // Sen chỉ viết cho người đã đăng nhập
          let done = null;
          failure = '';
          try {
            if (!isDemo) {
              const screens = Boolean(style) && fromShots;
              const look = screens ? shots.slice(0, EYES).map(forEyes) : images.slice(0, EYES).map((src) => smallPhoto(src).catch(() => null));
              const seen = (await Promise.all(look)).filter(Boolean);
              done = await helpWrite({ typed, category: style ? field('category').value : kind, photos: seen, style, screens, previous: style ? { title: field('title').value, description: field('description').value } : null });
            }
          } catch (failed) {
            if (style || failed.status === 422) throw failed; // đang xem bản đã viết thì giữ nguyên; không phải tin rao thì ở lại ô gõ
            failure = failed.message;
          }
          if (!form.isConnected) return;
          written = Boolean(done?.ai);
          if (style && !written) throw new Error(t('help.failed'));
          if (style) { // chỉ viết lại lời; giá, khu vực, loại tin người đăng đã chỉnh thì giữ
            field('title').value = done.values.title ?? '';
            field('description').value = done.values.description ?? '';
            paintSaid();
            warn(done.warnings);
          } else {
            fromShots = false;
            if (written) fill(done.values, done.warnings); else fill(mine());
          }
          if (!style && (!field('phone').value || fromText || fromRead)) { field('phone').value = phoneIn(typed) || done?.phone || ''; fromText = Boolean(field('phone').value); fromRead = false; }
          paintPhone();
          busy = false;
          if (style) { grow(); button.innerHTML = was; } else show('review');
        } catch (failed) {
          error.textContent = failed.message;
          button.innerHTML = was;
        } finally {
          busy = false;
          button.disabled = false;
          form.querySelectorAll('[data-again] button').forEach((b) => { b.disabled = false; });
        }
      }

      /** Sen đọc ảnh chụp bài: cắt ảnh ra trước, rồi đọc chữ và viết. Không được thì quay về gửi thẳng ảnh chụp. */
      async function read() {
        if (busy) return;
        busy = true;
        const typed = field('body').value.trim();
        const before = images.length;
        error.textContent = '';
        button.disabled = true;
        try {
          if (account && !getUser()) await quickSignIn();
          $('[data-reading-shot]').src = shots[0];
          $('[data-cut-step]').classList.remove('is-done');
          show('reading');
          const found = (await cutPhotos([...shots])).filter((src) => !images.includes(src)).slice(0, EYES - images.length);
          if (!form.isConnected) return;
          images.push(...found);
          images.redraw();
          if (found.length) $('[data-cut-step]').classList.add('is-done');
          const seen = await Promise.all(shots.slice(0, EYES).map(forEyes));
          const done = await helpWrite({ typed, category: kind, photos: seen, screens: true });
          if (!done.ai) throw new Error('');
          if (!form.isConnected) return;
          found.forEach((src) => cuts.add(src));
          written = true;
          fromShots = true;
          fill(done.values, done.warnings);
          const own = phoneIn(typed);
          if (!field('phone').value || fromText || fromRead) {
            field('phone').value = own || done.phone || '';
            fromText = Boolean(own);
            fromRead = !own && Boolean(done.phone);
          }
          busy = false;
          show('review');
        } catch (failed) {
          images.splice(before);
          images.redraw();
          unread = true;
          busy = false;
          show('write');
          error.textContent = [t('compose.readFail'), failed.message].filter(Boolean).join(' ');
        } finally {
          busy = false;
          button.disabled = false;
          paint();
        }
      }
      /** Về ô gõ. Bản đọc từ ảnh thì bỏ ảnh Sen đã cắt, lần đọc sau cắt lại. */
      function back() {
        if (fromShots) {
          for (let i = images.length - 1; i >= 0; i--) if (cuts.has(images[i])) images.splice(i, 1);
          images.redraw();
          cuts.clear();
          fromShots = false;
          if (fromRead) { field('phone').value = ''; fromRead = false; }
        }
        show('write');
      }
      function preview() {
        openPreview(entered(), [...images], field('seller').value.trim() || getUser()?.displayName || t('quick.guestSeller'), { send: { label: t('quick.send'), run: () => { if (!button.disabled) send(); } } });
      }

      /** Nói thay vì gõ: chữ nghe được nối vào sau chữ đã có. */
      function talk() {
        if (hearing) { hearing.stop(); return; }
        const before = field('body').value.trim();
        const paintMic = (on) => {
          $('[data-mic]').setAttribute('aria-pressed', String(on));
          $('[data-mic-label]').textContent = t(on ? 'sen.listening' : 'sen.press');
          $('[data-mic-hint]').textContent = t(on ? 'compose.micStop' : 'compose.micHint');
          $('[data-mic-note]').hidden = !on;
        };
        error.textContent = '';
        paintMic(true);
        hearing = dictate({
          onText(said) { field('body').value = [before, said].filter(Boolean).join(' ').slice(0, field('body').maxLength); form.dispatchEvent(new Event('input')); },
          onEnd({ heard, failed }) { hearing = null; if (!form.isConnected) return; paintMic(false); if (!heard && !failed) error.textContent = t('sen.unheard'); },
        });
      }
      async function pickPlace() {
        const picked = await lastCheck({ place, only: true, send: t('compose.placeDone') });
        if (!picked || !form.isConnected) return;
        place = picked.place;
        const zone = place && findZone(zoneOf(place));
        $('[data-place-set]').innerHTML = place ? String(html`<p>${icon('check')}<span>${t(place.near ? 'room.nearSet' : 'form.placePinned')}${zone && `: ${zoneName(zone)}`}</span></p>`) : '';
      }

      async function send() {
        const review = step === 'review';
        const typed = field('body').value.trim();
        const heading = field('title').value.trim();
        const description = field('description').value.trim();
        const link = field('source').value.trim();
        const source = cleanSource(link);
        error.textContent = review ? (!heading || description.length < 10 ? t('compose.short') : '') : (typed && typed.length < 10 ? t('quick.short') : '');
        if (error.textContent && review) $('[data-rest]').open = true;
        if (!error.textContent && link && !source) { error.textContent = t('source.bad'); $('[data-more]').open = $('[data-rest]').open = true; }
        if (error.textContent) return;
        if (isDemo) { error.textContent = t('form.preview'); return; }
        const told = field('phone').value.trim() || phoneIn(review ? description : typed);
        const phone = bare(told);
        // Ảnh chụp gửi thẳng thì có thể đã có số trong ảnh, nên được để trống.
        if (phone ? !/^\+?\d{8,19}$/.test(phone) : review) { error.textContent = t(phone ? 'error.phone' : 'quick.badPhone'); field('phone').focus(); return; }
        field('phone').value = told;
        form.dispatchEvent(new Event('input'));
        const category = field('category').value;
        const body = review ? approvedBody({ category, title: heading, description, price: digits(field('price').value), currency: field('currency').value, area: field('area').value },
          facts(), { category: getCategory(category)?.name, area: AREAS.find((a) => a.id === field('area').value)?.name }) : typed;
        button.disabled = true;
        try {
          if (account && !getUser()) await quickSignIn();
          await sendQuick({ body, phone, images: [...images], shots: [...shots], seller: cleanSeller(field('seller').value), source, place });
          writeMine();
          clearGuestDraft('quick');
          // Bot viết xong thì câu hỏi (nếu có) hiện ngay phía trên, không phải đi tìm.
          if (getUser()) (watchMine ?? mountMine(root.querySelector('[data-mine-list]')))();
          // Câu hỏi lại nằm ở "Yêu cầu đang chờ": không chỉ trước thì người gửi không biết mà tìm.
          const invite = account && await canInvite().catch(() => false);
          root.querySelector('[data-sent]').innerHTML = String(html`<div class="card">${icon('check')}<h2>${t('quick.done')}</h2><p>${t('quick.doneText')}</p></div>`);
          form.innerHTML = String(html`<a class="btn btn-primary btn-block" href="#/">${t('nav.home')}</a>${account && html`${pushInvite(invite)}<p class="muted small" data-next>${t('quick.next')}</p><a class="text-btn" href="#/tai-khoan/tin-nhan">${t('quick.openMessages')}</a>`}`);
          scrollTo(0, 0);
        } catch (failed) { error.textContent = failed.message; button.disabled = false; }
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (button.disabled) return;
        hearing?.stop();
        if (step === 'review') send(); else if (reads()) read(); else if (shots.length) send(); else write();
      });
      // Giữ chữ đang gõ trong thẻ này: lỡ bấm ra ngoài rồi quay lại không phải gõ lại.
      form.addEventListener('input', (e) => {
        if (e.isTrusted) error.textContent = ''; // đang sửa thì lời nhắc cũ không còn đúng
        if (e.target.name === 'phone' && e.isTrusted) { fromText = false; fromRead = false; }
        if (e.target.name === 'body') hearing?.stop(); // tự gõ thì thôi nghe, kẻo chữ nghe được đè lên
        if (e.target.name === 'title') e.target.value = e.target.value.replace(/\n/g, ' ');
        if (e.target.closest?.('[data-review]')) grow();
        paintPhone();
        if (e.target.closest?.('[data-review]')) { paintTips(); paintSaid(); }
        writeGuestDraft('quick', Object.fromEntries(KEPT.map((name) => [name, field(name).value])));
      });
      $('[data-rest]').addEventListener('toggle', grow); // ô đang ẩn thì chưa đo được chiều cao
      field('category').addEventListener('change', () => { paintFacts(); paintTips(); });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('button[type=button]');
        if (!b || busy) return;
        if ('kind' in b.dataset) { kind = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.kind; form.querySelectorAll('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', String(x === b && b.getAttribute('aria-pressed') !== 'true'))); paintExamples(); }
        else if ('mic' in b.dataset) talk();
        else if ('place' in b.dataset) pickPlace();
        else if ('seeShelf' in b.dataset) preview();
        else if ('writeSelf' in b.dataset) { $('[data-advice]').open = false; field('body').focus(); }
        else if ('style' in b.dataset) write(b.dataset.style);
        else if ('mineWords' in b.dataset) { const own = mine(); field('title').value = own.title; field('description').value = own.description; paintSaid(); grow(); }
        else if ('editTyped' in b.dataset) { const repick = fromShots; back(); if (!repick) field('body').focus({ preventScroll: true }); }
        else if (b.dataset.fact) { delete attributes[b.dataset.fact]; paintFacts(); paintTips(); }
      });
      // Thêm hay bỏ ảnh chụp màn hình thì đổi cách gửi; có ảnh chụp thì mở luôn lời khuyên.
      new MutationObserver(() => { unread = false; if (shots.length) $('[data-advice]').open = true; paint(); }).observe($('[data-shots] [data-previews]'), { childList: true });
      new MutationObserver(() => { paintTips(); if (step === 'review' && !cuts.size) paint(); }).observe($('[data-photos] [data-previews]'), { childList: true });
      const paintExamples = () => { $('[data-examples]').innerHTML = String(examples(kind)); };
      paintExamples();
      paint();
      // Bấm "Gửi ảnh chụp" thì mở luôn chỗ chọn ảnh, bấm "Dán bài viết" thì vào thẳng ô chữ. Mở lại từ liên kết thì trình duyệt không cho tự mở, người dùng bấm nút như thường.
      if (query.cach === 'chu') requestAnimationFrame(() => field('body').focus({ preventScroll: true })); // sau khi khung trang đặt con trỏ xong
      if (query.cach === 'anh' && navigator.userActivation?.isActive) $('[data-shots] input[type=file]').click();
    },
  };
}
