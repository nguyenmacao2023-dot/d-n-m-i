// "Chụp là hiểu" (#/chup-la-hieu): chụp một tờ giấy, Sen nói bằng tiếng của bạn giấy gì, cần làm gì, hạn nào; rồi nối sang nhắc hạn, cơ quan, bài pháp luật.
// Ảnh và bản giải thích chỉ nằm trong bộ nhớ của trang (biến `now`), để bấm sang trang cơ quan rồi quay lại vẫn còn; đăng xuất hoặc đóng ứng dụng là mất. Không ghi vào máy hay database.
// Mọi chữ AI trả về đều đi qua html`` nên luôn được mã hóa; không dùng raw().
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, PRIVACY_URL } from '../core/config.js';
import { formatDate, macaoToday } from '../core/format.js';
import { readPapers, writePapers, MAX_PAPERS } from '../core/mine.js';
import { PAPERS } from '../core/papers.js';
import { MAX_PHOTOS, MAX_PHOTO_CHARS, reminderKind, realDay } from '../core/doc-giay.js';
import { getUser, onSessionChange } from '../services/session.js';
import { explainPaper, hasConsent, setConsent } from '../services/giay.js';
import { getOffice } from '../data/gov-places.js';
import { getArticle } from '../data/law.js';
import { icon } from '../ui/icons.js';
import { shrinkImage } from '../ui/image.js';
import { kindName } from '../ui/papers.js';
import { photoButton } from '../ui/viewer.js';
import { topBar, notice } from '../ui/components.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';
import { openGate } from '../ui/auth.js';

const USES = ['office', 'work', 'rent', 'pay', 'medicine', 'door'];
const fresh = () => ({ photos: [], status: 'pick', result: null, error: '', job: null, reminded: [] });
let now = fresh();
onSessionChange(() => { now.job?.abort(); now = fresh(); }); // đăng xuất hay đổi người: bỏ ảnh và bản giải thích ngay

const who = () => getUser()?.id ?? (isDemo ? 'xem-thu' : null);

/** Thu nhỏ tới khi vừa mức máy chủ nhận. Giấy tờ cần nét để đọc chữ nên thử cỡ lớn trước. */
async function fitPhoto(file) {
  for (const side of [1600, 1280, 1000]) {
    const out = await shrinkImage(file, side);
    if (out.length <= MAX_PHOTO_CHARS) return out;
  }
  throw new Error(t('chup.tooBig'));
}

const thumbs = (canDrop) => html`<ul class="ch-photos" data-photos aria-label="${t('chup.photos')}">${now.photos.map((src, i) => html`<li>${photoButton(html`<img src="${src}" alt="${t('chup.photoN', { n: i + 1 })}">`, t('chup.photoN', { n: i + 1 }))}
  ${canDrop && html`<button type="button" class="icon-btn ch-drop" data-drop="${i}" aria-label="${t('chup.drop', { n: i + 1 })}">${icon('x')}</button>`}</li>`)}</ul>`;

const picker = (name, label, iconName, cls, capture) => html`<label class="btn ${cls} ch-pick">${icon(iconName)}<span>${label}</span><input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" data-file="${name}" ${capture ? html`capture="environment"` : html`multiple`}></label>`;

function pickStage() {
  const n = now.photos.length;
  const full = n >= MAX_PHOTOS;
  const quiet = n ? 'btn-quiet' : '';
  return html`${n > 0 && html`${thumbs(true)}<p class="muted ch-count">${t('chup.count', { n, max: MAX_PHOTOS })}</p>`}
    ${now.error && html`<p class="notice notice-warn" role="alert">${icon('circle-alert')}<span>${now.error}</span></p>`}
    ${n > 0 && html`<button type="button" class="btn btn-primary btn-block ch-go" data-read>${icon('sparkles')}${t('chup.read')}</button>`}
    ${!full && html`<div class="ch-picks">${picker('camera', t(n ? 'chup.more' : 'chup.take'), 'camera', n ? quiet : 'btn-primary', true)}${picker('library', t('chup.choose'), 'image-plus', 'btn-quiet', false)}</div>`}
    ${!n && html`<h2 class="bus-h">${t('chup.usesTitle')}</h2><ul class="ch-uses">${USES.map((u) => html`<li>${t(`chup.use.${u}`)}</li>`)}</ul>`}
    <p class="muted small only-here">${icon('lock')} ${t('chup.keepNote')} <a class="text-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t('privacy.title')}</a></p>
    ${hasConsent(who()) && html`<button type="button" class="text-btn" data-revoke>${t('chup.revoke')}</button>`}`;
}

const workStage = () => html`${thumbs(false)}<div class="card ch-wait" role="status"><img src="assets/brand/sen-chao.svg" alt="" width="56" height="56"><div><b>${t('chup.working')}</b><p>${t('chup.workingNote')}</p></div></div>
  <button type="button" class="btn btn-quiet btn-block" data-stop>${t('chup.stop')}</button>`;

const part = (kind, title, body) => html`<section class="ch-part is-${kind}"><h3>${title}</h3>${body}</section>`;
const bullets = (items) => html`<ul>${items.map((x) => html`<li>${x}</li>`)}</ul>`;
const row = (iconName, title, small, attrs) => html`<${attrs.href ? 'a' : 'button'} class="bus-row ch-next" ${attrs.href ? html`href="${attrs.href}"` : html`type="button" data-next="${attrs.next}" data-n="${attrs.n ?? ''}"`}><span class="bus-pin">${icon(iconName)}</span><span class="bus-main"><b>${title}</b>${small && html`<small>${small}</small>`}</span>${icon('chevron-right')}</${attrs.href ? 'a' : 'button'}>`;

function doneStage() {
  const r = now.result;
  const today = macaoToday();
  const offices = r.co_quan.map(getOffice).filter(Boolean);
  const laws = r.bai_luat.map((id) => getArticle(id, today)).filter(Boolean);
  return html`<h2 class="bus-h">${t('chup.original')}</h2>${thumbs(false)}<p class="muted ch-count">${t('chup.compare')}</p>
    ${r.isSample && notice(t('chup.sample'))}
    <p class="notice notice-warn ch-warn">${icon('alert')}<span>${t('chup.mayBeWrong')}</span></p>
    <article class="card ch-result" data-result lang="${lang}">
      ${part('what', t('chup.what'), html`<p>${r.la_gi}</p>`)}
      ${part('todo', t('chup.todo'), r.can_lam.length ? bullets(r.can_lam) : html`<p class="muted">${t('chup.todoNone')}</p>`)}
      ${part('due', t('chup.due'), r.han.length ? html`<ul>${r.han.map((h) => html`<li>${h.ngay && html`<b class="ch-day">${formatDate(h.ngay)}</b> `}${h.viec}</li>`)}</ul>` : html`<p class="muted">${t('chup.dueNone')}</p>`)}
      ${r.can_than.length > 0 && part('care', t('chup.care'), bullets(r.can_than))}
      ${r.khong_ro.length > 0 && part('unsure', t('chup.unsure'), bullets(r.khong_ro))}
    </article>
    <h2 class="bus-h">${t('chup.next')}</h2>
    <div data-nexts>${r.han.map((h, i) => h.ngay && (now.reminded.includes(i)
    ? row('check', t('chup.reminded', { date: formatDate(h.ngay) }), t('chup.remindOpen'), { href: '#/giay-to' })
    : row('bell', t('chup.remind', { date: formatDate(h.ngay) }), t('chup.remindNote'), { next: 'remind', n: i })))}
      ${offices.map((p) => row('landmark', t('chup.office', { name: p.name }), t('chup.officeNote'), { href: p.href }))}
      ${laws.map((a) => row('scale', a.title, t('chup.lawNote'), { href: `#/phap-luat/${a.id}` }))}
      ${row('languages', t('chup.phrases'), t('chup.phrasesNote'), { href: '#/cau-noi' })}
      ${!isDemo && row('message-circle', t('chup.askSen'), t('chup.askSenNote'), { next: 'sen' })}
      ${row('share-2', t('chup.share'), t('chup.shareNote'), { next: 'share' })}</div>
    <button type="button" class="btn btn-quiet btn-block" data-again>${icon('camera')}${t('chup.again')}</button>`;
}

const unreadStage = () => html`${thumbs(false)}<div class="card ch-wait is-unread" role="alert">${icon('image-off')}<div><b>${t('chup.unread')}</b><p>${t('chup.unreadTip')}</p>${now.result.khong_ro.length > 0 && bullets(now.result.khong_ro)}</div></div>
  <button type="button" class="btn btn-primary btn-block" data-again>${icon('camera')}${t('chup.retake')}</button>`;

const STAGES = { pick: pickStage, work: workStage, done: doneStage, unread: unreadStage };
const ERRORS = { too_many: 'chup.limit', not_ready: 'chup.notReady', bad_photo: 'chup.tooBig', too_big: 'chup.tooBig', network: 'error.network', sign_in: 'error.auth' };

/** Bản giải thích dạng chữ để gửi người thân: không kèm ảnh. */
export function shareText(r) {
  const block = (title, items) => (items.length ? `\n\n${title}\n${items.map((x) => `• ${x}`).join('\n')}` : '');
  return `${t('chup.what')}\n${r.la_gi}${block(t('chup.todo'), r.can_lam)}${block(t('chup.due'), r.han.map((h) => (h.ngay ? `${formatDate(h.ngay)}: ${h.viec}` : h.viec)))}${block(t('chup.care'), r.can_than)}${block(t('chup.unsure'), r.khong_ro)}\n\n${t('chup.mayBeWrong')}`;
}

export async function chupHieuPage() {
  return {
    title: t('chup.title'), nav: 'living',
    body: html`${topBar({ title: t('chup.title'), back: '#/song-o-macao' })}<div class="ch">
      <section class="qk is-sen ch-intro"><img src="assets/brand/sen-chao.svg" alt="" width="64" height="64"><div><h2>${t('chup.lead')}</h2><p>${t('chup.leadText')}</p></div></section>
      <form class="form ch-stage" novalidate data-stage></form></div>`,
    mount(root) {
      const stage = root.querySelector('[data-stage]');
      const alive = () => stage.isConnected;
      const paint = (focus = false) => {
        if (!alive()) return;
        stage.innerHTML = String(STAGES[now.status]());
        if (focus) { const first = stage.querySelector('[data-result], [role=status], [role=alert]'); first?.setAttribute('tabindex', '-1'); first?.focus({ preventScroll: true }); first?.scrollIntoView({ block: 'start' }); }
      };

      async function addFiles(files) {
        now.error = '';
        const room = MAX_PHOTOS - now.photos.length;
        if (files.length > room) toast(t('chup.max', { n: MAX_PHOTOS }), 'error');
        for (const file of files.slice(0, room)) {
          try { now.photos.push(await fitPhoto(file)); } catch (error) { toast(error.message, 'error'); }
        }
        paint();
      }

      async function run() {
        const job = new AbortController();
        Object.assign(now, { status: 'work', error: '', job });
        paint(true);
        const mine = () => now.job === job && !job.signal.aborted;
        try {
          const result = await explainPaper(now.photos, lang, { userId: who(), signal: job.signal });
          if (!mine()) return;
          Object.assign(now, { status: result.doc_duoc ? 'done' : 'unread', result, job: null, reminded: [] });
        } catch (error) {
          if (!mine()) return;
          console.warn('Chưa đọc được giấy', error.code ?? error.name); // không ghi nội dung
          Object.assign(now, { status: 'pick', job: null, error: t(ERRORS[error.code] ?? 'chup.failed') });
        }
        paint(true);
      }

      /** Hỏi đồng ý trước lần gửi đầu tiên. Không đồng ý thì không có gì rời khỏi máy. */
      function askConsent() {
        const sheet = openSheet(t('chup.askTitle'), html`<p class="sheet-text">${t('chup.askText')}</p>
          <ul class="ch-ask"><li>${icon('send')}<span>${t('chup.ask1')}</span></li><li>${icon('lock')}<span>${t('chup.ask2')}</span></li><li>${icon('alert')}<span>${t('chup.ask3')}</span></li></ul>
          ${isDemo && notice(t('chup.askDemo'))}
          <p class="muted small"><a class="text-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t('privacy.title')}</a></p>
          <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet" data-no>${t('chup.askNo')}</button><button type="button" class="btn btn-primary" data-yes>${t('chup.askYes')}</button></div>`);
        sheet.querySelector('[data-yes]').addEventListener('click', () => { setConsent(who()); closeSheet(); run(); });
      }
      function start() {
        if (!now.photos.length || now.status !== 'pick') return;
        if (!who()) { openGate(t('chup.needLogin'), () => { paint(); start(); }); return; }
        if (!hasConsent(who())) { askConsent(); return; }
        run();
      }

      function remind(i) {
        const h = now.result.han[i];
        const kind = reminderKind(now.result.loai);
        const sheet = openSheet(t('chup.remindTitle'), html`<form class="form" novalidate data-remind>
          <label class="field"><span>${t('paper.kind')}</span><select name="kind">${PAPERS.map((p) => html`<option value="${p.id}" ${p.id === kind ? html`selected` : ''}>${kindName(p.id)}</option>`)}</select></label>
          <label class="field"><span>${t('paper.date')}</span><input type="date" name="date" min="2020-01-01" max="2099-12-31" value="${h.ngay}" aria-describedby="err-remind"><small>${t('chup.remindCheck')}</small><em class="error" id="err-remind"></em></label>
          <label class="field"><span>${t('paper.note')}</span><input name="name" maxlength="40" autocomplete="off" placeholder="${t('paper.noteExample')}"><small>${t('paper.noNumber')}</small></label>
          <button type="submit" class="btn btn-primary btn-block">${t('paper.save')}</button></form>`);
        sheet.querySelector('[data-remind]').addEventListener('submit', (e) => {
          e.preventDefault();
          const { kind: chosen, date, name } = Object.fromEntries(new FormData(e.currentTarget));
          if (!realDay(date) || date < '2020-01-01' || date > '2099-12-31') { sheet.querySelector('#err-remind').textContent = t('paper.badDate'); return; }
          const all = readPapers();
          if (all.length >= MAX_PAPERS) { toast(t('paper.full', { n: MAX_PAPERS }), 'error'); return; }
          if (!writePapers([...all, { id: crypto.randomUUID(), kind: chosen, date, name: name.trim() }])) { toast(t('saved.failed'), 'error'); return; }
          now.reminded.push(i);
          closeSheet();
          paint();
          toast(t('paper.saved'));
        });
      }

      async function share() {
        const text = shareText(now.result);
        if (navigator.share) { try { await navigator.share({ text }); return; } catch (error) { if (error.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(text); toast(t('chup.copied')); } catch { toast(t('chup.copyFailed'), 'error'); }
      }

      stage.addEventListener('submit', (e) => e.preventDefault());
      stage.addEventListener('change', (e) => {
        const input = e.target.closest('[data-file]');
        if (!input) return;
        const files = [...input.files];
        input.value = '';
        if (files.length) addFiles(files);
      });
      stage.addEventListener('click', (e) => {
        const hit = (name) => e.target.closest(`[data-${name}]`);
        if (hit('drop')) { now.photos.splice(Number(hit('drop').dataset.drop), 1); now.error = ''; paint(); } else if (hit('read')) start();
        else if (hit('stop')) { now.job?.abort(); Object.assign(now, { status: 'pick', job: null }); paint(); } else if (hit('again')) { now = fresh(); paint(); window.scrollTo(0, 0); } else if (hit('revoke')) { setConsent(null); paint(); toast(t('chup.revoked')); } else if (hit('next')) {
          const b = hit('next');
          if (b.dataset.next === 'remind') remind(Number(b.dataset.n));
          if (b.dataset.next === 'share') share();
          if (b.dataset.next === 'sen') import('../ui/sen-talk.js').then((m) => m.openTalk());
        }
      });
      paint();
    },
  };
}
