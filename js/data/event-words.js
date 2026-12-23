// Đổi giờ mở cửa và giá vé tiếng Trung của nguồn sang tiếng Việt, tiếng Anh theo quy tắc cố định (không dùng máy dịch).
// Chỉ nhận những cách viết đã biết. Còn sót bất kỳ chữ Hán nào thì trả null và giao diện hiện nguyên văn, để không bao giờ dịch sai giờ.
const DAY = { vi: { 一: 'thứ Hai', 二: 'thứ Ba', 三: 'thứ Tư', 四: 'thứ Năm', 五: 'thứ Sáu', 六: 'thứ Bảy', 日: 'Chủ nhật' }, en: { 一: 'Mon', 二: 'Tue', 三: 'Wed', 四: 'Thu', 五: 'Fri', 六: 'Sat', 日: 'Sun' } };
const AND = { vi: ' và ', en: ' and ' };
const NUM = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4 };

/* "下午3時30分、4時30分" → "15:30, 16:30". Giờ sau không ghi buổi thì theo buổi của giờ trước. */
function clocks(s, L) {
  let part = '';
  let before = 0;
  return s.replace(/(翌日凌晨|次日凌晨|翌日|次日|上午|早上|中午|下午|晚上|晚|凌晨|午夜)?\s?(\d{1,2}|零)時(?:(\d{1,2})分|(半))?(?!段|間)/g, (_, p, h, m, half) => {
    let n = h === '零' ? 0 : Number(h);
    if (p) part = p; else if (part === '上午' && n < before) part = '下午';
    before = n;
    if (/下午|晚/.test(part) && n < 12) n += 12;
    if (/晚|午夜|凌晨/.test(part) && n === 12) n = 0;
    return `${n}:${half ? '30' : (m ?? '0').padStart(2, '0')}${/翌日|次日/.test(p ?? '') ? { vi: ' hôm sau', en: ' next day' }[L] : ''}`;
  });
}
/* "12月5-6、12及19日" → "5–6, 12 và 19/12" */
function dates(s, L) {
  const months = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  return s.replace(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2}(?:日?(?:\s?[-–至、及]\s?)\d{1,2}(?![\d月時]))*)日/g, (_, y, m, days) => {
    const d = days.replace(/日/g, '').replace(/[-至]/g, '–').replace(/、/g, ', ').replace(/及/g, AND[L]);
    return L === 'vi' ? `${d}/${m}${y ? `/${y}` : ''} ` : `${d} ${months.en[m - 1]}${y ? ` ${y}` : ''} `;
  });
}
const week = (s, L) => s.replace(/(?:週|星期)([一二三四五六日])((?:[、及至](?:週|星期)?[一二三四五六日](?!本|常))*)/g, (_, a, rest) => DAY[L][a] + rest.replace(/([、及至])(?:週|星期)?([一二三四五六日])/g, (__, j, d) => ({ '、': ', ', 及: AND[L], 至: '–' }[j] + DAY[L][d])));

/* Cụm từ cố định. Cụm dài đứng trước. [chữ Hán, Việt, Anh] */
const PHRASES = [
  [/票務詳情請查閱官網|票務詳情請參閱官網/g, 'xem giá vé ở trang chính thức', 'see the official site for tickets'],
  [/詳情請(?:查閱|參閱|瀏覽)官網/g, 'xem chi tiết ở trang chính thức', 'see the official site for details'], [/(?:賽程|賽程時間|時間|班次|場次|活動時間|具體時間|開放時間|節目表)(?:及路線)?(?:詳情)?請(?:查閱|參閱|瀏覽)官網/g, 'xem lịch cụ thể ở trang chính thức', 'see the official site for times'],
  [/其他票務詳情請(?:查閱|參閱)官網|票務詳情請(?:參閱|查閱)官網/g, 'giá khác xem ở trang chính thức', 'see the official site for other tickets'], [/票務詳情請向主辦機構查詢/g, 'hỏi giá vé ở đơn vị tổ chức', 'ask the organiser about tickets'],
  [/(?:比賽|賽事|活動)日程請查閱官網/g, 'xem lịch cụ thể ở trang chính thức', 'see the official site for times'], [/(?:比賽|賽事|活動)日程請向主辦機構查詢/g, 'hỏi lịch ở đơn vị tổ chức', 'ask the organiser for times'], [/詳情請查閱Facebook專頁/g, 'xem trang Facebook của đơn vị tổ chức', 'see the organiser’s Facebook page'], [/[（(]公眾假期除外[）)]/g, ' (trừ ngày lễ)', ' (except public holidays)'], [/，?公眾假期除外/g, ', trừ ngày lễ', ', except public holidays'],
  [/穿梭巴士/g, '', ''], [/請(?:查閱|參閱|瀏覽)官網/g, 'xem trang chính thức', 'see the official site'],
  [/門票已售罄|已售罄/g, 'đã bán hết vé', 'sold out'],
  [/若為公眾假期[，,]?則?順延至翌日休館/g, 'nếu trúng ngày lễ thì nghỉ ngày hôm sau', 'if a holiday, closed the next day instead'],
  [/公眾假期照常開放/g, 'ngày lễ vẫn mở', 'open on public holidays'], [/照常開放/g, 'vẫn mở', 'open as usual'],
  [/全日24小時開放|24小時開放|全日開放|全天開放/g, 'mở cả ngày', 'open all day'],
  [/閉館前(\d+)分鐘停止入場/g, 'ngừng nhận khách trước giờ đóng cửa $1 phút', 'last entry $1 min before closing'],
  [/最後入場時間為?\s?(\d+:\d\d)/g, 'vào cửa trễ nhất $1', 'last entry $1'], [/最後一場\s?(\d+:\d\d)/g, 'suất cuối $1', 'last session $1'],
  [/(\d+:\d\d)後?停止入場/g, 'ngừng nhận khách sau $1', 'no entry after $1'], [/(\d+:\d\d)後?停止售票/g, 'ngừng bán vé sau $1', 'ticket sales end $1'],
  [/每場約?(\d+)分鐘/g, 'mỗi suất khoảng $1 phút', 'about $1 min each'], [/每時段(\d+)分鐘/g, 'mỗi lượt $1 phút', '$1 min per slot'],
  [/每(\d+)分鐘一場/g, 'cứ $1 phút một suất', 'every $1 min'], [/每小時一場/g, 'mỗi giờ một suất', 'hourly'], [/約(\d+)分鐘/g, 'khoảng $1 phút', 'about $1 min'], [/(\d+)分鐘/g, '$1 phút', '$1 min'],
  [/現場購票/g, 'mua vé tại chỗ', 'tickets on site'], [/每小時/g, 'mỗi giờ', 'per hour'],
  [/僅限?\s?((?:\d+:\d\d[、及\s]*)+)場次/g, 'chỉ có suất $1', 'only the $1 show'], [/僅設/g, 'chỉ có ', 'only '],
  [/(thứ \S+|Chủ nhật|[A-Z][a-z][a-z])下午(?:休館|休息)/g, 'chiều $1 nghỉ', 'closed $1 afternoon'], [/逢(.{2,40}?)(?:休館|休息|休園|閉館)/g, 'nghỉ $1', 'closed $1'], [/(?:休館|休息|休園|閉館|暫停開放)/g, 'nghỉ', 'closed'], [/照常營業/g, 'vẫn mở', 'open as usual'], [/開放/g, 'mở', 'open'], [/逢/g, '', ''],
  [/公眾假期前夕/g, 'ngày trước ngày lễ', 'eves of public holidays'], [/公眾假期/g, 'ngày lễ', 'public holidays'], [/平日/g, 'ngày thường', 'weekdays'], [/每日|每天/g, 'hằng ngày', 'daily'],
  [/免費入場|免費參觀|免費進場/g, 'vào cửa miễn phí', 'free entry'], [/免費參與|免費參加/g, 'tham gia miễn phí', 'free to join'], [/免費觀看|免費觀賞|免費欣賞/g, 'xem miễn phí', 'free to watch'], [/費用全免|免費/g, 'miễn phí', 'free'],
  [/凡?年滿(\d+)歲或以上人士需購票入場/g, 'từ $1 tuổi phải mua vé', 'ticket needed from age $1'], [/(\d+)歲或以下(?:人士|兒童|小童)?須在成人陪同下方可入場/g, 'từ $1 tuổi trở xuống phải có người lớn đi cùng', 'age $1 and under must be with an adult'], [/(\d+)歲或以下(?:人士|兒童|小童)?免費入場/g, 'từ $1 tuổi trở xuống vào miễn phí', 'age $1 and under free'], [/(\d+)歲以下(?:人士)?禁止觀看/g, 'cấm người dưới $1 tuổi', 'no one under $1'], [/(\d+)歲以下(?:人士)?不宜觀看/g, 'không hợp với người dưới $1 tuổi', 'not suitable for under-$1s'], [/適合(\d+)歲以上(?:人士)?/g, 'hợp với người trên $1 tuổi', 'suitable for over-$1s'], [/適合(\d+)歲?至(\d+)歲(?:人士|小童|兒童)?/g, 'hợp với $1–$2 tuổi', 'suitable for ages $1–$2'],
  [/只限(\d+)歲或以上(?:人士)?(?:入場|參加)?/g, 'chỉ nhận người từ $1 tuổi', 'ages $1 and over only'], [/適合(\d+)歲或以上(?:人士|小童|兒童)?/g, 'hợp với người từ $1 tuổi', 'suitable for ages $1+'], [/適合(\d+)至(\d+)歲(?:人士|小童|兒童)?/g, 'hợp với $1–$2 tuổi', 'suitable for ages $1–$2'],
  [/未滿(\d+)歲人士不宜觀看|不宜未滿(\d+)歲人士觀看/g, 'không hợp với người dưới $1 tuổi', 'not suitable for under-$1s'], [/未滿(\d+)歲人士須由(?:家長或監護人|成人)陪同/g, 'dưới $1 tuổi phải có người lớn đi cùng', 'under-$1s must be with an adult'], [/未滿(\d+)歲人士必須由家長或監護人陪同方可參加/g, 'dưới $1 tuổi phải có cha mẹ hoặc người giám hộ đi cùng', 'under-$1s must be with a parent or guardian'],
  [/(\d+)歲以下不佔位小童免費入場/g, 'trẻ dưới $1 tuổi không ngồi ghế riêng vào miễn phí', 'under-$1s without a seat enter free'], [/未滿(\d+)歲(?:人士|小童)?(?:謝絕|不得|不准)(?:入場|進場)/g, 'không nhận người dưới $1 tuổi', 'no entry under $1'],
  [/須提前(?:網上)?(?:報名|登記)/g, 'cần đăng ký trước', 'advance registration required'], [/須提前(?:網上)?(?:預約|預訂)/g, 'cần đặt chỗ trước', 'advance booking required'], [/報名[:：]/g, 'đăng ký:', 'register:'], [/預約[:：]/g, 'đặt chỗ:', 'book:'],
  [/先到先得/g, 'ai đến trước được trước', 'first come, first served'], [/名額有限/g, 'số chỗ có hạn', 'limited places'], [/購票[:：]?/g, 'mua vé:', 'tickets:'], [/(?:MOP|HKD|澳門幣)\s?([\d,]+)元?起/g, 'từ MOP$1', 'from MOP$1'], [/澳門幣\s?([\d,]+)元/g, 'MOP$1', 'MOP$1'],
  [/詳情請致電/g, 'gọi ', 'call '], [/，?於穿梭巴出發站點即場參與/g, ', tham gia ngay tại điểm xe đón', ', join at the bus stop'], [/（集合點）|\(集合點\)/g, { vi: ' (điểm hẹn)', en: ' (meeting point)' }], [/成人/g, 'người lớn', 'adult'], [/長者/g, 'người cao tuổi', 'senior'], [/學生/g, 'học sinh, sinh viên', 'student'], [/小童|兒童/g, 'trẻ em', 'child'],
  [/最後/g, 'cuối cùng', 'last'], [/各場次|場次/g, ' suất diễn', ' shows'], [/粵語/g, 'tiếng Quảng Đông', 'Cantonese'], [/普通話|國語/g, 'tiếng Phổ thông', 'Mandarin'], [/葡語|葡萄牙語|葡文/g, 'tiếng Bồ Đào Nha', 'Portuguese'], [/英語|英文/g, 'tiếng Anh', 'English'], [/日語/g, 'tiếng Nhật', 'Japanese'], [/韓語/g, 'tiếng Hàn', 'Korean'], [/中文/g, 'tiếng Trung', 'Chinese'], [/不設劃位/g, 'không đánh số ghế', 'free seating'],
];
const HAN = /\p{Script=Han}/u;
/** @returns {string|null} null: có cách viết chưa biết, hãy hiện nguyên văn */
export function sayTime(zh, L) {
  let s = ` ${zh.normalize('NFC')} `.replace(/時正/g, '時').replace(/淩晨/g, '凌晨');
  s = week(dates(clocks(s, L), L), L);
  for (const [from, vi, en] of PHRASES) s = s.replace(from, typeof vi === 'object' ? vi[L] : L === 'vi' ? vi : en);
  s = s.replace(/(\d:\d\d(?: hôm sau| next day)?)\s?至\s?/g, '$1–').replace(/至/g, '–').replace(/（/g, ' (').replace(/）/g, ')').replace(/；/g, '; ').replace(/[，、]/g, ', ').replace(/：/g, ': ').replace(/及|和/g, AND[L]).replace(/。/g, '. ')
    .replace(/(\p{L})(\d{1,2}:\d\d)/gu, '$1 $2').replace(/([\p{L}\d])(vẫn mở|nghỉ|open as|open on|closed)(?=[ ,;)]|$)/gu, '$1 $2').replace(/\s+/g, ' ').replace(/\s+([,;:.)])/g, '$1').replace(/\(\s+/g, '(').replace(/\(\)/g, '').trim();
  if (HAN.test(s)) return null;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** Bỏ phần liên kết mua vé khỏi câu giá, vì liên kết đã có nút riêng. */
export const cutLinks = (text) => text.replace(/[；;，,]?\s?(?:須提前)?(?:網上)?(購票|购票|報名|报名|登記|登记|預約|预约|訂票|订票)[:：]\s?[^（）()；;]*/g, (all) => (/須提前/.test(all) ? all.replace(/[:：].*$/, '') : '')).replace(/([（(])\s*[；;]\s*/g, '$1').replace(/[（(]\s*[）)]/g, '').trim();
