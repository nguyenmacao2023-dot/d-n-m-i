// Trang Hỗ trợ (#/ho-tro): nơi người mới vào chợ tới từ mã QR hoặc link trên Facebook. Muốn xem thì bấm một ô là vào mục, không cần tài khoản;
// muốn hỏi thì bấm một câu soạn sẵn, câu đó nằm sẵn trong ô nhắn tin, người dùng tự gửi. Link cũ tới hồ sơ tài khoản hỗ trợ cũng mở trang này (pages/person.js).
import { t, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { SUPPORT_ID } from '../core/config.js';
import { getUser } from '../services/session.js';
import { icon } from '../ui/icons.js';
import { topBar, logo } from '../ui/components.js';
import { gemGrid } from '../ui/sketch.js';

const PLACES = [['#/danh-muc/viec-lam', 'm-work', 'tile.jobs', 'g'], ['#/danh-muc/tim-tro', 'm-home', 'tile.rooms', 'b'], ['#/danh-muc/am-thuc', 'm-food', 'tile.food', 'o'], ['#/danh-muc/thanh-ly', 'm-bag', 'tile.trade', 'v'],
  ['#/xe-buyt', 'm-bus', 'open.bus', 'y'], ['#/ty-gia', 'm-money', 'live.exchange', 'c'], ['#/phap-luat', 'scale', 'support.law', 'r'], ['#/danh-muc', 'm-grid', 'tile.all', 's']];
export const SUPPORT_ASKS = ['support.q1', 'support.q2', 'support.q3', 'support.q4'];

export async function supportPage() {
  const canWrite = SUPPORT_ID && getUser()?.id !== SUPPORT_ID;
  return {
    title: t('support.title'), nav: null,
    body: html`${topBar({ title: t('support.title'), back: '#/' })}<div class="support">
      <header class="support-head">${logo()}<h2>${t('support.hello')}</h2><p>${t('support.text')}</p></header>
      <div class="lang-pick" role="group" aria-label="${t('lang.choose')}">${LANGS.map((l) => html`<button data-action="set-lang" data-id="${l.id}" lang="${l.id}" aria-pressed="${String(l.id === lang)}">${l.name}</button>`)}</div>
      <section class="block"><h2 class="sub-title">${t('support.look')}</h2>${gemGrid(PLACES.map(([href, name, key, tone]) => [href, name, t(key), tone]), t('support.look'))}</section>
      ${canWrite && html`<section class="block"><h2 class="sub-title">${t('support.ask')}</h2>
        <div class="support-asks">${SUPPORT_ASKS.map((key) => html`<button type="button" data-action="chat" data-user="${SUPPORT_ID}" data-text="${t(key)}"><span>${t(key)}</span>${icon('chevron-right')}</button>`)}</div>
        <button type="button" class="btn btn-primary btn-block" data-action="chat" data-user="${SUPPORT_ID}">${icon('message-circle')}${t('support.write')}</button>
        <p class="notice">${icon('lock')}<span>${t('support.safe')}</span></p></section>`}</div>`,
  };
}
