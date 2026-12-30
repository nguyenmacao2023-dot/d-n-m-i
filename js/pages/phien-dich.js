// Phiên dịch tại chỗ (#/phien-dich): trang thật chưa làm (cờ phienDich). Trang này chỉ nói thật là sắp có và chỉ sang thứ đang dùng được.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';

export async function interpretPage() {
  return {
    title: t('sg.dichLong'), nav: 'living',
    body: html`${topBar({ title: t('sg.dichLong') })}
      <section class="state soon-page"><img src="assets/brand/sen-chao.svg" alt="" width="96" height="96"><h2>${t('pd.soon')}</h2><p>${t('pd.text')}</p>
        <div class="btn-col"><a class="btn btn-primary" href="#/cau-noi">${icon('languages')}${t('pd.phrases')}</a><button type="button" class="btn btn-quiet" data-sen-do="talk">${icon('message-circle')}${t('sg.talkLong')}</button></div></section>`,
  };
}
