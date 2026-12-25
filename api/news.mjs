// Hàm nhỏ chạy trên Vercel: đọc danh sách tin của Cổng thông tin Chính phủ Macao (https://www.gov.mo/) theo từng cơ quan,
// giữ lại tin liên quan rồi trả JSON gọn. Chỉ lấy tiêu đề, ngày, cơ quan và liên kết; nội dung đọc ở trang gốc.
// Không dùng khóa, không đụng tới Supabase, không nhận dữ liệu người dùng. Không đọc được thì báo lỗi, không tự điền.
// topic: law, bus (gov.mo) hoặc vn (cơ quan Việt Nam, xem _vn.mjs).
import { readVietnam } from './_vn.mjs';
import { ASK, why, report, moved } from './_nguon.mjs';

const TIMEOUT = 9000;
const DAYS = 120;
const MAX = 40;
/** Mã cơ quan trên gov.mo. */
export const AGENCIES = { CPSP: 424, DSAL: 301, DSI: 129, PJ: 475, DSAT: 991 };
const TOPICS = { law: ['CPSP', 'DSAL', 'DSI', 'PJ', 'DSAT'], bus: ['DSAT'] };

const charOf = (n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' '); // mã sai trong một tiêu đề không được làm hỏng cả nguồn
const decode = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&#0*38;|&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => charOf(Number(n))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Nhãn chủ đề suy từ chữ trong tiêu đề. null: không thuộc điều người Việt ở Macao cần theo dõi. */
const SKIP = /護照持有人|互免簽證|雷霆|就職|得獎|遊戲|書法|代表團|來訪|訪澳|大賽|演習/; // hộ chiếu Macao, chiến dịch, nhân sự, thi đua, diễn tập
const LAW = {
  CPSP: [['work', /非法工作/], ['entry', /出入境|入境|出境|通道|通關|口岸|居留|逗留|簽證|簽注|外地僱員|外國人|邊檢/], ['scam', /騙/]],
  DSAL: [['work', /勞動|僱員|外僱|工資|年假|產假|假日|假期|勞資|權益|非法工作|職業介紹|工友/]],
  DSI: [['papers', /身份證|證件|簽證|服務|系統維護/]],
  PJ: [['scam', /騙|釣魚|假冒|警情通告|反詐|外籍僱員|外僱/]],
  DSAT: [['papers', /駕照|駕駛執照|駕駛許可|證照/]],
};
const BUS = [['route', /巴士|輕軌/], ['road', /臨時交通|臨時交管|交通管制|單向|封閉|改道|交通安排|交通措施/]];
export function tagOf(topic, agency, title) {
  if (SKIP.test(title)) return null;
  return (topic === 'bus' ? BUS : LAW[agency] ?? []).find(([, words]) => words.test(title))?.[0] ?? null;
}

/** Danh sách tin trong một trang kết quả của gov.mo. Ném lỗi nếu trang không đúng dạng, để không báo nhầm là "không có tin". */
export function readList(page, agency) {
  if (!/class="filter-results/.test(page)) throw new Error(`Không đọc được danh sách tin ${agency}`);
  return [...page.matchAll(/<li><a href="(https:\/\/www\.gov\.mo\/zh-hant\/news\/(\d+)\/)">([\s\S]*?)<\/a>[\s\S]*?datetime="(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}):\d{2}"/g)]
    .map(([, url, id, title, day, time]) => ({ id: Number(id), url, title: decode(title).slice(0, 300), at: `${day}T${time}:00+08:00`, agency }))
    .filter((n) => n.title && Number.isFinite(Date.parse(n.at)));
}

export async function readNews(topic, now = Date.now()) {
  const since = new Date(now - DAYS * 86400000).toISOString().slice(0, 10);
  const names = TOPICS[topic];
  const pages = await Promise.allSettled(names.map(async (name) => {
    const response = await fetch(`https://www.gov.mo/zh-hant/news-search/?category_id=&entity_id=${AGENCIES[name]}&start_date=${since}&end_date=`, { signal: AbortSignal.timeout(TIMEOUT), headers: { ...ASK, Accept: 'text/html' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return readList(await response.text(), name);
  }));
  const unread = names.filter((_, i) => pages[i].status === 'rejected');
  const reasons = report(`gov.mo ${topic}`, Object.fromEntries(unread.map((name) => [name, why(pages[names.indexOf(name)].reason)])));
  if (unread.length === names.length) return { failed: reasons };
  const items = pages.flatMap((p) => p.value ?? []).map((n) => ({ ...n, tag: tagOf(topic, n.agency, n.title) })).filter((n) => n.tag)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, MAX);
  return { items, unread, readAt: new Date(now).toISOString() };
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.statusCode = 405; response.setHeader('Allow', 'GET'); response.end(); return; }
  const topic = new URL(request.url, 'http://x').searchParams.get('topic');
  const vn = topic === 'vn';
  const known = vn || Object.hasOwn(TOPICS, topic ?? ''); // chỉ ba chủ đề có sẵn, không chuyển địa chỉ do người gọi đưa vào
  if (known && moved(request, response, '/api/news', `?topic=${topic}`)) return;
  const got = known ? await (vn ? readVietnam() : readNews(topic)).catch((error) => ({ failed: report(topic, { all: why(error) }) })) : null;
  const data = got?.items ? got : null;
  response.statusCode = data ? 200 : known ? 502 : 400;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  // Vercel giữ bản trả lời cho mọi người dùng: gov.mo 15 phút, Việt Nam 20 phút (thiếu nguồn nào thì 2 và 5 phút), nên các trang nguồn không bị hỏi dồn.
  const keep = vn ? [300, 1200] : [120, 900];
  response.setHeader('Cache-Control', data ? `public, max-age=0, s-maxage=${keep[data.unread.length ? 0 : 1]}, stale-while-revalidate=1800` : 'no-store');
  response.end(JSON.stringify(data ?? (known ? { error: 'source_unavailable', why: got?.failed } : { error: 'unknown_topic' })));
}
