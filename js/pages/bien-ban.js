// Biên bản nhận phòng bằng ảnh (#/bien-ban-phong, #/bien-ban-phong/:id). Ngày nhận phòng chụp hiện trạng từng hạng mục, xuất thành ảnh gửi cho bên kia; ngày trả phòng mở lại, chụp mới và so cạnh nhau.
// MỨC 1 (cờ bienBanPhong): mọi thứ chạy trên máy. Biên bản và ảnh nằm trong IndexedDB (services/bien-ban.js), không gọi mạng, không cần đăng nhập.
// MỨC 2 (cờ bienBanChung, chưa nối giao diện): hai bên xác nhận ngay trên web; đề xuất database ở supabase/proposals/bien_ban_phong.sql. Ở đây mới có một dòng "sắp có".
// Chữ người dùng gõ chỉ đi qua html`` (trang) và fillText (ảnh). Dữ liệu và cách xếp tờ ảnh: core/bien-ban.js.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { macaoToday } from '../core/format.js';
import { replaceRoute, refresh, navigate } from '../core/router.js';
import { ITEMS, LABELS_HANT, CURRENCIES } from '../data/bien-ban.js';
import { LIMITS, newRecord, addItem, removeItem, setPhase, progress, hasReturn, compare, exportItems, pagesOf, stampTime, dayText, moneyText, pair, labelsFor, itemNamesFor, sheetLayout, SHEET } from '../core/bien-ban.js';
import * as store from '../services/bien-ban.js';
import { icon } from '../ui/icons.js';
import { shrinkImage } from '../ui/image.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton, notice, emptyState } from '../ui/components.js';
import { photoButton } from '../ui/viewer.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';

const FONT = "'Be Vietnam Pro', 'PingFang TC', 'PingFang SC', 'Noto Sans TC', 'Noto Sans SC', 'Microsoft JhengHei', 'Microsoft YaHei', system-ui, sans-serif";
const HOME = '#/bien-ban-phong';
const label = labelsFor(lang, t);
const nameOf = itemNamesFor(lang, t);
/** Tên hạng mục trên trang: theo ngôn ngữ giao diện (tên in lên ảnh thì đi theo cặp song ngữ của nameOf). */
const shown = (item) => (ITEMS.includes(item.id) ? t(`bb.item.${item.id}`) : item.name);
const newId = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`).replace(/-/g, '').slice(0, 16);
/** Câu báo cho từng kiểu lỗi của kho ảnh trên máy. */
const problemText = (error) => ({ full: t('bb.full'), limit: t('bb.limit', { mb: Math.round(LIMITS.bytes / 1048576) }), none: t('bb.noStore') }[error?.code] ?? t('bb.failed'));
const loadFonts = (words) => Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 30px 'Be Vietnam Pro'`, words).catch(() => {})));
const toBlob = (canvas, quality) => new Promise((done, fail) => { canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('toBlob'))), 'image/jpeg', quality); });

/** Đóng dấu lên ảnh đã thu nhỏ: một dải tối ở mép dưới ghi tên hạng mục, đợt chụp và ngày giờ Macao. Chữ chỉ đi qua fillText. */
async function stamp(src, lines) {
  const image = new Image();
  image.src = src;
  await image.decode();
  await loadFonts(lines.join(' '));
  const canvas = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
  const c = canvas.getContext('2d');
  c.drawImage(image, 0, 0);
  const [w, h] = [canvas.width, canvas.height];
  const size = Math.max(15, Math.min(56, Math.round(w / 24))); // tờ xuất ra thu ảnh còn 480px bề ngang: chữ dấu phải đủ to để vẫn đọc được
  const pad = Math.round(size * 0.6);
  const band = Math.round(size * 1.4) * lines.length + pad;
  c.fillStyle = 'rgb(0 0 0 / .62)';
  c.fillRect(0, h - band, w, band);
  c.fillStyle = '#ffffff'; c.textBaseline = 'top';
  lines.forEach((line, i) => {
    let s = size;
    c.font = `600 ${s}px ${FONT}`;
    const wide = c.measureText(line).width;
    if (wide > w - 2 * pad) { s = Math.max(9, Math.floor(s * (w - 2 * pad) / wide)); c.font = `600 ${s}px ${FONT}`; } // dòng dài thì thu chữ cho vừa bề ngang ảnh
    c.fillText(line, pad, h - band + pad / 2 + i * Math.round(size * 1.4), w - 2 * pad);
  });
  return toBlob(canvas, 0.84);
}

/** Dựng các tờ ảnh xuất ra. Trả về danh sách tệp JPEG, mỗi tờ một tệp. */
async function buildSheets(record, mode) {
  const pages = pagesOf(exportItems(record, mode), mode);
  const madeAt = Date.now();
  await loadFonts([record.room, record.landlord, record.tenant, ...record.items.flatMap((x) => [...nameOf(x), x.in.note, x.out.note]), ...Object.keys(LABELS_HANT).flatMap((k) => label(k, { n: 1, total: 1, time: '0123456789/:' }))].join(' '));
  const files = [];
  for (const [i, items] of pages.entries()) {
    const canvas = document.createElement('canvas');
    let c = canvas.getContext('2d');
    const sheet = sheetLayout({ record, mode, items, page: i + 1, pages: pages.length, label, itemName: nameOf, madeAt, measure: (s, weight, size) => { c.font = `${weight} ${size}px ${FONT}`; return c.measureText(s).width; } });
    [canvas.width, canvas.height] = [sheet.width, sheet.height];
    c = canvas.getContext('2d');
    c.textBaseline = 'top';
    for (const op of sheet.ops) {
      if (op.k === 'rect') { c.fillStyle = op.fill; c.beginPath(); if (op.r) c.roundRect(op.x, op.y, op.w, op.h, op.r); else c.rect(op.x, op.y, op.w, op.h); c.fill(); }
      if (op.k === 'text') { c.font = `${op.weight} ${op.size}px ${FONT}`; c.fillStyle = op.fill; c.fillText(op.text, op.x, op.y); }
      if (op.k === 'photo') {
        // Ảnh nằm trọn trong ô, không cắt bớt: bằng chứng thì không được mất góc nào.
        c.fillStyle = '#e6e2d8'; c.beginPath(); c.roundRect(op.x, op.y, op.w, op.h, 16); c.fill();
        const blob = await store.getPhoto(op.id);
        if (!blob) continue;
        const bitmap = await createImageBitmap(blob);
        const scale = Math.min(op.w / bitmap.width, op.h / bitmap.height);
        const [w, h] = [bitmap.width * scale, bitmap.height * scale];
        c.drawImage(bitmap, op.x + (op.w - w) / 2, op.y + (op.h - h) / 2, w, h);
        bitmap.close();
      }
    }
    files.push(new File([await toBlob(canvas, 0.9)], `bien-ban-phong-${i + 1}.jpg`, { type: 'image/jpeg' }));
  }
  return files;
}

const lockLine = () => html`<p class="muted small only-here">${icon('lock')} ${t('bb.onlyHere')}</p>`;
const peopleLine = (r) => [r.landlord && t('bb.card.landlord', { name: r.landlord }), r.tenant && t('bb.card.tenant', { name: r.tenant }), r.deposit && t('bb.card.deposit', { money: moneyText(r) })].filter(Boolean).join(' · ');
const summary = (r, link) => {
  const { n, total } = progress(r, 'in');
  const body = html`<b>${r.room} · ${t('bb.card.date', { date: dayText(r.date) })}</b>${peopleLine(r) && html`<small>${peopleLine(r)}</small>`}
    ${link && html`<small>${t('bb.card.count', { n, total })}${hasReturn(r) && html` · ${t('bb.card.returned')}`}</small>`}`;
  return link ? html`<a class="card bb-card" href="${HOME}/${r.id}" data-record="${r.id}">${body}</a>` : html`<div class="card bb-card" data-summary>${body}</div>`;
};
const field = (name, text, attrs) => html`<label class="field" data-field="${name}"><span>${text}</span>${attrs}</label>`;

/** Danh sách biên bản của tôi và biểu mẫu lập biên bản mới. ?phong= điền sẵn tên phòng (lối vào từ một tin phòng trọ). */
export async function bienBanPage(_, query = {}) {
  const title = t('bb.title');
  let records = [];
  let broken = null;
  try { records = await store.listRecords(); } catch (error) { broken = error; }
  const room = String(query.phong ?? '').slice(0, LIMITS.room);
  const opened = !records.length || Boolean(room);
  return {
    title, nav: 'living',
    body: html`<div class="bb">${pageHead(title, bellButton())}
      <p class="bb-lead">${t('bb.intro')}</p>
      ${notice(t('bb.notContract'))}
      ${broken ? html`<p class="notice notice-warn" role="alert">${icon('circle-alert')}<span>${problemText(broken)}</span></p>` : html`
      <h2 class="bb-h">${t('bb.mine')}</h2>
      <div class="bb-list" data-list>${records.length ? records.map((r) => summary(r, true)) : html`<p class="muted">${t('bb.none')}</p>`}</div>
      <button type="button" class="btn btn-primary btn-block" data-new ${opened ? 'hidden' : ''}>${icon('plus')}${t('bb.new')}</button>
      <form class="form card tool-form bb-form" novalidate data-form ${opened ? '' : 'hidden'}><h2>${t('bb.new')}</h2>
        ${field('room', t('bb.room'), html`<input name="room" type="text" maxlength="${LIMITS.room}" autocomplete="off" placeholder="${t('bb.roomPh')}" value="${room}">`)}
        ${field('date', t('bb.date'), html`<input name="date" type="date" value="${macaoToday()}">`)}
        ${field('landlord', t('bb.landlord'), html`<input name="landlord" type="text" maxlength="${LIMITS.person}" autocomplete="off">`)}
        ${field('tenant', t('bb.tenant'), html`<input name="tenant" type="text" maxlength="${LIMITS.person}" autocomplete="off">`)}
        <div class="field-row">${field('deposit', t('bb.deposit'), html`<input name="deposit" type="text" inputmode="decimal" maxlength="16" autocomplete="off">`)}
          ${field('currency', t('bb.currency'), html`<select name="currency">${CURRENCIES.map((c) => html`<option value="${c}">${c}</option>`)}</select>`)}</div>
        <p class="error bb-error" role="alert" data-error></p>
        <button type="submit" class="btn btn-primary btn-block">${t('bb.create')}</button></form>`}
      ${lockLine()}</div>`,
    mount(root) {
      const form = root.querySelector('[data-form]');
      if (!form) return;
      root.querySelector('[data-new]').addEventListener('click', (e) => { e.currentTarget.hidden = true; form.hidden = false; form.elements.room.focus(); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = Object.fromEntries(new FormData(form));
        const made = newRecord(input, { id: newId(), count: records.length });
        for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
        const say = (text) => { form.querySelector('[data-error]').textContent = text; };
        if (made.error) {
          say(t(`bb.err.${made.error}`, { n: LIMITS.records }));
          const bad = form.elements[made.error];
          if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); }
          return;
        }
        try { await store.saveRecord(made.record); } catch (error) { say(problemText(error)); return; }
        navigate(`${HOME}/${made.record.id}`);
      });
    },
  };
}

const TILE = { done: 'check', issue: 'circle-alert', todo: 'plus' };
const picker = (name, text, iconName, cls, capture) => html`<label class="btn ${cls} ch-pick">${icon(iconName)}<span>${text}</span><input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" data-file="${name}" ${capture ? html`capture="environment"` : ''}></label>`;
const shot = (item, phase, title) => (item[phase].photo
  ? photoButton(html`<img data-photo="${item[phase].photo}" alt="${t(phase === 'in' ? 'bb.altIn' : 'bb.altOut', { name: title })}">`, title, 'bb-photo')
  : html`<span class="bb-photo is-empty">${t('bb.noPhoto')}</span>`);
const stateWord = (phase) => phase.state && html`<b class="bb-state-${phase.state}">${t(`bb.x.${phase.state}`)}</b>`;

/** Một biên bản: chụp từng hạng mục, xuất ảnh, chụp trả phòng và so, xóa. */
export async function bienBanViewPage({ id }, query = {}) {
  const title = t('bb.title');
  let record = null;
  let broken = null;
  try { record = await store.getRecord(id); } catch (error) { broken = error; }
  if (!record) {
    return { title, nav: 'living', body: html`<div class="bb">${pageHead(title, bellButton())}${emptyState({ iconName: 'circle-alert', title: broken ? problemText(broken) : t('bb.gone'), text: t('bb.onlyHere'), action: html`<a class="btn btn-primary" href="${HOME}">${t('bb.back')}</a>` })}</div>` };
  }
  let mode = query.tra ? 'out' : 'in';
  let open = null; // hạng mục đang mở để chụp và ghi chú
  let adding = false;
  let problem = '';
  let busy = false;
  let sheets = null; // { files, urls } của lần xuất gần nhất

  const tile = (item) => {
    const p = item[mode];
    const kind = !p.photo ? 'todo' : p.state === 'issue' ? 'issue' : 'done';
    return html`<button type="button" class="bb-tile is-${kind}" data-item="${item.id}" aria-expanded="${open === item.id ? 'true' : 'false'}">${icon(TILE[kind])}<b>${shown(item)}</b></button>`;
  };
  const editor = (item) => {
    const p = item[mode];
    const name = shown(item);
    return html`<div class="bb-edit" data-edit="${item.id}">
      <h3>${name}</h3>
      ${problem && html`<p class="notice notice-warn" role="alert">${icon('circle-alert')}<span>${problem}</span></p>`}
      ${mode === 'out' ? html`<div class="bb-pair"><figure>${shot(item, 'in', name)}<figcaption>${t('bb.x.in')}${item.in.photo && html` · ${stateWord(item.in)}`}${item.in.note && html`<br>${item.in.note}`}</figcaption></figure>
        <figure>${shot(item, 'out', name)}<figcaption>${t('bb.x.out')}</figcaption></figure></div>` : html`<div class="bb-one">${shot(item, 'in', name)}</div>`}
      <div class="ch-picks" data-picks ${busy ? 'hidden' : ''}>${picker('camera', t(p.photo ? 'bb.retake' : 'bb.take'), 'camera', p.photo ? 'btn-quiet' : 'btn-primary', true)}${picker('library', t('bb.choose'), 'image-plus', 'btn-quiet', false)}</div>
      ${busy && html`<p class="muted" role="status">${t('bb.saving')}</p>`}
      <div class="bb-states" role="group" aria-label="${t('bb.state')}"><span>${t('bb.state')}</span>
        ${['ok', 'issue'].map((s) => html`<button type="button" class="chip" data-state="${s}" aria-pressed="${p.state === s ? 'true' : 'false'}">${t(`bb.x.${s}`)}</button>`)}</div>
      <label class="field"><span>${t('bb.note')}</span><textarea name="note" rows="2" maxlength="${LIMITS.note}" placeholder="${t('bb.notePh')}" autocomplete="off">${p.note}</textarea></label>
      ${(p.photo || !ITEMS.includes(item.id)) && html`<div class="btn-row bb-drops">${p.photo && html`<button type="button" class="btn btn-quiet" data-drop-photo>${t('bb.dropPhoto')}</button>`}${!ITEMS.includes(item.id) && html`<button type="button" class="btn btn-quiet" data-drop-item>${t('bb.dropItem')}</button>`}</div>`}
    </div>`;
  };
  const compareBox = () => {
    const { rows, changed, missing } = compare(record);
    if (!rows.length) return '';
    return html`<section class="card bb-sec" data-compare><h2>${t('bb.compare')}</h2>
      <p class="bb-sum" data-sum>${t('bb.cmp.sum', { n: changed, m: missing })}</p>
      <ul class="bb-cmp">${rows.map(({ id: itemId, status }) => { const item = record.items.find((x) => x.id === itemId); const name = shown(item);
    return html`<li data-row="${itemId}" data-status="${status}"><b>${name}</b><span class="bb-tag is-${status}">${t(`bb.cmp.${status}`)}</span>
        <div class="bb-pair"><figure>${shot(item, 'in', name)}<figcaption>${t('bb.x.in')}${item.in.photo && html` · ${stateWord(item.in)}`}${item.in.note && html`<br>${item.in.note}`}</figcaption></figure>
        <figure>${shot(item, 'out', name)}<figcaption>${t('bb.x.out')}${item.out.photo && html` · ${stateWord(item.out)}`}${item.out.note && html`<br>${item.out.note}`}</figcaption></figure></div></li>`; })}</ul></section>`;
  };
  const sheetBox = () => sheets && html`<div class="bb-sheets" data-sheets><p role="status">${t('bb.exported', { n: sheets.files.length })}</p>
    <div class="bb-pages">${sheets.urls.map((url, i) => photoButton(html`<img src="${url}" alt="${t('bb.sheetAlt', { n: i + 1 })}">`, t('bb.sheetAlt', { n: i + 1 }), 'bb-page'))}</div>
    <div class="btn-row bb-do">${navigator.canShare?.({ files: sheets.files }) && html`<button type="button" class="btn btn-primary" data-send>${icon('send')}${t('bb.send')}</button>`}
      ${sheets.urls.map((url, i) => html`<a class="btn btn-quiet" data-save download="${sheets.files[i].name}" href="${url}">${icon('download')}${sheets.urls.length > 1 ? t('bb.saveN', { n: i + 1 }) : t('bb.save')}</a>`)}</div></div>`;
  const view = () => {
    const { n, total } = progress(record, mode);
    const item = record.items.find((x) => x.id === open);
    return html`${summary(record, false)}
      <div class="chips bb-modes" role="group" aria-label="${t('bb.modes')}">${['in', 'out'].map((m) => html`<button type="button" class="chip" data-phase="${m}" aria-pressed="${mode === m ? 'true' : 'false'}">${t(`bb.mode.${m}`)}</button>`)}</div>
      <section class="card bb-sec"><h2 data-count>${t(mode === 'out' ? 'bb.shotsOut' : 'bb.shots', { n, total })}</h2>
        <div class="bb-grid" data-grid>${record.items.map(tile)}${record.items.length < LIMITS.items && html`<button type="button" class="bb-tile is-add" data-add aria-expanded="${adding ? 'true' : 'false'}">${icon('plus')}<b>${t('bb.add')}</b></button>`}</div>
        ${adding && html`<form class="bb-add" data-add-form novalidate><label class="field"><span>${t('bb.addName')}</span><input name="name" type="text" maxlength="${LIMITS.name}" autocomplete="off" placeholder="${t('bb.addPh')}"></label><button type="submit" class="btn btn-primary">${t('bb.addDo')}</button></form>`}
        ${item ? editor(item) : html`<p class="muted bb-hint">${t(mode === 'out' ? 'bb.outText' : 'bb.shotsHint')}</p>`}
      </section>
      ${mode === 'out' && compareBox()}
      <section class="card bb-sec"><h2>${t('bb.confirmTitle')}</h2><p>${t('bb.confirmText')}</p>
        <button type="button" class="btn btn-primary btn-block" data-export>${t(mode === 'out' ? 'bb.exportOut' : 'bb.export')}</button>
        ${sheetBox()}
        <p class="muted bb-soon" data-soon>${t('bb.soon')}</p></section>
      ${mode === 'in' && html`<section class="card bb-sec"><h2>${t('bb.outTitle')}</h2><p>${t('bb.outText')}</p><button type="button" class="btn btn-quiet btn-block" data-phase="out">${t('bb.outStart')}</button></section>`}`;
  };

  return {
    title, nav: 'living',
    body: html`<div class="bb">${pageHead(title, bellButton())}
      <a class="text-btn bb-back" href="${HOME}">${icon('chevron-left')}${t('bb.back')}</a>
      <div data-body>${view()}</div>
      ${notice(t('bb.notContract'))}
      <button type="button" class="btn btn-quiet btn-block bb-delete" data-delete>${icon('trash-2')}${t('bb.delete')}</button>
      ${lockLine()}</div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-body]');
      const urls = new Map(); // mã ảnh -> địa chỉ blob đang dùng trên trang
      const dropSheets = () => { for (const url of sheets?.urls ?? []) URL.revokeObjectURL(url); sheets = null; };
      signal.addEventListener('abort', () => { for (const url of urls.values()) URL.revokeObjectURL(url); dropSheets(); });
      /** Gắn ảnh từ kho trên máy vào các thẻ img vừa vẽ. */
      const fillPhotos = () => {
        for (const img of box.querySelectorAll('img[data-photo]')) {
          const key = img.dataset.photo;
          if (urls.has(key)) { img.src = urls.get(key); continue; }
          store.getPhoto(key).then((blob) => { if (!blob || signal.aborted) return; if (!urls.has(key)) urls.set(key, URL.createObjectURL(blob)); for (const el of box.querySelectorAll(`img[data-photo="${key}"]`)) el.src = urls.get(key); }).catch((error) => console.warn(error));
        }
      };
      const render = () => { if (signal.aborted) return; box.innerHTML = String(view()); fillPhotos(); };
      /* Mọi thay đổi xếp hàng, cái sau tính trên kết quả cái trước, để gõ ghi chú trong lúc ảnh đang lưu không làm mất bên nào. change(biên bản) trả { next, drop }; photo là ảnh mới phải ghi cùng. */
      let queue = Promise.resolve();
      const mutate = (change, photo = null) => (queue = queue.then(async () => {
        const { next, drop = [] } = change(record);
        if (next === record) return true;
        try {
          record = photo ? await store.savePhoto(next, photo, drop) : await store.saveRecord(next, drop);
          for (const key of drop) { URL.revokeObjectURL(urls.get(key) ?? ''); urls.delete(key); }
          problem = ''; dropSheets();
          return true;
        } catch (error) { console.warn(error); problem = problemText(error); toast(problem, 'error'); return false; }
      }));

      async function addPhoto(file, itemId, phase) {
        if (busy) return;
        busy = true; problem = ''; render();
        try {
          const item = record.items.find((x) => x.id === itemId);
          const at = Date.now();
          const blob = await stamp(await shrinkImage(file, LIMITS.side), [`${pair(nameOf(item))} · ${pair(label(phase))}`, `${stampTime(at)} · Chợ Việt Macao`]);
          const photoId = newId();
          const ok = await mutate((r) => {
            const old = r.items.find((x) => x.id === itemId)?.[phase].photo;
            const next = setPhase(r, itemId, phase, { photo: photoId, at, bytes: blob.size });
            return { next: phase === 'out' && !next.outDate ? { ...next, outDate: macaoToday() } : next, drop: old ? [old] : [] };
          }, { id: photoId, blob });
          if (ok) toast(t('bb.saved'));
        } catch (error) { console.warn(error); problem = error instanceof store.StoreError ? problemText(error) : error.message || t('bb.failed'); toast(problem, 'error'); } // shrinkImage báo bằng câu đã dịch sẵn
        busy = false; render();
      }

      box.addEventListener('click', async (e) => {
        const at = (s) => e.target.closest(s);
        const itemId = at('[data-edit]')?.dataset.edit;
        if (at('[data-phase]')) { mode = at('[data-phase]').dataset.phase; adding = false; problem = ''; dropSheets(); render(); if (e.target.closest('.bb-sec')) box.querySelector('.bb-modes').scrollIntoView({ block: 'start' }); return; }
        if (at('[data-item]')) { const pick = at('[data-item]').dataset.item; open = open === pick ? null : pick; adding = false; problem = ''; render(); box.querySelector(`[data-item="${CSS.escape(open ?? pick)}"]`)?.focus(); return; }
        if (at('[data-add]')) { adding = !adding; open = null; render(); box.querySelector('[data-add-form] input')?.focus(); return; }
        if (at('[data-state]') && itemId) { const state = at('[data-state]').dataset.state; await mutate((r) => ({ next: setPhase(r, itemId, mode, { state }) })); render(); box.querySelector(`[data-state="${state}"]`)?.focus(); return; }
        if (at('[data-drop-photo]') && itemId) { await mutate((r) => { const old = r.items.find((x) => x.id === itemId)?.[mode].photo; return { next: setPhase(r, itemId, mode, { photo: null }), drop: old ? [old] : [] }; }); render(); return; }
        if (at('[data-drop-item]') && itemId) { await mutate((r) => { const out = removeItem(r, itemId); return { next: out.record, drop: out.photos }; }); open = null; render(); return; }
        if (at('[data-export]')) { await exportNow(at('[data-export]')); return; }
        if (at('[data-send]') && sheets) {
          try { await navigator.share({ files: sheets.files, text: t('bb.shareText', { room: record.room }) }); } catch (error) { if (error.name !== 'AbortError') toast(t('bb.exportFailed'), 'error'); } // AbortError: người dùng đóng bảng chia sẻ
        }
      });
      async function exportNow(button) {
        await queue; // ghi chú vừa gõ xong phải vào biên bản trước khi dựng ảnh
        if (!exportItems(record, mode).length) { toast(t('bb.exportNone'), 'error'); return; }
        button.disabled = true; button.textContent = t('bb.exporting');
        try {
          const files = await buildSheets(record, mode);
          if (signal.aborted) return;
          dropSheets();
          sheets = { files, urls: files.map((f) => URL.createObjectURL(f)) };
        } catch (error) { console.warn(error); toast(t('bb.exportFailed'), 'error'); }
        render();
        box.querySelector('[data-sheets]')?.scrollIntoView({ block: 'nearest' });
      }
      box.addEventListener('change', (e) => {
        const itemId = e.target.closest('[data-edit]')?.dataset.edit;
        if (!itemId) return;
        if (e.target.matches('input[type=file]')) { const [file] = e.target.files; e.target.value = ''; if (file) addPhoto(file, itemId, mode); return; }
        if (e.target.name === 'note') { const [note, phase] = [e.target.value, mode]; mutate((r) => ({ next: setPhase(r, itemId, phase, { note }) })); }
      });
      box.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!e.target.matches('[data-add-form]')) return;
        const made = addItem(record, e.target.elements.name.value, `rieng-${newId()}`);
        if (made.error) { toast(t(`bb.err.${made.error}`, { n: LIMITS.items }), 'error'); e.target.elements.name.focus(); return; }
        const added = made.record.items.at(-1);
        if (await mutate((r) => { const again = addItem(r, added.name, added.id); return { next: again.record ?? r }; })) { adding = false; open = added.id; }
        render();
        box.querySelector(`[data-item="${added.id}"]`)?.focus();
      });
      root.querySelector('[data-delete]').addEventListener('click', () => {
        const sheet = openSheet(t('bb.delete'), html`<p>${t('bb.deleteAsk')}</p><div class="btn-row"><button type="button" class="btn btn-quiet" data-no>${t('bb.deleteNo')}</button><button type="button" class="btn btn-danger" data-yes>${t('bb.deleteYes')}</button></div>`);
        const asking = new AbortController(); // bảng trượt dùng chung một thẻ: lần hỏi nào gỡ nút nghe của lần đó
        sheet.addEventListener('close', () => asking.abort(), { once: true });
        signal.addEventListener('abort', () => asking.abort());
        sheet.addEventListener('click', async (e) => {
          if (e.target.closest('[data-no]')) { closeSheet(); return; }
          if (!e.target.closest('[data-yes]')) return;
          await queue;
          try { await store.deleteRecord(record); } catch (error) { toast(problemText(error), 'error'); return; }
          closeSheet(); toast(t('bb.deleted'));
          replaceRoute(HOME); refresh();
        }, { signal: asking.signal });
      });
      fillPhotos();
    },
  };
}
