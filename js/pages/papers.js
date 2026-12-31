// Nhắc hạn giấy tờ (#/giay-to). Danh sách chỉ nằm trên máy này; muốn điện thoại tự nhắc thì đưa vào lịch của máy.
import { t } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { formatDate, macaoToday } from '../core/format.js';
import { buildHash } from '../core/router.js';
import { readPapers, writePapers, MAX_PAPERS } from '../core/mine.js';
import { PAPERS, paperKind, paperState, remindDays, calendarFile } from '../core/papers.js';
import { isDay } from '../services/rules.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { kindName, paperName, paperLeft } from '../ui/papers.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';
import { topBar, emptyState } from '../ui/components.js';

function saveCalendar(p) {
  const today = macaoToday();
  const text = calendarFile(remindDays(p, today).map(([day, n]) => ({ uid: `${p.id}-${n}`, day, title: n ? t('paper.calSoon', { name: paperName(p), n }) : t('paper.calDay', { name: paperName(p) }), note: t('paper.calNote', { date: formatDate(p.date) }) })));
  const file = new File([text], 'nhac-han-giay-to.ics', { type: 'text/calendar' });
  // iPhone: mở bảng chia sẻ để chọn Lịch. Máy khác: tải tệp về, mở tệp là vào lịch.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(t('paper.calDone'));
}

const row = (p, today) => {
  const state = paperState(p, today);
  const { task } = paperKind(p.kind);
  return html`<li class="card paper is-${state}"><div><b>${paperName(p)}</b><small>${t('paper.until', { date: formatDate(p.date) })}</small></div><span class="paper-left">${paperLeft(p, today)}</span>
    <div class="paper-tools">${state !== 'past' && html`<button type="button" class="btn btn-small btn-quiet" data-calendar="${p.id}">${icon('calendar')}${t('paper.toCalendar')}</button>`}
      ${task && html`<a class="btn btn-small btn-quiet" href="${buildHash('/co-quan', { viec: task })}">${icon('landmark')}${t('paper.how')}</a>`}
      <span><button type="button" class="icon-btn" data-edit="${p.id}" aria-label="${t('paper.edit', { name: paperName(p) })}">${icon('pencil')}</button><button type="button" class="icon-btn" data-drop="${p.id}" aria-label="${t('paper.drop', { name: paperName(p) })}">${icon('trash-2')}</button></span></div></li>`;
};

export async function papersPage(_, query = {}) {
  return {
    title: t('paper.title'), nav: 'home',
    body: html`${topBar({ title: t('paper.title') })}
      <div data-list></div>
      <form class="form card" novalidate data-paper><h2 data-form-title>${t('paper.add')}</h2>
        <label class="field" data-field="kind"><span>${t('paper.kind')}</span><select name="kind">${PAPERS.map((p) => html`<option value="${p.id}">${kindName(p.id)}</option>`)}</select></label>
          <label class="field" data-field="date"><span>${t('paper.date')}${star(t('form.required'))}</span><input type="date" name="date" min="2020-01-01" max="2099-12-31" aria-describedby="err-date"><em class="error" id="err-date"></em></label>
        <label class="field" data-field="name"><span>${t('paper.note')}</span><input name="name" maxlength="40" autocomplete="off" placeholder="${t('paper.noteExample')}"><small>${t('paper.noNumber')}</small></label>
        <div class="btn-row"><button type="button" class="btn btn-quiet" data-cancel hidden>${t('room.exactNo')}</button><button type="submit" class="btn btn-primary btn-block" data-save>${t('paper.save')}</button></div></form>
      <p class="muted small only-here">${icon('lock')} ${t('paper.onlyHere')}</p>`,
    mount(root, signal) {
      const form = root.querySelector('[data-paper]');
      const box = root.querySelector('[data-list]');
      let editing = null;
      const error = (text = '') => { form.querySelector('#err-date').textContent = text; setInvalid(form.elements.date, Boolean(text)); };
      const paint = () => {
        const today = macaoToday();
        const all = readPapers();
        box.innerHTML = String(all.length ? html`<ul class="papers">${all.map((p) => row(p, today))}</ul>` : emptyState({ iconName: 'bell', title: t('paper.none'), text: t('paper.noneText') }));
      };
      const setEditing = (p) => {
        editing = p?.id ?? null;
        error();
        form.reset();
        if (p) Object.entries({ kind: p.kind, date: p.date, name: p.name }).forEach(([k, v]) => { form.elements[k].value = v; });
        form.querySelector('[data-form-title]').textContent = p ? t('paper.edit', { name: paperName(p) }) : t('paper.add');
        form.querySelector('[data-cancel]').hidden = !p;
      };
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-calendar], [data-edit], [data-drop]');
        if (!b) return;
        const p = readPapers().find((x) => x.id === (b.dataset.calendar ?? b.dataset.edit ?? b.dataset.drop));
        if (!p) { paint(); return; } // đã bỏ ở tab khác
        if (b.dataset.calendar) saveCalendar(p);
        if (b.dataset.edit) { setEditing(p); form.scrollIntoView({ block: 'center' }); form.elements.date.focus({ preventScroll: true }); }
        if (b.dataset.drop) {
          const sheet = openSheet(t('paper.dropQ'), html`<p class="sheet-text">${t('paper.dropText', { name: paperName(p) })}</p><div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-drop-yes>${t('paper.dropYes')}</button></div>`);
          sheet.querySelector('[data-drop-yes]').addEventListener('click', () => { writePapers(readPapers().filter((x) => x.id !== p.id)); if (editing === p.id) setEditing(null); closeSheet(); paint(); toast(t('paper.dropped')); });
        }
      });
      form.addEventListener('input', () => error());
      form.querySelector('[data-cancel]').addEventListener('click', () => setEditing(null));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const { kind, date, name } = Object.fromEntries(new FormData(form));
        if (!isDay(date) || date < '2020-01-01' || date > '2099-12-31') { error(t('paper.badDate')); form.elements.date.focus(); return; }
        const all = readPapers();
        if (!editing && all.length >= MAX_PAPERS) { toast(t('paper.full', { n: MAX_PAPERS }), 'error'); return; }
        const p = { id: editing ?? crypto.randomUUID(), kind, date, name: name.trim() };
        if (!writePapers([...all.filter((x) => x.id !== p.id), p])) { toast(t('saved.failed'), 'error'); return; }
        setEditing(null);
        paint();
        toast(t('paper.saved'));
      });
      paint();
      onNewDay(box, signal, paint);
      if (PAPERS.some((p) => p.id === query.loai)) form.elements.kind.value = query.loai; // từ trang Macao của tôi: chọn sẵn loại giấy tờ cần ghi
    },
  };
}
