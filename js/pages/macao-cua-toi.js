// Macao của tôi (#/macao-cua-toi): một màn hình gom những gì người dùng ĐÃ ghi trên máy này: hạn giấy tờ (#/giay-to), lịch ca và ngày lương (#/lich-ca), mục tiêu (#/muc-tieu), cùng ngày nghỉ lễ của trang Lịch.
// Trang này không có ô nhập nào và không lưu gì: khối nào chưa có dữ liệu thì mời sang đúng trang nhập. Phép gộp và đếm ngày ở core/macao-cua-toi.js.
// Chưa có khối "Giấy tờ đã chụp": trang Chụp là hiểu không lưu ảnh hay bản giải thích nào xuống máy nên không có gì để hiện. Ngày trả tiền nhà cũng chưa có chỗ nào ghi.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasFeature } from '../core/config.js';
import { formatDate, formatPrice as formatNumber, macaoToday } from '../core/format.js';
import { buildHash } from '../core/router.js';
import { dayOf, isoOf } from '../core/lunar.js';
import { readPapers, readGoal } from '../core/mine.js';
import { goalStats } from '../core/muc-tieu.js';
import { nextPayday, paperTile, upcoming, workMonth, isNewHere } from '../core/macao-cua-toi.js';
import { daysLeft } from '../core/papers.js';
import { eventsFrom } from '../data/holidays.js';
import { readBook, readSet } from './lich-ca.js';
import { paperName } from '../ui/papers.js';
import { untilText } from '../ui/lunar-text.js';
import { goalBar, sentLine } from '../ui/muc-tieu.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { gem } from '../ui/sketch.js';
import { topBar } from '../ui/components.js';

const PAY_HREF = buildHash('/lich-ca', { dat: 'ngay-luong' });
const paperHref = (kind) => buildHash('/giay-to', { loai: kind });
const shortDay = (iso) => { const text = formatDate(iso); return /^\d\d\D\d\d\D/.test(text) ? text.slice(0, 5) : text.slice(5); }; // 15/01; tiếng Trung 01/15

/** Một ô số: có số thì hiện số ngày, chưa có thì là lời mời đặt. Ô nào cũng bấm được để tới trang nhập. */
const tile = (href, n, label, invite, isPast = false) => (n === null
  ? html`<a class="mm-tile is-empty" href="${href}">${icon('plus')}<span>${invite}</span></a>`
  : html`<a class="mm-tile ${isPast ? 'is-past' : ''}" href="${href}"><b>${n}</b><span>${label}</span></a>`);
const paperBox = (papers, kind, name, today) => { const p = paperTile(papers, kind, today); return tile(p ? '#/giay-to' : paperHref(kind), p ? p.days : null, p && t(p.isPast ? `mm.tile.${name}Past` : `mm.tile.${name}`), t(`mm.set.${name}`), p?.isPast); };

const eventRow = (e, today) => html`<li class="${e.isPast ? 'is-past' : ''}" data-ev="${e.type}">${icon({ paper: 'id-card', pay: 'coins', holiday: 'calendar' }[e.type])}<b>${shortDay(e.date)}</b>
  <span>${e.type === 'paper' ? t('mm.ev.paper', { name: paperName(e.paper) }) : e.type === 'pay' ? t('mm.ev.pay') : t('mm.ev.holiday', { name: e.name })}</span>
  <small>${e.isPast ? t('paper.past', { n: e.days }) : untilText(dayOf(e.date), dayOf(today))}</small></li>`;

function monthCard(book, today) {
  const set = readSet(book.set);
  const hasErrors = Object.keys(set.errors).some((k) => k !== 'payDay');
  const m = workMonth(book.days, { per: set.per, rate: hasErrors ? null : set.rate, times: set.times, hours: set.hours, days: set.days }, today.slice(0, 7));
  const hours = { hours: formatNumber(m.hours), ot: formatNumber(m.ot) };
  return html`<section class="card mm-card" data-month><h2>${t('mm.month')}</h2>
    ${m.hasDays ? html`<p data-work>${t(m.ot > 0 ? 'mm.workOt' : 'mm.work', hours)}</p>
        <p class="${m.pay ? '' : 'muted'}" data-pay>${m.pay ? html`${t('mm.payEst')} <b>${formatNumber(m.pay.total)} MOP</b>${m.pay.needsRate && html`<small>${t('mm.payNoOt')}</small>`}` : t('mm.payNone')}</p>`
    : html`<p class="muted" data-work-none>${t('mm.monthNone')}</p>`}
    <a class="btn btn-quiet btn-block" href="#/lich-ca">${t('mm.openShifts')}</a></section>`;
}
function goalCard(goal, today) {
  if (!hasFeature('mucTieu')) return '';
  if (!goal) return html`<section class="card mm-card" data-goal-none><h2>${t('mt.short')}</h2><p class="muted">${t('mm.goalNone')}</p><a class="btn btn-quiet btn-block" href="#/muc-tieu">${t('mt.create')}</a></section>`;
  const s = goalStats(goal, today);
  return html`<a class="card mm-card mm-goal" href="#/muc-tieu" data-goal-card><h2>${t('mt.short')}<span>${s.percent}%</span></h2><p class="mm-goal-name">${goal.name}</p>${sentLine(goal, s)}${goalBar(s)}
    <span class="mm-more">${t(s.isDone ? 'mt.doneTitle' : 'mm.goalOpen')}${icon('chevron-right')}</span></a>`;
}

const START = [['#/giay-to', 'm-list', 'c', 'mm.new.papers'], ['#/lich-ca', 'm-cal', 'g', 'mm.new.shifts'], ['#/muc-tieu', 'm-star', 'y', 'mm.new.goal', 'mucTieu']];
const newView = () => html`<section class="qk is-sen ch-intro mm-intro" data-new><img src="assets/brand/sen-chao.svg" alt="" width="64" height="64"><div><h2>${t('mm.new.title')}</h2><p>${t('mm.new.text')}</p></div></section>
  <nav class="me-list mm-start" aria-label="${t('mm.new.start')}">${START.filter(([, , , , flag]) => !flag || hasFeature(flag)).map(([href, name, tone, key]) => html`<a href="${href}">${gem(name, tone)}<span>${t(key)}</span>${icon('chevron-right')}</a>`)}</nav>`;

function view() {
  const today = macaoToday();
  const papers = readPapers();
  const book = readBook();
  const goal = hasFeature('mucTieu') ? readGoal() : null;
  const payday = nextPayday(book.set.payDay, today);
  const holidays = eventsFrom(dayOf(today)).filter((e) => e.official).map((e) => ({ id: e.id, date: isoOf(e.day), name: e.name }));
  const next = upcoming({ papers, payday, holidays }, today);
  if (isNewHere({ papers, days: book.days, payDay: book.set.payDay, goal })) return newView();
  return html`<nav class="mm-tiles" aria-label="${t('mm.tiles')}">${paperBox(papers, 'the-lao-dong', 'card', today)}${paperBox(papers, 'hop-dong-lam', 'contract', today)}${tile(PAY_HREF, payday ? daysLeft(payday, today) : null, t('mm.tile.pay'), t('mm.set.pay'))}</nav>
    <section class="card mm-card" data-next><h2>${t('mm.next')}</h2><ul class="mm-next">${next.map((e) => eventRow(e, today))}</ul>
      ${!papers.length && html`<a class="text-link mm-add" href="#/giay-to">${t('mm.addPaper')}</a>`}</section>
    ${monthCard(book, today)}
    ${goalCard(goal, today)}`;
}

export async function myMacaoPage() {
  return {
    title: t('mm.title'), nav: 'living',
    body: html`${topBar({ title: t('mm.title'), back: '#/song-o-macao' })}
      <div class="mm"><div class="mm-body" data-mm>${view()}</div>
        <p class="muted small only-here">${icon('lock')} ${t('mm.onlyHere')}</p></div>`,
    mount(root, signal) { const box = root.querySelector('[data-mm]'); onNewDay(box, signal, () => { box.innerHTML = String(view()); }); },
  };
}
