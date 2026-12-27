// Thanh nhỏ luôn hiện khi "Đi theo mình" đang chạy, ở mọi trang: người dùng không bao giờ quên là mình đang được nhìn thấy, và tắt được ngay.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { refresh } from '../core/router.js';
import { onLive, liveNow, endLive, resumeLive } from '../services/near-live.js';
import { toast } from './overlay.js';

let bar = null;
function paint(live) {
  if (!live) { bar?.remove(); bar = null; return; }
  if (!bar) {
    bar = document.createElement('aside');
    bar.className = 'live-bar';
    bar.setAttribute('aria-label', t('live.bar'));
    bar.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-live-off]');
      if (!b || b.disabled) return;
      b.disabled = true;
      try { await endLive(); toast(t('near.offDone')); if (/^#\/quanh-day/.test(location.hash)) refresh(); } catch (error) { console.warn(error); toast(t('live.offBad'), 'error'); }
    });
    document.body.append(bar);
  }
  bar.dataset.state = live.state;
  bar.innerHTML = String(html`<a href="#/quanh-day"><i aria-hidden="true">🏃</i><span role="status"><b>${live.asks > 0 ? t('live.asks', { n: live.asks }) : t('live.bar')}</b><small>${t(`live.state.${live.state}`)}</small></span></a><button data-live-off>${t('near.off')}</button>`);
}
let isOn = false;
export function initLiveBar() {
  if (!isOn) { isOn = true; onLive(paint); }
  resumeLive();
  paint(liveNow());
}
