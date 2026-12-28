// Nút "Sen nói sai rồi" dưới câu trả lời: nói rõ gửi gì, cho ai; chỉ gửi khi người ta bấm Gửi.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { toast } from './overlay.js';
import { reportSen, canReport, NOTE_MAX } from '../services/sen-sai.js';

/** `asked`: câu đã hỏi. Câu trả lời có giấy tờ hay vị trí của người dùng thì nơi gọi không đưa nút này ra. */
export const wrongButton = (asked) => canReport() && asked && html`<button type="button" class="sen-wrong" data-wrong="${asked}">${t('sen.wrong.button')}</button>`;
const form = html`<form class="sen-wrong-form" novalidate><p>${t('sen.wrong.ask')}</p>
  <input name="note" maxlength="${NOTE_MAX}" autocomplete="off" aria-label="${t('sen.wrong.note')}" placeholder="${t('sen.wrong.note')}">
  <div class="btn-row"><button class="btn btn-primary">${t('sen.send')}</button><button type="button" class="btn btn-quiet" data-wrong-no>${t('sen.wrong.no')}</button></div></form>`;

export function mountWrong(log) {
  log.addEventListener('click', (e) => {
    const button = e.target.closest('[data-wrong]');
    if (button) {
      button.hidden = true;
      button.insertAdjacentHTML('afterend', String(form));
      button.nextElementSibling.scrollIntoView({ block: 'nearest' });
      button.nextElementSibling.elements.note.focus();
    }
    const no = e.target.closest('[data-wrong-no]')?.form;
    if (no) { no.previousElementSibling.hidden = false; no.previousElementSibling.focus(); no.remove(); }
  });
  log.addEventListener('submit', async (e) => {
    const box = e.target.closest('.sen-wrong-form');
    if (!box) return;
    e.preventDefault();
    const send = box.querySelector('.btn-primary');
    if (send.disabled) return;
    send.disabled = true;
    const button = box.previousElementSibling;
    try {
      await reportSen({ question: button.dataset.wrong, answer: box.parentElement.querySelector('[data-said]').textContent, note: box.elements.note.value });
      button.remove();
      box.outerHTML = String(html`<p class="sen-wrong-sent" role="status">${t('sen.wrong.sent')}</p>`);
    } catch (error) {
      send.disabled = false; // chữ đã gõ còn nguyên để gửi lại
      toast(t(error.status === 429 ? 'sen.wrong.limit' : 'sen.error'), 'error');
    }
  });
}
