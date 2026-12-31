// Câu tiếng Quảng Đông (#/cau-noi): nghe, đọc theo, hoặc đưa chữ to cho người đối diện xem. Giọng đọc là giọng có sẵn trên máy, không gọi mạng.
import { t, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { html } from '../core/html.js';
import { nearVi } from '../core/jyutping.js';
import { PHRASES } from '../data/phrases.js';
import { icon } from '../ui/icons.js';
import { openSheet } from '../ui/overlay.js';
import { topBar, chipLink } from '../ui/components.js';
import { hasFeature } from '../core/config.js';

const MEANING = { vi: 2, 'zh-CN': 3, en: 4 }[lang];
const PATH = '/cau-noi';
const talker = globalThis.speechSynthesis;
/** Giọng Quảng Đông của máy; nhiều máy Android và Windows không có. */
export const voiceOf = () => talker?.getVoices().find((v) => /^(zh[-_]HK|yue)/i.test(v.lang)) ?? null;
export function speak(text) {
  const voice = voiceOf();
  if (!voice) return;
  talker.cancel();
  const say = new SpeechSynthesisUtterance(text);
  Object.assign(say, { voice, lang: voice.lang, rate: 0.85 });
  talker.speak(say);
}
const reading = (jyutping) => html`${lang === 'vi' && html`<span class="say-vi">${nearVi(jyutping)}</span>`}<span class="say-jp" lang="yue-Latn">${jyutping}</span>`;
const row = (p, at) => html`<li class="phrase card"><button class="phrase-open" data-show="${at}" aria-label="${t('phrase.show', { text: p[MEANING] })}"><span>${p[MEANING]}</span><b lang="zh-HK">${p[0]}</b>${reading(p[1])}</button>
  <button class="icon-btn" data-say="${at}" aria-label="${t('phrase.say', { text: p[MEANING] })}" hidden>${icon('volume-2')}</button></li>`;

export async function phrasesPage(_, query = {}) {
  const group = PHRASES.find((g) => g.id === query.nhom) ?? PHRASES[0];
  return {
    title: t('phrase.title'), nav: 'home',
    body: html`${topBar({ title: t('phrase.title') })}
      ${hasFeature('quangMoiNgay') && html`<a class="tq-line" href="#/tieng-quang-moi-ngay">${icon('m-speak')}<span>${t('tq.line')}</span>${icon('chevron-right')}</a>`}
      <nav class="chips chips-scroll" aria-label="${t('phrase.groups')}">${PHRASES.map((g) => chipLink(t(`phrase.${g.id}`), g === group, PATH, { nhom: g.id }))}</nav>
      ${group.id === 'gap' && html`<p class="notice notice-warn">${icon('alert')}<span>${t('phrase.sos')} <a href="tel:999">999</a> · <a href="tel:120">120</a></span></p>`}
      <p class="muted small">${t('phrase.how')}</p>
      <ul class="phrases">${group.list.map(row)}</ul>
      <p class="muted small" data-no-voice hidden>${t('phrase.noVoice')}</p>
      <p class="muted small">${t(lang === 'vi' ? 'phrase.aboutVi' : 'phrase.about')}</p>`,
    mount(root, signal) {
      const list = root.querySelector('.phrases');
      const active = root.querySelector('.chips-scroll [aria-current]');
      if (active) active.parentElement.scrollLeft = active.offsetLeft - (active.parentElement.clientWidth - active.offsetWidth) / 2;
      const paintVoice = () => {
        const on = Boolean(voiceOf());
        list.querySelectorAll('[data-say]').forEach((b) => { b.hidden = !on; });
        root.querySelector('[data-no-voice]').hidden = on;
      };
      paintVoice();
      // Danh sách giọng thường tới muộn. speechSynthesis còn mãi: gỡ theo trang, không thì trang cũ nằm lại trong bộ nhớ.
      talker?.addEventListener?.('voiceschanged', () => { if (list.isConnected) paintVoice(); }, { signal });
      list.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const p = group.list[Number(b.dataset.say ?? b.dataset.show)];
        if (b.dataset.say) { speak(p[0]); return; }
        const sheet = openSheet(p[MEANING], html`<div class="phrase-big"><b lang="zh-HK">${p[0]}</b>${reading(p[1])}<small>${t('phrase.hand')}</small></div>
          ${voiceOf() && html`<button class="btn btn-primary btn-block" data-say-big>${icon('volume-2')}${t('phrase.listen')}</button>`}`);
        sheet.querySelector('[data-say-big]')?.addEventListener('click', () => speak(p[0]));
      });
    },
  };
}
