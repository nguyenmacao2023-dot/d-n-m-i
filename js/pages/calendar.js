// Lịch Âm – Dương (#/lich): lịch tháng, chi tiết từng ngày và danh sách sự kiện sắp tới. Không gọi mạng.
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';
import { buildHash, parseHash, replaceRoute } from '../core/router.js';
import { toLunar, todayInMacao, dayNumber, dayOf, isoOf, fromDay, FIRST_YEAR, LAST_YEAR } from '../core/lunar.js';
import { say, solarText, monthText, lunarText, yearName, untilText } from '../ui/lunar-text.js';
import { KINDS, eventsOn, eventsFrom, hasMacaoTable, macaoPage, sourceOf } from '../data/holidays.js';

/** Nhãn của sự kiện: "Ngày nghỉ chính thức" chỉ khi có trong lịch chính phủ Macao đã công bố. */
const tags = (e) => html`<span class="ev-tags">${e.kinds.map((k) => html`<i class="ev-tag is-${k}">${t(k === 'macao' && e.civil ? 'cal.kind.civil' : `cal.kind.${k}`)}</i>`)}</span>`;

const valid = (day) => { const { y } = fromDay(day); return y >= FIRST_YEAR && y <= LAST_YEAR; };
function readState() {
  const { ngay, xem, loai } = parseHash().query;
  const today = todayInMacao();
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(ngay ?? '') ? dayOf(ngay) : NaN;
  const day = Number.isFinite(asked) && isoOf(asked) === ngay && valid(asked) ? asked : today;
  return { today, day, list: xem === 'su-kien', kind: KINDS.includes(loai) ? loai : '' };
}
const linkTo = (day, more = {}) => buildHash('/lich', { ngay: isoOf(day), ...more });

function cell(day, state) {
  const { d } = fromDay(day);
  const lunar = toLunar(day);
  const events = eventsOn(day);
  const off = events.some((e) => e.official);
  const label = [solarText(day), t('cal.lunarVi', { date: lunarText(lunar) }), ...events.map((e) => e.name), day === state.today && t('cal.today')].filter(Boolean).join('. ');
  return html`<button class="day ${off ? 'is-off' : ''} ${day === state.today ? 'is-today' : ''}" data-day="${isoOf(day)}" aria-pressed="${String(day === state.day)}" ${day === state.day ? '' : html`tabindex="-1"`}><span class="sr-only">${label}</span>
    <b aria-hidden="true">${d}</b><small aria-hidden="true" class="${lunar.day === 1 ? 'is-first' : ''}">${lunar.day === 1 ? `1/${lunar.month}${lunar.isLeap ? t('lunar.leapShort') : ''}` : lunar.day}</small>
    <span class="dots" aria-hidden="true">${KINDS.filter((k) => events.some((e) => e.kinds.includes(k))).map((k) => html`<i class="is-${k}"></i>`)}</span></button>`;
}
function monthView(state) {
  const { y, m } = fromDay(state.day);
  const first = dayNumber(y, m, 1);
  const count = (m === 12 ? dayNumber(y + 1, 1, 1) : dayNumber(y, m + 1, 1)) - first;
  const lead = (fromDay(first).weekday + 6) % 7; // tuần bắt đầu từ thứ Hai
  const monday = dayNumber(2024, 1, 1);
  return html`<section class="cal card" aria-label="${monthText(y, m)}">
    <div class="cal-head"><button class="icon-btn" data-step="-1" aria-label="${t('cal.prev')}" ${y === FIRST_YEAR && m === 1 ? 'disabled' : ''}>${icon('chevron-left')}</button>
      <h2 aria-live="polite">${monthText(y, m)}</h2>
      <button class="icon-btn" data-step="1" aria-label="${t('cal.next')}" ${y === LAST_YEAR && m === 12 ? 'disabled' : ''}>${icon('chevron-right')}</button></div>
    <div class="cal-week" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => html`<span>${say(monday + i, { weekday: ['en', 'id', 'tl'].includes(lang) ? 'short' : 'narrow' })}</span>`)}</div>
    <div class="cal-grid" data-grid>${Array.from({ length: lead }, () => html`<span></span>`)}${Array.from({ length: count }, (_, i) => cell(first + i, state))}</div>
    <p class="cal-key">${KINDS.map((k) => html`<span><i class="is-${k}"></i>${t(`cal.kind.${k}`)}</span>`)}</p>
    ${hasMacaoTable(y) ? '' : html`<p class="cal-note">${icon('info')}<span>${t('cal.noTable', { year: y })}</span></p>`}
  </section>`;
}

const eventCard = (e) => { const source = sourceOf(e); return html`<article class="ev">${tags(e)}<h3>${e.name}</h3>
  ${e.forName && html`<p>${t('cal.dayOffFor', { name: e.forName })}</p>`}${e.note && html`<p>${e.note}</p>`}
  ${e.official && html`<p class="ev-law">${t(e.must ? 'cal.must' : 'cal.optional')}</p>`}${e.civil && html`<p class="ev-law">${t('cal.civilOnly')}</p>`}
  <p class="ev-names" lang="zh">${[...new Set([e.names.hans, e.names.hant])].join(' · ')}</p>
  ${source && html`<a class="ev-source" href="${source.url}" target="_blank" rel="noopener">${t('cal.source')}: ${source.name}${icon('external-link')}</a>`}</article>`; };

function dayView({ day, today }) {
  const vi = toLunar(day);
  const zh = toLunar(day, 'zh');
  const same = vi.day === zh.day && vi.month === zh.month && vi.isLeap === zh.isLeap;
  const events = eventsOn(day);
  return html`<section class="card day-card" aria-live="polite"><div class="day-head"><button class="icon-btn" data-day-step="-1" aria-label="${t('cal.prevDay')}">${icon('chevron-left')}</button>
      <div><h2>${solarText(day)}</h2>${day === today ? html`<p>${t('cal.today')}</p>` : html`<button class="link" data-today>${t('cal.backToday')}</button>`}</div>
      <button class="icon-btn" data-day-step="1" aria-label="${t('cal.nextDay')}">${icon('chevron-right')}</button></div>
    <dl class="day-facts"><div><dt>${t('cal.vi')}</dt><dd><b>${lunarText(vi)}</b> · ${yearName(vi.year)} · ${t(vi.length === 30 ? 'lunar.long' : 'lunar.short')}</dd></div>
      <div><dt>${t('cal.zh')}</dt><dd><b>${lunarText(zh)}</b>${same ? '' : html` <span class="day-diff">${t('cal.differs')}</span>`}</dd></div></dl>
    ${events.length ? events.map(eventCard) : html`<p class="muted">${t('cal.noEvent')}</p>`}</section>`;
}

function listView({ today, kind }) {
  const events = eventsFrom(today).filter((e) => !kind || e.kinds.includes(kind));
  let month = '';
  return html`<nav class="chips" aria-label="${t('cal.filter')}">${['', ...KINDS].map((k) => html`<a class="chip" data-go href="${buildHash('/lich', { xem: 'su-kien', loai: k })}" ${k === kind ? raw('aria-current="true"') : ''}>${k ? t(`cal.kind.${k}`) : t('filter.all')}</a>`)}</nav>
    ${hasMacaoTable(fromDay(today).y + 1) ? '' : html`<p class="cal-note">${icon('info')}<span>${t('cal.noTable', { year: fromDay(today).y + 1 })}</span></p>`}
    <div class="ev-list">${events.map((e) => { const { y, m, d } = fromDay(e.day); const name = monthText(y, m); const head = name !== month && html`<h2>${name}</h2>`; month = name; const l = toLunar(e.day, e.kinds.includes('vietnam') || !e.kinds.includes('chinese') ? 'vi' : 'zh');
    return html`${head}<a class="ev-row ${e.official ? 'is-off' : ''}" data-go="day" href="${linkTo(e.day)}"><span class="ev-date"><b>${d}</b><small>${say(e.day, { weekday: 'short' })}</small></span><span class="ev-main"><b>${e.name}</b>${tags(e)}<small>${t('lunar.short2', { d: l.day, m: l.month })} · ${untilText(e.day, today)}</small></span>${icon('chevron-right')}</a>`; })}</div>`;
}

const body = (state) => html`<nav class="feed-tabs cal-tabs" aria-label="${t('cal.views')}"><a data-go href="${linkTo(state.day)}" ${state.list ? '' : raw('aria-current="page"')}><span>${t('cal.month')}</span></a><a data-go href="${buildHash('/lich', { xem: 'su-kien' })}" ${state.list ? raw('aria-current="page"') : ''}><span>${t('cal.upcoming')}</span></a></nav>
  ${state.list ? listView(state) : html`<div class="cal-both">${monthView(state)}${dayView(state)}</div>`}`;

export async function calendarPage() {
  const { y } = fromDay(todayInMacao());
  return {
    title: t('cal.title'), nav: 'home',
    body: html`${topBar({ title: t('cal.title') })}<h1 class="sr-only">${t('cal.title')}</h1><div data-cal>${body(readState())}</div>
      <p class="cal-about">${t('cal.about')} <a href="${macaoPage(y)}" target="_blank" rel="noopener">${t('cal.official')}</a></p>`,
    mount(root) {
      const box = root.querySelector('[data-cal]');
      const show = (hash, focus) => { replaceRoute(hash); box.innerHTML = String(body(readState())); if (focus) box.querySelector(focus)?.focus(); };
      const go = (day, focus) => { if (valid(day)) show(linkTo(day), focus); };
      const step = (n) => { // giữ nguyên ngày khi sang tháng; tháng ngắn hơn thì lấy ngày cuối tháng; về đúng tháng này thì chọn hôm nay
        const { today, day } = readState(); const { y: a, m, d } = fromDay(day); const at = a * 12 + m - 1 + n; const ny = Math.floor(at / 12), nm = at % 12 + 1; const now = fromDay(today);
        if (now.y === ny && now.m === nm) return go(today, `[data-step="${n}"]`);
        const last = (nm === 12 ? dayNumber(ny + 1, 1, 1) : dayNumber(ny, nm + 1, 1)) - 1;
        return go(Math.min(dayNumber(ny, nm, d), last), `[data-step="${n}"]`);
      };
      box.addEventListener('click', (e) => {
        const el = e.target.closest('button, a[data-go]');
        if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const state = readState();
        if (el.dataset.go !== undefined) {
          e.preventDefault();
          const href = el.getAttribute('href');
          show(href, el.dataset.go === 'day' ? '.day[aria-pressed=true]' : `[data-go][href="${href}"]`);
          if (el.dataset.go === 'day') window.scrollTo(0, 0);
        } else if (el.dataset.day) go(dayOf(el.dataset.day), `[data-day="${el.dataset.day}"]`);
        else if (el.dataset.step) step(Number(el.dataset.step));
        else if (el.dataset.dayStep) go(state.day + Number(el.dataset.dayStep), `[data-day-step="${el.dataset.dayStep}"]`);
        else if (el.hasAttribute('data-today')) go(state.today, '.day[aria-pressed=true]');
      });
      let { today } = readState();
      const tick = setInterval(() => { // để mở qua nửa đêm thì "Hôm nay" phải sang ngày mới
        if (!box.isConnected) { clearInterval(tick); return; }
        if (readState().today === today || box.contains(document.activeElement)) return;
        ({ today } = readState());
        box.innerHTML = String(body(readState()));
      }, 30000);
      box.addEventListener('keydown', (e) => {
        const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!move || !e.target.closest('.day')) return;
        e.preventDefault(); const day = readState().day + move; go(day, `[data-day="${isoOf(day)}"]`);
      });
    },
  };
}
