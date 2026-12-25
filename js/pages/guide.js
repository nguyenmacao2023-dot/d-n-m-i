// Chỉ cách làm (#/tro-ly): vài việc hay hỏi, hướng dẫn từng bước kèm nút mở đúng chỗ. Câu soạn sẵn, chưa dùng AI.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { isDemo } from '../core/config.js';
import { getUser } from '../services/session.js';
import { topBar } from '../ui/components.js';

const TOPICS = [['room', 5, '#/dang-tin'], ['job', 3, '#/danh-muc/viec-lam'], ['chat', 3, '#/kham-pha?tab=mua-ban'], ['pass', 3, '']];
const steps = (id, n) => Array.from({ length: n }, (_, i) => html`<li>${t(`guide.${id}.${i + 1}`)}</li>`);
const go = (id, href) => {
  if (href) return html`<a class="btn btn-primary btn-block" href="${href}">${t(`guide.${id}.go`)}${icon('arrow-right')}</a>`;
  return !isDemo && !getUser() && html`<button class="btn btn-primary btn-block" data-action="login">${t(`guide.${id}.go`)}${icon('arrow-right')}</button>`;
};

export const topicList = (open = '') => html`<div class="faq card guide">${TOPICS.map(([id, n, href]) => html`<details name="guide" data-topic="${id}" ${id === open ? 'open' : ''}><summary>${t(`guide.${id}.q`)}${icon('chevron-right')}</summary><ol>${steps(id, n)}</ol>${go(id, href)}</details>`)}</div>`;

export async function guidePage() {
  return {
    title: t('guide.title'), nav: 'home',
    body: html`${topBar({ title: t('guide.title'), back: '#/' })}<p class="guide-intro">${t('guide.intro')}</p>
      ${topicList()}
      <a class="btn btn-quiet btn-block guide-more" href="#/tai-khoan/tro-giup">${t('guide.more')}</a>`,
  };
}
