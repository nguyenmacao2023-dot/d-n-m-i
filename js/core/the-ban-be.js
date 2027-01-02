// Tạo mô hình và vẽ tấm "Thẻ kết bạn QR" (1080×1350) bằng Canvas 2D ngay trên máy người dùng.
// Không gửi tên, ảnh hay mã QR sang dịch vụ bên ngoài.
import { qrMatrix } from './qr.js';
import { wrap } from './ngat-dong.js';

export const CARD_W = 1080;
export const CARD_H = 1350;
export const CARD_FILE = 'the-ket-ban-cho-viet-macao.jpg';

const FONT = "'Be Vietnam Pro', 'PingFang SC', 'PingFang TC', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif";
const cleanLine = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Chuẩn hóa dữ liệu đầu vào và tạo ma trận QR cho thẻ kết bạn. */
export function buildFriendCardModel({
  displayName = '',
  subtitle = '',
  code = '',
  url = '',
  cover = '',
  title = 'Chợ Việt Macao',
  scanHint = '',
  footer = '',
} = {}) {
  const cleanUrl = String(url ?? '').trim();
  const matrix = qrMatrix(cleanUrl);
  return {
    width: CARD_W,
    height: CARD_H,
    displayName: cleanLine(displayName, 40) || 'Chợ Việt Macao',
    subtitle: cleanLine(subtitle, 64),
    code: cleanLine(code, 16).toUpperCase(),
    url: cleanUrl,
    cover: typeof cover === 'string' ? cover.trim() : '',
    title: cleanLine(title, 40) || 'Chợ Việt Macao',
    scanHint: cleanLine(scanHint, 90),
    footer: cleanLine(footer, 80),
    matrix,
  };
}

function roundedPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Vẽ thẻ kết bạn 1080×1350 lên Canvas 2D context. coverImg có thể null (sẽ dùng nền chuyển sắc xanh ngọc Macao). */
export function drawFriendCard(ctx, model, coverImg = null) {
  const { width: W, height: H, matrix } = model;
  const measure = (s) => ctx.measureText(s).width;

  // Nền tổng thể dịu sáng
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#eef6f3');
  bg.addColorStop(1, '#dcebe5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Dải ảnh bìa phía trên (cao 360px)
  const bannerH = 360;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, bannerH);
  ctx.lineTo(0, bannerH);
  ctx.closePath();
  ctx.clip();

  if (coverImg && coverImg.width > 0 && coverImg.height > 0) {
    const scale = Math.max(W / coverImg.width, bannerH / coverImg.height);
    const dw = coverImg.width * scale;
    const dh = coverImg.height * scale;
    ctx.drawImage(coverImg, (W - dw) / 2, (bannerH - dh) / 2, dw, dh);
  } else {
    const topGrad = ctx.createLinearGradient(0, 0, W, bannerH);
    topGrad.addColorStop(0, '#064e36');
    topGrad.addColorStop(0.55, '#08764d');
    topGrad.addColorStop(1, '#0e9061');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, bannerH);

    // Đường cong vàng mảnh gợi nét cầu Macao
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-40, 290);
    ctx.quadraticCurveTo(W * 0.48, 80, W + 40, 265);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-40, 325);
    ctx.quadraticCurveTo(W * 0.55, 130, W + 40, 300);
    ctx.stroke();
  }

  // Lớp tối nhẹ để nhãn góc trái luôn rõ chữ
  const veil = ctx.createLinearGradient(0, 0, 0, bannerH);
  veil.addColorStop(0, 'rgba(6, 36, 26, 0.48)');
  veil.addColorStop(0.6, 'rgba(6, 36, 26, 0.14)');
  veil.addColorStop(1, 'rgba(6, 36, 26, 0.5)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, bannerH);
  ctx.restore();

  // Nhãn thương hiệu góc trên trái
  ctx.font = `700 32px ${FONT}`;
  const badgeText = model.title;
  const badgeW = Math.min(W - 144, Math.max(240, measure(badgeText) + 64));
  ctx.fillStyle = 'rgba(6, 78, 54, 0.88)';
  roundedPath(ctx, 72, 54, badgeW, 68, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 184, 75, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 104, 89);

  // Thẻ trắng bo tròn trung tâm
  const cardX = 72;
  const cardY = 240;
  const cardW = 936;
  const cardH = 990;
  ctx.fillStyle = 'rgba(6, 78, 54, 0.10)';
  roundedPath(ctx, cardX, cardY + 14, cardW, cardH, 40);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  roundedPath(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fill();
  ctx.strokeStyle = '#cde0d9';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tên hiển thị (tối đa 2 dòng)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0d2b20';
  ctx.font = `700 58px ${FONT}`;
  const nameLines = wrap(model.displayName, cardW - 120, 2, measure);
  let cursorY = cardY + 110;
  for (const line of nameLines) {
    ctx.fillText(line, W / 2, cursorY);
    cursorY += 70;
  }

  // Khu vực · Quê quán
  if (model.subtitle) {
    ctx.fillStyle = '#3f6356';
    ctx.font = `500 32px ${FONT}`;
    const subLines = wrap(model.subtitle, cardW - 120, 1, measure);
    ctx.fillText(subLines[0] ?? '', W / 2, cursorY - 12);
    cursorY += 42;
  }

  // Khung QR vuông 460×460 sắc nét (cỡ ô nguyên + lề trắng >= 4 ô)
  const qrBoxSize = 460;
  const qrBoxX = (W - qrBoxSize) / 2;
  const qrBoxY = Math.max(cursorY + 12, 466);
  ctx.fillStyle = '#ffffff';
  roundedPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();
  ctx.strokeStyle = '#08764d';
  ctx.lineWidth = 5;
  ctx.stroke();

  const modules = matrix.length;
  const quiet = 4;
  const full = modules + quiet * 2;
  const cell = Math.max(1, Math.floor((qrBoxSize - 24) / full));
  const drawnSize = cell * full;
  const ox = Math.floor(qrBoxX + (qrBoxSize - drawnSize) / 2);
  const oy = Math.floor(qrBoxY + (qrBoxSize - drawnSize) / 2);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox, oy, drawnSize, drawnSize);
  ctx.fillStyle = '#062d20';
  for (let y = 0; y < modules; y += 1) {
    for (let x = 0; x < modules; x += 1) {
      if (matrix[y][x]) ctx.fillRect(ox + (x + quiet) * cell, oy + (y + quiet) * cell, cell, cell);
    }
  }

  // Dải mã chữ 10 ký tự tách đôi (XXXXX · XXXXX)
  const codeShown = model.code.length === 10 ? `${model.code.slice(0, 5)} · ${model.code.slice(5)}` : model.code;
  const pillY = qrBoxY + qrBoxSize + 36;
  const pillW = 460;
  const pillH = 82;
  ctx.fillStyle = '#fdf6e4';
  roundedPath(ctx, (W - pillW) / 2, pillY, pillW, pillH, 41);
  ctx.fill();
  ctx.strokeStyle = '#e8b84b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#064e36';
  ctx.font = `700 40px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(codeShown, W / 2, pillY + pillH / 2 + 2);

  // Lời dẫn quét mã
  ctx.textBaseline = 'alphabetic';
  if (model.scanHint) {
    ctx.fillStyle = '#335247';
    ctx.font = `500 30px ${FONT}`;
    const hintLines = wrap(model.scanHint, cardW - 140, 2, measure);
    let hy = pillY + pillH + 62;
    for (const line of hintLines) {
      ctx.fillText(line, W / 2, hy);
      hy += 42;
    }
  }

  // Dòng chân thẻ
  if (model.footer) {
    ctx.strokeStyle = '#ddebe5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 80, cardY + cardH - 96);
    ctx.lineTo(cardX + cardW - 80, cardY + cardH - 96);
    ctx.stroke();

    ctx.fillStyle = '#08764d';
    ctx.font = `600 28px ${FONT}`;
    const footLines = wrap(model.footer, cardW - 140, 1, measure);
    ctx.fillText(footLines[0] ?? '', W / 2, cardY + cardH - 46);
  }
}

function loadImage(src) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Kết xuất tấm thẻ kết bạn thành tệp ảnh JPEG trên trình duyệt. Lỗi tải ảnh bìa sẽ tự rơi về nền xanh ngọc. */
export async function renderFriendCardBlob(model) {
  const coverImg = await loadImage(model.cover);
  const canvas = document.createElement('canvas');
  canvas.width = model.width;
  canvas.height = model.height;
  const ctx = canvas.getContext('2d');
  drawFriendCard(ctx, model, coverImg);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.92);
  });
}
