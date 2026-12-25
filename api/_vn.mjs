// Đọc tin và văn bản của cơ quan Việt Nam cho api/news.mjs?topic=vn. Tên bắt đầu bằng "_" nên Vercel không biến tệp này thành một địa chỉ riêng.
// Bốn nguồn, đều công khai, robots.txt cho đọc, cuối trang cho dùng lại khi ghi rõ nguồn (đọc ngày 24/12/2026, xem docs/KHAM-PHA-MACAO.md):
//   VB  Cổng văn bản Chính phủ (danh sách luật, nghị định, thông tư)   XD  Xây dựng chính sách, pháp luật (RSS)
//   BCP Báo Điện tử Chính phủ (RSS)                                      BCA Cổng Bộ Công an (dữ liệu có sẵn trong trang)
// Chỉ lấy tiêu đề, một đoạn dẫn ngắn, ngày và liên kết. Không có ngày đăng thì bỏ, không tự đặt ngày.
import { ASK, why, report } from './_nguon.mjs';

const TIMEOUT = 8000;
const BUDGET = 9000; // cả lượt đọc, để hàm trả lời kịp trước giới hạn 10 giây của Vercel
const DAYS = 120;
const FAR = 12; // số tin ít liên quan hơn được giữ lại, để trang không thành luồng tin chung
const DETAILS = 12; // số văn bản được mở thêm mỗi lượt để đọc ngày có hiệu lực
const VB = 'https://vanban.chinhphu.vn';
const BCA = 'https://bocongan.gov.vn';
const rss = (site, names) => names.map((n) => `${site}/${n}.rss`);
export const SOURCES = {
  VB: [3, 4, 6].map((group) => `${VB}/he-thong-van-ban?classid=1&mode=1&typegroupid=${group}`),
  XD: rss('https://xaydungchinhsach.chinhphu.vn', ['chinh-sach-moi', 'huong-dan-thuc-hien-chinh-sach', 'chinh-sach-va-cuoc-song']),
  BCP: rss('https://baochinhphu.vn', ['chinh-sach-moi', 'phap-luat', 'doi-song']),
  BCA: [`${BCA}/`, `${BCA}/chinh-sach-phap-luat`, `${BCA}/chuyen-muc/tin-an-ninh-trat-tu-1753170263`],
};

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…' };
const clean = (s) => String(s ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => { const n = hex ? parseInt(hex, 16) : Number(dec); return name ? NAMED[name] ?? all : n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; })
  .replace(/<[^>]*>/g, ' ').normalize('NFC').replace(/\s+/g, ' ').trim();
/** Đoạn dẫn ngắn, cắt ở ranh giới từ. */
const short = (s, max = 220) => { const text = clean(s).replace(/^\(Chinhphu\.vn\)\s*[-–]\s*/i, ''); return text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`; };
/** Nguồn đôi khi gõ lẫn chữ cái Nga trông giống chữ Latinh vào số hiệu ("NĐ-CР"). */
const LOOK = Object.fromEntries([...'АВСЕНКМОРТХ'].map((c, i) => [c, 'ABCEHKMOPTX'[i]]));
const latin = (s) => s.replace(/[АВСЕНКМОРТХ]/g, (c) => LOOK[c]);
const date = (y, m, d, clock = '00:00') => { const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; const at = new Date(`${iso}T00:00:00Z`); return Number.isFinite(at.getTime()) && at.toISOString().startsWith(iso) ? `${iso}T${clock}:00+07:00` : null; };

/* ---- Bốn cách đọc. Trang không đúng dạng thì ném lỗi, để không báo nhầm là "không có tin". ---- */
const ISSUER = { QH: 'VN-QH', UBTVQH: 'VN-QH', CP: 'VN-CP', TTg: 'VN-CP', BCA: 'VN-BCA', BNV: 'VN-BNV', BTC: 'VN-BTC', BNG: 'VN-BNG', BTP: 'VN-BTP' };
/** Danh sách văn bản: số hiệu, ngày ban hành, trích yếu. */
export function readDocs(page) {
  if (!/class="code"/.test(page) || !/class="substract"/.test(page)) throw new Error('Danh sách văn bản không đúng dạng');
  return page.split(/<tr\b/i).map((row) => {
    const id = /docid=(\d+)/.exec(row)?.[1];
    const code = latin(clean(/class="code">([\s\S]*?)<\/span>/.exec(row)?.[1])).replace(/\s+/g, '');
    const day = /class="issued-date">\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(row);
    const title = clean(/class="substract">([\s\S]*?)<\/span>/.exec(row)?.[1]).slice(0, 400);
    const at = day && date(day[3], day[2], day[1]);
    if (!id || !code || !title || !at) return null;
    return { id: `vb-${id}`, url: `${VB}/?pageid=27160&docid=${id}`, title, note: '', at, source: 'VB', agency: ISSUER[/-?([A-Za-z]+)\d*$/.exec(code)?.[1]] ?? 'VB', kind: 'law', code };
  }).filter(Boolean);
}
/** Ngày có hiệu lực ghi trên trang của văn bản, null nếu trang không ghi. */
export function readEffective(page, code) {
  const at = page.indexOf('Số ký hiệu');
  if (at < 0 || !latin(clean(page.slice(at, at + 400))).replace(/\s+/g, '').includes(code)) throw new Error(`Trang văn bản không khớp ${code}`);
  const m = /Ngày có hiệu lực\s*<\/td>\s*<td[^>]*>\s*(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(page);
  return m ? date(m[3], m[2], m[1])?.slice(0, 10) ?? null : null;
}
const CODE = /\d{1,4}\/\d{4}\/(?:QH\d+|[A-ZĐ]{2,}-[A-ZĐ]{2,}(?:-[A-ZĐ]+)?)/;
/** RSS của hai trang Chính phủ: ngày viết kiểu tháng/ngày/năm, giờ Việt Nam. */
export function readRss(xml, source) {
  if (!/<rss\b/.test(xml)) throw new Error(`RSS ${source} không đúng dạng`);
  const host = source === 'XD' ? 'xaydungchinhsach.chinhphu.vn' : 'baochinhphu.vn';
  return xml.split(/<item>/).slice(1).map((item) => {
    const get = (name) => new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? '';
    const link = new RegExp(`^https?://${host.replaceAll('.', '\\.')}/([a-z0-9-]+-(\\d{10,}))\\.htm(?:[?#].*)?$`).exec(clean(get('link')));
    const when = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):\d{2} (AM|PM)$/.exec(clean(get('pubDate')));
    const title = clean(get('title')).slice(0, 300);
    if (!link || !when || !title) return null;
    const at = date(when[3], when[1], when[2], `${String((Number(when[4]) % 12) + (when[6] === 'PM' ? 12 : 0)).padStart(2, '0')}:${when[5]}`);
    return at && { id: `${source.toLowerCase()}-${link[2]}`, url: `https://${host}/${link[1]}.htm`, title, note: short(get('description')), at, source, agency: source, kind: 'news', code: CODE.exec(latin(clean(`${get('title')} ${get('description')}`)))?.[0] ?? null };
  }).filter(Boolean);
}
/** Trang Bộ Công an kèm sẵn dữ liệu bài viết trong thẻ __NUXT_DATA__: mảng phẳng, mỗi trường là số thứ tự của giá trị. */
export function readBca(page) {
  const raw = /<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(page)?.[1];
  if (!raw) throw new Error('Trang Bộ Công an không đúng dạng');
  const all = JSON.parse(raw);
  const posts = all.filter((o) => o && typeof o === 'object' && !Array.isArray(o) && 'slug' in o && 'title' in o && 'publish_date' in o);
  if (!posts.length) throw new Error('Trang Bộ Công an không có bài nào');
  return posts.map((o) => {
    const get = (k) => { const v = all[o[k]]; return typeof v === 'string' ? v : ''; };
    const slug = get('slug');
    const title = clean(get('title')).slice(0, 300);
    const at = Date.parse(get('publish_date'));
    if (!/^[a-z0-9-]+$/.test(slug) || !title || !(at > 0)) return null;
    const section = /\/chinh-sach-phap-luat$/.test(get('domain')) || /\/chinh-sach-phap-luat"?\s*$/.test(page.match(/<link rel="canonical" href="([^"]*)/)?.[1] ?? '') ? '/chinh-sach-phap-luat' : '';
    return { id: `bca-${slug}`.slice(0, 200), url: `${BCA}${section}/bai-viet/${slug}`, title, note: short(get('short_content')), at: new Date(at).toISOString(), source: 'BCA', agency: 'VN-BCA', kind: 'news', code: CODE.exec(latin(title))?.[0] ?? null };
  }).filter(Boolean);
}

/* ---- Chọn tin cho người Việt ở Macao ---- */
const SKIP = /khởi tố|truy tố|truy nã|bắt giữ|tạm giam|triệt phá|xét xử|bị can|đối tượng|dẫn độ|phạm nhân|thư khen|đảng viên|công chức|viên chức|cán bộ|sĩ quan|quân nhân|công an nhân dân|nhập ngũ|nghĩa vụ quân sự|quốc phòng|người nước ngoài|lao động nước ngoài|lưu học sinh nước ngoài|sử dụng lao động nước|khen thưởng|tổng kết|hội nghị|chúc mừng|kế hoạch công tác|đấu thầu|quy chuẩn kỹ thuật|huân chương|bộ máy|biên chế|vị trí việc làm|người chiến sĩ|công tác quản lý|phát hành tiền|thu nhập doanh nghiệp|xăng dầu|sản xuất, truyền tải|kiểm soát thủ tục|đánh giá tác động|thu hồi đất/i;
const ABROAD = /nước ngoài|kiều bào|hộ chiếu|xuất cảnh|nhập cảnh|lãnh sự|cơ quan đại diện|quốc tịch|hợp pháp hóa|ma ?cao\b|hồng ?kông|xuất khẩu lao động/i;
const WARN = /cảnh giác|cảnh báo|khuyến cáo|thủ đoạn|nhận diện|phòng ngừa|phòng tránh/i;
const FRAUD = /lừa|giả mạo|mạo danh|chiếm đoạt/i;
const TAGS = [
  ['papers', /hộ chiếu|căn cước|định danh|vneid|hộ tịch|khai sinh|lý lịch tư pháp|lãnh sự|cơ quan đại diện|hợp pháp hóa|công chứng|chứng thực/i],
  ['entry', /xuất cảnh|nhập cảnh|thị thực|\bvisa\b|cư trú/i],
  ['tax', /bảo hiểm xã hội|bhxh|bảo hiểm y tế|thuế thu nhập cá nhân|kiều hối|ngoại hối/i],
  ['work', /lao động|tiền lương|lương tối thiểu|luật việc làm|tìm việc|giới thiệu việc làm|đi làm việc/i],
  ['policy', /quốc tịch|kiều bào|người việt nam (?:định cư |đang |sinh sống )?ở nước ngoài|công dân việt nam|luật nhà ở|luật đất đai|dịch vụ công|thủ tục hành chính/i],
];
/** Chủ đề và mức liên quan. near: nói thẳng tới người Việt ở nước ngoài, giấy tờ đi lại, hoặc cảnh báo lừa đảo. null: không đưa vào trang này. */
export function tagVn(title, note = '', local = false) {
  if (SKIP.test(title)) return null;
  const all = `${title} ${note}`;
  if (FRAUD.test(title) && WARN.test(title)) return { tag: 'scam', near: true };
  if (local && !ABROAD.test(title)) return null; // tin địa phương của công an thì chỉ giữ tin về đi lại, giấy tờ ra nước ngoài
  const tag = TAGS.find(([, words]) => words.test(title))?.[0] ?? (ABROAD.test(title) ? 'policy' : null);
  return tag && { tag, near: ABROAD.test(title) || (/người lao động việt nam|công dân việt nam|người việt nam/i.test(all) && ABROAD.test(note)) };
}
/** Mới là đề xuất, dự thảo hay đang nghiên cứu thì không phải quy định. */
const DRAFT = /đề xuất|dự thảo|lấy ý kiến|góp ý|nghiên cứu (?:việc|tạm|sửa|xây)|dự kiến|tham vấn/i;

const wordsOf = (title) => new Set(title.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
const alike = (a, b) => { const [x, y] = [wordsOf(a.title), wordsOf(b.title)]; const least = Math.min(x.size, y.size); return least >= 6 && [...x].filter((w) => y.has(w)).length / least >= 0.75; };
/** Bỏ bài trùng: cùng mã, cùng liên kết, hoặc hai trang Chính phủ đăng cùng một việc trong 3 ngày (giữ bài mới hơn). */
export function unique(items) {
  const kept = [];
  for (const n of [...items].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    if (kept.some((k) => k.id === n.id || k.url === n.url || (k.kind !== 'law' && n.kind !== 'law' && Math.abs(Date.parse(k.at) - Date.parse(n.at)) < 3 * 86400000 && alike(k, n)))) continue;
    kept.push(n);
  }
  return kept;
}

const effective = new Map(); // ngày hiệu lực đã đọc, giữ khi hàm còn chạy để không hỏi lại
async function get(url, ms) {
  if (ms < 300) throw new Error('hết giờ');
  const response = await fetch(url, { signal: AbortSignal.timeout(Math.min(TIMEOUT, ms)), headers: { ...ASK, Accept: 'text/html, application/xml' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}
const READ = { VB: readDocs, XD: (x) => readRss(x, 'XD'), BCP: (x) => readRss(x, 'BCP'), BCA: readBca };

/** Chỉ có failed: không nguồn nào đọc được. unread: nguồn đọc thiếu ít nhất một trang. */
export async function readVietnam(now = Date.now()) {
  const until = Date.now() + BUDGET;
  const jobs = Object.entries(SOURCES).flatMap(([id, urls]) => urls.map((url) => ({ id, url })));
  const got = await Promise.allSettled(jobs.map(async ({ id, url }) => READ[id](await get(url, until - Date.now()))));
  const reasons = report('vn', Object.fromEntries(got.flatMap((r, i) => (r.status === 'rejected' ? [[jobs[i].url, why(r.reason)]] : []))));
  if (got.every((r) => r.status === 'rejected')) return { failed: reasons };
  const unread = Object.keys(SOURCES).filter((id) => got.some((r, i) => jobs[i].id === id && r.status === 'rejected'));
  const fresh = got.flatMap((r) => r.value ?? []).filter((n) => { const ago = now - Date.parse(n.at); return ago > -3600000 && ago < DAYS * 86400000; })
    .map((n) => { const about = tagVn(n.title, n.note, n.source === 'BCA'); return about && { ...n, ...about, kind: n.kind === 'news' && DRAFT.test(n.title) ? 'draft' : n.kind }; }).filter(Boolean);
  const all = unique(fresh); // đã xếp mới nhất trước
  const items = [...all.filter((n) => n.near), ...all.filter((n) => !n.near).slice(0, FAR)];
  // Ngày hiệu lực nằm ở trang riêng của từng văn bản; không đọc được thì để trống và nói rõ, không suy từ ngày ban hành.
  await Promise.allSettled(items.filter((n) => n.kind === 'law' && !effective.has(n.id)).slice(0, DETAILS).map(async (n) => { effective.set(n.id, readEffective(await get(n.url, until - Date.now()), n.code)); }));
  return { items: items.map((n) => ({ ...n, from: effective.get(n.id) ?? null })), unread, readAt: new Date(now).toISOString() };
}
