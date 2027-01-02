// Chia tiền phòng (#/chia-tien): tiền phòng chia đều, điện nước chia theo số ngày ở. Bảng chỉ giữ trên máy này để tháng sau mở lại.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { hasFeature } from '../core/config.js';
import { getUser } from '../services/session.js';
import { openSheet, closeSheet } from '../ui/overlay.js';
import { localAmount as readAmount, localPrice as readPrice, localText, amountError } from '../core/amount.js';
import { formatPrice as formatNumber } from '../core/format.js';
import { splitBill } from '../core/pay.js';
import { readSplit, writeSplit } from '../core/mine.js';
import { mountAmounts } from '../ui/amount-input.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';

const MAX_PEOPLE = 12;
const BILLS = ['power', 'water', 'other'];
const amountField = (key, value) => html`<label class="field"><span>${t(`split.${key}`)}</span><input name="${key}" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${value ?? ''}" aria-describedby="err-${key}"><em class="error" id="err-${key}"></em></label>`;
const personRow = (p, i, n) => html`<div class="split-person" data-person>
  <input name="name" type="text" maxlength="40" autocomplete="off" value="${p.name}" placeholder="${t('split.personN', { n: i + 1 })}" aria-label="${t('split.nameN', { n: i + 1 })}">
  <input name="days" type="text" inputmode="numeric" autocomplete="off" maxlength="3" value="${p.days}" aria-label="${t('split.daysN', { n: i + 1 })}" aria-describedby="err-days"><span aria-hidden="true">${t('split.day')}</span>
  <button type="button" class="icon-btn" data-remove-person="${i}" aria-label="${t('split.removeN', { n: i + 1 })}" ${n <= 2 ? 'disabled' : ''}>${icon('x')}</button></div>`;

const clean = (saved) => {
  const people = Array.isArray(saved?.people) ? saved.people.slice(0, MAX_PEOPLE).map((p) => ({ name: String(p?.name ?? '').slice(0, 40), days: String(p?.days ?? '30') })) : [];
  return { ...Object.fromEntries(['rent', ...BILLS].map((k) => [k, typeof saved?.[k] === 'string' ? localText(saved[k]) : ''])), people: people.length >= 2 ? people : [{ name: '', days: '30' }, { name: '', days: '30' }] };
};

export async function splitPage(_, query = {}) {
  const start = clean(readSplit());
  const canFriends = hasFeature('banBe') && Boolean(getUser());
  if (readPrice(query.nha).value) start.rent = readPrice(query.nha).text; // mở từ tin tìm trọ
  const n = Number(query.nguoi);
  if (Number.isInteger(n) && n >= 2 && n <= MAX_PEOPLE) {
    while (start.people.length < n) start.people.push({ name: '', days: '30' });
    if (start.people.length > n) start.people = start.people.slice(0, n);
  }
  return {
    title: t('split.title'), nav: 'home',
    body: html`${topBar({ title: t('split.title') })}
      <form class="form card tool-form" novalidate data-split>
        <div class="field-row two">${amountField('rent', start.rent)}${BILLS.map((k) => amountField(k, start[k]))}</div>
        <fieldset class="split-people"><legend>${t('split.people')}</legend><small>${t('split.daysHint')}</small><div data-people></div><em class="error" id="err-days" role="alert"></em>
          <div class="btn-row"><button type="button" class="btn btn-small btn-quiet" data-add-person>${icon('user-plus')}${t('split.add')}</button>
            ${canFriends && html`<button type="button" class="btn btn-small btn-quiet" data-pick-friend>${icon('users')}${t('friends.pickRoommate')}</button>`}</div></fieldset></form>
      <section class="card tool-result" data-result role="status" aria-label="${t('split.result')}"></section>
      <p class="muted small">${t('split.about')}</p>`,
    mount(root) {
      const form = root.querySelector('[data-split]');
      const box = root.querySelector('[data-people]');
      const read = () => ({ ...Object.fromEntries(['rent', ...BILLS].map((k) => [k, form.elements[k].value])), people: [...box.querySelectorAll('[data-person]')].map((row) => ({ name: row.querySelector('[name=name]').value.trim(), days: row.querySelector('[name=days]').value })) });
      const drawPeople = (people) => {
        box.innerHTML = String(html`${people.map((p, i) => personRow(p, i, people.length))}`);
        form.querySelector('[data-add-person]').hidden = people.length >= MAX_PEOPLE;
        const pf = form.querySelector('[data-pick-friend]');
        if (pf) pf.hidden = people.length >= MAX_PEOPLE;
      };
      const paint = () => {
        const v = read();
        const amounts = Object.fromEntries(['rent', ...BILLS].map((k) => { const { value, error } = readPrice(v[k]); form.querySelector(`#err-${k}`).textContent = amountError(error, '', true); setInvalid(form.elements[k], Boolean(error)); return [k, error ? NaN : value ?? 0]; }));
        const days = v.people.map((p) => (/^\d{1,3}$/.test(p.days.trim()) && Number(p.days) <= 366 ? Number(p.days) : NaN));
        box.querySelectorAll('[name=days]').forEach((el, i) => setInvalid(el, Number.isNaN(days[i])));
        const bills = BILLS.reduce((n, k) => n + amounts[k], 0);
        const noDays = bills > 0 && days.every((d) => d === 0);
        form.querySelector('#err-days').textContent = days.some(Number.isNaN) ? t('split.badDays') : noDays ? t('split.noDays') : '';
        const out = root.querySelector('[data-result]');
        if (!(amounts.rent + bills > 0) || days.some(Number.isNaN) || noDays) { out.innerHTML = String(html`<p class="muted">${t('split.start')}</p>`); return; }
        const parts = splitBill({ rent: amounts.rent, bills }, days);
        const total = parts.reduce((n, p) => n + p.total, 0); // cộng từ các phần, để số lẻ dưới 0,1 MOP không làm hai bên lệch nhau
        const nameOf = (i) => v.people[i].name || t('split.personN', { n: i + 1 });
        const text = [t('split.copyTitle', { total: formatNumber(total) }), ...parts.map((p, i) => `${nameOf(i)}: ${formatNumber(p.total)} MOP`)].join('\n');
        out.innerHTML = String(html`<ul class="split-out">${parts.map((p, i) => html`<li><span><b>${nameOf(i)}</b><small>${t('split.detail', { rent: formatNumber(p.rent), bills: formatNumber(p.bills), days: days[i] })}</small></span><strong>${formatNumber(p.total)} MOP</strong></li>`)}</ul>
          <p class="split-sum"><span>${t('split.total')}</span><b>${formatNumber(total)} MOP</b></p>
          <div class="btn-row"><button class="btn btn-quiet" data-action="copy" data-text="${text}">${icon('copy')}${t('split.copy')}</button>
            ${canFriends && html`<button class="btn btn-primary" data-action="send-friend" data-text="${text}" data-title="${t('split.title')}">${icon('users')}${t('friends.sendShort')}</button>`}</div>`);
      };
      let timer;
      const changed = () => { paint(); clearTimeout(timer); timer = setTimeout(() => { if (form.isConnected) writeSplit(read()); }, 300); };
      form.addEventListener('click', async (e) => {
        const pick = e.target.closest('[data-pick-friend]');
        if (pick) {
          const { listFriends } = await import('../services/friends.js');
          const { friends } = await listFriends({ fresh: true }).catch(() => ({ friends: [] }));
          if (!friends.length) { openSheet(t('friends.pickRoommate'), html`<p class="sheet-text">${t('friends.emptyText')}</p><a class="btn btn-primary btn-block" href="#/ban-be" data-action="close-sheet">${t('friends.title')}</a>`); return; }
          const sheet = openSheet(t('friends.pickRoommate'), html`<div class="menu-list">${friends.map((f) => html`<button type="button" data-roommate="${f.displayName}">${icon('user')}<span>${f.displayName}</span></button>`)}</div>`);
          sheet.addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-roommate]');
            if (!b) return;
            const { people } = read();
            const emptyIdx = people.findIndex((p) => !p.name);
            if (emptyIdx >= 0) people[emptyIdx].name = b.dataset.roommate.slice(0, 40);
            else if (people.length < MAX_PEOPLE) people.push({ name: b.dataset.roommate.slice(0, 40), days: '30' });
            closeSheet();
            drawPeople(people);
            changed();
          });
          return;
        }
        const add = e.target.closest('[data-add-person]');
        const remove = e.target.closest('[data-remove-person]');
        if (!add && !remove) return;
        const { people } = read();
        if (add) people.push({ name: '', days: '30' }); else people.splice(Number(remove.dataset.removePerson), 1);
        drawPeople(people);
        changed();
        (add ? box.lastElementChild.querySelector('[name=name]') : form.querySelector('[data-add-person]')).focus();
      });
      mountAmounts(form, (el) => (['rent', ...BILLS].includes(el.name) ? readPrice : el.name === 'days' ? readAmount : null));
      form.addEventListener('input', (e) => { if (!e.isComposing) changed(); });
      form.addEventListener('compositionend', changed);
      form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
      drawPeople(start.people);
      paint();
    },
  };
}
