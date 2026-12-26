// Tự tìm các ảnh trong ảnh chụp màn hình mà không cần AI: ảnh chiếm gần hết bề ngang trên nền trắng (hoặc nền tối), các ảnh ghép cách nhau bằng khe màu nền.
const MIN = 0.16; // cạnh nhỏ nhất của một ảnh, so với bề ngang màn hình

/** data: điểm ảnh RGBA. loose: nhận cả ảnh phẳng (đồ trên nền trơn), chỉ dùng khi AI đã nói ở đó có ảnh. Trả về các khung { x1, y1, x2, y2 } theo thứ tự từ trên xuống, trái sang phải. */
export function findPhotos(data, width, height, loose = false) {
  // Giao diện tối: nền trang và nền bài là hai màu xám đậm. Lấy đúng hai màu gặp nhiều nhất, để vùng tối trong ảnh không bị coi là nền.
  const dark = new Map();
  let light = 0;
  for (let i = 0; i < data.length; i += 28) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (r > 232 && g > 232 && b > 232) light++;
    else if (r < 64 && Math.abs(r - g) < 6 && Math.abs(g - b) < 6) dark.set(r, (dark.get(r) ?? 0) + 1);
  }
  const all = data.length / 28;
  const tones = [...dark].sort((a, b) => b[1] - a[1]).filter(([tone, n], i, list) => n > all * 0.04 && !list.slice(0, i).some(([t]) => Math.abs(t - tone) < 5)).slice(0, 2);
  const isDark = tones.reduce((sum, [, n]) => sum + n, 0) > Math.max(light, all * 0.15);
  // Khe giữa hai ảnh ghép rất mảnh, thu nhỏ xong bị lem màu ảnh bên cạnh: khi tìm khe (blur) thì nới màu nền ra.
  const white = isDark
    ? (x, y, blur = 0) => { const i = (y * width + x) * 4; return tones.some(([tone]) => Math.abs(data[i] - tone) < 5 + blur && Math.abs(data[i + 1] - tone) < 6 + blur && Math.abs(data[i + 2] - tone) < 8 + blur); }
    : (x, y) => { const i = (y * width + x) * 4; return data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232; };
  const min = Math.round(width * MIN);

  /** Cắt một vùng thành các dải không phải khe trắng, theo chiều ngang (rows) hoặc dọc. */
  const bands = (box, rows, solid, blur = 0) => {
    const [from, to] = rows ? [box.y1, box.y2] : [box.x1, box.x2];
    const [a, b] = rows ? [box.x1, box.x2] : [box.y1, box.y2];
    const out = [];
    let start = null;
    for (let p = from; p <= to; p++) {
      let filled = 0;
      if (p < to) for (let q = a; q < b; q++) if (!(rows ? white(q, p, blur) : white(p, q, blur))) filled++;
      const inside = p < to && filled / (b - a) > solid;
      if (inside && start === null) start = p;
      if (!inside && start !== null) {
        if (p - start >= min) out.push(rows ? { ...box, y1: start, y2: p } : { ...box, x1: start, x2: p });
        start = null;
      }
    }
    return out;
  };

  /** Ảnh thật có nhiều chi tiết; nền màu có chữ, thanh công cụ thì phẳng. */
  const detailed = ({ x1, y1, x2, y2 }) => {
    let edges = 0, flat = 0, total = 0;
    for (let y = y1; y < y2; y += 2) for (let x = x1; x < x2 - 2; x += 2) {
      const i = (y * width + x) * 4, j = i + 8;
      const diff = Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]);
      if (diff > 24) edges++;
      if (diff <= 6) flat++;
      total++;
    }
    return edges / total > 0.1 && flat / total < 0.7; // nền màu có chữ phẳng trên 70%
  };

  /** Vùng trống một màu (nền trang dưới bài): đo thật từ 98% một màu, ảnh món đồ nhiều nhất khoảng 15%. */
  const plain = ({ x1, y1, x2, y2 }) => {
    const seen = new Map();
    let total = 0;
    for (let y = y1; y < y2; y += 5) for (let x = x1; x < x2; x += 5) { const i = (y * width + x) * 4; const key = (data[i] >> 3) * 1024 + (data[i + 1] >> 3) * 32 + (data[i + 2] >> 3); seen.set(key, (seen.get(key) ?? 0) + 1); total++; }
    return Math.max(...seen.values()) / total > 0.95;
  };

  const split = (box, rows, depth) => {
    const parts = bands(box, rows, isDark ? 0.05 : 0.02, 14); // khe ghép ảnh trắng gần như hoàn toàn
    const same = parts.length === 1 && parts[0].x1 === box.x1 && parts[0].x2 === box.x2 && parts[0].y1 === box.y1 && parts[0].y2 === box.y2;
    if (depth >= 3 || (same && depth > 0)) return parts;
    return parts.flatMap((part) => split(part, !rows, depth + 1));
  };

  return bands({ x1: 0, y1: 0, x2: width, y2: height }, true, 0.55) // 0.55: ảnh cao bên trái vẫn liền khi cột bên phải có khe ngang
    .flatMap((block) => split(block, false, 0))
    .filter((b) => b.x2 - b.x1 >= min && b.y2 - b.y1 >= min && (loose ? !plain(b) : detailed(b)))
    .slice(0, 6);
}

/** AI đếm đúng số ảnh và thứ tự nhưng hay chỉ lệch chiều dọc. Khớp khung AI chỉ (said) với khung dò được (found) của cùng một ảnh màn hình,
    giữ thứ tự; mỗi khung AI nhận đúng một khung dò. Khớp không ra thì trả lại khung AI. height: chiều cao ảnh màn hình. */
export function matchCrops(said, found, width, height) {
  if (!said.length || found.length < said.length) return said;
  let best = { cost: Infinity };
  // AI có khi chỉ theo ảnh đã thu nhỏ: co chiều dọc, hoặc co cả hai chiều như nhau.
  for (let step = 0; step < 58; step++) {
    const k = 0.5 + (step >> 1) * 0.02;
    const kx = step % 2 ? k : 1;
    const cost = (c, f) => (Math.abs(c.x1 / kx - f.x1) + Math.abs(c.x2 / kx - f.x2)) / width + (Math.abs(c.y1 / k - f.y1) + Math.abs(c.y2 / k - f.y2)) / height;
    const left = [...found];
    let total = 0;
    const picked = said.map((c) => { const f = left.reduce((a, b) => (cost(c, b) < cost(c, a) ? b : a)); left.splice(left.indexOf(f), 1); total += cost(c, f); return f; });
    // Bằng nhau thì tin tọa độ AI nói hơn là co giãn.
    if (total / said.length + Math.abs(1 - k) * 0.02 < best.cost) best = { cost: total / said.length + Math.abs(1 - k) * 0.02, picked };
  }
  // Số ảnh khớp đúng thì chỉ cần không quá vô lý; dò ra nhiều hơn thì phải khớp chặt.
  if (best.cost < (found.length === said.length ? 0.6 : 0.2)) return best.picked;
  // AI chỉ lệch một góc nhưng phần lớn vẫn nằm trong đúng một ảnh dò được, cỡ không chênh quá ba lần: lấy ảnh đó.
  const area = (b) => Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const alone = found.length === 1 && said.length === 1; // chỉ dò được một ảnh: AI khoanh món ở giữa thì vẫn là ảnh đó
  const inside = said.map((c) => found.find((f) => (area(f) < area(c) * 3 || (alone && f.y2 - f.y1 < height * 0.6 && area(f) < area(c) * 8)) && area({ x1: Math.max(c.x1, f.x1), y1: Math.max(c.y1, f.y1), x2: Math.min(c.x2, f.x2), y2: Math.min(c.y2, f.y2) }) >= area(c) * 0.6));
  return inside.every(Boolean) && new Set(inside).size === said.length ? inside : said;
}

/** AI có khi khoanh chung một khung cho cả hàng ảnh ghép. Khớp khung với cả hàng rồi trả về từng ảnh; không phải thì null. */
export function matchRows(said, found, width, height) {
  const rows = [];
  for (const f of found) {
    const row = rows.find((r) => Math.abs(r[0].y1 - f.y1) < height * 0.01 && Math.abs(r[0].y2 - f.y2) < height * 0.01);
    if (row) row.push(f); else rows.push([f]);
  }
  if (rows.every((r) => r.length === 1) || said.some((c) => c.x2 - c.x1 < width * 0.8)) return null;
  const whole = rows.map((r) => ({ row: r, x1: Math.min(...r.map((f) => f.x1)), x2: Math.max(...r.map((f) => f.x2)), y1: r[0].y1, y2: r[0].y2 }));
  const right = matchCrops(said, whole, width, height);
  return right === said ? null : right.flatMap((r) => r.row);
}

/** prints: { ratio, dots } của từng ảnh, dots là điểm ảnh RGBA thu nhỏ. Trả về số các ảnh giữ lại (keep) và chỗ mới của từng ảnh (place). */
export function keepFirst(prints) {
  const same = (a, b) => Math.abs(a.ratio / b.ratio - 1) < 0.06 && a.dots.reduce((sum, v, i) => sum + Math.abs(v - b.dots[i]), 0) / a.dots.length < 12; // đo thật: ảnh trùng lệch 3 đến 8, ảnh khác nhau từ 25
  const keep = [];
  const place = prints.map((print, i) => {
    const at = keep.findIndex((k) => same(prints[k], print));
    return at >= 0 ? at : keep.push(i) - 1;
  });
  return { keep, place };
}
