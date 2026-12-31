// Sáng nay ở Macao (#/sang-nay): một lời nhắn riêng cho từng người, gom những gì web đã có thành tối đa năm thẻ ngắn.
// Chọn thẻ và soạn câu là luật soạn sẵn ở js/core/sang-nay.js (không dùng AI); dữ liệu gom ở js/ui/sang-nay.js. Thẻ nào không có gì đáng nói thì không hiện.
// Chưa có thông báo đẩy mỗi sáng: phần đó cần máy chủ chạy theo lịch, và hạn giấy tờ, lịch ca chỉ nằm trên máy nên máy chủ không soạn được.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { morning, checkMorning, watchMorning } from '../ui/sang-nay.js';

/** Một thẻ: câu chính in đậm, một câu phụ. Thẻ thường là một liên kết tới trang gốc; thẻ có nút (tin mới) thì các nút là liên kết. */
function card(c) {
  const text = html`<span class="sn-icon">${icon(c.icon)}</span><p><b>${t(...c.main)}</b> <span>${t(...c.sub)}</span></p>`;
  const tone = c.tone ? `is-${c.tone}` : '';
  if (!c.go) return html`<li><a class="card sn-card ${tone}" href="${c.href}" data-sn-card="${c.id}">${text}${icon('chevron-right')}</a></li>`;
  return html`<li><div class="card sn-card has-go ${tone}" data-sn-card="${c.id}">${text}<div class="sn-go">${c.go.map((g, i) => html`<a class="btn ${i ? 'btn-quiet' : 'btn-primary'}" href="${g.href}">${t(g.key)}</a>`)}</div></div></li>`;
}
function body() {
  const m = morning();
  return html`<header class="sn-hello" data-sn-part="${m.part}"><img src="assets/brand/sen-chao.svg" alt="" width="84" height="84"><h2><span data-sn-hi>${t(...m.hello)}</span> <span data-sn-count>${t(...m.count)}</span></h2></header>
    ${m.cards.length ? html`<ul class="sn-list">${m.cards.map(card)}</ul>`
    : html`<div class="card sn-none" data-sn-none><p>${t('sn.noneText')}</p><a class="btn btn-primary btn-block" href="#/song-o-macao">${t('sn.toLiving')}${icon('chevron-right')}</a></div>`}`;
}

export async function morningPage() {
  return {
    title: t('sn.title'), nav: 'living',
    body: html`<div class="sn">${pageHead(t('sn.title'), bellButton())}
      <div data-sn>${body()}</div>
      <p class="muted sn-about">${t('sn.about')}</p>
      <p class="muted small only-here">${icon('lock')} ${t('sn.onlyHere')}</p></div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-sn]');
      let last = box.innerHTML;
      const paint = () => { const next = String(body()); if (next !== last) box.innerHTML = last = next; };
      watchMorning(() => box.isConnected, paint);
      onNewDay(box, signal, () => { checkMorning(); paint(); });
      checkMorning();
      paint();
    },
  };
}
