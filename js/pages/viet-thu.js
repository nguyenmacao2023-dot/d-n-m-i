// "Viết giúp thư" (#/viet-thu): chọn loại thư, kể bằng tiếng của mình; Sen soạn thư tiếng Trung kèm bản dịch lại để biết mình gửi gì.
// Thư thường, không phải đơn khiếu nại pháp lý. Lời kể và lá thư chỉ nằm trong bộ nhớ của trang (biến `now`); không ghi vào máy hay database.
// Mọi chữ AI trả về đều đi qua html`` nên luôn được mã hóa; không dùng raw().
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, PRIVACY_URL } from '../core/config.js';
import { LETTER_KINDS, SCRIPTS, MIN_STORY, MAX_STORY } from '../core/viet-thu.js';
import { getUser, onSessionChange } from '../services/session.js';
import { writeLetter } from '../services/giay.js';
import { icon } from '../ui/icons.js';
import { topBar, notice } from '../ui/components.js';
import { toast } from '../ui/overlay.js';
import { openGate } from '../ui/auth.js';

const fresh = () => ({ kind: LETTER_KINDS[0], script: SCRIPTS[0], text: '', result: null, error: '', isBusy: false });
let now = fresh();
onSessionChange(() => { now = fresh(); }); // đăng xuất hay đổi người: bỏ lời kể và lá thư ngay

const ERRORS = { too_many: 'thu.limit', not_ready: 'thu.notReady', too_long: 'thu.tooLong', network: 'error.network', sign_in: 'error.auth' };
const legal = () => html`<p class="notice thu-legal">${icon('info')}<span>${t('thu.notLegal')} <a class="text-link" href="#/co-quan/lao-dong">${t('thu.toOffice')}</a> · <a class="text-link" href="#/phap-luat">${t('thu.toLaw')}</a></span></p>`;
const chip = (group, value, label, on) => html`<button type="button" class="chip" data-${group}="${value}" aria-pressed="${on ? 'true' : 'false'}">${label}</button>`;

function result() {
  const r = now.result;
  if (!r) return '';
  if (r.tu_choi) return html`<div class="card thu-refused" role="alert" data-refused><b>${t(r.tu_choi === 'phap_ly' ? 'thu.refusedLegal' : 'thu.refused')}</b>
    ${r.tu_choi === 'phap_ly' && html`<div class="btn-row"><a class="btn btn-quiet" href="#/co-quan/lao-dong">${icon('landmark')}${t('thu.toOffice')}</a><a class="btn btn-quiet" href="#/phap-luat">${icon('scale')}${t('thu.toLaw')}</a></div>`}</div>`;
  return html`<div data-letter tabindex="-1">
    ${r.isSample && notice(t('thu.sample'))}
    <section class="card thu-out"><h2>${t(`thu.letter.${now.script}`)}</h2><p class="thu-text" lang="${now.script === 'hant' ? 'zh-Hant' : 'zh-Hans'}" data-out>${r.thu}</p>
      <div class="btn-row"><button type="button" class="btn btn-primary" data-action="copy" data-text="${r.thu}">${icon('copy')}${t('action.copy')}</button><button type="button" class="btn btn-quiet" data-share>${icon('share-2')}${t('action.share')}</button></div></section>
    <section class="card thu-out is-back"><h2>${t('thu.back')}</h2><p class="muted">${t('thu.backNote')}</p><p class="thu-text" lang="${lang}" data-back>${r.dich_lai}</p></section>
    ${(r.luu_y.length > 0 || r.thieu_so.length > 0) && html`<div class="notice notice-warn thu-check">${icon('alert')}<div><b>${t('thu.check')}</b><ul>${r.luu_y.map((x) => html`<li>${x}</li>`)}${r.thieu_so.length > 0 && html`<li>${t('thu.missing', { list: r.thieu_so.join(', ') })}</li>`}</ul></div></div>`}
    <p class="notice">${icon('info')}<span>${t('thu.mayBeWrong')}</span></p>
    ${legal()}</div>`;
}

export async function vietThuPage() {
  return {
    title: t('thu.title'), nav: 'living',
    body: html`${topBar({ title: t('thu.title'), back: '#/song-o-macao' })}<div class="thu">
      <section class="qk is-sen ch-intro"><img src="assets/brand/sen-chao.svg" alt="" width="64" height="64"><div><h2>${t('thu.lead')}</h2><p>${t('thu.leadText')}</p></div></section>
      <form class="form card" novalidate data-letter-form>
        <div class="field" role="group" aria-labelledby="thu-kind"><span id="thu-kind">${t('thu.kind')}</span><div class="thu-chips" data-kinds></div></div>
        <label class="field"><span>${t('thu.story')}</span><textarea name="text" rows="6" maxlength="${MAX_STORY}" aria-describedby="thu-hint err-thu"></textarea><small id="thu-hint" data-hint></small><em class="error" id="err-thu" role="alert"></em></label>
        <div class="field" role="group" aria-labelledby="thu-script"><span id="thu-script">${t('thu.script')}</span><div class="thu-chips" data-scripts></div></div>
        <p class="muted small only-here">${icon('lock')} ${t('thu.sendNote')} <a class="text-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t('privacy.title')}</a></p>
        <button type="submit" class="btn btn-primary btn-block" data-write>${icon('pencil')}<span>${t('thu.write')}</span></button>
      </form>
      <div data-result></div>
      <div data-foot></div></div>`,
    mount(root) {
      const form = root.querySelector('[data-letter-form]');
      const out = root.querySelector('[data-result]');
      const error = (text = '') => { form.querySelector('#err-thu').textContent = text; };
      const paintForm = () => {
        form.querySelector('[data-kinds]').innerHTML = String(html`${LETTER_KINDS.map((k) => chip('kind', k, t(`thu.kind.${k}`), k === now.kind))}`);
        form.querySelector('[data-scripts]').innerHTML = String(html`${SCRIPTS.map((s) => chip('script', s, t(`thu.script.${s}`), s === now.script))}`);
        form.querySelector('[data-hint]').textContent = t(`thu.hint.${now.kind}`);
        form.elements.text.placeholder = t(`thu.example.${now.kind}`);
        const b = form.querySelector('[data-write]');
        b.disabled = now.isBusy;
        b.querySelector('span').textContent = t(now.isBusy ? 'thu.writing' : now.result && !now.result.tu_choi ? 'thu.again' : 'thu.write');
      };
      const paintResult = (focus = false) => {
        if (!out.isConnected) return;
        out.innerHTML = String(html`${now.error && html`<p class="notice notice-warn" role="alert">${icon('circle-alert')}<span>${now.error}</span></p>`}${now.isBusy && html`<div class="card ch-wait" role="status"><img src="assets/brand/sen-chao.svg" alt="" width="56" height="56"><div><b>${t('thu.writing')}</b><p>${t('thu.writingNote')}</p></div></div>`}${!now.isBusy && result()}`);
        root.querySelector('[data-foot]').innerHTML = String(now.result && !now.result.tu_choi ? '' : legal());
        if (focus) { const el = out.firstElementChild; el?.scrollIntoView({ block: 'start' }); if (el?.matches('[data-letter]')) el.focus({ preventScroll: true }); }
      };

      async function run() {
        Object.assign(now, { isBusy: true, error: '', result: null });
        paintForm(); paintResult(true);
        const asked = now;
        try {
          const made = await writeLetter({ kind: now.kind, text: now.text, script: now.script, lang });
          if (asked !== now) return;
          now.result = made;
        } catch (e) {
          if (asked !== now) return;
          console.warn('Chưa viết được thư', e.code ?? e.name); // không ghi nội dung
          now.error = t(ERRORS[e.code] ?? 'thu.failed');
        }
        now.isBusy = false;
        paintForm(); paintResult(true);
      }

      form.elements.text.value = now.text;
      form.addEventListener('input', () => { now.text = form.elements.text.value; error(); });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kind], [data-script]');
        if (!b || now.isBusy) return;
        if (b.dataset.kind) now.kind = b.dataset.kind; else now.script = b.dataset.script;
        paintForm();
        const group = b.dataset.kind ? 'kind' : 'script'; // vẽ lại thì nút vừa bấm đã mất: trả tiêu điểm cho nút mới
        form.querySelector(`[data-${group}="${now[group]}"]`)?.focus({ preventScroll: true });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (now.isBusy) return;
        const story = form.elements.text.value.trim();
        if (story.length < MIN_STORY) { error(t('thu.tooShort')); form.elements.text.focus(); return; }
        if (!isDemo && !getUser()) { openGate(t('thu.needLogin'), () => form.requestSubmit()); return; }
        run();
      });
      out.addEventListener('click', async (e) => {
        if (!e.target.closest('[data-share]')) return;
        const text = now.result.thu;
        if (navigator.share) { try { await navigator.share({ text }); return; } catch (err) { if (err.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(text); toast(t('chup.copied')); } catch { toast(t('chup.copyFailed'), 'error'); }
      });
      paintForm(); paintResult();
    },
  };
}
