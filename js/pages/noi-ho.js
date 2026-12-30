// Nói hộ (#/phien-dich): chọn tình huống, chạm một câu, giơ máy cho người đối diện đọc chữ Trung phồn thể thật to.
// Câu lấy từ kho của trang Câu nói (js/data/phrases.js), xếp theo tình huống ở js/data/noi-ho.js. Mọi thứ chạy trên máy, không gọi mạng.
import { t, dataLang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { buildHash, replaceRoute } from '../core/router.js';
import { SITUATIONS, ANSWERS, phraseOf } from '../data/noi-ho.js';
import { myPhrases, addMyPhrase, dropMyPhrase, canTranslate, MINE_LIMITS } from '../services/noi-ho.js';
import { voiceOf, speak } from './phrases.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { toast } from '../ui/overlay.js';

const PATH = '/phien-dich';
const MINE = 'cua-toi';
const MEANING = { vi: 2, 'zh-CN': 3, en: 4 }[dataLang] ?? 2; // dataLang: câu chưa có nghĩa tiếng Indonesia, người đọc tiếng Indonesia xem nghĩa tiếng Anh
const meanOf = (han) => { const p = phraseOf(han); return p?.[MEANING] ?? p?.[2] ?? ''; };
/** Các câu của một tình huống, cùng một dáng cho câu trong kho và câu người dùng tự lưu. */
const linesOf = (tab) => (tab === MINE ? myPhrases().map((p) => ({ ...p, answers: '' })) : SITUATIONS.find((s) => s.id === tab).list.map((x) => ({ id: '', han: x.han, mean: meanOf(x.han), answers: x.answers })));

const chip = (id, label, active) => html`<a class="chip" href="${buildHash(PATH, { tinh: id })}" data-tab="${id}" ${active ? html`aria-current="true"` : ''}>${label}</a>`;
const answerList = (key) => { const list = ANSWERS[key] ?? []; return html`<ul class="${list.length <= 4 ? 'is-rows' : 'is-tiles'}">${list.map((han) => html`<li><span aria-hidden="true">👉</span><b lang="zh-Hant">${han}</b><span>${meanOf(han)}</span></li>`)}</ul>`; };
const stage = (line) => html`<section class="nh-stage" data-stage aria-label="${t('nh.stage')}">
  <button class="icon-btn nh-close" data-full aria-label="${t('nh.small')}">${icon('x')}</button>
  <div class="nh-turn" data-turn>
    <div class="card nh-card" data-card><b class="nh-han" lang="zh-Hant" data-han>${line.han}</b>${line.mean && html`<p class="nh-mean" data-mean>${line.mean}</p>`}</div>
    ${line.answers && html`<section class="card nh-point" data-point><h2>${t('nh.point')}</h2>${answerList(line.answers)}</section>`}
  </div>
  <div class="nh-acts"><button class="btn btn-primary" data-say hidden>${icon('volume-2')}<span>${t('nh.say')}</span></button>
    <button class="btn btn-quiet" data-flip aria-pressed="false">${icon('refresh-cw')}<span>${t('nh.flip')}</span></button>
    <button class="btn btn-quiet nh-grow" data-full aria-label="${t('nh.big')}">${icon('maximize')}</button></div></section>`;
const row = (line, at, active) => html`<li class="phrase card nh-row" ${active ? html`data-on` : ''}><button class="phrase-open" data-pick="${at}" ${active ? html`aria-current="true"` : ''}><span>${line.mean || t('nh.mine.noMean')}</span><b lang="zh-Hant">${line.han}</b></button>
  ${line.id && html`<button class="icon-btn" data-drop="${line.id}" aria-label="${t('nh.mine.drop', { text: line.mean || line.han })}">${icon('trash-2')}</button>`}</li>`;
const mineForm = () => html`<form class="card nh-form" data-mine novalidate>
  <h2>${t('nh.mine.add')}</h2><p class="muted">${t('nh.mine.how')}</p>
  <label class="field"><span>${t('nh.mine.han')}</span><textarea name="han" rows="2" maxlength="${MINE_LIMITS.han}" lang="zh-Hant" required></textarea></label>
  <label class="field"><span>${t('nh.mine.mean')}</span><input name="mean" maxlength="${MINE_LIMITS.mean}" autocomplete="off"></label>
  <em class="error" role="alert"></em>
  ${canTranslate() && html`<button type="button" class="btn btn-quiet btn-block" data-translate>${icon('sparkles')}${t('nh.mine.translate')}</button>`}
  <button class="btn btn-primary btn-block">${t('nh.mine.save')}</button></form>`;
function content({ tab, at }) {
  const lines = linesOf(tab);
  const line = lines[at];
  return html`<nav class="chips chips-wrap nh-chips" aria-label="${t('nh.tabs')}">${SITUATIONS.map((s) => chip(s.id, t(`nh.tab.${s.id}`), s.id === tab))}${chip(MINE, t('nh.tab.mine'), tab === MINE)}</nav>
    ${tab === 'canh-sat' && html`<p class="notice notice-warn">${icon('alert')}<span>${t('phrase.sos')} <a href="tel:999">999</a> · <a href="tel:120">120</a></span></p>`}
    ${line && stage(line)}
    ${tab === MINE && lines.length === 0 && html`<p class="notice">${icon('info')}<span>${t('nh.mine.none')}</span></p>`}
    ${lines.length > 0 && html`<h2 class="nh-more">${t(tab === MINE ? 'nh.mine.list' : 'nh.more')}</h2><ul class="phrases">${lines.map((l, i) => row(l, i, i === at))}</ul>`}
    ${tab === MINE && mineForm()}
    ${line && html`<p class="muted small" data-no-voice hidden>${t('phrase.noVoice')}</p>`}
    <p class="muted small">${t(tab === MINE ? 'nh.mine.note' : 'nh.note')} <a class="nh-link" href="#/cau-noi">${t('nh.learn')}</a></p>`;
}

/** Cỡ chữ lớn nhất mà cả câu vẫn nằm gọn: trong thẻ thì không quá khoảng bốn dòng to, hết màn hình thì vừa khít phần còn trống. */
function fit(box) {
  const han = box.querySelector('[data-han]');
  const card = box.querySelector('[data-card]');
  if (!han) return;
  const full = box.classList.contains('is-full');
  const pad = getComputedStyle(card);
  const room = full ? card.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom) - (box.querySelector('[data-mean]')?.offsetHeight ?? 0) - 14 : Math.min(innerHeight * 0.4, 280);
  const ok = (px) => { han.style.fontSize = `${px}px`; return han.scrollWidth <= han.clientWidth + 1 && han.offsetHeight <= room; };
  let low = 20;
  let high = full ? 240 : 68;
  if (ok(high)) return;
  while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (ok(mid)) low = mid; else high = mid; }
  ok(low);
}

export async function noiHoPage(_, query = {}) {
  const tab = query.tinh === MINE || SITUATIONS.some((s) => s.id === query.tinh) ? query.tinh : SITUATIONS[0].id;
  const state = { tab, at: Math.min(Math.max(0, Math.trunc(Number(query.cau)) || 0), Math.max(0, linesOf(tab).length - 1)) };
  return {
    title: t('nh.title'), nav: 'living',
    body: html`<div class="nh">${pageHead(t('nh.title'), bellButton())}<div data-nh>${content(state)}</div></div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-nh]');
      const talker = globalThis.speechSynthesis;
      let lock = null;
      // Giữ màn hình sáng khi đang giơ máy. Máy không hỗ trợ hoặc đang tiết kiệm pin thì thôi, không báo gì.
      const awake = async () => { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); if (signal.aborted) lock?.release(); } } catch { lock = null; } };
      const settle = () => {
        const stageBox = box.querySelector('[data-stage]');
        if (!stageBox) return;
        const on = Boolean(voiceOf());
        stageBox.querySelector('[data-say]').hidden = !on;
        box.querySelector('[data-no-voice]').hidden = on;
        fit(stageBox);
      };
      const draw = (move = true) => {
        document.body.classList.remove('nh-open');
        box.innerHTML = String(content(state));
        settle();
        replaceRoute(buildHash(PATH, { tinh: state.tab, ...(state.at > 0 ? { cau: state.at } : {}) }));
        if (move) window.scrollTo({ top: 0, behavior: 'instant' });
      };
      settle();
      awake();
      document.fonts?.ready.then(() => { if (box.isConnected) settle(); });
      window.addEventListener('resize', settle, { signal });
      document.addEventListener('visibilitychange', awake, { signal });
      talker?.addEventListener?.('voiceschanged', () => { if (box.isConnected) settle(); }, { signal });
      signal.addEventListener('abort', () => { lock?.release().catch(() => {}); talker?.cancel(); document.body.classList.remove('nh-open'); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('nh-open')) { box.querySelector('[data-stage]')?.classList.remove('is-full'); document.body.classList.remove('nh-open'); settle(); } }, { signal });
      box.addEventListener('click', (e) => {
        const tabLink = e.target.closest('[data-tab]');
        if (tabLink) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); Object.assign(state, { tab: tabLink.dataset.tab, at: 0 }); draw(); return; }
        const b = e.target.closest('button');
        if (!b) return;
        const stageBox = box.querySelector('[data-stage]');
        if ('pick' in b.dataset) { state.at = Number(b.dataset.pick); draw(); box.querySelector('[data-flip]')?.focus({ preventScroll: true }); }
        else if ('say' in b.dataset) speak(linesOf(state.tab)[state.at].han);
        else if ('flip' in b.dataset) {
          const turned = stageBox.querySelector('[data-turn]').classList.toggle('is-turned');
          b.setAttribute('aria-pressed', String(turned));
          b.querySelector('span').textContent = t(turned ? 'nh.flipBack' : 'nh.flip');
        } else if ('full' in b.dataset) {
          const full = stageBox.classList.toggle('is-full');
          document.body.classList.toggle('nh-open', full);
          settle();
          awake();
        } else if ('drop' in b.dataset) { dropMyPhrase(b.dataset.drop); state.at = 0; draw(false); toast(t('nh.mine.dropped')); }
      }, { signal });
      box.addEventListener('submit', (e) => {
        if (!e.target.matches('[data-mine]')) return;
        e.preventDefault();
        const data = new FormData(e.target);
        const error = e.target.querySelector('.error');
        if (!String(data.get('han')).trim()) { error.textContent = t('nh.mine.empty'); e.target.elements.han.focus(); return; }
        if (!addMyPhrase({ han: data.get('han'), mean: data.get('mean') })) { error.textContent = t('nh.mine.full'); return; }
        state.at = 0;
        draw();
        toast(t('nh.mine.saved'));
      }, { signal });
    },
  };
}
