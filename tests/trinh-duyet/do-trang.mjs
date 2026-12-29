// Các phép đo chạy bên trong trang. Mỗi hàm tự đứng một mình vì được gửi nguyên văn vào trình duyệt; trả về danh sách lỗi, rỗng là đạt.

/** Trang rộng hơn màn hình, hoặc có phần tử lòi ra ngoài mà không nằm trong khung cuộn ngang. */
/** Đo bố cục sau khi phông chữ của trang đã tải xong: máy chậm mà đo sớm thì đo nhầm phông thay thế. */
export const fontsReady = () => (document.body.offsetWidth, document.fonts.ready.then(() => true));

export function sideways() {
  const wide = document.documentElement.clientWidth;
  const describe = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} "${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const out = [];
  if (document.documentElement.scrollWidth > wide + 1) out.push(`trang rộng ${document.documentElement.scrollWidth}/${wide}px`);
  for (const e of document.querySelectorAll('#main *, #nav *')) {
    if (out.length > 3) break;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('svg, [hidden], .sr-only')) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || (r.right <= wide + 1 && r.left >= -1)) continue;
    let held = false;
    for (let up = e.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowX !== 'visible') { const b = up.getBoundingClientRect(); held = b.right <= wide + 1 && b.left >= -1; if (held) break; }
    if (!held) out.push(`${describe(e)} từ ${Math.round(r.left)} tới ${Math.round(r.right)}/${wide}px`);
  }
  return out;
}

/** Nút, liên kết, ô nhập không có tên; ảnh thiếu alt; mã id trùng; aria trỏ vào chỗ không có. */
export function nameless() {
  const out = new Set();
  const text = (e) => { const c = e.cloneNode(true); c.querySelectorAll('[aria-hidden=true], svg, [hidden]').forEach((x) => x.remove()); return `${c.textContent} ${[...c.querySelectorAll('img')].map((i) => i.alt).join(' ')}`.trim(); };
  const by = (e, attr) => (e.getAttribute(attr) ?? '').split(/\s+/).filter(Boolean);
  const name = (e) => by(e, 'aria-labelledby').map((i) => document.getElementById(i)?.textContent ?? '').join(' ').trim() || e.getAttribute('aria-label')?.trim() || (e.labels?.length ? [...e.labels].map(text).join(' ').trim() : '') || (e.matches('button, a, summary, [role]') ? text(e) : '') || e.title?.trim() || '';
  const show = (e) => e.outerHTML.replace(/\s+/g, ' ').slice(0, 130);
  for (const e of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch]')) if (e.checkVisibility() && !e.closest('[aria-hidden=true]') && !name(e)) out.add(`không có tên: ${show(e)}`);
  for (const e of document.querySelectorAll('img:not([alt])')) out.add(`ảnh thiếu alt: ${show(e)}`);
  for (const e of document.querySelectorAll('dialog[open], [role=dialog]')) if (!name(e)) out.add(`hộp thoại không có tên: ${show(e)}`);
  const ids = [...document.querySelectorAll('[id]')].filter((e) => !e.closest('svg')).map((e) => e.id);
  ids.filter((x, i) => ids.indexOf(x) !== i).forEach((x) => out.add(`id trùng: ${x}`));
  for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) for (const e of document.querySelectorAll(`[${attr}]`)) if (e.checkVisibility()) by(e, attr).filter((i) => !document.getElementById(i)).forEach((i) => out.add(`${attr} trỏ vào "${i}" không có: ${show(e)}`));
  return [...out];
}

/** Tỷ lệ tương phản WCAG AA của chữ nằm trên nền một màu. Chữ trên ảnh hoặc dải màu thì bỏ qua: không tính chắc được. Trả về { low, checked }. */
export function contrast() {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const low = new Map();
  let checked = 0;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const e = node.parentElement;
    if (!node.data.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('svg, script, style, noscript, .sr-only, :disabled, [aria-disabled=true], option')) continue;
    const here = e.getBoundingClientRect();
    const layers = [];
    let solid = false; let unknown = false; let faded = 1;
    for (let up = e; up && !solid; up = up.parentElement) {
      const s = getComputedStyle(up);
      faded *= Number(s.opacity);
      const bg = rgba(s.backgroundColor);
      if (s.backgroundImage !== 'none' || s.backdropFilter !== 'none') { unknown = true; break; }
      // Nền do ::before, ::after vẽ, hoặc có ảnh nằm dưới đúng chỗ chữ.
      if (['::before', '::after'].some((p) => { const q = getComputedStyle(up, p); return q.content !== 'none' && (q.backgroundImage !== 'none' || rgba(q.backgroundColor)[3] > 0) && ['absolute', 'fixed'].includes(q.position); })) { unknown = true; break; }
      if ([...up.querySelectorAll('img, picture, canvas, iframe')].some((i) => { const b = i.getBoundingClientRect(); return !i.contains(e) && b.left < here.right && b.right > here.left && b.top < here.bottom && b.bottom > here.top; })) { unknown = true; break; }
      if (bg[3] > 0) layers.push(bg);
      solid = bg[3] === 1;
    }
    if (unknown) continue;
    const under = layers.reverse().reduce((base, layer) => over(layer, base), [255, 255, 255]);
    const style = getComputedStyle(e);
    const ink = rgba(style.color);
    const front = over([ink[0], ink[1], ink[2], ink[3] * faded], under);
    const [a, b] = [light(front), light(under)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const size = parseFloat(style.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    checked += 1;
    if (ratio < need - 0.005) low.set(`${style.color}/${under.map(Math.round)}`, `${ratio.toFixed(2)} (cần ${need}): "${node.data.trim().slice(0, 40)}" ${style.color} trên rgb(${under.map(Math.round)}) ở <${e.tagName.toLowerCase()} class="${e.className}">`);
  }
  return { low: [...low.values()], checked };
}

/** Ô nhập có chữ dưới 16px: iPhone tự phóng to cả trang khi chạm vào. */
export function smallInputs() {
  return [...document.querySelectorAll('input:not([type=checkbox], [type=radio], [type=file], [type=hidden], [type=range]), select, textarea')]
    .filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `ô ${e.name || e.className || JSON.stringify(e.dataset)} chữ ${getComputedStyle(e).fontSize}`);
}

/** Điện thoại xoay ngang: nút và chữ nằm trong vùng tai thỏ hai bên. Dải cuộn ngang thì bỏ qua, vì cuộn là thấy. */
export function underNotch(safe) {
  const strip = (e) => { for (let up = e.parentElement; up; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflowX) && up.scrollWidth > up.clientWidth + 1) return true; return false; };
  const out = new Set();
  for (const e of document.querySelectorAll('a, button, input, select, textarea, h1, h2, h3, p, span, b, dt, dd, small')) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.sr-only, .status-line, .count, .gallery-item')) continue; // .gallery-item là ảnh tràn viền; .status-line lùi trái 11px nhưng phần đó đã cắt bỏ; .count là số nhỏ cố ý thò ra 4px ở góc nút chuông
    if (!e.matches('a, button, input, select, textarea') && ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || (r.left >= safe - 1 && r.right <= innerWidth - safe + 1) || strip(e)) continue;
    if (r.left >= safe - 1 && [...(function* () { for (let up = e.parentElement; up; up = up.parentElement) yield up; }())].some((up) => getComputedStyle(up).overflowX !== 'visible' && up.getBoundingClientRect().right <= innerWidth - safe + 1)) continue; // chữ dài đã cắt trong khung
    out.add(`${e.tagName.toLowerCase()}.${e.className} "${(e.textContent || e.name || '').trim().slice(0, 24)}" từ ${Math.round(r.left)} tới ${Math.round(r.right)}`);
  }
  return [...out].slice(0, 4);
}
