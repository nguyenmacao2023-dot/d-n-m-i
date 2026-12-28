// Hàm nhỏ chạy trên Vercel: cho mỗi tin, cửa hàng, địa điểm, bài, sự kiện, cơ quan một địa chỉ thật (ví dụ /tin/<mã>) có tên, mô tả và ảnh riêng.
// Facebook, Zalo và máy tìm kiếm không đọc phần sau dấu # nên #/tin/<mã> luôn hiện ra trang chủ. Hàm này trả về đúng index.html, chỉ thay các thẻ mô tả;
// js/boot.js đổi địa chỉ về #/tin/<mã> ngay khi mở nên ứng dụng và mọi liên kết cũ chạy y như trước.
// Danh mục, bài pháp luật và các trang công cụ cũng có địa chỉ thật (/danh-muc/tim-tro, /phap-luat/<mã>, /ty-gia) để Google tìm thấy.
//   /api/page?kind=tin&id=…     trang có thẻ mô tả      /api/page?kind=trang&id=ty-gia     trang không có mã riêng      /api/page?kind=sitemap     sơ đồ trang
// Chỉ đọc dữ liệu công khai bằng khóa publishable (quyền của khách, theo RLS). Không dùng khóa bí mật, không nhận dữ liệu người dùng.
import { readFile } from 'node:fs/promises';

// Trùng PROJECTS trong js/core/config.js, tests/chia-se.test.mjs đối chiếu. VERCEL_ENV do Vercel đặt, không suy từ tên miền.
// Thiếu biến hoặc giá trị lạ thì không đọc database nào: trang vẫn mở, chỉ thiếu thẻ riêng.
const PROJECTS = {
  production: ['https://oblkqkabncxrkmldsckv.supabase.co', 'sb_publishable_6872Y3Nku_u7YNSCLwxslQ_Gkx6E5Qq'],
  preview: ['https://orxwmpcytgmdqzpwbwqy.supabase.co', 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'],
};
const [SUPABASE_URL, SUPABASE_KEY] = Object.hasOwn(PROJECTS, process.env.VERCEL_ENV ?? '') ? PROJECTS[process.env.VERCEL_ENV] : [];
const NAME = 'Chợ Việt Macao';
const COVER = 'assets/brand/chia-se.jpg';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9-]{1,60}$/;
const AREAS = { peninsula: 'Bán đảo Macao', taipa: 'Taipa', cotai: 'Cotai', coloane: 'Coloane' };
export const KINDS = ['tin', 'cua-hang', 'bai', 'dia-diem', 'co-quan', 'su-kien', 'danh-muc', 'phap-luat'];
export const PAGES = ['phap-luat', 'co-quan', 'dia-diem', 'su-kien', 'cua-hang', 'ban-do', 'xe-buyt', 'ty-gia', 'tinh-luong', 'chia-tien', 'giay-to', 'so-gui-tien', 'cau-noi', 'lich', 'thoi-tiet']; // địa chỉ một phần, tên và mô tả nằm ở tools/chia-se.mjs

const file = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Trùng PRESS_ID trong js/core/config.js và cách tách chữ trong js/core/bao-meo.js, tests/chia-se.test.mjs đối chiếu.
const PRESS_ID = '00000000-0000-4000-8000-0000000000c1';
/** Bài của mèo Phóng viên: dòng đầu là tựa. Đáp án câu đố và đường dẫn trong ứng dụng không đưa ra thẻ chia sẻ. */
function catCard(content) {
  const rest = String(content ?? '').trim().replace(/\n→ #\/[\w\-/]+$/, '').replace(/\nĐáp án: .+$/, '').trim();
  const cut = rest.indexOf('\n');
  return cut > 0 && cut <= 90 ? { title: rest.slice(0, cut).trim(), text: rest.slice(cut).trim() } : { title: '', text: rest };
}
const short = (s, n) => { const x = String(s ?? '').replace(/\s+/g, ' ').trim(); return [...x].length > n ? `${[...x].slice(0, n - 1).join('').trimEnd()}…` : x; };

async function rows(path) {
  if (!SUPABASE_URL) throw new Error('VERCEL_ENV không hợp lệ, không đọc database');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`Supabase ${response.status}`);
  return response.json();
}
const picture = (path) => (path && !path.split('/').includes('..') ? `${SUPABASE_URL}/storage/v1/object/public/listing-images/${path.split('/').map(encodeURIComponent).join('/')}` : null);
const FREE = ['cho-viet', 'am-thuc', 'sua-chuyen-nha', 'gui-do', 'thanh-ly', 've-may-bay', 'lam-dep', 'cong-nghe', 'thuoc-my-pham', 'rao-vat', 'suc-khoe', 'giay-to-dich-vu']; // bằng FREE_CATEGORIES trong js/data/categories.js
const money = (l) => (FREE.includes(l.category_id) && (l.price === 0 || (l.price === null && l.adType === 'Cho tặng')) ? 'Miễn phí' : l.price > 0 ? `${new Intl.NumberFormat('vi-VN').format(l.price)} ${l.currency}${['giờ', 'ngày', 'tuần', 'tháng'].includes(l.payPer) ? ` / ${l.payPer}` : ''}` : '');

/* Mỗi loại trả về { title, text, image, more, links } hoặc null khi không có, đã ẩn hoặc không công khai. more: các đoạn sau, links: [địa chỉ, tên], cho nơi đọc trang mà không chạy JavaScript. */
const READ = {
  async tin(id) {
    if (!UUID.test(id)) return null;
    const [l] = await rows(`listings?id=eq.${id}&status=eq.published&is_hidden=eq.false&select=title,description,price,currency,area,category_id,adType:category_data->>adType,payPer:category_data->>payPer,listing_images(storage_path,sort_order)`);
    const [first] = (l?.listing_images ?? []).sort((a, b) => a.sort_order - b.sort_order);
    return l && { title: l.title, text: [money(l), AREAS[l.area], l.description].filter(Boolean).join(' · '), image: picture(first?.storage_path) };
  },
  async 'cua-hang'(id) {
    if (!UUID.test(id)) return null;
    const [s] = await rows(`stores?id=eq.${id}&is_hidden=eq.false&select=name,description,area,logo_url,cover_url`);
    return s && { title: s.name, text: [AREAS[s.area], s.description].filter(Boolean).join(' · '), image: picture(s.cover_url ?? s.logo_url) };
  },
  // Ảnh trong bài nằm ở kho riêng tư (tác giả đổi chế độ xem là mất quyền), nên thẻ chia sẻ dùng ảnh chung.
  async bai(id) {
    if (id.startsWith('tin-')) return READ.tin(id.slice(4));
    if (!UUID.test(id)) return null;
    const [p] = await rows(`posts?id=eq.${id}&status=eq.published&visibility=eq.public&post_type=eq.community&select=content,author_id,author:public_authors!posts_author_id_fkey(display_name)`);
    if (!p) return p;
    const card = p.author_id === PRESS_ID ? catCard(p.content) : { title: '', text: p.content };
    return { title: card.title || `${p.author?.display_name ?? 'Thành viên'} trên ${NAME}`, text: card.text || 'Bài viết trong cộng đồng người Việt tại Macao.' };
  },
  'dia-diem': (id) => fromFile('dia-diem', id),
  'co-quan': (id) => fromFile('co-quan', id),
  'phap-luat': (id) => fromFile('phap-luat', id),
  async 'danh-muc'(id) {
    const page = await fromFile('danh-muc', id);
    if (!page) return null;
    // Tên các tin mới nhất chỉ là phần thêm: không đọc được thì trang vẫn có tên và mô tả.
    const list = !SUPABASE_URL ? [] : await rows(`listings?category_id=eq.${id}&status=eq.published&is_hidden=eq.false&select=id,title&order=published_at.desc&limit=30`).catch((error) => { console.error('danh-muc', error.message); return []; });
    return { ...page, links: list.map((l) => [`/tin/${l.id}`, l.title]) };
  },
  async trang(id) {
    const page = await fromFile('trang', id);
    return page && { ...page, links: ['phap-luat', 'co-quan', 'dia-diem'].includes(id) ? Object.entries(stored[id]).map(([key, [title]]) => [`/${id}/${key}`, title]) : [] };
  },
  // Danh sách sự kiện đọc từ trang của Cục Du lịch, chỉ hỏi bản đã có sẵn ở Vercel; chậm thì dùng thẻ chung, không bắt người xem chờ.
  async 'su-kien'(id, site) {
    const response = await fetch(`${site}/api/events`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error(`events ${response.status}`);
    const e = (await response.json()).items.find((x) => x.key === id);
    const days = e?.ranges?.[0];
    return e && { title: e.name.en || e.name.zh, text: [e.name.zh, days && [...new Set([days[0], days[1]].filter(Boolean))].map((d) => String(d).split('-').reverse().join('/')).join(' – ')].filter(Boolean).join(' · ') };
  },
};
let stored;
async function fromFile(kind, id) {
  stored ??= JSON.parse(await file('assets/data/chia-se.json'));
  const row = Object.hasOwn(stored[kind], id) ? stored[kind][id] : null;
  return row && { title: row[0], text: row[1], image: row[2], more: row[3] };
}

const swap = (page, pattern, line) => page.replace(pattern, () => line); // hàm thay thế: chữ người dùng có "$&" vẫn giữ nguyên
export function fill(page, { site, path, found, isSure }) {
  const title = found ? `${short(found.title, 90)} | ${NAME}` : NAME;
  const text = short(found?.text, 200) || (found ? NAME : 'Mua bán, việc làm, nhà ở, ẩm thực và thông tin hữu ích cho người Việt tại Macao.');
  const image = found?.image ? (/^https:/.test(found.image) ? found.image : `${site}/${found.image}`) : `${site}/${COVER}`;
  const url = `${site}${path}`;
  const own = found && !found.image;
  const tags = [`<base href="/">`, `<title>${esc(title)}</title>`, `<meta name="description" content="${esc(text)}">`, `<link rel="canonical" href="${esc(url)}">`,
    !found && isSure && '<meta name="robots" content="noindex">',
    ...Object.entries({ 'og:type': 'website', 'og:site_name': NAME, 'og:locale': 'vi_VN', 'og:title': found ? short(found.title, 90) : NAME, 'og:description': text, 'og:url': url, 'og:image': image, ...((own || !found) && { 'og:image:width': '1200', 'og:image:height': '630' }) }).map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`),
    '<meta name="twitter:card" content="summary_large_image">'].filter(Boolean).join('\n  ');
  let out = page.replace(/\s*<title>[^<]*<\/title>/, '').replace(/\s*<meta name="description"[^>]*>/, '').replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta (property="og:|name="twitter:)[^>]*>/g, '');
  out = swap(out, '<meta charset="utf-8">', `<meta charset="utf-8">\n  ${tags}`); // trước mọi địa chỉ tương đối, để <base> có tác dụng
  // Đọc được cả khi không chạy JavaScript.
  if (found) out = swap(out, /<noscript>[^]*?<\/noscript>/, `<noscript><h1>${esc(found.title)}</h1><p>${esc(short(found.text, 600))}</p>${(found.more ?? []).map((x) => `<p>${esc(x)}</p>`).join('')}${found.links?.length ? `<ul>${found.links.map(([path, name]) => `<li><a href="${esc(path)}">${esc(name)}</a></li>`).join('')}</ul>` : ''}<p>Hãy bật JavaScript để dùng ${NAME}.</p></noscript>`);
  return out;
}

export async function sitemap(site) {
  const data = JSON.parse(await file('assets/data/chia-se.json'));
  const list = (kind) => Object.keys(data[kind]).map((id) => [`/${kind}/${id}`]);
  const [listings, stores] = !SUPABASE_URL ? [[], []] : await Promise.all([
    rows('listings?status=eq.published&is_hidden=eq.false&select=id,published_at&order=published_at.desc&limit=5000'),
    rows('stores?is_hidden=eq.false&select=id&limit=2000'),
  ]);
  const all = [['/'], ['/quyen-rieng-tu.html'], ...listings.map((l) => [`/tin/${l.id}`, l.published_at?.slice(0, 10)]), ...stores.map((s) => [`/cua-hang/${s.id}`]), ...PAGES.map((id) => [`/${id}`]), ...list('danh-muc'), ...list('phap-luat'), ...list('dia-diem'), ...list('co-quan')];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(([path, day]) => `<url><loc>${esc(site + path)}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}

/* Tên miền: bản chính thức luôn dùng tên miền chính, bản xem trước dùng đúng địa chỉ đang mở. Tên lạ do người gọi tự khai thì bỏ. */
function siteOf(request) {
  const main = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const host = String(request.headers['x-forwarded-host'] ?? request.headers.host ?? '').toLowerCase();
  if (process.env.VERCEL_ENV === 'production' && main) return `https://${main}`;
  if (/^localhost(:\d+)?$/.test(host)) return `http://${host}`;
  return `https://${/^[a-z0-9-]+\.vercel\.app$/.test(host) ? host : main ?? 'd-n-m-i-tau.vercel.app'}`;
}

export default async function handler(request, response) {
  const end = (status, type, body, cache) => { response.statusCode = status; response.setHeader('Content-Type', type); response.setHeader('Cache-Control', cache); response.end(request.method === 'HEAD' ? undefined : body); };
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.setHeader('Allow', 'GET, HEAD'); end(405, 'text/plain', '', 'no-store'); return; }
  // Tùy cách Vercel chuyển tiếp, mã nằm ở tham số hoặc còn nguyên trên đường dẫn: đọc được cả hai.
  const url = new URL(request.url, 'http://x');
  const [, first = '', second = ''] = url.pathname.split('/');
  const alone = !second && PAGES.includes(first);
  const kind = request.query?.kind ?? url.searchParams.get('kind') ?? (first === 'sitemap.xml' ? 'sitemap' : alone ? 'trang' : first);
  const id = String(request.query?.id ?? url.searchParams.get('id') ?? (alone ? first : second));
  const site = siteOf(request);
  if (kind === 'sitemap') {
    // Không đọc được database thì báo lỗi: sơ đồ thiếu hết tin mà trả 200 sẽ được lưu đệm và máy tìm kiếm tưởng tin đã bị gỡ.
    try { end(200, 'application/xml; charset=utf-8', await sitemap(site), 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'); } catch (error) { console.error('sitemap', error.message); end(503, 'text/plain', '', 'no-store'); }
    return;
  }
  if (!(KINDS.includes(kind) || kind === 'trang') || !SLUG.test(id)) { response.setHeader('Location', '/'); end(302, 'text/plain', '', 'no-store'); return; }
  let found = null;
  let isSure = true;
  try { found = await READ[kind](id, site); } catch (error) { isSure = false; console.error('page', kind, error.message); } // không đọc được thì vẫn mở ứng dụng, chỉ thiếu thẻ riêng
  if (kind === 'su-kien' && !found) isSure = false; // danh sách chỉ có tháng này và tháng sau
  end(!found && isSure ? 404 : 200, 'text/html; charset=utf-8', fill(await file('index.html'), { site, path: kind === 'trang' ? `/${id}` : `/${kind}/${id}`, found, isSure }), found ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store');
}
