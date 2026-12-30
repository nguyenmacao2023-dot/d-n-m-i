// Thiệp của Sen (#/thiep): chọn dịp, chọn tiếng của người nhận, viết lời nhắn riêng rồi gửi hoặc lưu thành ảnh.
// Mọi thứ chạy trên máy: thiệp vẽ bằng canvas, không gọi mạng, không lưu gì. Lời nhắn riêng chỉ nằm trong ảnh, không nằm trong đường dẫn chia sẻ.
// Đường dẫn #/thiep?dip=&tieng= là bản người nhận mở: thấy tấm thiệp (không có lời nhắn) và nút "Làm thiệp của bạn".
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { OCCASIONS, TONGUES, TONGUE_NAMES, THEMES } from '../data/thiep.js';
import { W, H, NOTE_MAX, cleanNote, occasionFor, tongueFor, cardFromQuery, cardHash, wishOf, otherWishes, layout } from '../core/thiep.js';
import { shareUrl } from '../ui/actions.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { toast } from '../ui/overlay.js';

const FONT = "'Be Vietnam Pro', 'PingFang SC', 'PingFang TC', 'Noto Sans SC', 'Noto Sans TC', 'Microsoft YaHei', 'Microsoft JhengHei', system-ui, sans-serif";
const SEN = 'assets/brand/sen-chao.svg';
const FILE = 'thiep-cua-sen.jpg';
/* Thiệp đang soạn, giữ trong bộ nhớ để quay lại trang không mất. Tải lại trang là hết: không ghi xuống máy. */
const draft = { dip: '', tieng: '', note: '' };

// Hình vẽ SVG phải ghi rõ bề ngang, bề cao, không thì Firefox không vẽ vào ảnh.
let senImage = null;
const loadSen = (size) => (senImage ??= (async () => {
  const r = await fetch(SEN);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent((await r.text()).replace('<svg ', `<svg width="${size}" height="${size}" `))}`;
  await image.decode();
  return image;
})().catch((error) => { senImage = null; throw error; }));

/** Số giả ngẫu nhiên có hạt giống: chấm trang trí của một dịp lần nào vẽ cũng nằm đúng chỗ cũ. */
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Vẽ tấm thiệp vào canvas. Lời nhắn là dữ liệu người dùng: chỉ đi qua fillText, không bao giờ thành HTML. */
async function paint(canvas, card, note) {
  const theme = THEMES[card.dip];
  const words = `Chợ Việt Macao ${wishOf(card)} ${otherWishes(card).join(' ')} ${note}`;
  // Phông chia nhiều tệp theo bộ chữ: phải nạp đúng những chữ sẽ vẽ, không thì chữ có dấu hiện bằng phông khác.
  const [sen] = await Promise.all([loadSen(360).catch((error) => { console.warn(error); return null; }), ...[400, 500, 700].map((w) => document.fonts.load(`${w} 40px 'Be Vietnam Pro'`, words).catch(() => {}))]);
  [canvas.width, canvas.height] = [W, H];
  const c = canvas.getContext('2d');
  const fill = c.createLinearGradient(0, 0, W * 0.35, H);
  fill.addColorStop(0, theme.from); fill.addColorStop(1, theme.to);
  c.fillStyle = fill; c.fillRect(0, 0, W, H);
  // Hai quầng sáng lớn và các chấm nhỏ ở mép trên, mép dưới; phần giữa để trống cho chữ.
  c.fillStyle = 'rgb(255 255 255 / .06)';
  c.beginPath(); c.arc(W - 90, 120, 330, 0, 7); c.fill();
  c.beginPath(); c.arc(70, H - 60, 280, 0, 7); c.fill();
  const next = dice(OCCASIONS.indexOf(card.dip) * 97 + 11);
  for (let i = 0; i < 46; i += 1) {
    const [x, band, r, a] = [next() * W, next(), 4 + next() * 9, 0.25 + next() * 0.5];
    const y = i % 3 === 2 ? H - 20 - band * 110 : 30 + band * 400;
    if (Math.abs(x - W / 2) < 230 && (y < 470 || y > H - 150)) continue; // không chấm lên hình Sen và dòng tên ứng dụng
    c.globalAlpha = a; c.fillStyle = i % 4 === 0 ? '#ffffff' : theme.dot;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgb(255 255 255 / .28)'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(34, 34, W - 68, H - 68, 44); c.stroke();
  // Sen đứng trên một vầng sáng để nổi khỏi nền.
  c.fillStyle = 'rgb(255 255 255 / .14)';
  c.beginPath(); c.arc(W / 2, 270, 196, 0, 7); c.fill();
  if (sen) c.drawImage(sen, W / 2 - 180, 84, 360, 360);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const font = (weight, size) => { c.font = `${weight} ${size}px ${FONT}`; };
  const ink = { wish: theme.ink, others: 'rgb(255 255 255 / .92)', note: '#ffffff' };
  for (const row of layout(card, note, (text, weight, size) => { font(weight, size); return c.measureText(text).width; })) {
    font(row.weight, row.size); c.fillStyle = ink[row.kind]; c.fillText(row.text, W / 2, row.y);
  }
  font(500, 34); c.fillStyle = 'rgb(255 255 255 / .82)'; c.fillText('Chợ Việt Macao', W / 2, H - 78);
}
const toBlob = (canvas) => new Promise((done, fail) => { canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('toBlob'))), 'image/jpeg', 0.92); });

const chip = (name, id, label, on) => html`<button type="button" class="chip" data-${name}="${id}" aria-pressed="${on ? 'true' : 'false'}" ${name === 'tieng' ? html`lang="${id}"` : ''}>${label}</button>`;
/** Chữ mô tả tấm thiệp cho máy đọc màn hình, vì thiệp là một hình vẽ. */
const alt = (card, note) => [t('thiep.alt', { wish: wishOf(card) }), cleanNote(note)].filter(Boolean).join(' ');
const cardBox = (card, note) => html`<canvas class="thiep-card" data-card width="${W}" height="${H}" role="img" aria-label="${alt(card, note)}"></canvas>`;

/** Bản người nhận mở từ đường dẫn: tấm thiệp, rồi lời mời tự làm một tấm. */
function receivedPage(card) {
  const title = t('thiep.title');
  return {
    title, nav: 'living',
    body: html`<div class="thiep">${pageHead(title, bellButton())}
      <p class="thiep-lead">${t('thiep.got')}</p>
      ${cardBox(card, '')}
      <a class="btn btn-primary btn-block" href="#/thiep" data-make>${icon('m-pen')}${t('thiep.make')}</a>
      <p class="muted small">${t('thiep.hint')}</p></div>`,
    mount(root) {
      const canvas = root.querySelector('[data-card]');
      paint(canvas, card, '').then(() => { Object.assign(canvas.dataset, { dip: card.dip, tieng: card.tieng, drawn: '1' }); }).catch((error) => { console.warn(error); toast(t('thiep.failed'), 'error'); });
      // Người nhận bấm làm thiệp thì bắt đầu từ đúng dịp vừa xem.
      root.querySelector('[data-make]').addEventListener('click', () => { Object.assign(draft, { dip: card.dip, note: '' }); });
    },
  };
}

export async function thiepPage(_, query = {}) {
  const got = cardFromQuery(query);
  if (got) return receivedPage(got);
  draft.dip ||= occasionFor();
  draft.tieng ||= tongueFor(lang);
  const title = t('thiep.title');
  return {
    title, nav: 'living',
    body: html`<div class="thiep">${pageHead(title, bellButton())}
      <div class="chips chips-wrap thiep-chips" role="group" aria-label="${t('thiep.pickDay')}">${OCCASIONS.map((id) => chip('dip', id, t(`thiep.dip.${id}`), id === draft.dip))}</div>
      <h2 class="thiep-h">${t('thiep.pickTongue')}</h2>
      <div class="chips chips-wrap thiep-chips" role="group" aria-label="${t('thiep.pickTongue')}">${TONGUES.map((id) => chip('tieng', id, TONGUE_NAMES[id], id === draft.tieng))}</div>
      ${cardBox(draft, draft.note)}
      <label class="field thiep-note"><span>${t('thiep.note')}</span><textarea name="note" rows="2" maxlength="${NOTE_MAX}" placeholder="${t('thiep.notePh')}" autocomplete="off">${draft.note}</textarea><small data-count>${t('thiep.count', { n: [...draft.note].length, max: NOTE_MAX })}</small></label>
      <div class="btn-row thiep-do"><button type="button" class="btn btn-primary" data-send hidden>${t('thiep.send')}</button><a class="btn btn-quiet" data-save download="${FILE}" href="#/thiep" aria-disabled="true">${t('thiep.save')}</a></div>
      <button type="button" class="btn btn-quiet btn-block" data-action="copy" data-text="${shareUrl(cardHash(draft))}" data-link>${icon('copy')}${t('thiep.copy')}</button>
      <p class="muted small">${t('thiep.hint')}</p>
      <p class="muted small only-here">${icon('lock')} ${t('thiep.onlyHere')}</p></div>`,
    mount(root, signal) {
      const canvas = root.querySelector('[data-card]');
      const [send, save, link, input, count] = ['[data-send]', '[data-save]', '[data-link]', 'textarea', '[data-count]'].map((s) => root.querySelector(s));
      let file = null;
      let turn = 0;
      let timer = 0;
      let ready = Promise.resolve();
      /* Vẽ lại rồi đổi tệp ảnh cho hai nút. Người dùng gõ tiếp trong lúc đang vẽ thì bản vẽ cũ bị bỏ. */
      const render = () => {
        const mine = turn += 1;
        const [card, note] = [{ dip: draft.dip, tieng: draft.tieng }, draft.note];
        canvas.setAttribute('aria-label', alt(card, note));
        link.dataset.text = shareUrl(cardHash(card));
        ready = (async () => {
          const sheet = document.createElement('canvas');
          await paint(sheet, card, note);
          if (mine !== turn || signal.aborted) return;
          const blob = await toBlob(sheet);
          if (mine !== turn || signal.aborted) return;
          canvas.getContext('2d').drawImage(sheet, 0, 0);
          Object.assign(canvas.dataset, { dip: card.dip, tieng: card.tieng, drawn: String(mine) });
          file = new File([blob], FILE, { type: 'image/jpeg' });
          URL.revokeObjectURL(save.dataset.url ?? '');
          save.dataset.url = save.href = URL.createObjectURL(blob);
          save.removeAttribute('aria-disabled');
          // Máy gửi được tệp ảnh thì gửi ảnh; không thì gửi đường dẫn; không có cả hai thì không hiện nút.
          send.hidden = !(navigator.canShare?.({ files: [file] }) || navigator.share);
        })().catch((error) => { console.warn(error); if (mine === turn && !signal.aborted) toast(t('thiep.failed'), 'error'); });
        return ready;
      };
      signal.addEventListener('abort', () => { clearTimeout(timer); URL.revokeObjectURL(save.dataset.url ?? ''); });
      root.querySelector('.thiep').addEventListener('click', async (e) => {
        const pick = e.target.closest('button[data-dip], button[data-tieng]');
        if (pick) {
          const name = pick.dataset.dip ? 'dip' : 'tieng';
          draft[name] = pick.dataset[name];
          for (const b of root.querySelectorAll(`button[data-${name}]`)) b.setAttribute('aria-pressed', String(b === pick));
          render();
          return;
        }
        if (e.target.closest('[data-save]') && !file) { e.preventDefault(); return; } // ảnh chưa vẽ xong
        if (!e.target.closest('[data-send]')) return;
        if (timer) { clearTimeout(timer); timer = 0; render(); } // vừa gõ xong đã bấm Gửi: vẽ ngay bản có lời nhắn mới nhất
        await ready;
        if (!file) return;
        const url = shareUrl(cardHash(draft));
        const text = wishOf(draft);
        try { await navigator.share(navigator.canShare?.({ files: [file] }) ? { files: [file], text: `${text} ${url}` } : { title: t('thiep.title'), text, url }); } catch (error) { if (error.name !== 'AbortError') toast(t('thiep.failed'), 'error'); } // AbortError: người dùng đóng bảng chia sẻ
      });
      input.addEventListener('input', () => {
        draft.note = cleanNote(input.value);
        count.textContent = t('thiep.count', { n: [...draft.note].length, max: NOTE_MAX });
        clearTimeout(timer);
        timer = setTimeout(() => { timer = 0; render(); }, 250);
      });
      render();
    },
  };
}
