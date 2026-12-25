// Chỉ cách làm (#/tro-ly và bảng của trợ lý Sen): việc hay hỏi, từng bước kèm nút mở đúng chỗ, có ô gõ để tìm. Câu soạn sẵn, chưa dùng AI.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { isDemo, hasFeature } from '../core/config.js';
import { getUser } from '../services/session.js';
import { topBar } from '../ui/components.js';
import { TOPICS, LABELS } from '../data/guide.js';
import { TOURS } from '../data/tours.js';
import { speak, speakButton, stopSpeaking } from '../ui/speak.js';

const go = ({ id, href }) => {
  const label = () => html`${t(`guide.${id}.go`)}${icon('arrow-right')}`;
  if (href === 'login') return !isDemo && !getUser() && html`<button class="btn btn-primary btn-block" data-action="login">${label()}</button>`;
  return href && html`<a class="btn btn-primary btn-block" href="${href}">${label()}</a>`;
};

export function topicList(open = '', search = true) {
  const names = Object.fromEntries(Object.entries(LABELS).map(([name, key]) => [name, t(key)]));
  const topics = TOPICS.filter((x) => !x.feature || hasFeature(x.feature));
  return html`<div data-guide>${search && html`<input class="guide-search" type="search" autocomplete="off" aria-label="${t('guide.search')}" placeholder="${t('guide.search')}">`}
    <div class="faq card guide">${topics.map((x) => html`<details name="guide" data-topic="${x.id}" ${x.id === open ? 'open' : ''}><summary>${t(`guide.${x.id}.q`)}${icon('chevron-right')}</summary><ol>${Array.from({ length: x.steps }, (_, i) => html`<li>${t(`guide.${x.id}.${i + 1}`, names)}</li>`)}</ol>${TOURS[x.id] && html`<button type="button" class="btn btn-primary btn-block" data-tour="${x.id}">👉 ${t('sen.tour.start')}</button>`}${speakButton()}${go(x)}</details>`)}</div>
    <p class="guide-none" role="status" hidden>${t('guide.none')}</p></div>`;
}

// Gõ có dấu hay không dấu đều tìm ra.
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
export function mountGuide(root) {
  const box = root.querySelector('[data-guide]');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-speak]');
    if (b) speak(b, [...b.closest('details').querySelectorAll('summary, li')].map((x) => x.textContent).join('. '));
  });
  box.addEventListener('toggle', stopSpeaking, true); // đổi sang việc khác thì thôi đọc
  box.querySelector('.guide-search')?.addEventListener('input', (e) => {
    const words = plain(e.target.value).split(/\s+/).filter(Boolean);
    let found = 0;
    box.querySelectorAll('[data-topic]').forEach((d) => {
      const text = plain(d.textContent);
      d.hidden = !words.every((w) => text.includes(w));
      found += d.hidden ? 0 : 1;
    });
    box.querySelector('.guide').hidden = !found;
    box.querySelector('.guide-none').hidden = Boolean(found);
  });
}

export async function guidePage() {
  return {
    title: t('guide.title'), nav: 'home', mount: mountGuide,
    body: html`${topBar({ title: t('guide.title'), back: '#/' })}<p class="guide-intro">${t('guide.intro')}</p>${topicList()}
      <a class="btn btn-quiet btn-block guide-more" href="#/tai-khoan/tro-giup">${t('guide.more')}</a>`,
  };
}
