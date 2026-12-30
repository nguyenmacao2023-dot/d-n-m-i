// Sinh kiến thức cho trợ lý Sen (supabase/functions/sen/kien-thuc.ts) từ chính chữ hướng dẫn trong ứng dụng.
//   node tools/sen-kien-thuc.mjs     (tests/tro-ly.test.mjs báo lỗi nếu quên)
// Sửa xong phải cài lại hàm sen thì Sen trên web mới biết.
import { CONSULS, CHECKED as CONSULS_CHECKED } from '../js/data/lanh-su.js';
import { ZONES } from '../js/data/khu-vuc.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { TOPICS, LABELS } from '../js/data/guide.js';
import { HOW_TO } from '../js/data/cach-dung.js';
import { ALL as LAW } from '../js/data/law.js';
import { TASKS } from '../js/data/gov-tasks.js';
import { getOffice } from '../js/data/gov-places.js';

const root = new URL('../', import.meta.url);
export const OUT = new URL('supabase/functions/sen/kien-thuc.ts', root);
const source = readFileSync(new URL('js/i18n/vi.js', root), 'utf8');
const text = (key) => {
  const found = source.match(new RegExp(`^\\s*'${key.replaceAll('.', '\\.')}': '((?:[^'\\\\]|\\\\.)*)'`, 'm'));
  if (!found) throw new Error(`Thiếu chữ ${key}`);
  return found[1].replace(/\\(.)/g, '$1');
};

// Những thứ khác trong ứng dụng, ngoài các việc có hướng dẫn từng bước. Tên nút lấy từ chữ giao diện; {khóa} được thay bằng chữ đó.
const MORE = [
  'Mục “{nav.me}” có: {me.posts}, {me.saved}, {store.mine}, {follow.following}, {settings.language}, {settings.title}, {me.help}, {saved.title}, {seen.title}, {account.messages}, {nav.notifications}, {invite.title}, chọn nền {theme.label}. Nút {account.logout} ở cuối trang.',
  'Sửa, xóa, ẩn, đánh dấu đã bán hoặc gia hạn tin của mình: vào “{nav.me}” → “{me.posts}”, mở tin rồi mở “{listing.manage}”. Tin cá nhân hiện 60 ngày, sau đó bấm “{listing.renewLong}”.',
  'Lưu một tin để xem lại: bấm hình trái tim trên tin. Xem lại ở “{nav.me}” → “{me.saved}”.',
  'Muốn được báo khi có tin mới đúng thứ đang tìm: tìm trước, bấm “{saved.save}”. Xem lại ở “{nav.me}” → “{saved.title}”.',
  'Nhắn tin: người chưa từng trò chuyện thì người kia phải chấp nhận rồi hai bên mới nhắn tiếp được.',
  'Gọi thoại: mở cuộc trò chuyện, bấm hình điện thoại ở góc trên. Chỉ hiện khi hai bên đã nhắn tin được. Bật hay tắt nhận cuộc gọi: “{nav.me}” → “{settings.title}” → “{call.setting}”.',
  'Thông báo: hình chuông ở góc trên. Bật thông báo trên điện thoại: “{nav.me}” → “{settings.title}” → “{push.title}”. iPhone phải đưa app ra màn hình chính trước.',
  'Sửa tên, ảnh đại diện: “{nav.me}” → “{settings.title}” → “{profile.edit}”. Đổi mật khẩu và mã khôi phục cũng ở “{settings.title}” (chỉ tài khoản có tên đăng nhập).',
  'Xóa tài khoản: “{nav.me}” → “{settings.title}” → “{delete.title}”.',
  'Tin xấu, lừa đảo: mở tin, bấm “{action.report}”. Không chuyển tiền cọc cho người chưa xác minh.',
  'Mở cửa hàng: tài khoản thường vào “{nav.me}” bấm “{store.mine}” để xin làm thương gia, quản trị viên duyệt.',
  'Mục “{nav.livingShort}” có: {live.rates}, {live.pay}, {live.split}, {live.remit}, {live.bus}, {live.map}, {live.gov}, {live.sights}, {live.expiry}, {live.phrases}, {live.law}, {live.events}. Ở đó cũng xem được thời tiết và lịch âm.',
  'Ứng dụng KHÔNG chuyển tiền và không giữ tiền của ai; ai hỏi app có gửi tiền được không thì nói ngay điều này (đây là câu hỏi về ứng dụng, đừng từ chối). “{live.remit}” chỉ giúp so tỷ giá và phí do bạn tự hỏi rồi nhập vào, xem nơi nào người nhà nhận được nhiều nhất.',
  'Chữ nhỏ khó đọc: “{nav.me}” → “{settings.title}” → “{size.label}”, chọn “{size.to}” hoặc “{size.rat-to}”. Chỉ đổi trên máy đang dùng.',
  'Ứng dụng CHƯA CÓ, đừng hứa: thu hồi, sửa hay xóa tin nhắn đã gửi; xóa cả cuộc trò chuyện; gọi video, gọi nhóm, trò chuyện nhóm; giỏ hàng, thanh toán, giao hàng, trả góp; số điện thoại hay hộp thư của quản trị viên; bản trên App Store hay CH Play; đổi tài khoản đăng nhập nhanh thành tài khoản có mật khẩu; đổi tên đăng nhập; cho tin đăng lẻ nổi lên đầu; số lượt xem của tin lẻ; sửa bình luận.',
  'Mục “{nav.explore}”: đọc và viết bài cho cộng đồng, bình luận. Báo Mèo ở đó do mèo AI viết, không phải người thật.',
  'Dùng được trên điện thoại, máy tính bảng và máy tính, ở Việt Nam hay nước nào cũng được, miễn có mạng. Xem tin, xem bản đồ không cần đăng nhập; nhắn tin, bình luận, hỏi Sen thì phải đăng nhập.',
  'Góp ý về ứng dụng: chưa có hộp góp ý riêng. Tin hay bài có vấn đề thì bấm “{action.report}”; Sen nói sai thì bấm “{sen.wrong.button}” dưới câu đó.',
  'Hỏi chuyện kể với Sen có kín không: nói thật là câu hỏi được chuyển tới dịch vụ AI để trả lời, quản trị viên chỉ thấy khi người ta bấm “{sen.wrong.button}”. Đừng nói "chỉ mình Sen biết".',
  'Về Sen: kéo chú mèo đi chỗ khác được; bấm vào mèo có “{sen.menu.help}”, “{sen.menu.talk}”, “{sen.menu.play}”, “{sen.menu.rest}”. Trong “{sen.menu.help}” có nút “{sen.tour.start}” để khoanh đúng nút cần bấm.',
];

export function knowledge() {
  const names = Object.fromEntries(Object.entries(LABELS).map(([name, key]) => [name, text(key)]));
  const fill = (s) => s.replace(/\{(\w+)\}/g, (all, name) => names[name] ?? all);
  const topics = TOPICS.map((x) => `## ${x.id}: ${text(`guide.${x.id}.q`)}${x.feature ? ' (có thể chưa mở; không thấy nút thì dùng cách đăng tin thường)' : ''}\n${Array.from({ length: x.steps }, (_, i) => `${i + 1}. ${fill(text(`guide.${x.id}.${i + 1}`))}`).join('\n')}`);
  const faq = [1, 2, 3, 4, 5].map((n) => `- ${text(`faq.q${n}`)} ${text(`faq.a${n}`)}`);
  const more = MORE.map((line) => `- ${line.replace(/\{([\w.-]+)\}/g, (all, key) => text(key))}`);
  return [`Thanh dưới cùng có: ${[names.market, names.living, text('nav.explore'), text('account.messages'), names.me].join(', ')}. Nút "${names.post}" nổi ở góc dưới bên phải để đăng tin.`, ...topics, '## Câu hỏi thường gặp', ...faq, '## Những thứ khác trong ứng dụng', ...more].join('\n\n');
}
/** Mục lục cách dùng: AI chỉ chọn mã, các bước do ứng dụng hiện (js/data/cach-dung.js). Mục "chua-…" dùng chung mã với tính năng. Mục giải thích (`tell`) gửi kèm nội dung, vì người ta hay hỏi "có được không". */
export const index = () => HOW_TO.filter((d) => !d.without).map((d) => `${d.id}: ${d.title}${d.tell ? `. ${d.steps.join(' ')}` : ''}`).join('\n');
/** Mục lục luật, thủ tục: tài liệu gửi kèm không trúng thì AI chọn mã ở đây, ứng dụng hiện nguyên bài. */
export const lawIndex = () => [...LAW.map((a) => `${a.id}: ${a.text.vi.title}`), ...TASKS.map((x) => `viec:${x.id}: ${x.titles?.[0] ?? x.title}`)].join('\n');
/** Sổ cơ quan: để AI chỉ đúng nơi khi không có tài liệu, khỏi nghĩ ra tên hay số. */
const WHO = ['lao-dong', 'xuat-nhap-canh', 'canh-sat-an-ninh', 'canh-sat-tu-phap', 'cuu-hoa', 'hai-quan', 'dan-su', 'giao-thong', 'nha-o', 'tu-phap', 'can-cuoc', 'tai-chinh', 'an-sinh-xa-hoi', 'cong-tac-xa-hoi', 'giao-duc', 'benh-vien-nhan-ba-tuoc', 'buu-dien', 'du-lich', 'cong-vu'];
export const offices = () => WHO.map(getOffice).map((o) => `${o.names[0]}, ${o.tel.slice(0, 2).map(([no]) => no).join(' hoặc ')}: ${o.does.slice(0, 3).join('; ')}`).join('\n');
/** Tên khu theo cách bà con gọi, kèm tên khác: để AI nhận ra tên chỗ khi máy chép giọng nói sai chữ. */
const MORE_PLACES = ['Cửa khẩu Quan Áp', 'Chợ Đỏ', 'Quảng trường Senado', 'Nhà thờ Đổ (Di tích Thánh Phaolô)', 'Bến phà Ngoại Cảng', 'Bến phà Nội Cảng', 'Bến phà Taipa', 'Hoành Cầm', 'Venetian', 'Parisian', 'Londoner', 'Galaxy', 'Lisboa', 'Studio City', 'Wynn', 'MGM'];
export const places = () => [...ZONES.map((z) => { const other = [z.khac, z.pt].filter((x) => x && x !== z.vi).join(', '); return other ? `${z.vi} (${other})` : z.vi; }), ...MORE_PLACES].join('; ');
/** Nơi lo giấy tờ cho người Philippines, Indonesia, Trung Quốc nội địa (js/data/lanh-su.js): chỉ gửi khi người hỏi không dùng tiếng Việt. */
export const consuls = () => CONSULS.map((c) => `${c.people}: ${c.name}${c.address && `. Địa chỉ: ${c.address}`}${c.tel && `. Điện thoại: ${c.tel}`}${c.hours && `. Giờ làm việc: ${c.hours}`}. ${c.more.join('. ')}. Lo: ${c.does}. (đọc ở trang chính thức ngày ${CONSULS_CHECKED.split('-').reverse().join('/')})`).join('\n');
export const file = () => `// Tệp do tools/sen-kien-thuc.mjs sinh ra, đừng sửa tay.\nexport const TOPIC_IDS = ${JSON.stringify(TOPICS.map((x) => x.id))};\nexport const PLACES = ${JSON.stringify(places())};\nexport const KNOWLEDGE = ${JSON.stringify(knowledge())};\nexport const HOW_TO = ${JSON.stringify(index())};\nexport const LAW = ${JSON.stringify(lawIndex())};\nexport const CONSULS = ${JSON.stringify(consuls())};\nexport const OFFICES = ${JSON.stringify(offices())};\n`;

if (process.argv[1]?.endsWith('sen-kien-thuc.mjs')) writeFileSync(OUT, file());
