import { t, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG } from '../core/config.js';
import { writeStore } from '../core/storage.js';
import { logo, wordmark } from '../ui/components.js';

const BENEFITS = [['search', t('intro.b1')], ['file-text', t('intro.b2')], ['zap', t('intro.b3')], ['users', t('intro.b4')]];

export async function onboardingPage() {
  return {
    title: t('intro.title'), nav: null, bare: true,
    body: html`<section class="intro"><img class="intro-skyline" src="assets/brand/skyline-macao.jpg" alt="">
      <div class="intro-top">${logo()}<h1>${wordmark()}</h1><p>${CONFIG.tagline}</p></div>
      <div class="lang-pick" role="group" aria-label="${t('lang.choose')}">${LANGS.map((l) => html`<button data-action="set-lang" data-id="${l.id}" lang="${l.id}" aria-pressed="${String(l.id === lang)}">${l.name}</button>`)}</div>
      <ul>${BENEFITS.map(([i, text]) => html`<li>${icon(i)}<span>${text}</span></li>`)}</ul>
      <a class="btn btn-primary btn-block" href="#/">${t('intro.start')}${icon('arrow-right')}</a></section>`,
    // Đánh dấu đã xem ngay khi hiện, để lần mở sau vào thẳng trang chủ.
    mount: () => writeStore('introSeen', true),
  };
}
