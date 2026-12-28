// Sinh kho chuyện cho bé Phóng viên (supabase/functions/van-phong/chuyen.ts) từ chính dữ liệu đã đối chiếu trong ứng dụng.
//   node tools/phong-vien.mjs     (tests/phong-vien.test.mjs báo lỗi nếu quên)
// Mỗi chuyện: [mã, loại, chữ thật để viết, ngày bắt đầu, ngày hết hạn]. AI chỉ được kể lại chữ này. Sửa xong phải cài lại hàm van-phong.
import { readFileSync, writeFileSync } from 'node:fs';

globalThis.location ??= { hash: '', hostname: 'x', search: '' }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const [{ eventsOf, hasMacaoTable }, { fromDay }, { ALL }, { listArticles }, { PLACES }, { TASKS }, { OFFICES }, { PHRASES }, { ROWS }, { TOPICS, LABELS }] = await Promise.all(
  ['data/holidays', 'core/lunar', 'data/law', 'data/law', 'data/places', 'data/gov-tasks', 'data/gov-places', 'data/phrases', 'data/dia-diem', 'data/guide'].map((f) => import(`../js/${f}.js`)));
export const OUT = new URL('../supabase/functions/van-phong/chuyen.ts', import.meta.url);
const vi = readFileSync(new URL('../js/i18n/vi.js', import.meta.url), 'utf8');
const text = (key) => vi.match(new RegExp(`^\\s*'${key.replaceAll('.', '\\.')}': '((?:[^'\\\\]|\\\\.)*)'`, 'm'))?.[1].replace(/\\(.)/g, '$1') ?? '';
const cut = (s, n = 900) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);
const iso = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const AREA = { peninsula: 'bán đảo Macao', taipa: 'Taipa', cotai: 'Cotai', coloane: 'Coloane' };

// Chuyện vui của chính con mèo: hư cấu vô hại, không nói gì về người thật, việc thật.
const CAT = ['trời mưa mà quên thu đồ', 'ngồi canh nồi cơm điện như canh kho báu', 'học nói tiếng Quảng nhưng câu nào cũng ra meo', 'tan ca đêm bụng đói mà quán gần nhà vừa đóng cửa', 'xếp hàng mua trà sữa tới lượt thì quên muốn uống gì', 'gọi video về nhà, mẹ hỏi ăn cơm chưa ba lần liền', 'cuối tháng nhìn ví thấy ví nhìn lại', 'nhớ bát canh chua của bà', 'đi chợ định mua một thứ, về tay mười thứ', 'lên nhầm xe buýt nhưng được ngắm biển miễn phí', 'phơi cá khô ngoài cửa sổ rồi ngồi canh chính mình', 'giặt áo trắng chung với tất đỏ', 'đặt báo thức năm cái vẫn dậy trễ', 'bạn cùng phòng ngáy theo nhịp trống', 'cất đồ kỹ quá giờ không tìm ra', 'mùa đông Macao lạnh ẩm, chăn là nhà', 'mùa hè bước ra đường một phút là tắm lại', 'tập thể dục được đúng một ngày rồi nghỉ ngơi một tháng', 'nấu phở theo trí nhớ, ra món mới chưa có tên', 'xin nước mắm hàng xóm rồi thành bạn thân', 'sạc điện thoại quên cắm ổ', 'ngày nghỉ định ngủ mà sáu giờ đã tỉnh', 'ngày đi làm thì ngược lại', 'chọn quán ăn với hội bạn mất hai tiếng, ăn mười phút', 'chụp hoàng hôn đẹp quá quên luôn việc đang làm', 'thang máy đông, mèo hít bụng chờ chuyến sau', 'mang ô thì nắng, quên ô thì mưa', 'học đếm tiền xu, đếm xong quên số đầu', 'ăn cay thi với bạn và cái kết', 'nghe ai nói giọng quê mình trên xe buýt, vui cả ngày', 'giấu bánh trong tủ lạnh ghi tên người khác', 'cắt tóc bảo tỉa một chút thôi', 'mua giày đi êm lắm, được đúng ở cửa hàng', 'dọn phòng thấy lại đôi tất đã để tang', 'viết danh sách việc cần làm rồi đi ngủ', 'ngồi nhìn tàu qua sông, nghĩ về bữa tối', 'gói bánh chưng lần đầu, ra hình tam giác', 'pha cà phê phin chờ giọt cuối', 'mì gói nửa đêm ngon hơn mọi nhà hàng', 'bật quạt đắp chăn, đỉnh cao cuộc đời', 'gửi tin nhắn thoại dài ba phút, nội dung là ừ', 'quên tên người quen nên gọi ấy ơi', 'đứng trước tủ lạnh mở ra đóng vào hy vọng có món mới', 'đi bộ cho khỏe, gặp quán chè', 'thề không mua đồ nữa rồi thấy chữ giảm giá', 'nằm tính nếu ngủ ngay thì còn được mấy tiếng', 'tập nấu ăn làm chuông báo khói vỗ tay', 'cây trên bệ cửa sổ vẫn sống, tự hào ghê', 'ca sáng gặp ca đêm ở cửa, chào nhau bằng ánh mắt buồn ngủ', 'được lì xì bằng một nụ cười', 'quên chìa khóa, ngồi chờ bạn cùng phòng về', 'cất công gọt trái cây, quay đi quay lại đã hết'];

export function stories() {
  const list = [];
  for (let y = 2026; y < 2040; y++) if (hasMacaoTable(y)) for (const e of eventsOf(y)) {
    const day = iso(fromDay(e.day)); const from = iso(fromDay(e.day - 2)); if (e.civil) continue;
    list.push([`le:${e.id}:${day}`, 'le', `${e.name}, ngày ${fromDay(e.day).d}/${fromDay(e.day).m}/${fromDay(e.day).y}. ${e.note}${e.official ? ' Có trong lịch ngày nghỉ của Macao.' : ''}`, from, day]);
  }
  const law = new Set(ALL.map((x) => x.id));
  for (const a of listArticles('2026-12-28')) if (law.has(a.id)) list.push([`luat:${a.id}`, 'luat', cut(`${a.title}. ${a.change} Ai cần biết: ${a.who} ${a.todo.join(' ')} Thông tin đối chiếu ngày ${a.checked.split('-').reverse().join('/')}. Xem đủ ở mục ${text('live.law')} trong chợ.`)]);
  for (const x of TASKS) list.push([`giay:${x.id}`, 'giay', cut(`${x.title}. ${x.who} Giấy tờ: ${x.docs.join('; ')}. Xem đủ các bước ở mục ${text('live.gov')} trong chợ.`)]);
  for (const p of PLACES) list.push([`dep:${p.id}`, 'dep', `${p.names.vi} (${p.names.zh}), ở ${AREA[p.area]}. ${p.about}`]);
  for (const r of ROWS) if (r[4] === 'vietnamese' && ['ok', 'ref'].includes(r[10]) && r[6]) list.push([`an:${r[0]}`, 'an', `Quán món Việt: ${r[1]}${r[2] && r[2] !== r[1] ? ` (${r[2]})` : ''}. Địa chỉ: ${r[6]}, ${AREA[['peninsula', 'taipa', 'cotai', 'coloane'][r[5]]]}. Chưa biết giá, giờ mở cửa hay ngon dở; nên nhắn hỏi trước khi đi.`]);
  // Mô tả dùng chung cho nhiều nơi là dòng chú thích của trang (giờ cửa khẩu), kể ra thì thành mấy bài y hệt nhau.
  const abouts = OFFICES.map((o) => o.about);
  for (const o of OFFICES) if (o.about && abouts.indexOf(o.about) === abouts.lastIndexOf(o.about)) list.push([`noi:${o.id}`, 'giay', cut(`${o.names?.vi ?? o.name}. ${o.about}`, 500)]);
  const names = Object.fromEntries(Object.entries(LABELS).map(([k, key]) => [k, text(key)]));
  const fill = (s) => s.replace(/\{(\w+)\}/g, (all, k) => names[k] ?? all);
  for (const x of TOPICS) if (!x.feature) list.push([`app:${x.id}`, 'app', `Mẹo dùng chợ: ${text(`guide.${x.id}.q`)} ${Array.from({ length: x.steps }, (_, i) => `Bước ${i + 1}: ${fill(text(`guide.${x.id}.${i + 1}`))}`).join(' ')}`]);
  for (const g of PHRASES) g.list.forEach(([han, jyut, viet], i) => list.push([`noi-${g.id}:${i}`, 'quang', `Câu tiếng Quảng: ${han}, đọc là ${jyut}, nghĩa là: ${viet}.`]));
  CAT.forEach((x, i) => list.push([`meo:${i}`, 'meo', x]));
  return list;
}
export const file = () => `// Tệp do tools/phong-vien.mjs sinh ra, đừng sửa tay.\nexport const STORIES: [string, string, string, string?, string?][] = [\n${stories().map((s) => `  ${JSON.stringify(s)},`).join('\n')}\n];\n`;
if (process.argv[1]?.endsWith('phong-vien.mjs')) writeFileSync(OUT, file());
