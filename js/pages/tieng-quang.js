// Tiếng Quảng mỗi ngày (#/tieng-quang-moi-ngay): mỗi ngày 3 câu, mỗi câu nghe rồi trả lời một câu hỏi nhanh hai lựa chọn. Sai thì thử lại, không phạt.
// Câu lấy từ kho của trang Câu nói; cách chọn câu và chuỗi ngày ở js/core/tieng-quang.js. Mọi thứ chạy trên máy, không gọi mạng. Chưa có phần nhận giọng nói.
import { t, lang, dataLang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { nearVi } from '../core/jyutping.js';
import { PER_DAY, TOTAL, readQuang, saveAnswer, summary, todayPhrases, lessonToday, isDoneToday, isReview, quizOf } from '../core/tieng-quang.js';
import { voiceOf, speak } from './phrases.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { toast } from '../ui/overlay.js';

const MEANING = { vi: 2, 'zh-CN': 3, en: 4 }[dataLang] ?? 2; // dataLang: kho chưa có nghĩa tiếng Indonesia, Filipino; hai ngôn ngữ đó xem nghĩa tiếng Anh
const talker = globalThis.speechSynthesis;

const stats = ({ streak, known, done }) => html`<div class="tq-stats" data-stats role="group" aria-label="${t('tq.stats')}">
  <p class="card"><b data-streak>${streak}</b><span>${t('tq.streak')}</span></p>
  <p class="card"><b data-known>${known}</b><span>${t('tq.known')}</span></p>
  <p class="card"><b data-today>${done}/${PER_DAY}</b><span>${t('tq.today')}</span></p></div>`;
const reading = (p) => html`${lang === 'vi' && html`<span class="say-vi">${nearVi(p[1])}</span>`}<b class="tq-jp" lang="yue-Latn">${p[1]}</b>`;
const listen = (at, label = t('phrase.listen')) => html`<button class="btn btn-primary" data-say="${at}" hidden>${icon('volume-2')}<span>${label}</span></button>`;

/** Một câu đang học: thẻ chữ to, nút Nghe, câu hỏi nhanh. Nghĩa trên thẻ chỉ hiện sau khi trả lời đúng (cả khi ôn lại), trước đó là một dòng mờ giữ chỗ để thẻ không nhảy chiều cao. picked: lựa chọn sai đã bấm (mờ đi); solved: đã trả lời đúng. */
const lesson = (list, at, lessonNo, { missed = [], solved = false } = {}) => {
  const p = list[at];
  const isLast = at === list.length - 1;
  return html`<section class="tq-step" data-step="${at}" aria-label="${t('tq.step', { n: at + 1, total: list.length })}">
    <p class="tq-count">${t('tq.step', { n: at + 1, total: list.length })}</p>
    <div class="card nh-card tq-card"><b class="nh-han" lang="zh-Hant" data-han>${p[0]}</b><p class="tq-read">${reading(p)}</p>${solved ? html`<p class="nh-mean" data-mean>${p[MEANING]}</p>` : html`<p class="nh-mean tq-hidden" data-mean-hidden>${t('tq.hidden')}</p>`}</div>
    <div class="nh-acts tq-acts">${listen(at)}</div>
    <p class="muted tq-note" data-no-voice hidden>${t('tq.noVoice')}</p>
    <section class="card tq-quiz" data-quiz><h2>${t('tq.ask')}</h2>
      <div class="tq-opts">${quizOf(p, lessonNo, MEANING).map((o, i) => html`<button class="btn btn-quiet ${solved && o.right ? 'is-right' : ''} ${missed.includes(i) ? 'is-wrong' : ''}" data-opt="${i}" ${o.right ? html`data-right` : ''} ${solved || missed.includes(i) ? html`disabled` : ''}>${o.text}</button>`)}</div>
      <p class="tq-say ${solved ? 'is-right' : ''}" data-say-back role="status">${solved ? t('tq.right') : missed.length ? t('tq.wrong') : ''}</p>
      ${solved && html`<button class="btn btn-primary btn-block" data-next>${t(isLast ? 'tq.finish' : 'tq.next')}${icon('chevron-right')}</button>`}</section></section>`;
};
/** Màn chúc mừng khi xong ba câu: mèo Sen, số ngày liền, ba câu vừa học để nghe lại, lối sang Câu nói và Nói hộ. */
const doneView = (list, { streak }) => html`<section class="tq-done" data-done>
  <div class="card tq-cheer"><img src="assets/brand/sen-chao.svg" alt="" width="96" height="96"><h2>${t('tq.done')}</h2>
    <p class="tq-streak" data-streak-line>${t('tq.streakLine', { n: streak })}</p><p class="muted">${t('tq.doneText')}</p></div>
  <h2 class="tq-h">${t('tq.again')}</h2>
  <ul class="phrases tq-list">${list.map((p, at) => html`<li class="phrase card"><div class="phrase-open"><span>${p[MEANING]}</span><b lang="zh-Hant">${p[0]}</b><span class="say-jp" lang="yue-Latn">${p[1]}</span></div>
    <button class="icon-btn" data-say="${at}" aria-label="${t('phrase.say', { text: p[MEANING] })}" hidden>${icon('volume-2')}</button></li>`)}</ul>
  <p class="muted tq-note" data-no-voice hidden>${t('tq.noVoice')}</p>
  <div class="tq-go"><a class="btn btn-primary" href="#/cau-noi">${icon('languages')}${t('tq.toPhrases')}</a><a class="btn btn-quiet" href="#/phien-dich">${icon('m-speak')}${t('tq.toSay')}</a></div></section>`;

export async function quangPage() {
  let state = readQuang();
  const list = todayPhrases(state); // ba câu của hôm nay, không đổi trong suốt buổi
  const lessonNo = lessonToday(state);
  const doneHans = () => (state.today?.done ?? []);
  let at = Math.max(0, list.findIndex((p) => !doneHans().includes(p[0])));
  let view = { missed: [], solved: false };
  const stage = () => (isDoneToday(state) ? doneView(list, summary(state)) : lesson(list, at, lessonNo, view));
  return {
    title: t('tq.title'), nav: 'living',
    body: html`<div class="tq">${pageHead(t('tq.title'), bellButton())}
      <div data-stats-box>${stats(summary(state))}</div>
      ${isReview(lessonNo) && html`<p class="notice" data-review>${icon('info')}<span>${t('tq.review', { n: TOTAL })}</span></p>`}
      <div data-stage>${stage()}</div>
      <p class="muted tq-about">${t('tq.about', { n: PER_DAY })}</p>
      <p class="muted small only-here">${icon('lock')} ${t('tq.onlyHere')}</p></div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-stage]');
      const paintVoice = () => {
        const on = Boolean(voiceOf());
        box.querySelectorAll('[data-say]').forEach((b) => { b.hidden = !on; });
        box.querySelectorAll('[data-no-voice]').forEach((p) => { p.hidden = on; });
      };
      const paint = () => {
        box.innerHTML = String(stage());
        root.querySelector('[data-stats-box]').innerHTML = String(stats(summary(state)));
        paintVoice();
      };
      paintVoice();
      // Danh sách giọng thường tới muộn; gỡ theo trang (xem js/pages/phrases.js).
      talker?.addEventListener?.('voiceschanged', () => { if (box.isConnected) paintVoice(); }, { signal });
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.say) { speak(list[Number(b.dataset.say)][0]); return; }
        if (b.dataset.opt) {
          const right = b.hasAttribute('data-right');
          const next = saveAnswer(list[at][0], right);
          if (!next) { toast(t('saved.failed'), 'error'); return; }
          state = next;
          view = right ? { ...view, solved: true } : { ...view, missed: [...view.missed, Number(b.dataset.opt)] };
          // Xong câu cuối thì trạng thái đã là "xong hôm nay", nhưng vẫn để người học thấy lời khen rồi tự bấm sang màn chúc mừng.
          box.innerHTML = String(lesson(list, at, lessonNo, view));
          root.querySelector('[data-stats-box]').innerHTML = String(stats(summary(state)));
          paintVoice();
          box.querySelector(right ? '[data-next]' : '[data-opt]:not([disabled])')?.focus({ preventScroll: true });
          return;
        }
        if (b.hasAttribute('data-next')) {
          at = Math.min(at + 1, list.length - 1);
          view = { missed: [], solved: false };
          paint();
          box.querySelector('[data-done] h2, [data-han]')?.scrollIntoView({ block: 'center', behavior: 'instant' });
        }
      });
    },
  };
}
