// Tự tìm các ảnh trong ảnh chụp màn hình mà không cần AI: ảnh chiếm gần hết bề ngang trên nền trắng, các ảnh ghép cách nhau bằng khe trắng.
const MIN = 0.16; // cạnh nhỏ nhất của một ảnh, so với bề ngang màn hình

/** data: điểm ảnh RGBA. Trả về các khung { x1, y1, x2, y2 } theo thứ tự từ trên xuống, trái sang phải. */
export function findPhotos(data, width, height) {
  const white = (x, y) => { const i = (y * width + x) * 4; return data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232; };
  const min = Math.round(width * MIN);

  /** Cắt một vùng thành các dải không phải khe trắng, theo chiều ngang (rows) hoặc dọc. */
  const bands = (box, rows, solid) => {
    const [from, to] = rows ? [box.y1, box.y2] : [box.x1, box.x2];
    const [a, b] = rows ? [box.x1, box.x2] : [box.y1, box.y2];
    const out = [];
    let start = null;
    for (let p = from; p <= to; p++) {
      let filled = 0;
      if (p < to) for (let q = a; q < b; q++) if (!(rows ? white(q, p) : white(p, q))) filled++;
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

  const split = (box, rows, depth) => {
    const parts = bands(box, rows, 0.02); // khe ghép ảnh trắng gần như hoàn toàn
    const same = parts.length === 1 && parts[0].x1 === box.x1 && parts[0].x2 === box.x2 && parts[0].y1 === box.y1 && parts[0].y2 === box.y2;
    if (depth >= 3 || (same && depth > 0)) return parts;
    return parts.flatMap((part) => split(part, !rows, depth + 1));
  };

  return bands({ x1: 0, y1: 0, x2: width, y2: height }, true, 0.55) // 0.55: ảnh cao bên trái vẫn liền khi cột bên phải có khe ngang
    .flatMap((block) => split(block, false, 0))
    .filter((b) => b.x2 - b.x1 >= min && b.y2 - b.y1 >= min && detailed(b))
    .slice(0, 6);
}
