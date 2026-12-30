// Ngày lễ và sự kiện. Ngày nghỉ chính thức của Macao chỉ lấy từ lịch chính phủ công bố cho từng năm (MACAO bên dưới);
// năm chưa có trong bảng thì không sự kiện nào được gắn nhãn "ngày nghỉ chính thức". Mỗi năm chép thêm một bảng, xem docs/LICH-THOI-TIET.md.
import { dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { dayNumber, dayOf, fromDay, fromLunar, termDay, FIRST_YEAR, LAST_YEAR } from '../core/lunar.js';

export const KINDS = ['macao', 'chinese', 'vietnam', 'culture'];
const pick = ([vi, hans, , en]) => ({ vi, 'zh-CN': hans, en }[lang] ?? vi);

/* name: [Việt, Trung giản thể, Trung phồn thể, Anh]; note: [Việt, Trung giản thể, , Anh].
   on: ngày dương [tháng, ngày] | lunar: ngày âm [tháng, ngày], tính riêng theo lịch của từng nước trong calendars | term: tiết khí | easter: số ngày so với lễ Phục sinh.
   kinds: loại của sự kiện khi chưa xét lịch nghỉ Macao. */
const EVENTS = {
  'new-year': { on: [1, 1], kinds: ['vietnam'], name: ['Tết Dương lịch', '元旦', '元旦', 'New Year’s Day'], note: ['Ngày đầu năm dương lịch, ngày nghỉ lễ ở cả Macao và Việt Nam.', '公历新年第一天，澳门和越南均放假。', '', 'First day of the year, a day off in both Macao and Vietnam.'] },
  'ong-tao': { lunar: [12, 23], calendars: ['vi'], kinds: ['vietnam'], name: ['Ông Công, Ông Táo', '越南灶君节', '越南灶君節', 'Kitchen Gods’ Day (Vietnam)'], note: ['Người Việt cúng tiễn Táo quân về trời, bắt đầu chuẩn bị đón Tết.', '越南人送灶君上天，开始准备过年。', '', 'Vietnamese families see off the Kitchen Gods and start preparing for Tết.'] },
  'lny-eve': { lunar: [1, 1], shift: -1, calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Giao thừa Tết Nguyên đán', '除夕', '除夕', 'Lunar New Year’s Eve'], note: ['Đêm cuối năm âm lịch, gia đình ăn bữa cơm đoàn viên.', '农历年最后一夜，家人团聚吃年夜饭。', '', 'Last night of the lunar year, when families share a reunion dinner.'] },
  'lny-1': { lunar: [1, 1], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Mùng 1 Tết Nguyên đán', '春节（农历正月初一）', '農曆正月初一', 'Lunar New Year’s Day'], note: ['Ngày đầu năm âm lịch, lễ lớn nhất trong năm của người Việt và người Hoa.', '农历新年第一天，是越南人和华人一年中最重要的节日。', '', 'First day of the lunar year, the biggest festival for Vietnamese and Chinese people.'] },
  'lny-2': { lunar: [1, 2], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Mùng 2 Tết Nguyên đán', '农历正月初二', '農曆正月初二', 'Second day of Lunar New Year'], note: ['Ngày thăm hỏi họ hàng, chúc Tết.', '走亲访友、拜年的日子。', '', 'A day for visiting relatives and exchanging wishes.'] },
  'lny-3': { lunar: [1, 3], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Mùng 3 Tết Nguyên đán', '农历正月初三', '農曆正月初三', 'Third day of Lunar New Year'], note: ['Người Việt có câu “mùng 3 Tết thầy”.', '越南俗语说“初三拜年给老师”。', '', 'In Vietnam, traditionally the day to visit teachers.'] },
  lantern: { lunar: [1, 15], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Tết Nguyên tiêu (Rằm tháng Giêng)', '元宵节', '元宵節', 'Lantern Festival'], note: ['Rằm đầu tiên của năm: ngắm đèn, ăn bánh trôi, đi lễ chùa.', '新年第一个月圆之夜，赏花灯、吃元宵。', '', 'First full moon of the year, with lanterns, sweet dumplings and temple visits.'] },
  'hung-kings': { lunar: [3, 10], calendars: ['vi'], kinds: ['vietnam'], name: ['Giỗ Tổ Hùng Vương', '越南雄王祭祖日', '越南雄王祭祖日', 'Hùng Kings’ Festival'], note: ['Ngày tưởng nhớ các Vua Hùng, ngày nghỉ lễ ở Việt Nam.', '纪念越南雄王的日子，越南法定假日。', '', 'Honours the Hùng Kings; a public holiday in Vietnam.'] },
  'good-friday': { easter: -2, kinds: ['culture'], name: ['Thứ Sáu Tuần Thánh', '耶稣受难日', '耶穌受難日', 'Good Friday'], note: ['Người Công giáo tưởng niệm ngày Chúa Giêsu chịu chết.', '天主教徒纪念耶稣受难的日子。', '', 'Christians remember the death of Jesus.'] },
  'holy-saturday': { easter: -1, kinds: ['culture'], name: ['Thứ Bảy Tuần Thánh', '复活节前日', '復活節前日', 'The day before Easter'], note: ['Ngày trước lễ Phục sinh.', '复活节的前一天。', '', 'The day before Easter Sunday.'] },
  qingming: { term: 15, kinds: ['chinese', 'vietnam'], calendars: ['zh', 'vi'], name: ['Thanh minh', '清明节', '清明節', 'Ching Ming Festival'], note: ['Ngày tảo mộ, tưởng nhớ tổ tiên. Tính theo mặt trời nên không có ngày âm cố định.', '扫墓祭祖的日子，按节气推算，没有固定的农历日期。', '', 'Families visit graves and honour ancestors. Set by the sun, so it has no fixed lunar date.'] },
  reunification: { on: [4, 30], kinds: ['vietnam'], name: ['Ngày Giải phóng miền Nam 30/4', '越南南方解放日', '越南南方解放日', 'Reunification Day (Vietnam)'], note: ['Ngày lễ thống nhất đất nước, ngày nghỉ lễ ở Việt Nam.', '越南国家统一纪念日，越南法定假日。', '', 'Marks the reunification of Vietnam; a public holiday in Vietnam.'] },
  labour: { on: [5, 1], kinds: ['vietnam', 'chinese'], name: ['Quốc tế Lao động 1/5', '劳动节', '勞動節', 'Labour Day'], note: ['Ngày nghỉ lễ ở Macao, Trung Quốc và Việt Nam.', '澳门、中国内地和越南均放假。', '', 'A public holiday in Macao, mainland China and Vietnam.'] },
  buddha: { lunar: [4, 8], calendars: ['zh'], kinds: ['chinese'], name: ['Lễ Phật đản (theo lịch Trung Quốc)', '佛诞节', '佛誕節', 'The Buddha’s Birthday'], note: ['Mùng 8 tháng 4 âm lịch. Nhiều chùa ở Việt Nam tổ chức vào rằm tháng 4.', '农历四月初八。越南寺院多在四月十五举行。', '', 'The 8th of the 4th lunar month. Many temples in Vietnam celebrate on the 15th.'] },
  'dragon-boat': { lunar: [5, 5], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Tết Đoan Ngọ', '端午节', '端午節', 'Tung Ng (Dragon Boat) Festival'], note: ['Đua thuyền rồng, ăn bánh ú. Người Việt còn gọi là Tết giết sâu bọ.', '赛龙舟、吃粽子。', '', 'Dragon boat races and rice dumplings.'] },
  qixi: { lunar: [7, 7], calendars: ['zh'], kinds: ['chinese'], name: ['Thất Tịch', '七夕', '七夕', 'Qixi Festival'], note: ['Ngày Ngưu Lang gặp Chức Nữ, được xem là lễ tình nhân của người Hoa.', '牛郎织女相会之日，被视为中国的情人节。', '', 'When the Cowherd meets the Weaver Girl; often called Chinese Valentine’s Day.'] },
  zhongyuan: { lunar: [7, 15], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Trung nguyên (Vu Lan, Rằm tháng Bảy)', '中元节', '中元節', 'Chung Yuan (Hungry Ghost) Festival'], note: ['Cúng tổ tiên và cô hồn. Người Việt gọi là lễ Vu Lan báo hiếu.', '祭祀祖先和亡灵的日子，越南人称盂兰节。', '', 'Offerings to ancestors and wandering spirits; Vu Lan in Vietnam.'] },
  'vn-national': { on: [9, 2], kinds: ['vietnam'], name: ['Quốc khánh Việt Nam 2/9', '越南国庆节', '越南國慶節', 'National Day of Vietnam'], note: ['Ngày Tuyên ngôn Độc lập 1945, ngày nghỉ lễ ở Việt Nam.', '纪念1945年《独立宣言》，越南法定假日。', '', 'Marks the 1945 Declaration of Independence; a public holiday in Vietnam.'] },
  'mid-autumn': { lunar: [8, 15], calendars: ['zh', 'vi'], kinds: ['chinese', 'vietnam'], name: ['Tết Trung thu', '中秋节', '中秋節', 'Mid-Autumn Festival'], note: ['Ngắm trăng, ăn bánh trung thu, rước đèn. Ngày nghỉ ở Macao là ngày hôm sau.', '赏月、吃月饼、提灯笼。澳门的公众假日是中秋节翌日。', '', 'Moon viewing, mooncakes and lanterns. Macao’s day off is the day after.'] },
  'after-mid-autumn': { lunar: [8, 16], calendars: ['zh'], only: 'macao', name: ['Ngày sau Tết Trung thu', '中秋节翌日', '中秋節翌日', 'The day after Mid-Autumn Festival'], note: ['Ngày nghỉ của Macao để mọi người vui đêm Trung thu.', '澳门公众假日，方便市民欢度中秋夜。', '', 'A Macao holiday so people can enjoy the festival night.'] },
  'cn-national': { on: [10, 1], kinds: ['chinese'], name: ['Quốc khánh Trung Quốc', '中华人民共和国国庆日', '中華人民共和國國慶日', 'National Day of the People’s Republic of China'], note: ['Ngày thành lập nước Cộng hòa Nhân dân Trung Hoa năm 1949.', '纪念1949年中华人民共和国成立。', '', 'Marks the founding of the People’s Republic of China in 1949.'] },
  'cn-national-2': { on: [10, 2], only: 'macao', name: ['Ngày sau Quốc khánh Trung Quốc', '中华人民共和国国庆日翌日', '中華人民共和國國慶日翌日', 'The day after National Day'], note: ['Ngày nghỉ của Macao liền sau Quốc khánh.', '澳门公众假日，紧接国庆日。', '', 'A Macao holiday following National Day.'] },
  'chung-yeung': { lunar: [9, 9], calendars: ['zh'], kinds: ['chinese'], name: ['Tết Trùng Dương', '重阳节', '重陽節', 'Chong Yeung Festival'], note: ['Leo núi, tảo mộ, kính trọng người cao tuổi.', '登高、扫墓、敬老的日子。', '', 'A day for hiking, visiting graves and honouring the elderly.'] },
  'all-souls': { on: [11, 2], kinds: ['culture'], name: ['Lễ Các Đẳng linh hồn', '追思节', '追思節', 'All Souls’ Day'], note: ['Người Công giáo tưởng nhớ người đã khuất.', '天主教徒追思已故亲友。', '', 'Catholics remember the departed.'] },
  'vn-culture': { on: [11, 24], from: 2026, kinds: ['vietnam'], name: ['Ngày Văn hóa Việt Nam', '越南文化日', '越南文化日', 'Vietnam Culture Day'], note: ['Ngày nghỉ lễ ở Việt Nam từ năm 2026.', '自2026年起为越南法定假日。', '', 'A public holiday in Vietnam from 2026.'] },
  immaculate: { on: [12, 8], kinds: ['culture'], name: ['Lễ Đức Mẹ Vô Nhiễm Nguyên Tội', '圣母无原罪瞻礼', '聖母無原罪瞻禮', 'Feast of the Immaculate Conception'], note: ['Lễ Công giáo kính Đức Mẹ Maria.', '天主教敬礼圣母玛利亚的节日。', '', 'A Catholic feast honouring the Virgin Mary.'] },
  'macao-sar': { on: [12, 20], kinds: ['culture'], name: ['Ngày thành lập Đặc khu Hành chính Macao', '澳门特别行政区成立纪念日', '澳門特別行政區成立紀念日', 'Macao SAR Establishment Day'], note: ['Kỷ niệm ngày Macao trở về Trung Quốc, 20/12/1999.', '纪念1999年12月20日澳门回归祖国。', '', 'Marks Macao’s return to China on 20 December 1999.'] },
  'winter-solstice': { term: 270, kinds: ['chinese'], calendars: ['zh'], name: ['Đông chí', '冬至', '冬至', 'Winter Solstice'], note: ['Ngày ngắn nhất trong năm, gia đình người Hoa ăn bữa cơm sum họp và chè trôi nước.', '一年中白昼最短的一天，家人团聚吃汤圆。', '', 'The shortest day of the year; Chinese families gather for a meal and glutinous rice balls.'] },
  'christmas-eve': { on: [12, 24], kinds: ['culture'], name: ['Trước lễ Giáng sinh', '圣诞节前日', '聖誕節前日', 'Christmas Eve'], note: ['Đêm trước ngày Chúa Giêsu ra đời.', '圣诞节前夕，又称平安夜。', '', 'The evening before Christmas.'] },
  christmas: { on: [12, 25], kinds: ['culture'], name: ['Lễ Giáng sinh', '圣诞节', '聖誕節', 'Christmas Day'], note: ['Lễ mừng Chúa Giêsu ra đời.', '庆祝耶稣诞生的节日。', '', 'Celebrates the birth of Jesus.'] },
  'day-off': { only: 'macao', name: ['Ngày nghỉ bù', '补假', '補假', 'Compensatory rest day'] },
  'half-day': { only: 'macao', name: ['Nghỉ buổi chiều (công chức)', '下午豁免上班（公务员）', '下午豁免上班（公務人員）', 'Afternoon off (public employees)'] },
};

/* Lịch nghỉ chính phủ Macao công bố (gov.mo, đọc ngày 23/12/2026), mỗi năm một bảng.
   days: [ngày, sự kiện, 1 nếu là ngày nghỉ bắt buộc theo điều 44 Luật 7/2008]. off: ngày nghỉ bù của sự kiện nào và buổi chiều miễn làm việc, chỉ cho công chức. */
export const MACAO = {
  2026: {
    days: [['2026-01-01', 'new-year', 1], ['2026-02-17', 'lny-1', 1], ['2026-02-18', 'lny-2', 1], ['2026-02-19', 'lny-3', 1],
      ['2026-04-03', 'good-friday'], ['2026-04-04', 'holy-saturday'], ['2026-04-05', 'qingming', 1], ['2026-05-01', 'labour', 1],
      ['2026-05-24', 'buddha'], ['2026-06-19', 'dragon-boat'], ['2026-09-26', 'after-mid-autumn', 1], ['2026-10-01', 'cn-national', 1],
      ['2026-10-02', 'cn-national-2'], ['2026-10-18', 'chung-yeung', 1], ['2026-11-02', 'all-souls'], ['2026-12-08', 'immaculate'],
      ['2026-12-20', 'macao-sar', 1], ['2026-12-22', 'winter-solstice'], ['2026-12-24', 'christmas-eve'], ['2026-12-25', 'christmas']],
    off: [['2026-02-16', 'half-day'], ['2026-12-31', 'half-day'], ['2026-04-06', 'day-off', 'holy-saturday'], ['2026-04-07', 'day-off', 'qingming'],
      ['2026-05-25', 'day-off', 'buddha'], ['2026-09-28', 'day-off', 'after-mid-autumn'], ['2026-10-19', 'day-off', 'chung-yeung'], ['2026-12-21', 'day-off', 'macao-sar']],
  },
  2027: {
    days: [['2027-01-01', 'new-year', 1], ['2027-02-06', 'lny-1', 1], ['2027-02-07', 'lny-2', 1], ['2027-02-08', 'lny-3', 1],
      ['2027-03-26', 'good-friday'], ['2027-03-27', 'holy-saturday'], ['2027-04-05', 'qingming', 1], ['2027-05-01', 'labour', 1],
      ['2027-05-13', 'buddha'], ['2027-06-09', 'dragon-boat'], ['2027-09-16', 'after-mid-autumn', 1], ['2027-10-01', 'cn-national', 1],
      ['2027-10-02', 'cn-national-2'], ['2027-10-08', 'chung-yeung', 1], ['2027-11-02', 'all-souls'], ['2027-12-08', 'immaculate'],
      ['2027-12-20', 'macao-sar', 1], ['2027-12-22', 'winter-solstice'], ['2027-12-24', 'christmas-eve'], ['2027-12-25', 'christmas']],
    off: [['2027-02-05', 'half-day'], ['2027-12-31', 'half-day'], ['2027-02-09', 'day-off', 'lny-1'], ['2027-02-10', 'day-off', 'lny-2'],
      ['2027-03-29', 'day-off', 'holy-saturday'], ['2027-05-03', 'day-off', 'labour'], ['2027-10-04', 'day-off', 'cn-national-2'], ['2027-12-27', 'day-off', 'christmas']],
  },
};
export const macaoPage = (year) => `https://www.gov.mo/${{ vi: 'en', 'zh-CN': 'zh-hans', en: 'en' }[lang]}/public-holidays/year-${year}/`;

function easter(y) { // lịch Gregory, thuật toán Meeus/Jones/Butcher
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return dayNumber(y, Math.floor(n / 31), (n % 31) + 1);
}
const COUNTRY = { zh: 'chinese', vi: 'vietnam' };

/** Các ngày của một sự kiện trong năm dương y. Lịch Việt Nam và Trung Quốc lệch nhau thì thành hai dòng riêng. */
function daysOf(rule, y) {
  if (rule.from > y) return [];
  if (rule.on) return [{ day: dayNumber(y, ...rule.on), kinds: rule.kinds ?? [] }];
  if (rule.easter !== undefined) return [{ day: easter(y) + rule.easter, kinds: rule.kinds }];
  if (!rule.calendars) return [];
  const found = new Map();
  for (const calendar of rule.calendars) {
    const days = rule.term !== undefined ? [termDay(y, rule.term, calendar)] : [y - 1, y].map((ly) => fromLunar(ly, ...rule.lunar, calendar));
    for (const start of days) {
      const day = start === null ? null : start + (rule.shift ?? 0);
      if (day === null || fromDay(day).y !== y) continue;
      const kinds = (rule.kinds ?? []).filter((k) => !Object.values(COUNTRY).includes(k) || k === COUNTRY[calendar]);
      found.set(day, { day, kinds: [...new Set([...(found.get(day)?.kinds ?? []), ...kinds])] });
    }
  }
  return [...found.values()];
}

const years = new Map();
/** Mọi sự kiện của một năm dương, theo thứ tự ngày. official: có trong lịch nghỉ Macao đã công bố. */
export function eventsOf(year) {
  if (year < FIRST_YEAR || year > LAST_YEAR) return [];
  if (years.has(year)) return years.get(year);
  const list = [];
  for (const [id, rule] of Object.entries(EVENTS)) if (!rule.only) for (const { day, kinds } of daysOf(rule, year)) list.push({ id, day, kinds });
  const table = MACAO[year];
  for (const [iso, id, must] of table?.days ?? []) {
    const day = dayOf(iso);
    let event = list.find((e) => e.id === id && e.day === day);
    if (!event) list.push(event = { id, day, kinds: [] });
    Object.assign(event, { official: true, must: Boolean(must), kinds: ['macao', ...event.kinds] });
  }
  for (const [iso, id, forId] of table?.off ?? []) list.push({ id, day: dayOf(iso), kinds: ['macao'], civil: true, forName: forId ? pick(EVENTS[forId].name) : '' });
  const order = (e) => (e.official ? 0 : e.civil ? 1 : 2);
  list.sort((a, b) => a.day - b.day || order(a) - order(b));
  const done = list.map((e) => ({ ...e, name: pick(EVENTS[e.id].name), names: { vi: EVENTS[e.id].name[0], hans: EVENTS[e.id].name[1], hant: EVENTS[e.id].name[2], en: EVENTS[e.id].name[3] }, note: EVENTS[e.id].note ? pick(EVENTS[e.id].note) : '', lunar: Boolean(EVENTS[e.id].lunar) }));
  years.set(year, done);
  return done;
}
export const eventsOn = (day) => eventsOf(fromDay(day).y).filter((e) => e.day === day);
/** Sự kiện từ một ngày trở đi, tối đa hết năm sau. */
export const eventsFrom = (day) => { const { y } = fromDay(day); return [...eventsOf(y), ...eventsOf(y + 1)].filter((e) => e.day >= day); };
export const hasMacaoTable = (year) => Boolean(MACAO[year]);

/** Trang gốc để đối chiếu một sự kiện; không có trang phù hợp thì trả về null. */
export function sourceOf(e) {
  if (e.official || e.civil) return { name: 'gov.mo', url: macaoPage(fromDay(e.day).y) };
  if (e.id === 'vn-culture') return { name: 'hatinh.gov.vn', url: 'https://hatinh.gov.vn/vi/bai-viet/ngay-van-hoa-viet-nam-2411-nguoi-lao-dong-duoc-nghi-huong-nguyen-luong-mien-phi-tham-quan-13-dia-diem' };
  if (fromDay(e.day).y === 2027 && ['lny-eve', 'lny-1', 'lny-2', 'lny-3', 'vn-national'].includes(e.id)) return { name: 'moha.gov.vn', url: 'https://moha.gov.vn/tin-tuc/thong-bao-lich-nghi-tet-am-lich-va-le-quoc-khanh-nam-2027---id19741' };
  if (e.kinds.includes('chinese') && e.lunar) return { name: 'Hong Kong Observatory', url: `https://www.hko.gov.hk/${lang === 'zh-CN' ? 'sc' : 'en'}/gts/time/conversion.htm` };
  return null;
}
