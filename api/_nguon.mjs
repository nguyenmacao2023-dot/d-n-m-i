// Dùng chung cho các hàm đọc trang ngoài. Tên bắt đầu bằng "_" nên Vercel không biến tệp này thành một địa chỉ riêng.

/** Nói thật mình là máy đọc tin và đọc tiếng gì. Không giả làm trình duyệt để vượt qua chỗ chặn máy. */
export const ASK = { 'User-Agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)', 'Accept-Language': 'zh-Hant, en;q=0.8, vi;q=0.7' };

/** Lý do không đọc được một nguồn, một dòng ngắn: mã HTTP, mã lỗi mạng hoặc câu của chính hàm đọc. Không chứa gì riêng tư, vì chỉ đọc trang công khai. */
export function why(error) {
  const code = error?.cause?.code ?? error?.cause?.errors?.[0]?.code;
  return String(code ? `${error.message}: ${code}` : error?.name === 'TimeoutError' ? 'quá giờ' : error?.message ?? error).replace(/\s+/g, ' ').slice(0, 120);
}
/** Ghi ra nhật ký của Vercel và trả về để gửi kèm, để biết vì sao hỏng mà không phải đoán. */
export function report(name, reasons) {
  if (Object.keys(reasons).length) console.error(`${name}: không đọc được`, JSON.stringify(reasons));
  return reasons;
}

/** Bộ đệm của Vercel tách theo cả địa chỉ, nên thêm một tham số lạ là đi vòng qua nó và hỏi thẳng trang nguồn. Phần sau dấu ? không đúng dạng chuẩn thì chỉ sang dạng chuẩn.
    Chỉ so phần sau dấu ?, để cách Vercel ghi phần đường dẫn không bao giờ làm địa chỉ đúng bị chuyển vòng quanh. */
export function moved(request, response, path, search = '') {
  if (new URL(request.url, 'http://x').search === search) return false;
  response.statusCode = 308;
  response.setHeader('Location', `${path}${search}`);
  response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400');
  response.end();
  return true;
}
