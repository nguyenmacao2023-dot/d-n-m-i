// Ngắt dòng cho chữ vẽ trên canvas (tờ rơi, thiệp). Hàm thuần: nhận hàm đo bề ngang, không đụng tới trình duyệt.

/** Ngắt dòng cho vừa bề ngang; chữ Hán và từ quá dài thì ngắt giữa chừng. Quá số dòng thì dòng cuối có dấu ba chấm. */
export function wrap(text, width, lines, measure) {
  const parts = String(text ?? '').replace(/\s+/g, ' ').trim().match(/[\p{sc=Han}，。、：；！？]|[^\s\p{sc=Han}，。、：；！？]+\s*|\s+/gu) ?? [];
  const out = [''];
  for (let part of parts) {
    if (out.at(-1) && measure((out.at(-1) + part).trimEnd()) > width) out.push('');
    while (measure(part.trimEnd()) > width) { let n = 1; const all = [...part]; while (n < all.length && measure(all.slice(0, n + 1).join('')) <= width) n += 1; out[out.length - 1] = all.slice(0, n).join(''); out.push(''); part = all.slice(n).join(''); }
    out[out.length - 1] += part;
  }
  const all = out.map((x) => x.trimEnd()).filter(Boolean);
  if (all.length <= lines) return all;
  let last = all[lines - 1];
  while (last && measure(`${last}…`) > width) last = [...last].slice(0, -1).join('');
  return [...all.slice(0, lines - 1), `${last.trimEnd()}…`];
}
