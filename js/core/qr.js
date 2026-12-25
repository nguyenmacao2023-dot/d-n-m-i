// Tạo mã QR từ một địa chỉ, theo chuẩn ISO/IEC 18004: kiểu byte, mức sửa lỗi M (hỏng khoảng 15% vẫn đọc được), cỡ 1 đến 10, tức tối đa 213 byte.
// Tự viết để không gửi địa chỉ của người dùng cho trang tạo mã nào khác. Đã đọc lại 216 mã đủ mọi cỡ bằng bộ đọc jsQR; tests/dot-bon.test.mjs giữ vài mã đã kiểm để so.
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // số từ mã sửa lỗi mỗi khối
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const words = (v) => { const n = ALIGN[v].length; return ((16 * v + 128) * v + 64 - (n ? (25 * n - 10) * n - 55 : 0) - (v >= 7 ? 36 : 0)) >> 3; };
const room = (v) => words(v) - EC[v] * BLOCKS[v];

const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i -= 1) { r = (r << 1) ^ ((r >> 7) * 0x11d); r ^= ((b >> i) & 1) * a; } return r; };
function repair(data, n) {
  const gen = Array(n).fill(0); gen[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i += 1, root = mul(root, 2)) for (let j = 0; j < n; j += 1) gen[j] = mul(gen[j], root) ^ (gen[j + 1] ?? 0);
  const rest = Array(n).fill(0);
  for (const b of data) { const f = b ^ rest.shift(); rest.push(0); gen.forEach((g, i) => { rest[i] ^= mul(g, f); }); }
  return rest;
}

function codewords(bytes, v) {
  const bits = [];
  const put = (value, n) => { for (let i = n - 1; i >= 0; i -= 1) bits.push((value >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const size = room(v) * 8;
  put(0, Math.min(4, size - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < size; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = Array.from({ length: size / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0));
  // Khối ngắn đứng trước, khối dài hơn một từ mã đứng sau; đọc xen kẽ từng từ của mỗi khối.
  const n = BLOCKS[v];
  const short = Math.floor(data.length / n);
  let at = 0;
  const blocks = Array.from({ length: n }, (_, i) => { const len = short + (i >= n - (data.length % n) ? 1 : 0); at += len; return data.slice(at - len, at); });
  const fix = blocks.map((b) => repair(b, EC[v]));
  const weave = (list) => Array.from({ length: Math.max(...list.map((b) => b.length)) }, (_, i) => list.filter((b) => i < b.length).map((b) => b[i])).flat();
  return [...weave(blocks), ...weave(fix)];
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

function penalty(m) {
  const n = m.length;
  let score = 0;
  const lines = [...m, ...m.map((_, x) => m.map((row) => row[x]))];
  for (const line of lines) {
    for (let i = 0; i < n;) { let j = i; while (j < n && line[j] === line[i]) j += 1; if (j - i >= 5) score += j - i - 2; i = j; }
    const s = line.join('');
    for (const look of ['10111010000', '00001011101']) for (let i = s.indexOf(look); i >= 0; i = s.indexOf(look, i + 1)) score += 40;
  }
  for (let y = 1; y < n; y += 1) for (let x = 1; x < n; x += 1) if (m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) score += 3;
  const dark = m.flat().reduce((a, b) => a + b, 0);
  return score + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}

/** @returns {number[][]} bảng ô vuông, 1 là ô đen. Chưa có viền trắng: nơi vẽ phải chừa ít nhất 4 ô mỗi bên. Dài quá thì ném lỗi. */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = EC.findIndex((_, i) => i > 0 && bytes.length <= room(i) - (i < 10 ? 2 : 3));
  if (v < 0) throw new RangeError('Địa chỉ quá dài cho mã QR');
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => Array(n).fill(0));
  const fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = on ? 1 : 0; fixed[y][x] = true; } };
  for (let i = 0; i < n; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  for (const cx of ALIGN[v]) for (const cy of ALIGN[v]) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === n - 7) || (cx === n - 7 && cy === 6)) continue; // trùng ô định vị
    for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const format = (mask) => {
    let r = mask; // mức M là 00
    for (let i = 0; i < 10; i += 1) r = (r << 1) ^ ((r >> 9) * 0x537);
    const bits = ((mask << 10) | r) ^ 0x5412;
    const bit = (i) => (bits >> i) & 1;
    for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i += 1) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i += 1) set(8, n - 15 + i, bit(i));
    set(8, n - 8, 1);
  };
  format(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i += 1) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i += 1) { const [a, b] = [n - 11 + (i % 3), Math.floor(i / 3)]; set(a, b, (bits >> i) & 1); set(b, a, (bits >> i) & 1); }
  }
  const all = codewords(bytes, v);
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // cột 6 là vạch nhịp
    for (let k = 0; k < n; k += 1) for (const x of [right, right - 1]) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - k : k;
      if (!fixed[y][x] && i < all.length * 8) { m[y][x] = (all[i >> 3] >> (7 - (i & 7))) & 1; i += 1; }
    }
  }
  const flip = (mask) => { for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (!fixed[y][x] && MASKS[mask](x, y) === 0) m[y][x] ^= 1; };
  const scores = MASKS.map((_, mask) => { flip(mask); format(mask); const s = penalty(m); flip(mask); return s; });
  const best = scores.indexOf(Math.min(...scores));
  flip(best); format(best);
  return m;
}

/** Đường vẽ của mã trong khung (n + 2 × lề) ô, dùng được cho <path> và Path2D. */
export function qrPath(text, margin = 4) {
  const m = qrMatrix(text);
  return { size: m.length + margin * 2, d: m.flatMap((row, y) => row.map((on, x) => (on ? `M${x + margin} ${y + margin}h1v1h-1z` : ''))).join('') };
}
