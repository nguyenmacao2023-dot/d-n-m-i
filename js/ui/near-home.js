// Ô bản đồ ở trang Chợ: vài bong bóng của người đang chia sẻ quanh đây. Không có ai thì mời người xem mở đầu, không ghi số 0.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { getUser } from '../services/session.js';
import { listNear, moodIcon } from '../services/near.js';

/* Cùng phép chiếu với tools/ban-do-nho.mjs; hình 724 x 340, trong ô thì cắt giữa ngang và 30% dọc như CSS object-position. */
const spotOf = ({ lat, lng }) => [(lng - 113.5130) * 13600 * 0.926, (22.2182 - lat) * 13600];
export async function fillNear(root) {
  const go = root.querySelector('[data-near-go]');
  if (!go || !getUser()) return;
  const near = await listNear().catch(() => null); // ô phụ trên trang chủ: lỗi thì giữ nguyên lời mời, không báo gì
  if (!near) return;
  const { off, items } = near;
  if (!go.isConnected) return;
  if (off) { go.remove(); return; }
  const others = items.filter((n) => !n.isMine);
  go.textContent = others.length ? t('hm.nearN', { n: others.length }) : t(items.length ? 'near.sharing' : 'hm.near');
  const pic = root.querySelector('.home-map-pic');
  const bubbleBox = root.querySelector('[data-near-bubbles]');
  if (!pic || !bubbleBox) return;
  const [w, h] = [pic.clientWidth, pic.clientHeight];
  const scale = Math.max(w / 724, h / 340);
  const taken = [];
  const marks = items.filter((n) => n.lat !== null).flatMap((n) => {
    const [px, py] = spotOf(n);
    const x = px * scale - (724 * scale - w) / 2; const y = py * scale - (340 * scale - h) * 0.3;
    if (x < 20 || x > w - 40 || y < 44 || y > h - 8 || taken.length > 3 || taken.some(([a, b]) => Math.abs(a - x) < 110 && Math.abs(b - y) < 34)) return []; // ngoài khung hoặc đè nhau thì xem trong bản đồ lớn
    taken.push([x, y]);
    return [html`<a class="home-near" href="#/quanh-day/${n.id}" style="${x > w / 2 ? `right:${w - x - 14}px` : `left:${x - 14}px`};top:${y - 30}px"><i>${moodIcon(n.mood)}</i><span>${n.body}</span></a>`];
  });
  bubbleBox.innerHTML = String(html`${marks}`);
}
