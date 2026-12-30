// Cơ quan và dịch vụ công. Danh sách nhập tay, mỗi ý lấy từ trang nguồn ghi trong `urls`; không có nguồn thì để trống, không suy từ tên cơ quan.
// Đọc lại nguồn rồi mới đổi CHECKED. Quy tắc thêm, sửa, ngừng dùng: docs/KHAM-PHA-MACAO.md.
import { dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { fold } from '../core/format.js';
import { civicPhoto } from './civic-photos.js';
import { PLACES } from './places.js';

export const CHECKED = '2026-12-24';
/** Quá chừng này ngày chưa đọc lại nguồn thì giao diện ghi "Cần xác minh". */
export const STALE_DAYS = 90;
export const TYPES = ['admin', 'papers', 'work', 'hospital', 'clinic', 'park', 'transport', 'social', 'learn', 'safety', 'other'];

const GOV = 'https://www.gov.mo/zh-hant';
const ent = (n) => `${GOV}/entity-page/entity-${n}/`;
const ps = (n, sub = '') => `${GOV}/services/ps-${n}/${sub && `ps-${n}${sub}/`}`;
const BORDER = 'https://www.macaotourism.gov.mo/zh-hant/travelessential/before-you-travel/ports-of-entry';
const SOS = 'https://www.macaotourism.gov.mo/zh-hant/article/useful-info/emergency-numbers';
const garden = (slug) => `https://www.macaotourism.gov.mo/zh-hant/sightseeing/gardens/${slug}`;
const pick = (list) => (Array.isArray(list) ? list[{ vi: 0, 'zh-CN': 1, en: 2 }[lang] ?? 0] ?? null : list ?? null);

/* Giờ làm việc dùng chung, chép từ trang nguồn. */
const LIB = 'https://www.library.gov.mo/zh-hant/';
const H = {
  imm: ['Thứ Hai–thứ Năm 9:00–17:45, thứ Sáu 9:00–17:30. Nghỉ thứ Bảy, Chủ nhật, ngày lễ. Hết phát số nộp hồ sơ lao động lúc 16:30, gia hạn lưu trú lúc 17:00.', '周一至周四 9:00–17:45，周五 9:00–17:30。周六、日及公众假期休息。外雇申请截筹 16:30，延长逗留截筹 17:00。', 'Mon–Thu 9:00–17:45, Fri 9:00–17:30. Closed weekends and holidays. Last ticket 16:30 for worker files, 17:00 for extending a stay.'],
  centre: ['Thứ Hai–thứ Sáu 9:00–18:00, không nghỉ trưa. Nghỉ thứ Bảy, Chủ nhật, ngày lễ.', '周一至周五 9:00–18:00（中午照常），周六、日及公众假期休息。', 'Mon–Fri 9:00–18:00, open at lunchtime. Closed weekends and holidays.'],
  health: ['Thứ Hai–thứ Sáu 8:30–18:00. Thứ Bảy, Chủ nhật, ngày lễ 9:00–13:00, chỉ có dịch vụ điều dưỡng.', '周一至周五 8:30–18:00。周六、日及公众假期 9:00–13:00（只限护理服务）。', 'Mon–Fri 8:30–18:00. Weekends and holidays 9:00–13:00, nursing only.'],
  libday: ['Thứ Hai 14:00–20:00, thứ Ba–Chủ nhật 8:00–20:00. Nghỉ ngày lễ; giao thừa Tết đóng cửa từ 14:00.', '周一 14:00–20:00，周二至周日 8:00–20:00。公众假期休馆，农历除夕下午二时后休馆。', 'Mon 14:00–20:00, Tue–Sun 8:00–20:00. Closed on public holidays and from 14:00 on Lunar New Year’s Eve.'],
  liblate: ['Thứ Hai 14:00–24:00, thứ Ba–Chủ nhật 8:00–24:00. Sau 20:00 và ngày lễ chỉ có máy tự phục vụ, không có nhân viên. Nghỉ từ 14:00 giao thừa đến hết mùng 3 Tết.', '周一 14:00–24:00，周二至周日 8:00–24:00。晚上八时后及公众假期只设自助服务。农历除夕下午二时后至正月初三休馆。', 'Mon 14:00–24:00, Tue–Sun 8:00–24:00. Self-service only after 20:00 and on public holidays. Closed from 14:00 on Lunar New Year’s Eve to the 3rd day.'],
  libred: ['Mỗi ngày 7:00–2:00 sáng hôm sau, kể cả ngày lễ. Trước 8:00, sau 20:00 và ngày lễ chỉ có máy tự phục vụ, không có nhân viên.', '每日 7:00–次日 2:00，公众假期照常。早上八时前、晚上八时后及公众假期只设自助服务。', 'Daily 7:00–2:00 the next morning, holidays included. Self-service only before 8:00, after 20:00 and on public holidays.'],
  day: ['Cả ngày', '全日', 'All day'], early: ['6:00–24:00', '6:00–24:00', '6:00–24:00'], h24: ['24 giờ', '24小时', '24 hours'],
};
/* Việc của trạm y tế, theo trang "Dịch vụ y tế cộng đồng" của Cục Y tế. */
const CLINIC = [
  ['Khám và chăm sóc sức khỏe ban đầu, cấp thuốc cơ bản', 'Giới thiệu lên bệnh viện khi cần khám chuyên khoa', 'Tiêm chủng và quản lý sổ tiêm chủng', 'Dịch vụ y học cổ truyền Trung Quốc'],
  ['基本医疗卫生服务及基本药物', '需要专科时转介到医院', '疫苗接种及接种记录', '中医服务'],
  ['Primary care and basic medicines', 'Referral to hospital specialists when needed', 'Vaccination and vaccination records', 'Traditional Chinese medicine'],
];

const DATA = [
  /* ---- Hành chính ---- */
  { id: 'cong-vu', types: ['admin'], area: 'peninsula', at: [22.194023, 113.544036, 'way/404194485'], photo: 'co-hanh-chinh-cong', code: 'SAFP',
    names: ['Cục Hành chính và Công vụ', '行政公職局', '行政公职局', 'Public Administration and Civil Service Bureau', 'Direcção dos Serviços de Administração e Função Pública'], addr: ['澳門水坑尾街162號公共行政大樓地下', 'Rua do Campo, n.º 162, Edifício Administração Pública, r/c'],
    tel: [['2832 3623'], ['8866 8866', 'info']], mail: 'info@safp.gov.mo', web: 'https://www.safp.gov.mo', urls: [ent(3), ps(1010)],
    does: [['Tiếp nhận hỏi đáp, khiếu nại và góp ý về dịch vụ của cơ quan nhà nước, chuyển tới cơ quan phụ trách', 'Quản lý chính phủ điện tử, trong đó có tài khoản Một cửa (一戶通)'], ['接收及转介公众对政府服务的查询、投诉和建议', '负责电子政务，包括“一户通”'], ['Takes enquiries, complaints and suggestions about public services and passes them to the right department', 'Runs e-government, including the One Account (一戶通)']] },
  { id: 'dich-vu-tong-hop', types: ['admin', 'papers'], area: 'peninsula', at: [22.205139, 113.55404, 'node/13197769880'], photo: 'co-dich-vu-tong-hop',
    names: ['Trung tâm Dịch vụ tổng hợp Chính phủ', '政府綜合服務中心', '政府综合服务中心', 'Government Integrated Service Centre', 'Centro de Serviços da RAEM'], addr: ['澳門慕拉士大馬路222號地下', 'Avenida de Venceslau de Morais, n.º 222, r/c'],
    tel: [['2833 7676', 'iam']], hours: H.centre, urls: [ps(1077), ps(1050, 'a'), ps(1477, 'b')],
    does: [['Phòng công chứng số 1: chứng thực bản sao (2857 4258)', 'Gia hạn và lấy thẻ lao động nước ngoài, chỉ với người giúp việc nhà và lao động chuyên môn', 'Trung tâm dịch vụ khu Bắc của Cục Dân sự: hỏi đáp, góp ý về việc đô thị'], ['第一公证署：认证缮本（2857 4258）', '只限家务及专业外地雇员的证件续期与领证', '市政署北区市民服务中心：查询及意见'], ['First Notary: certified copies (2857 4258)', 'Worker’s card renewal and collection, for domestic and professional workers only', 'Municipal Affairs northern service centre: enquiries and feedback']] },
  { id: 'dich-vu-cac-dao', types: ['admin', 'papers'], area: 'taipa', at: [22.157889, 113.556086, 'node/9246378952'], photo: 'co-dich-vu-dao',
    names: ['Trung tâm Dịch vụ tổng hợp Chính phủ khu Các đảo', '離島政府綜合服務中心', '离岛政府综合服务中心', 'Government Integrated Service Centre in the Islands', 'Centro de Serviços da RAEM das Ilhas'], addr: ['澳門氹仔哥英布拉街225號3樓', 'Rua de Coimbra, n.º 225, 3.º andar, Taipa'],
    tel: [['2833 7676', 'iam']], hours: H.centre, urls: [ps(1077), ps(1050, 'a'), ps(1477, 'b')],
    does: [['Phòng công chứng Các đảo: chứng thực bản sao (2882 7504)', 'Gia hạn và lấy thẻ lao động nước ngoài, chỉ với người giúp việc nhà và lao động chuyên môn', 'Trung tâm dịch vụ khu Các đảo của Cục Dân sự: hỏi đáp, góp ý'], ['海岛公证署：认证缮本（2882 7504）', '只限家务及专业外地雇员的证件续期与领证', '市政署离岛区市民服务中心：查询及意见'], ['Islands Notary: certified copies (2882 7504)', 'Worker’s card renewal and collection, for domestic and professional workers only', 'Municipal Affairs Islands service centre: enquiries and feedback']] },
  { id: 'dan-su', types: ['admin'], area: 'peninsula', at: [22.193254, 113.539445, 'way/192573674'], place: 'toa-nha-leal-senado', code: 'IAM',
    names: ['Cục Dân sự (trụ sở)', '市政署', '市政署', 'Municipal Affairs Bureau', 'Instituto para os Assuntos Municipais'], addr: ['澳門新馬路163號', 'Avenida Almeida Ribeiro, n.º 163'],
    tel: [['2833 7676', 'line']], mail: 'ccgo@iam.gov.mo', web: 'https://www.iam.gov.mo', urls: [ent(6194), ps(1077)],
    does: [['An toàn thực phẩm, vệ sinh môi trường, công viên cây xanh', 'Quản lý động vật và người bán hàng rong', 'Hoạt động văn hóa, giáo dục công dân'], ['食品安全、环境卫生、园林绿化', '动物及小贩管理', '文康及公民教育'], ['Food safety, street cleaning, parks and greenery', 'Animals and street vendors', 'Community culture and civic education']],
    note: ['Muốn hỏi hoặc góp ý trực tiếp, hãy tới một trung tâm dịch vụ của Cục Dân sự.', '亲身查询或提意见，请前往市政署各服务中心。', 'To ask or complain in person, go to one of its service centres.'] },
  { id: 'dan-su-trung-hoa', types: ['admin'], area: 'peninsula', at: [22.192419, 113.542901, 'way/205784521'],
    names: ['Trung tâm Dịch vụ tổng hợp Cục Dân sự (China Plaza)', '市政署綜合服務中心', '市政署综合服务中心', 'Integrated Services Centre (IAM)'], addr: ['澳門南灣大馬路762-804號中華廣場2樓', 'Avenida da Praia Grande, n.os 762-804, Edifício China Plaza, 2.º andar'],
    tel: [['8795 2635'], ['2833 7676', 'line']], hours: H.centre, urls: [ps(1077)],
    does: [['Tiếp nhận thắc mắc, khiếu nại và góp ý về việc đô thị'], ['接收市政事务的查询、投诉及建议'], ['Takes enquiries, complaints and suggestions on municipal matters']] },
  { id: 'dan-su-tam-tran-dang', types: ['admin'], area: 'peninsula', at: null,
    names: ['Trung tâm Dịch vụ Cục Dân sự khu Trung tâm', '市政署中區市民服務中心', '市政署中区市民服务中心', 'Central District Public Services Centre (IAM)'], addr: ['澳門三盞燈5及7號三盞燈綜合大樓3樓', 'Rotunda de Carlos da Maia, n.os 5 e 7, Complexo da Rotunda de Carlos da Maia, 3.º andar'],
    tel: [['8291 7233'], ['2833 7676', 'line']], hours: H.centre, urls: [ps(1077)], does: [['Tiếp nhận thắc mắc, khiếu nại và góp ý về việc đô thị'], ['接收市政事务的查询、投诉及建议'], ['Takes enquiries, complaints and suggestions on municipal matters']] },
  { id: 'dan-su-thach-bai-loan', types: ['admin'], area: 'coloane', at: [22.128615, 113.562057, 'way/290884051'],
    names: ['Trạm dịch vụ Cục Dân sự Seac Pai Van', '市政署離島區市民服務中心石排灣分站', '市政署离岛区市民服务中心石排湾分站', 'Islands District Public Services Centre – Seac Pai Van Station (IAM)'], addr: ['澳門路環蝴蝶谷大馬路石排灣社區綜合大樓6樓', 'Avenida de Vale das Borboletas, Complexo Comunitário de Seac Pai Van, 6.º andar, Coloane'],
    tel: [['2833 7676', 'line']], hours: ['Thứ Hai–thứ Sáu 9:00–13:00 và 14:30–17:00. Nghỉ thứ Bảy, Chủ nhật, ngày lễ.', '周一至周五 9:00–13:00、14:30–17:00，周六、日及公众假期休息。', 'Mon–Fri 9:00–13:00 and 14:30–17:00. Closed weekends and holidays.'], urls: [ps(1077)],
    does: [['Tiếp nhận thắc mắc, khiếu nại và góp ý về việc đô thị'], ['接收市政事务的查询、投诉及建议'], ['Takes enquiries, complaints and suggestions on municipal matters']] },
  { id: 'tai-chinh', types: ['admin'], area: 'peninsula', at: [22.192828, 113.540843, 'way/427432599'], photo: 'co-tai-chinh', code: 'DSF',
    names: ['Cục Tài chính (thuế)', '財政局', '财政局', 'Financial Services Bureau', 'Direcção dos Serviços de Finanças'], addr: ['澳門南灣大馬路575、579及585號財政局大樓', 'Avenida da Praia Grande, n.os 575, 579 e 585, Edifício “Finanças”'],
    tel: [['2833 6366']], mail: 'dsfinfo@dsf.gov.mo', web: 'https://www.dsf.gov.mo', urls: [ent(256)], law: ['thue-luong-2027', 'thue-luong-2026'],
    does: [['Thực hiện chính sách tài chính công và thuế', 'Thu hồi các khoản nợ đối với Đặc khu'], ['执行公共财政及税务政策', '强制征收欠特区的债务'], ['Carries out public finance and tax policy', 'Collects debts owed to the SAR']] },
  { id: 'tu-phap', types: ['admin', 'papers'], area: 'peninsula', at: [22.194023, 113.544036, 'way/404194485'], photo: 'co-hanh-chinh-cong', code: 'DSAJ',
    names: ['Cục Pháp vụ', '法務局', '法务局', 'Legal Affairs Bureau', 'Direcção dos Serviços de Assuntos de Justiça'], addr: ['澳門水坑尾街162號公共行政大樓15-20樓', 'Rua do Campo, n.º 162, Edifício Administração Pública, 15.º-20.º andares'],
    tel: [['2856 4225']], mail: 'info@dsaj.gov.mo', web: 'https://www.dsaj.gov.mo', urls: [ent(106), ps(1062), ps(1050)],
    does: [['Chứng nhận Apostille cho giấy tờ công của Macao dùng ở nước ngoài', 'Điều phối đăng ký hộ tịch và công chứng; Phòng công chứng số 2 ở tầng 3 cùng tòa nhà (2855 4460)', 'Phổ biến pháp luật'], ['为在外地使用的公文件作认证（海牙认证）', '统筹登记及公证事务；第二公证署在同大楼3楼（2855 4460）', '法律推广'], ['Apostille for Macao public documents to be used abroad', 'Oversees registries and notaries; the Second Notary is on the 3rd floor (2855 4460)', 'Legal information']] },

  /* ---- Xuất nhập cảnh, giấy tờ ---- */
  { id: 'xuat-nhap-canh', types: ['papers'], area: 'taipa', at: [22.164895, 113.572399, 'way/192096027'], code: 'CPSP', main: true,
    names: ['Tòa nhà Xuất nhập cảnh (Cảnh sát An ninh Công cộng)', '治安警察局出入境事務大樓', '治安警察局出入境事务大楼', 'Immigration Building, Public Security Police Force'], addr: ['澳門氹仔北安碼頭一巷', 'Travessa Um do Cais de Pac On, Taipa'],
    tel: [['2872 5488', 'imm24']], hours: H.imm, web: 'https://www.fsm.gov.mo/psp', urls: [ps(1477, 'a'), ps(1476, 'a'), ps(1475, 'b'), ps(1478, 'a')], law: ['gia-han-the-lao-dong', 'gia-han-luu-tru', 'qua-han-luu-tru', 'nghi-viec-6-thang', 'visa-giay-phep-nhap-canh'],
    does: [['Cấp, gia hạn, cấp lại thẻ lao động nước ngoài (thẻ xanh)', 'Gia hạn phép ở lại', 'Phép lưu trú cho người nhà của lao động nước ngoài', 'Báo mất hộ chiếu, thẻ và cấp giấy chứng nhận rời Macao', 'Khai báo giấy tờ của con sinh tại Macao'], ['外地雇员身份认别证（蓝卡）的发出、续期与补发', '延长逗留许可', '外地雇员家团成员逗留特别许可', '遗失入境证件及离境证明', '非居民申报在澳出生子女的证件'], ['Non-resident worker’s card: new, renewal, replacement', 'Extending a stay', 'Stay permits for workers’ family members', 'Lost travel documents and exit certificates', 'Declaring documents of children born in Macao']],
    book: 'https://www.fsm.gov.mo/psp/WebReserveSystem/link.aspx' },
  { id: 'can-cuoc', types: ['papers'], area: 'peninsula', at: [22.192419, 113.542901, 'way/205784521'], code: 'DSI', main: true,
    names: ['Cục Nhận dạng', '身份證明局', '身份证明局', 'Identification Services Bureau', 'Direcção dos Serviços de Identificação'], addr: ['澳門南灣大馬路804號中華廣場1樓', 'Avenida da Praia Grande, n.º 804, Edifício China Plaza, 1.º andar'],
    tel: [['2837 0777'], ['2837 0888']], mail: 'info@dsi.gov.mo', web: 'https://www.dsi.gov.mo', urls: [ent(129), ps(1068, 'a')],
    does: [['Phiếu lý lịch tư pháp do Macao cấp, kể cả cho lao động nước ngoài', 'Thẻ cư dân và hộ chiếu Đặc khu Macao cho cư dân'], ['澳门刑事纪录证明书（外地雇员亦可申请）', '居民身份证及特区护照（居民）'], ['Macao criminal record certificates, including for non-resident workers', 'Resident ID cards and Macao SAR passports for residents']], book: 'https://www.dsi.gov.mo/zh-hant/booking' },

  /* ---- Lao động ---- */
  { id: 'lao-dong', types: ['work'], area: 'peninsula', at: [22.205617, 113.559036, 'node/9752053140'], photo: 'co-lao-dong', code: 'DSAL', main: true,
    names: ['Cục Lao động', '勞工事務局', '劳工事务局', 'Labour Affairs Bureau', 'Direcção dos Serviços para os Assuntos Laborais'], addr: ['澳門馬揸度博士大馬路221-279號先進廣場大廈', 'Avenida do Dr. Francisco Vieira Machado, n.os 221-279, Edifício Advance Plaza'],
    tel: [['2856 4109'], ['2871 7810', 'inspect']], mail: 'dsalinfo@dsal.gov.mo', web: 'https://www.dsal.gov.mo', urls: [ent(301), ps(1389), ps(1389, 'a'), ps(1390, 'a')], law: ['luong-toi-thieu', 'phep-nam-thai-san', 'phi-tuyen-dung-chu-tra', 'kiem-tra-lao-dong-trai-phep'],
    hours: ['Quầy hỏi đáp và khiếu nại lao động ở tầng 1: thứ Hai–thứ Sáu 9:00–13:00 và 14:30–19:30.', '一楼劳资咨询及投诉：周一至周五 9:00–13:00、14:30–19:30。', 'Labour enquiries and complaints, 1st floor: Mon–Fri 9:00–13:00 and 14:30–19:30.'],
    does: [['Giải đáp về hợp đồng, lương, ngày nghỉ, chấm dứt việc làm', 'Nhận khiếu nại khi quyền lợi lao động bị xâm phạm, cho cả lao động nước ngoài', 'Chính sách việc làm, an toàn lao động, đào tạo nghề'], ['劳资问题咨询', '接收劳动权益投诉（包括外地雇员）', '就业、职业安全健康及职业培训政策'], ['Answers on contracts, pay, leave and termination', 'Takes labour rights complaints, including from non-resident workers', 'Employment, workplace safety and training policy']], book: 'https://www3.dsal.gov.mo/booking/index.jsp?lang=zh' },
  { id: 'an-sinh-xa-hoi', types: ['work', 'social'], area: 'peninsula', at: [22.188812, 113.550107, 'way/347053137'], code: 'FSS',
    names: ['Quỹ An sinh xã hội', '社會保障基金', '社会保障基金', 'Social Security Fund', 'Fundo de Segurança Social'], addr: ['澳門宋玉生廣場249-263號中土大廈18樓', 'Alameda Dr. Carlos d’Assumpção, n.os 249-263, Edifício China Civil Plaza, 18.º andar'],
    tel: [['2853 2850']], mail: 'at@fss.gov.mo', web: 'https://www.fss.gov.mo', urls: [ent(731)], does: [['Thực hiện chế độ bảo hiểm xã hội và quỹ tích lũy trung ương'], ['执行社会保障制度及中央公积金制度'], ['Runs the social security system and the central provident fund']] },

  /* ---- Bệnh viện ---- */
  { id: 'benh-vien-nhan-ba-tuoc', types: ['hospital'], area: 'peninsula', at: [22.193865, 113.546584, 'way/240933855'], photo: 'bv-nhan-ba-tuoc', main: true, er: true,
    names: ['Bệnh viện Conde S. Januário (bệnh viện công)', '仁伯爵綜合醫院', '仁伯爵综合医院', 'Conde de S. Januário General Hospital', 'Centro Hospitalar Conde de S. Januário'], addr: ['澳門若憲馬路', 'Estrada Visconde de S. Januário'],
    tel: [['2831 3731', 'h24'], ['8390 5000', 'desk']], mail: 'guadmin@ssm.gov.mo', web: 'https://www.ssm.gov.mo', urls: [ps(1544, 'a'), ps(1546, 'b'), ps(1551), SOS],
    hours: ['Cấp cứu: 24 giờ. Bàn thông tin 8390 5000: thứ Hai–thứ Sáu 8:30–18:00. Quầy làm thẻ vàng ở sảnh: thứ Hai–thứ Sáu 8:30–20:00.', '急诊：24小时。询问处 8390 5000：周一至周五 8:30–18:00。大堂挂号处（金卡）：周一至周五 8:30–20:00。', 'Emergency: 24 hours. Information desk 8390 5000: Mon–Fri 8:30–18:00. Registration desk (gold card): Mon–Fri 8:30–20:00.'],
    parts: [
      ['er', ['Cấp cứu 24 giờ: đa khoa, sản phụ và nhi. Trẻ dưới 13 tuổi vào khu cấp cứu nhi.', '24小时急诊：普通科、妇产科及儿科（13岁以下使用儿科急诊）。', '24-hour emergency: general, obstetrics and children. Under-13s use the children’s emergency room.']],
      ['spec', ['Khám chuyên khoa: phần lớn khoa cần giấy giới thiệu của bác sĩ và đặt lịch trước.', '专科门诊：大部分专科须医生转介信并预约。', 'Specialist clinics: most need a doctor’s referral letter and an appointment.']],
      ['gp', ['Bệnh nhẹ như cảm, tiêu chảy, dị ứng da: nguồn khuyên tới trạm y tế hoặc phòng khám tư, không vào cấp cứu.', '感冒、肠胃炎、皮肤过敏等非危急病情，请到卫生中心或私家诊所。', 'For minor illness such as colds, stomach upsets or skin allergies, the source advises a health centre or private clinic instead.']]],
    fee: ['Phí khám cấp cứu và ngoại trú: thẻ lao động nước ngoài 60 MOP; cư dân 42 MOP; người không cư trú khác 120 MOP. Xét nghiệm, thuốc, phẫu thuật tính riêng: thẻ lao động 100%, người không cư trú khác 200% bảng giá.', '急诊及门诊诊金：外地雇员 60 元，居民 42 元，其他非居民 120 元。检验、药物、手术另计：外地雇员 100%，其他非居民 200%。', 'Consultation fee: worker’s card MOP 60, residents MOP 42, other non-residents MOP 120. Tests, medicines and surgery are extra: 100% of the price list for worker’s card holders, 200% for other non-residents.'],
    does: [['Cấp cứu, khám chuyên khoa, nằm viện, sinh con', 'Làm thẻ khám bệnh (thẻ vàng) miễn phí'], ['急诊、专科门诊、住院、分娩', '免费办理挂号卡（金卡）'], ['Emergency, specialists, inpatient and maternity care', 'Free registration card (gold card)']] },
  { id: 'benh-vien-cac-dao', types: ['hospital'], area: 'cotai', at: [22.136227, 113.56563, 'way/428421340'], photo: 'bv-ly-dao-b',
    names: ['Bệnh viện Các đảo (Hiệp Hòa Bắc Kinh – Macao)', '離島醫療綜合體北京協和醫院澳門醫學中心', '离岛医疗综合体北京协和医院澳门医学中心', 'The Islands Healthcare Complex – Macao Medical Center of Peking Union Medical College Hospital', 'Complexo de Cuidados de Saúde das Ilhas – Centro Médico de Macau do Peking Union Medical College Hospital'], addr: ['澳門路氹區離島醫院大馬路', 'Avenida do Hospital do Cotai'],
    mail: 'info@cmm-pumch.gov.mo', web: 'https://www.cmm-pumch.gov.mo/', urls: [ent(8645)], note: ['Trang gov.mo chưa ghi số điện thoại, giờ khám và khoa cấp cứu của bệnh viện này. Hãy xem trang của bệnh viện trước khi tới; trường hợp nguy cấp gọi 999 hoặc 120.', 'gov.mo 页面未列出此医院的电话、门诊时间及急诊资料。前往前请查看医院网站；危急时请致电 999 或 120。', 'gov.mo does not list a phone number, clinic hours or emergency department for this hospital. Check its website first; in danger call 999 or 120.'],
    does: [['Dịch vụ y tế và khám chuyên khoa', 'Đào tạo chuyên khoa và nghiên cứu y học'], ['提供医疗卫生及专科服务', '专科医学培训与研究'], ['Medical and specialist services', 'Specialist training and medical research']] },
  { id: 'benh-vien-kinh-ho', types: ['hospital'], area: 'peninsula', at: [22.199169, 113.542683, 'way/172301929'], photo: 'bv-kinh-ho', private: true,
    names: ['Bệnh viện Kiang Wu (Kính Hồ)', '鏡湖醫院', '镜湖医院', 'Kiang Wu Hospital', ''], addr: null, tel: [['2837 1333']], urls: [SOS],
    note: ['Bệnh viện tư. Số điện thoại lấy từ trang số khẩn cấp của Cục Du lịch. Phí và giờ khám chưa có nguồn, hãy gọi hỏi trước.', '私立医院。电话来自旅游局紧急电话页面；收费及门诊时间暂无来源，请先致电查询。', 'Private hospital. The number comes from the Tourism Office emergency page. Fees and hours have no source yet, so call first.'] },
  { id: 'benh-vien-khoa-dai', types: ['hospital'], area: 'taipa', at: [22.15438, 113.568185, 'node/9090138340'], private: true,
    names: ['Bệnh viện Đại học Khoa học Kỹ thuật Macao', '科大醫院', '科大医院', 'University Hospital', ''], addr: null, tel: [['2882 1838']], urls: [SOS],
    note: ['Bệnh viện tư. Số điện thoại lấy từ trang số khẩn cấp của Cục Du lịch. Phí và giờ khám chưa có nguồn, hãy gọi hỏi trước.', '私立医院。电话来自旅游局紧急电话页面；收费及门诊时间暂无来源，请先致电查询。', 'Private hospital. The number comes from the Tourism Office emergency page. Fees and hours have no source yet, so call first.'] },

  /* ---- Trạm y tế: [id, khu, tọa độ, ảnh, tên, địa chỉ, điện thoại, giờ riêng] ---- */
  ...[
    ['y-te-hac-sa-hoan', 'peninsula', [22.212205, 113.554832, 'way/328757103'], 'yt-hac-sa-wan', ['Trạm y tế Areia Preta (Hắc Sa Hoàn)', '黑沙環衛生中心', '黑沙环卫生中心', 'Hac Sa Wan Health Centre (Areia Preta)'], ['澳門黑沙環中街653號', 'Rua Central da Areia Preta, n.º 653'], '2841 3178', 'csap'],
    ['y-te-fai-chi-kei', 'peninsula', [22.207708, 113.544953, 'way/206824015'], 'yt-fai-chi-kei', ['Trạm y tế Fai Chi Kei', '筷子基衛生中心', '筷子基卫生中心', 'Fai Chi Kei Health Centre'], ['澳門沙梨頭海邊大馬路929號', 'Avenida Marginal do Patane, n.º 929'], '2856 2922', 'csfck'],
    ['y-te-ilha-verde', 'peninsula', [22.210918, 113.543596, 'node/5469633936'], null, ['Trạm y tế Ilha Verde (Thanh Châu)', '青洲衛生中心', '青洲卫生中心', 'Ilha Verde Health Centre'], ['澳門青洲大馬路378號', 'Avenida do Conselheiro Borja, n.º 378'], '2831 0033', 'csiv'],
    ['y-te-tap-seac', 'peninsula', [22.198314, 113.546564, 'way/205784460'], 'yt-tap-seac', ['Trạm y tế Tap Seac', '塔石衛生中心', '塔石卫生中心', 'Tap Seac Health Centre'], ['澳門荷蘭園大馬路', 'Avenida do Conselheiro Ferreira de Almeida'], '2852 2232', 'csts'],
    ['y-te-hai-bang', 'peninsula', [22.196683, 113.53707, 'way/398850722'], null, ['Trạm y tế Porto Interior (Hải Bàng)', '海傍衛生中心', '海傍卫生中心', 'Hoi Pong Health Centre (Porto Interior)'], ['澳門貢士旦甸奴街11號', 'Rua de Constantino Brito, n.º 11'], '2892 0024', 'cspi'],
    ['y-te-ha-hoan', 'peninsula', [22.191446, 113.534466, 'node/6164047586'], 'yt-ha-hoan', ['Trạm y tế Praia do Manduco (Hạ Hoàn)', '下環衛生中心', '下环卫生中心', 'Praia do Manduco Health Centre'], ['澳門貨倉街25號下環街社會服務綜合大樓', 'Rua dos Armazéns, n.º 25, Complexo Municipal de Serviços da Praia do Manduco'], '2831 3418', 'cspm'],
    ['y-te-hai-duong', 'taipa', [22.158832, 113.542293, 'node/7686442906'], 'yt-hai-duong', ['Trạm y tế Ocean Gardens (Taipa)', '海洋花園衛生中心', '海洋花园卫生中心', 'Ocean Gardens Health Centre'], ['澳門氹仔海洋花園大馬路220號', 'Avenida dos Jardins do Oceano, n.º 220, Taipa'], '2881 3089', 'cstaipa'],
    ['y-te-ho-ban', 'taipa', [22.158473, 113.561318, 'node/3530373653'], 'yt-ho-ban', ['Trạm y tế Carmo – Lago (Taipa)', '湖畔嘉模衛生中心', '湖畔嘉模卫生中心', 'Nossa Senhora do Carmo – Lago Health Centre'], ['澳門氹仔湛江街16號湖畔大廈1樓', 'Rua de Zhanjiang, n.º 16, Edifício do Lago, 1.º andar, Taipa'], '2850 0400', 'csnscl'],
    ['y-te-thach-bai-loan', 'coloane', [22.128775, 113.563622, 'node/2950694038'], 'yt-seac-pai-van', ['Trạm y tế Seac Pai Van', '石排灣衛生中心', '石排湾卫生中心', 'Seac Pai Van Health Centre'], ['澳門路環石排灣蝴蝶谷大馬路石排灣社會及衛生服務大樓', 'Avenida de Vale das Borboletas, Edifício de Serviços Sociais e de Saúde de Seac Pai Van'], '2850 2001', 'cspv'],
  ].map(([id, area, at, photo, names, addr, tel, mail]) => ({ id, types: ['clinic'], area, at, photo, names, addr, tel: [[tel]], mail: `${mail}@ssm.gov.mo`, web: 'https://www.ssm.gov.mo', hours: H.health, urls: [ps(1547), ps(1547, 'a')], does: CLINIC })),
  ...[
    ['y-te-khu-a', 'peninsula', null, null, ['Trạm y tế Khu A (Tân Thành)', '新城A區衛生站', '新城A区卫生站', 'New Urban Zone (Area A) Health Station'], ['澳門新城A區鏡海大馬路東創大廈1樓', 'Avenida do Mar de Espelho, Edifício Tung Chong, 1.º andar'], '2883 3690', 'csza', ['Thứ Hai–thứ Sáu 8:30–13:00 và 14:30–18:00', '周一至周五 8:30–13:00、14:30–18:00', 'Mon–Fri 8:30–13:00 and 14:30–18:00']],
    ['y-te-nguoi-cao-tuoi-taipa', 'taipa', [22.154257, 113.556094, 'node/3294161007'], null, ['Trạm chăm sóc người cao tuổi Taipa', '氹仔老人保健站', '氹仔老人保健站', 'Taipa Elderly Health Station'], ['澳門氹仔地堡街357M', 'Rua Regedor, 357M, Taipa'], '2882 7667', 'csnscl', null],
    ['y-te-lo-hoan', 'coloane', [22.117941, 113.551247, 'way/1067575197'], null, ['Trạm y tế Coloane', '路環衛生站', '路环卫生站', 'Coloane Health Station'], ['澳門路環恩尼斯總統前地', 'Largo do Presidente António Ramalho Eanes, Coloane'], '2888 2176', 'cscl', null],
  ].map(([id, area, at, photo, names, addr, tel, mail, hours]) => ({ id, types: ['clinic'], area, at, photo, names, addr, tel: [[tel]], mail: `${mail}@ssm.gov.mo`, web: 'https://www.ssm.gov.mo', hours, urls: [ps(1547), ps(1547, 'a')], does: CLINIC })),
  { id: 'phong-chong-lao', types: ['clinic'], area: 'peninsula', at: [22.199196, 113.550164, 'way/1313298123'],
    names: ['Trung tâm Phòng chống lao', '結核病防治中心', '结核病防治中心', 'Tuberculosis Prevention and Treatment Centre'], addr: ['澳門得勝馬路40號', 'Estrada da Vitória, n.º 40'], web: 'https://www.ssm.gov.mo',
    hours: ['Thứ Hai–thứ Năm 8:30–17:15, thứ Sáu 8:30–17:00. Nghỉ thứ Bảy, Chủ nhật, ngày lễ.', '周一至周四 8:30–17:15，周五 8:30–17:00。周六、日及公众假期休息。', 'Mon–Thu 8:30–17:15, Fri 8:30–17:00. Closed weekends and holidays.'], urls: [ps(1579), ps(1579, 'a')],
    does: [['Chụp X-quang phổi, xét nghiệm và điều trị lao, nhận cả người không cư trú'], ['胸部X光检查、结核病检测与治疗（非居民亦可）'], ['Chest X-rays, TB testing and treatment, open to non-residents']],
    fee: ['Chụp X-quang phổi: thẻ lao động nước ngoài 100 MOP, người không cư trú khác 200 MOP, cư dân miễn phí.', '胸部X光：外地雇员 100 元，其他非居民 200 元，居民免费。', 'Chest X-ray: MOP 100 with a worker’s card, MOP 200 for other non-residents, free for residents.'] },
  { id: 'hien-mau', types: ['other', 'clinic'], area: 'peninsula', at: [22.189413, 113.54984, 'node/4833544347'],
    names: ['Trung tâm Hiến máu', '捐血中心', '捐血中心', 'Blood Transfusion Centre'], addr: ['澳門新口岸宋玉生廣場335至341號獲多利中心2樓', 'Alameda Dr. Carlos d’Assumpção, n.os 335-341, Edifício Hotline, 2.º andar'],
    tel: [['2828 6699'], ['2875 2522']], mail: 'cts@ssm.gov.mo', web: 'https://www.ssm.gov.mo/cts/', hours: ['Thứ Hai–thứ Sáu 9:30–18:30, thứ Bảy 10:00–18:00, Chủ nhật 11:00–17:00. Nghỉ ngày lễ.', '周一至周五 9:30–18:30，周六 10:00–18:00，周日 11:00–17:00。公众假期休息。', 'Mon–Fri 9:30–18:30, Sat 10:00–18:00, Sun 11:00–17:00. Closed on holidays.'], urls: [ps(1577), ps(1577, 'a')],
    does: [['Nhận hiến máu. Người hiến: khỏe mạnh, 17–69 tuổi (lần đầu tối đa 65), nặng từ 45 kg, mang giấy tờ tùy thân gốc'], ['捐血服务。捐血者须健康、17至69岁（首次最高65岁）、体重45公斤以上，并带身份证明文件正本'], ['Blood donation. Donors must be healthy, aged 17–69 (65 for a first time), at least 45 kg, and bring original ID']] },

  /* ---- Công viên chưa có trong trang Địa điểm du lịch ---- */
  ...[
    ['cv-nghe-thuat', 'peninsula', [22.190388, 113.54816, 'relation/10380270'], 'cv-nghe-thuat', ['Công viên Nghệ thuật', '藝園', '艺园', 'Arts Park'], '澳門友誼大馬路', 'arts-park', ['Phần từ Quảng trường Ferreira do Amaral tới phố Cantão mở cả ngày, phần còn lại 6:00–24:00', '亚马喇前地至广州街一段全日开放，其余 6:00–24:00', 'Ferreira do Amaral Square to Rua de Cantão all day, the rest 6:00–24:00'], ['Dải công viên dài dọc đại lộ Amizade, có đài phun nước và tượng.', '友谊大马路旁的长形公园，有喷泉与雕塑。', 'A long strip of garden by Avenida da Amizade with fountains and sculptures.']],
    ['cv-ha-hien', 'peninsula', [22.192265, 113.549301, 'relation/11551068'], 'cv-ha-hien', ['Công viên Hà Hiền (Ho Yin)', '何賢公園', '何贤公园', 'Comendador Ho Yin Park'], '澳門宋玉生廣場', 'comendador-ho-yin-park', H.early, ['Có đài phun nước, chỗ chơi cho trẻ em, chòi nghỉ và bàn cờ.', '有喷泉、儿童游乐场、凉亭和棋盘桌。', 'Fountain, children’s playground, pavilions and chess tables.']],
    ['cv-tong-ngoc-sinh', 'peninsula', [22.187908, 113.551234, 'relation/11551012'], 'cv-tong-ngoc-sinh', ['Công viên Tống Ngọc Sinh (Carlos d’Assumpção)', '宋玉生公園', '宋玉生公园', 'Dr. Carlos d’Assumpção Park'], '澳門宋玉生廣場', 'dr-carlos-dassumpcao-park', H.early, ['Nhiều cọ và cây bụi, có đài phun nước nhạc và hồ sen.', '种满棕榈与灌木，有音乐喷泉和荷塘。', 'Palms and shrubs, a musical fountain and a lotus pond.']],
    ['cv-ton-trung-son', 'peninsula', [22.215928, 113.545239, 'way/324146738'], 'cv-ton-trung-son', ['Công viên Tôn Trung Sơn', '紀念孫中山市政公園', '纪念孙中山市政公园', 'Dr. Sun Yat Sen Municipal Park'], '澳門何賢紳士大馬路', 'dr-sun-yat-sen-municipal-park', H.day, ['Công viên lớn gần Quan Áp: hồ, cầu uốn khúc, nhà kính, sân thể thao, chỗ chơi trẻ em.', '关闸附近的大型公园：人工湖、曲桥、温室、体育设施与儿童游乐区。', 'Large park near the Border Gate: lake, winding bridge, greenhouse, sports courts and playground.']],
    ['cv-mong-ha', 'peninsula', [22.207773, 113.548067, 'node/3538330804'], 'cv-mong-ha', ['Công viên đồi Mong Há (Vọng Hạ)', '望廈山市政公園', '望厦山市政公园', 'Mong Há Hill Municipal Park'], '澳門美副將大馬路', 'mong-ha-hill-municipal-park', H.day, ['Đường dạo nhiều bóng cây quanh pháo đài cũ, có hồ và thác nước nhân tạo.', '环绕旧炮台的林荫步道，有人工湖与瀑布。', 'Shaded paths around an old fort, with an artificial lake and waterfall.']],
    ['cv-doi-oc', 'peninsula', [22.20426, 113.552547, 'way/265393199'], 'cv-doi-oc', ['Công viên Montanha Russa (đồi Ốc)', '螺絲山公園', '螺丝山公园', 'Montanha Russa Park'], '澳門新雅馬路至亞馬喇馬路', 'montanha-russa-park', H.early, ['Trên đồi, có núi đá hình xoắn ốc để leo ngắm cảnh, sân trượt và chỗ chơi trẻ em.', '山上公园，可登螺旋形石山远眺，设溜冰场与儿童游乐场。', 'Hilltop park with a spiral rock lookout, a skating rink and a playground.']],
    ['cv-s-francisco', 'peninsula', [22.192548, 113.544303, 'relation/21464243'], 'cv-s-francisco', ['Vườn S. Francisco (Gia Tư Lan)', '加思欄花園（南灣花園）', '加思栏花园（南湾花园）', 'S. Francisco Garden'], '澳門南灣大馬路／東望洋新街', 's-francisco-garden', H.day, ['Vườn nhiều tầng giữa trung tâm, có ghế đá và thư viện bát giác.', '市中心的阶梯式花园，有石椅与八角亭图书馆。', 'Terraced garden in the centre with stone benches and the octagonal library.']],
    ['cv-hoa-thanh', 'taipa', [22.156421, 113.55706, 'way/240896376'], 'cv-hoa-thanh', ['Công viên Hoa Thành (Taipa)', '花城公園', '花城公园', 'Flower City Park'], '澳門氹仔埃武拉街', 'flower-city-park', H.early, ['Phong cách vườn Trung Hoa, có chòi, hồ sen, chỗ chơi trẻ em và sân trượt.', '中式园林风格，有凉亭、荷塘、儿童乐园与滑轮场地。', 'Chinese-style garden with pavilions, lotus pond, playground and skating area.']],
    ['cv-taipa', 'taipa', null, null, ['Vườn hoa Taipa', '氹仔市政花園', '氹仔市政花园', 'Taipa Municipal Garden'], '澳門氹仔嘉路士米耶馬路', 'taipa-municipal-garden', H.day, ['Bên nhà thờ Carmel, có thông, chòi đá và ghế nghỉ; đi bộ xuống được Nhà Taipa.', '嘉模圣母堂旁，松柏成荫，设石亭石凳，可步行往龙环葡韵。', 'Beside Our Lady of Carmel Church, with pines and stone seats; paths lead down to Taipa Houses.']],
    ['cv-thach-bai-loan', 'coloane', [22.126791, 113.557972, 'way/229205164'], 'cv-seac-pai-van', ['Công viên Seac Pai Van (Thạch Bài Loan)', '石排灣郊野公園', '石排湾郊野公园', 'Seac Pai Van Park'], '澳門路環石排灣馬路', 'seac-pai-van-park', ['6:00–22:00', '6:00–22:00', '6:00–22:00'], ['Công viên ngoại ô ở Coloane, cùng khu với Nhà gấu trúc.', '路环郊野公园，与大熊猫馆同区。', 'Country park in Coloane, on the same grounds as the Giant Panda Pavilion.']],
    ['cv-vasco-da-gama', 'peninsula', [22.196278, 113.546469, 'way/183840226'], null, ['Vườn Vasco da Gama', '華士古達嘉馬花園', '华士古达嘉马花园', 'Vasco da Gama Garden'], '澳門東望洋街', 'vasco-da-gama-garden', H.day, ['Vườn nhỏ có tượng nhà hàng hải Vasco da Gama và chỗ chơi trẻ em.', '小型花园，有航海家达嘉马铜像与儿童游乐场。', 'Small garden with a statue of the navigator and a playground.']],
    ['cv-dac-thang', 'peninsula', null, null, ['Vườn Vitória (Đắc Thắng)', '得勝花園', '得胜花园', 'Vitória Garden'], '澳門士多鳥拜斯大馬路', 'vitoria-garden', H.day, ['Vườn nhỏ dưới chân đồi Guia, có bia kỷ niệm trận năm 1622.', '松山脚下的小花园，立有1622年战役纪念碑。', 'Small garden below Guia Hill with a monument to the battle of 1622.']],
  ].map(([id, area, at, photo, names, zh, slug, hours, line]) => ({ id, types: ['park'], area, at: at ?? { 'cv-taipa': [22.154203, 113.559381, ''], 'cv-dac-thang': [22.198765, 113.548642, ''] }[id], photo, names, addr: [zh, ''], hours, urls: [garden(slug)], about: line })),

  /* ---- Giao thông và cửa khẩu ---- */
  { id: 'giao-thong', types: ['transport'], area: 'peninsula', at: [22.203896, 113.553713, 'way/330666049'], photo: 'co-giao-thong-b', code: 'DSAT', main: true,
    names: ['Cục Giao thông', '交通事務局', '交通事务局', 'Transport Bureau', 'Direcção dos Serviços para os Assuntos de Tráfego'], addr: ['澳門馬交石炮台馬路33號地下', 'Estrada de D. Maria II, n.º 33, r/c'],
    tel: [['8866 6363', 'traffic'], ['8866 6666']], mail: 'info@dsat.gov.mo', web: 'https://www.dsat.gov.mo', urls: [ent(991), ps(1913), ps(1943)], law: ['le-phi-bang-lai', 'lai-xe-bang-nuoc-ngoai'],
    does: [['Bằng lái Macao và giấy phép lái xe quốc tế cho người có bằng Macao (phải đặt lịch)', 'Quản lý xe, đường và tín hiệu giao thông', 'Nhận góp ý, khiếu nại về giao thông'], ['澳门驾驶执照及国际驾驶执照（须预约）', '车辆、道路及交通设施管理', '交通建议与投诉'], ['Macao driving licences and international permits for Macao licence holders (by appointment)', 'Vehicles, roads and traffic facilities', 'Traffic suggestions and complaints']], book: 'https://app.dsat.gov.mo/' },
  ...[
    ['cua-khau-quan-ap', 'peninsula', [22.216357, 113.54931, ''], 'p:cong-bien-gioi', ['Cửa khẩu Quan Áp (Portas do Cerco)', '關閘口岸', '关闸口岸', 'Border Gate'], ['澳門關閘廣場', 'Praça das Portas do Cerco'], '8980 0321', ['6:00 – 1:00 sáng hôm sau', '6:00 – 次日 1:00', '6:00 – 1:00 the next day'], null],
    ['cua-khau-hzmb', 'other', [22.2015844, 113.5748382, ''], null, ['Cửa khẩu cầu Hồng Kông – Chu Hải – Macao', '港珠澳大橋澳門口岸', '港珠澳大桥澳门口岸', 'Hong Kong–Zhuhai–Macao Bridge Frontier Post at Macao Port'], ['港珠澳大橋澳門邊檢大樓', 'Edifício do Posto Fronteiriço de Macau da Ponte Hong Kong-Zhuhai-Macau'], '8805 0323', ['Sảnh Chu Hải – Macao 8:00–22:00; sảnh Hồng Kông – Macao 24 giờ', '珠澳旅检大厅 8:00–22:00；港澳旅检大厅 24小时', 'Zhuhai–Macao hall 8:00–22:00; Hong Kong–Macao hall 24 hours'], null],
    ['cua-khau-hoanh-cam', 'other', [22.14052289, 113.5457, ''], null, ['Cửa khẩu Hoành Cầm', '橫琴口岸澳門口岸區', '横琴口岸澳门口岸区', 'Macao Port Zone of Hengqin Port'], ['橫琴口岸澳門口岸區', 'Zona do Posto Fronteiriço da Parte de Macau do Posto Fronteiriço Hengqin'], '8805 4322', H.h24, null],
    ['cua-khau-thanh-mau', 'peninsula', [22.213098, 113.541845, 'way/206824038'], 'gt-thanh-mau', ['Cửa khẩu Thanh Mậu', '青茂口岸', '青茂口岸', 'Qingmao Port'], ['青茂口岸澳門邊檢大樓', 'Edifício do Posto Fronteiriço de Macau no Posto Fronteiriço Qingmao'], '8591 0321', H.h24, ['Chỉ dành cho cư dân Trung Quốc đại lục, Hồng Kông, Macao đủ điều kiện. Người Việt dùng hộ chiếu không đi được cửa khẩu này.', '仅限符合条件的内地和港澳居民通行，持越南护照者不能使用。', 'Only for eligible mainland, Hong Kong and Macao residents. Vietnamese passport holders cannot use it.']],
    ['san-bay', 'taipa', [22.1578286, 113.5746547, ''], 'gt-san-bay', ['Sân bay Quốc tế Macao', '澳門國際機場', '澳门国际机场', 'Macau International Airport'], ['澳門氹仔偉龍馬路', 'Avenida Wai Long, Taipa'], '8898 1317', H.h24, null],
    ['ben-pha-ngoai-cang', 'peninsula', [22.197108, 113.559132, ''], 'gt-ben-ngoai', ['Bến phà Ngoại Cảng', '外港客運碼頭', '外港客运码头', 'Outer Harbour Ferry Terminal'], ['澳門海港前地', 'Largo do Terminal Marítimo'], '8798 5327', H.h24, null],
    ['ben-pha-noi-cang', 'peninsula', [22.194784, 113.53535, ''], null, ['Bến phà Nội Cảng', '內港客運碼頭', '内港客运码头', 'Inner Harbour Ferry Terminal'], ['澳門火船頭街', 'Rua das Lorchas'], '2893 9434', ['7:00–22:00', '7:00–22:00', '7:00–22:00'], null],
    ['ben-pha-taipa', 'taipa', [22.1635598, 113.5760238, ''], 'gt-ben-taipa', ['Bến phà Taipa', '氹仔客運碼頭', '氹仔客运码头', 'Taipa Ferry Terminal'], ['澳門氹仔北安大馬路', 'Estrada de Pac On, Taipa'], '2885 0355', H.h24, null],
  ].map(([id, area, at, photo, names, addr, tel, hours, note]) => ({ id, types: ['transport'], area, at, ...(photo?.startsWith('p:') ? { place: photo.slice(2) } : { photo }), names, addr, tel: [[tel, 'border']], hours, note, urls: [BORDER], about: ['Nơi làm thủ tục ra vào Macao. Giờ ghi ở đây là giờ mở cửa khẩu, không phải giờ tàu xe.', '出入境口岸。所列为口岸开放时间，并非班次时间。', 'Immigration checkpoint. The hours are for the checkpoint, not for boats, buses or flights.'] })),

  /* ---- Nhà ở, xã hội ---- */
  { id: 'cong-tac-xa-hoi', types: ['social'], area: 'peninsula', at: [22.198219, 113.544613, 'way/460573026'], code: 'IAS', main: true,
    names: ['Cục Công tác xã hội', '社會工作局', '社会工作局', 'Social Welfare Bureau', 'Instituto de Acção Social'], addr: ['澳門西墳馬路6號', 'Estrada do Cemitério, n.º 6'],
    tel: [['2836 7878'], ['2822 1150', 'family'], ['8399 7707', 'aid']], mail: 'pr@ias.gov.mo', web: 'https://www.ias.gov.mo', urls: [ent(692), ps(1666)],
    does: [['Hỗ trợ khẩn cấp cho người hoặc gia đình gặp nạn: nơi tạm lánh, tư vấn tâm lý, nguồn trợ giúp. Thường do cảnh sát hoặc cơ quan khác chuyển tới'], ['为遇事故的个人或家庭提供紧急援助、庇护及心理辅导，一般由治安警察局等部门转介'], ['Emergency help for people or families in crisis: shelter, counselling, resources. Usually by referral from the police or another department']] },
  { id: 'nha-o', types: ['social'], area: 'peninsula', at: [22.209967, 113.541854, 'way/206823794'], photo: 'co-nha-o', code: 'IH',
    names: ['Cục Nhà ở', '房屋局', '房屋局', 'Housing Bureau', 'Instituto de Habitação'], addr: ['澳門沙梨頭北街238號', 'Rua Norte do Patane, n.º 238'], tel: [['2859 4875']], mail: 'info@ihm.gov.mo', web: 'https://www.ihm.gov.mo', urls: [ent(968)],
    does: [['Nhà ở công cộng', 'Quản lý hoạt động môi giới bất động sản', 'Hỗ trợ quản lý phần chung của tòa nhà'], ['公共房屋', '规范房地产中介业务', '协助楼宇共同部分的管理'], ['Public housing', 'Regulates real estate agents', 'Helps with managing shared parts of buildings']] },

  /* ---- Giáo dục, thư viện ---- */
  { id: 'giao-duc', types: ['learn'], area: 'peninsula', at: [22.192286, 113.543482, 'node/4539904881'], photo: 'co-giao-duc', code: 'DSEDJ',
    names: ['Cục Giáo dục và Phát triển Thanh niên', '教育及青年發展局', '教育及青年发展局', 'Education and Youth Development Bureau', 'Direcção dos Serviços de Educação e de Desenvolvimento da Juventude'], addr: ['澳門約翰四世大馬路7-9號1樓', 'Avenida de D. João IV, n.os 7-9, 1.º andar'], tel: [['2855 5533']], mail: 'webmaster@dsedj.gov.mo', web: 'https://www.dsedj.gov.mo', urls: [ent(7750)],
    does: [['Chính sách giáo dục và thanh niên'], ['教育政策及青年政策'], ['Education and youth policy']] },
  { id: 'van-hoa-the-thao', types: ['learn'], area: 'peninsula', at: null, photo: 'co-van-hoa-the-thao', code: 'DSCD', ownEn: true,
    names: ['Cục Văn hóa và Thể thao', '文化體育局', '文化体育局', 'Culture and Sports Bureau', 'Direcção dos Serviços de Cultura e Desporto'], addr: ['澳門塔石廣場文化體育局大樓', 'Praça do Tap Siac, Edifício da Direcção dos Serviços de Cultura e Desporto'], tel: [['2836 6866']], mail: 'webmaster@dscd.gov.mo', web: 'https://www.dscd.gov.mo', urls: [ent(9777)],
    does: [['Quản lý thư viện công cộng, di sản, cơ sở văn hóa và thể thao', 'Tổ chức các sự kiện văn hóa, nghệ thuật, thể thao lớn'], ['管理公共图书馆、文化遗产、文化及体育设施', '筹办大型文化、艺术及体育盛事'], ['Public libraries, heritage, cultural and sports facilities', 'Organises major cultural, arts and sports events']] },
  // 16 thư viện trong bảng giờ mở cửa của library.gov.mo: địa chỉ, giờ, số máy trực tiếp
  ...[
    ['thu-vien-trung-tam', 'peninsula', [22.198512, 113.546751, 'way/172301930'], null, 'late', ['Thư viện Trung tâm Macao', '澳門中央圖書館', '澳门中央图书馆', 'Macao Central Library', 'Biblioteca Central de Macau'], ['澳門荷蘭園大馬路89號A-B', 'Av. Conselheiro Ferreira de Almeida N.º 89 A-B'], ['2856 7576', '2855 8049', '2837 1642'], 'central-library/Central-library'],
    ['thu-vien-ho-tung', 'peninsula', [22.192479, 113.537618, 'way/279957436'], 'tv-ho-tung', 'day', ['Thư viện Sir Robert Ho Tung', '何東圖書館', '何东图书馆', 'Sir Robert Ho Tung Library'], ['澳門崗頂前地3號', 'Largo de Santo Agostinho N.º 3'], ['2837 7117', '2893 0077', '2893 0966'], 'public-library/southern-district/HoTung'],
    ['thu-vien-ha-hoan', 'peninsula', [22.190964, 113.534712, 'node/2992379552'], null, 'late', ['Thư viện São Lourenço (chợ Hạ Hoàn)', '下環圖書館', '下环图书馆', 'S. Lourenço Library', 'Biblioteca de S. Lourenço'], ['澳門李加祿街下環街市3樓', 'Rua de João Lecaros, Mercado de S. Lourenço, 3º andar'], ['8294 7931'], 'public-library/southern-district/S-Lourenco'],
    ['thu-vien-patane', 'peninsula', [22.201932, 113.537653, 'way/399238639'], null, 'late', ['Thư viện Patane', '沙梨頭圖書館', '沙梨头图书馆', 'Patane Library', 'Biblioteca do Patane'], ['澳門沙梨頭海邊街69-81號', 'Rua da Ribeira do Patane N.os 69-81'], ['2825 9220', '2825 9221'], 'public-library/western-district/Patane-library'],
    ['thu-vien-cho-do', 'peninsula', [22.205903, 113.545177, 'way/421036564'], null, 'red', ['Thư viện Chợ Đỏ', '紅街市圖書館', '红街市图书馆', 'Red Market Library', 'Biblioteca do Mercado Vermelho'], ['澳門雅廉訪大馬路147號地下', 'Av. Ouvidor Arriaga N.º 147, R/C'], ['2821 7348'], 'public-library/western-district/RedMarket'],
    ['thu-vien-camoes', 'peninsula', [22.201404, 113.540028, 'way/406123254'], null, 'day', ['Thư viện Wong Ieng Kuan (vườn Camões)', '白鴿巢公園黃營均圖書館', '白鸽巢公园黄营均图书馆', 'Wong Ieng Kuan Library in Luís de Camões Garden'], ['澳門白鴿巢前地白鴿巢公園', 'Praça de Luís de Camões, Jardim Luís de Camões'], ['2895 3079'], 'public-library/western-district/LuisCamoes-wik'],
    ['thu-vien-ho-yin', 'peninsula', [22.192495, 113.549006, 'way/402151732'], null, 'day', ['Thư viện vườn Ho Yin', '何賢公園圖書館', '何贤公园图书馆', 'Library in Ho Yin Garden'], ['澳門新口岸宋玉生廣場何賢公園', 'Alameda Dr. Carlos d\'Assumpção do Jardim do Comendador Ho Yin'], ['2870 6940'], 'public-library/central-district/HoYin'],
    ['thu-vien-mong-ha', 'peninsula', [22.2067, 113.551745, 'node/3377691823'], null, 'day', ['Thư viện Mong Há', '望廈圖書館', '望厦图书馆', 'Mong Há Library', 'Biblioteca de Mong Há'], ['澳門慕拉士大馬路178-182號望廈社屋望善樓3樓B3', 'Av. Venceslau de Morais N.os 178-182, Edf. de Mong Sin da Nova Habitação Social de Mong Há, 3º andar B3'], ['2831 7288'], 'public-library/northern-district/MongHa'],
    ['thu-vien-thanh-chau', 'peninsula', [22.212084, 113.543562, 'way/668949326'], null, 'late', ['Thư viện Ilha Verde (Thanh Châu)', '青洲坊圖書館', '青洲坊图书馆', 'Bairro da Ilha Verde Library'], ['澳門李寶椿街122號青洲坊大廈第二座1樓B', 'Rua de Lei Pou Ch´ôn N.º 122, Edf. do Bairro da Ilha Verde, Bloco II, 1º andar B'], ['2882 7101'], 'public-library/northern-district/BBIV'],
    ['thu-vien-ton-trung-son', 'peninsula', [22.216337, 113.546314, 'way/402296695'], null, 'late', ['Thư viện Wong Ieng Kuan (công viên Tôn Trung Sơn)', '紀念孫中山公園黃營均圖書館', '纪念孙中山公园黄营均图书馆', 'Wong Ieng Kuan Library in Dr. Sun Yat Sen Municipal Park'], ['澳門何賢紳士大馬路紀念孫中山市政公園', 'Av. Comendador Ho Yin, Parque Municipal do Dr. Sun Yat Sen'], ['2855 9020'], 'public-library/northern-district/SunYatSen-wik'],
    ['thu-vien-areia-preta', 'peninsula', [22.209472, 113.555876, 'way/350566600'], null, 'late', ['Thư viện Wong Ieng Kuan (công viên Areia Preta)', '黑沙環公園黃營均圖書館', '黑沙环公园黄营均图书馆', 'Wong Ieng Kuan Library in Areia Preta Urban Park'], ['澳門黑沙環勞動節大馬路黑沙環公園(南)', 'Av. 1º de Maio, Parque Urbano da Areia Preta (Sul)'], ['2845 1830'], 'public-library/northern-district/AreiaPreta-wik'],
    ['thu-vien-thieu-nhi', 'peninsula', [22.210978, 113.554164, 'way/328757096'], null, 'day', ['Thư viện thiếu nhi Wong Ieng Kuan (công viên Areia Preta)', '黑沙環公園黃營均兒童圖書館', '黑沙环公园黄营均儿童图书馆', 'Wong Ieng Kuan Children’s Library in Areia Preta Urban Park'], ['澳門黑沙環勞動節大馬路黑沙環公園(北)', 'Av. 1º de Maio, Parque Urbano da Areia Preta (Norte)'], ['2843 7077'], 'public-library/northern-district/AreiaPretaChildren-wik'],
    ['thu-vien-tong-kai', 'peninsula', null, null, 'day', ['Thư viện Tong Kai (khu A)', '東啟圖書館', '东启图书馆', 'Tong Kai Library'], ['澳門東區-2鏡海大馬路東啟大廈二樓A2', 'Avenida do Mar de Espelho, Edf. do Tong Kai A2'], ['2853 0782', '2836 6892'], 'public-library/northern-district/TongKai'],
    ['thu-vien-taipa', 'taipa', [22.158598, 113.555004, 'way/405678242'], 'tv-taipa', 'late', ['Thư viện Taipa', '氹仔圖書館', '氹仔图书馆', 'Taipa Library', 'Biblioteca da Taipa'], ['氹仔成都街中央公園地庫1層', 'Rua de Seng Tou, Parque Central da Taipa, 1ª Cave'], ['2884 3105', '2884 3172'], 'public-library/Islands-district/Taipa-library'],
    ['thu-vien-thach-bai-loan', 'coloane', [22.128508, 113.562234, 'node/7545205378'], null, 'late', ['Thư viện Seac Pai Van', '石排灣圖書館', '石排湾图书馆', 'Seac Pai Van Library', 'Biblioteca de Seac Pai Van'], ['路環蝴蝶谷大馬路石排灣社區綜合大樓6樓', 'Av. Vale das Borboletas, Complexo Comunitário de Seac Pai Van, 6º andar'], ['2826 1631', '2826 1633'], 'public-library/Islands-district/SeacPaiVan'],
    ['thu-vien-coloane', 'coloane', [22.116667, 113.55104, 'way/229184907'], 'tv-coloane', 'day', ['Thư viện Coloane', '路環圖書館', '路环图书馆', 'Coloane Library', 'Biblioteca de Coloane'], ['路環十月初五馬路', 'Av. Cinco de Outubro'], ['2888 2254'], 'public-library/Islands-district/Coloane-library'],
  ].map(([id, area, at, photo, hours, names, addr, tel, page]) => ({ id, types: ['learn'], area, at, photo, names, addr, hours: H[`lib${hours}`], tel: tel.map((n) => [n]), mail: 'inf.bp@dscd.gov.mo', web: 'https://www.library.gov.mo', urls: [`${LIB}service-guide/opening-hours`, `${LIB}branch-libraries/${page}`, ps(2282, 'a')], does: [['Đọc và mượn sách, tài liệu nghe nhìn. Lao động nước ngoài dùng thẻ xanh hoặc thẻ thư viện để mượn'], ['阅览及外借图书、影音资料。外地雇员可凭蓝卡或读者证借阅'], ['Reading and borrowing books and media. Non-resident workers can borrow with the worker’s card or a library card']] })),

  /* ---- An ninh ---- */
  { id: 'canh-sat-an-ninh', types: ['safety'], area: 'taipa', at: [22.166041, 113.57273, 'way/1310455581'], code: 'CPSP',
    names: ['Cảnh sát An ninh Công cộng (trụ sở)', '治安警察局總部', '治安警察局总部', 'Public Security Police Force Headquarters', 'Corpo de Polícia de Segurança Pública'], addr: ['澳門氹仔北安碼頭大馬路治安警察局總部大樓', 'Avenida do Cais de Pac On, Edifício do Comando do CPSP, Taipa'], tel: [['999', 'sos'], ['2857 3333']], mail: 'psp-info@fsm.gov.mo', web: 'https://www.fsm.gov.mo/psp', urls: [ent(424), ps(1475, 'b'), SOS],
    does: [['Giữ trật tự công cộng, phòng chống tội phạm, giao thông', 'Quản lý xuất nhập cảnh (làm tại Tòa nhà Xuất nhập cảnh)', 'Nhận báo mất, bị trộm giấy tờ tại các đồn cảnh sát khu vực'], ['维持公共秩序、预防罪案、交通管制', '出入境事务（在出入境事务大楼办理）', '各警司处接收遗失或被盗证件报案'], ['Public order, crime prevention and traffic', 'Immigration (at the Immigration Building)', 'District police stations take reports of lost or stolen documents']] },
  { id: 'canh-sat-tu-phap', types: ['safety'], area: 'peninsula', at: [22.192092, 113.551265, 'way/654134260'], photo: 'co-tu-phap', code: 'PJ', main: true,
    names: ['Cảnh sát Tư pháp (trụ sở)', '司法警察局', '司法警察局', 'Judiciary Police', 'Polícia Judiciária'], addr: ['澳門友誼大馬路823號司法警察局大樓', 'Avenida da Amizade, n.º 823, Edifício da Polícia Judiciária'],
    tel: [['993', 'crime'], ['2855 7777']], mail: 'piquete.sede@pj.gov.mo', web: 'https://www.pj.gov.mo', hours: ['Trung tâm nhận tin báo làm việc 24 giờ', '报案及紧急行动中心 24 小时', 'The reporting centre works 24 hours'], urls: [ent(475), ps(1520, 'a')], law: ['canh-giac-lua-dao'],
    does: [['Điều tra tội phạm: lừa đảo, ma túy, tội phạm mạng, tội phạm liên quan sòng bạc và các tội nặng khác', 'Nhận tin báo trực tiếp và cấp giấy xác nhận ngay'], ['调查犯罪：贩毒、资讯犯罪、博彩相关犯罪等', '接受亲身报案并即时发出检举凭据'], ['Investigates crimes such as drug trafficking, cybercrime, gambling-related crime and other serious offences', 'Takes reports in person and gives a receipt at once']] },
  { id: 'cuu-hoa', types: ['safety'], area: 'peninsula', at: null, code: 'CB',
    names: ['Cục Cứu hỏa', '消防局', '消防局', 'Fire Services Bureau', 'Corpo de Bombeiros'], addr: ['澳門何鴻燊博士大馬路', 'Avenida Doutor Stanley Ho'], tel: [['119', 'sos'], ['120', 'sos'], ['2857 2222', 'sos']], mail: 'cb-info@fsm.gov.mo', web: 'https://www.fsm.gov.mo/cb', urls: [ent(514), ps(1526)],
    does: [['Chữa cháy, cứu hộ khi có cháy, ngập, sập đổ', 'Đưa người bị thương, người bệnh nặng tới phòng cấp cứu', 'Mở cửa khi có người mắc kẹt trong tình trạng nguy cấp'], ['火灾、水灾、倒塌等救援', '运送伤者和急病者到医院急诊室', '有人被困并处于危急状态时协助开门'], ['Fire, flood and collapse rescue', 'Takes injured and seriously ill people to the emergency room', 'Opens doors when someone is trapped and in danger']] },
  { id: 'hai-quan', types: ['safety'], area: 'taipa', at: null, code: 'SA',
    names: ['Hải quan Macao (trụ sở)', '澳門特別行政區海關', '澳门特别行政区海关', 'Macao Customs Service', 'Serviços de Alfândega'], addr: ['澳門氹仔北安碼頭大馬路北安碼頭三巷澳門海關總部大樓', 'Travessa Três do Cais de Pac On, Edifício de Comando dos Serviços de Alfândega, Taipa'], tel: [['116', 'customs']], mail: 'info@customs.gov.mo', web: 'https://www.customs.gov.mo', urls: [ent(385)],
    does: [['Quản lý và giám sát hải quan, kể cả việc mang tính cảnh sát'], ['关务管理与监督等具警务性质的职务'], ['Customs management and supervision, including policing duties']] },
  { id: 'kiem-sat', types: ['safety', 'other'], area: 'peninsula', at: [22.194584, 113.550136, 'way/886838623'], photo: 'co-cong-to', code: 'MP', ownEn: true,
    names: ['Viện Kiểm sát', '檢察院', '检察院', 'Public Prosecutions Office', 'Ministério Público'], addr: ['澳門羅理基博士大馬路683號檢察院大樓', 'Avenida do Dr. Rodrigo Rodrigues, n.º 683, Edifício do Ministério Público'], tel: [['2878 6666']], mail: 'info@mp.gov.mo', web: 'https://www.mp.gov.mo', urls: [ent(1099)],
    note: ['Trang gov.mo chỉ ghi địa chỉ và liên hệ. Muốn trình báo vụ việc, hãy tới Cảnh sát Tư pháp hoặc Cảnh sát An ninh.', 'gov.mo 页面仅列地址与联络方式。报案请前往司法警察局或治安警察局。', 'gov.mo only gives the address and contacts. To report a crime go to the Judiciary Police or the Public Security Police.'] },

  /* ---- Khác ---- */
  { id: 'buu-dien', types: ['other'], area: 'peninsula', at: [22.193247, 113.540242, 'way/205784429'], photo: 'co-buu-dien', code: 'CTT',
    names: ['Bưu điện Trung tâm (Cục Bưu điện và Viễn thông)', '郵電局總部大樓', '邮电局总部大楼', 'General Post Office, Post and Telecommunications Bureau', 'Direcção dos Serviços de Correios e Telecomunicações'], addr: ['澳門議事亭前地郵電局總部大樓', 'Largo do Senado, Edifício Sede dos CTT'], tel: [['2857 4491']], mail: 'cttgeral@ctt.gov.mo', web: 'https://www.ctt.gov.mo', urls: [ent(4928)],
    does: [['Dịch vụ bưu chính công cộng', 'Quản lý hoạt động viễn thông'], ['邮政公共服务', '规管电信业务'], ['Public postal services', 'Regulates telecommunications']] },
  { id: 'du-lich', types: ['other'], area: 'peninsula', at: [22.189451, 113.549791, 'way/192179990'], code: 'MGTO',
    names: ['Cục Du lịch', '旅遊局', '旅游局', 'Macao Government Tourism Office', 'Direcção dos Serviços de Turismo'], addr: ['澳門宋玉生廣場335-341號獲多利大廈12樓', 'Alameda Dr. Carlos d’Assumpção, n.os 335-341, Edifício Hotline, 12.º andar'], tel: [['2833 3000', 'tour'], ['2831 5566']], mail: 'mgto@macaotourism.gov.mo', web: 'https://www.macaotourism.gov.mo', urls: [ent(671), 'https://www.macaotourism.gov.mo/zh-hant/article/useful-info/tourism-hotline'],
    does: [['Thông tin cho khách du lịch, lịch sự kiện của Macao'], ['旅客资讯及澳门活动日历'], ['Visitor information and Macao’s event calendar']] },
  { id: 'du-lieu-ca-nhan', types: ['other'], area: 'peninsula', at: [22.192419, 113.542901, 'way/205784521'], code: 'DSPDP', ownEn: true,
    names: ['Cục Bảo vệ dữ liệu cá nhân', '個人資料保護局', '个人资料保护局', 'Personal Data Protection Bureau', 'Direcção dos Serviços da Protecção de Dados Pessoais'], addr: ['澳門南灣大馬路804號中華廣場17樓', 'Avenida da Praia Grande, n.º 804, Edifício China Plaza, 17.º andar'], tel: [['2871 6006']], mail: 'info@dspdp.gov.mo', web: 'https://www.dspdp.gov.mo', urls: [ent(8705)],
    note: ['Trang gov.mo chỉ ghi địa chỉ và liên hệ của cơ quan này. Hãy gọi hoặc xem trang web để biết thủ tục.', 'gov.mo 页面仅列此机构的地址与联络方式，办理事项请致电或查看其网站。', 'gov.mo only gives this office’s address and contacts. Call or check its website for procedures.'] },
];

/** Số khẩn cấp do cơ quan Macao công bố. Tách riêng khỏi số hỏi đáp. [số, khóa chữ, nguồn] */
export const SOS_LINES = [['999', 'police', SOS], ['120', 'ambulance', ps(1526)], ['119', 'fire', ps(1526)], ['993', 'crime', 'https://www.pj.gov.mo'], ['116', 'customs', ent(385)]];

const L = { vi: 0, 'zh-CN': 2, en: 3 }[lang] ?? 0;
/** Công viên đã có bài ở trang Địa điểm du lịch: dùng lại, không chép thành bản thứ hai. */
const OLD_PARKS = ['vuon-lou-lim-ieoc', 'vuon-camoes', 'vuon-flora', 'ho-sai-van', 'dai-ngam-taipa-grande', 'phao-dai-guia', 'doi-coloane', 'bien-hac-sa', 'bien-cheoc-van'];
export const OFFICES = [
  ...DATA.map((p) => ({ ...p, href: `#/co-quan/${p.id}`, lat: p.at?.[0] ?? null, lng: p.at?.[1] ?? null, osm: p.at?.[2] || null, name: p.names[L], zh: p.names[1], cn: p.names[2], en: p.names[3], pt: p.names[4], does: pick(p.does) ?? [], hours: pick(p.hours), note: pick(p.note), fee: pick(p.fee), about: pick(p.about), parts: (p.parts ?? []).map(([k, x]) => [k, pick(x)]), tel: p.tel ?? [], law: p.law ?? [], photo: p.place ? PLACES.find((x) => x.id === p.place)?.photo ?? null : p.photo ? civicPhoto(p.photo) : null, checked: CHECKED })),
  ...OLD_PARKS.map((id) => PLACES.find((x) => x.id === id)).filter(Boolean).map((p) => ({ id: p.id, types: ['park'], area: p.area, href: `#/dia-diem/${p.id}`, lat: p.lat, lng: p.lng, osm: p.osm, name: p.name, zh: p.names.zh, cn: p.names.cn, en: p.names.en, pt: p.address?.[1] ?? '', addr: p.address, does: [], about: p.about, hours: p.hours, tel: [], law: [], parts: [], photo: p.photo, checked: p.checked, reused: true })),
];
export const getOffice = (id) => OFFICES.find((p) => p.id === id && !p.reused) ?? null;

/* Tìm không dấu, theo tên bốn thứ tiếng, địa chỉ, việc giải quyết, mã cơ quan, số điện thoại và từ hay dùng. */
const WORDS = {
  papers: 'giay to visa the xanh blue card ho chieu passport cu tru luu tru residence immigration 蓝卡 藍卡 签证 簽證 居留 逗留', work: 'lao dong viec lam luong hop dong labour job salary 劳工 勞工 工作', hospital: 'benh vien cap cuu hospital emergency 医院 醫院 急诊 急診', clinic: 'tram y te phong kham benh clinic doctor 诊所 卫生中心 衛生中心 看病', park: 'cong vien vuon hoa park garden jardim 公园 公園 花园 花園',
  transport: 'xe buyt giao thong cua khau ben pha san bay bus ferry airport border 口岸 码头 碼頭 巴士', social: 'nha o xa hoi tro giup housing welfare 房屋 社会 社會', learn: 'thu vien truong hoc giao duc library school 图书馆 圖書館 学校 學校', safety: 'canh sat cong an cuu hoa trinh bao police fire 警察 消防 报案 報案', admin: 'hanh chinh cong chung government notary 行政 公证 公證', other: '',
};
const flat = (text) => ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
const at = (key, w) => key.includes(/^[a-z0-9]/.test(w) ? ` ${w}` : w); // chữ Latin khớp từ đầu từ, chữ Hán khớp ở giữa
const KEYS = OFFICES.map((p) => ({ p, name: flat([...new Set([p.name, p.names?.[0], p.zh, p.cn, p.en, p.pt, p.code])].filter(Boolean).join(' ')), all: '' }));
/** Tên ở các ngôn ngữ, mã (DSAL, DSI…) và chữ hay gõ của một cơ quan, cho ô tìm trên bản đồ. */
export const officeWords = (p) => [p.zh, p.cn, p.en, p.pt, p.code, ...p.types.map((x) => WORDS[x])].filter(Boolean).join(' ');
/** Chỉ khớp theo tên: dùng cho hộp Chỉ đường, để gõ tên đường vẫn ra trạm xe chứ không ra cơ quan nằm trên đường đó. */
export function officesNamed(q) {
  const words = flat(q).split(' ').filter(Boolean);
  return words.length ? KEYS.filter((k) => words.every((w) => at(k.name, w))).map((k) => k.p) : [];
}
/** Hỏi miệng "… ở đâu": phải trọn từng chữ, hai chữ thì phải đứng liền nhau. Khớp lỏng như ô tìm thì "nhà thờ đổ" thành Cục Giao thông. */
export function officesCalled(q) {
  const words = flat(q).split(' ').filter(Boolean);
  return words.length ? KEYS.filter((k) => (words.length > 2 && words.every((w) => k.name.includes(` ${w} `))) || k.name.includes(` ${words.join(' ')} `)).map((k) => k.p) : [];
}
/** extra(p): chữ thêm để tìm, ví dụ tên các thủ tục làm ở đó. */
export function findOffices(q, extra = () => '') {
  const words = flat(q).split(' ').filter(Boolean);
  if (!words.length) return OFFICES;
  const digits = q.replace(/\D/g, '');
  const named = [];
  const rest = [];
  for (const k of KEYS) {
    if (words.every((w) => at(k.name, w))) { named.push(k.p); continue; }
    k.all ||= k.name + flat([...(k.p.addr ?? []), ...k.p.does, k.p.about, k.p.note, k.p.reused ? '' : JSON.stringify(DATA.find((d) => d.id === k.p.id)?.does?.[0] ?? ''), extra(k.p), ...k.p.types.map((x) => WORDS[x])].filter(Boolean).join(' '));
    if (words.every((w) => at(k.all, w)) || (digits.length >= 4 && k.p.tel.some(([n]) => n.replace(/\D/g, '').includes(digits)))) rest.push(k.p);
  }
  return [...named, ...rest];
}
