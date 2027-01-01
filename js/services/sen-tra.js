// Tủ tài liệu của Sen: pháp luật, thủ tục, cơ quan (và sự kiện, Báo Mèo khi được hỏi tới). Tìm ngay trên máy vài mục đúng nhất rồi gửi kèm câu hỏi,
// để AI trả lời theo đó chứ không tự nghĩ ra. Không bao giờ gửi giấy tờ riêng hay vị trí của người dùng.
import { fold, macaoToday } from '../core/format.js';
import { ALL as LAW, listArticles } from '../data/law.js';
import { PLACES } from '../data/places.js';
import { TASKS } from '../data/gov-tasks.js';
import { OFFICES, getOffice } from '../data/gov-places.js';
import { openHowTo } from '../data/cach-dung.js';
import { FACTS } from '../data/hoi-dap.js';
import { aboutApp, wholeWords } from '../core/sen-app.js';
import { t } from '../core/i18n.js';

export const FACTS_MAX = 4000; // máy chủ cũng cắt ở mức này (supabase/functions/sen)
const EACH = 1100;

/* Lời bà con hay hỏi → tài liệu. Viết không dấu; mỗi vế là một cách nói. Bài nào thêm mà chữ trong tựa đã đủ quen thì khỏi ghi. */
const KEYS = {
  'luong-toi-thieu': 'luong (toi thieu|thap nhat|can ban|co ban|it nhat)|luong gio|tra luong thap|muc luong|(tra|lanh|duoc) .*\\d+ (mot|1|moi) (thang|gio) .*(luat|thap|it)',
  'phep-nam-thai-san': 'thai san|(co|mang) (bau|thai)|bau bi|sinh con duoc nghi|nghi (sinh|de)|phep nam|ngay phep|nghi phep|nghi may ngay|(ngay|duoc) nghi (co luong|bao nhieu)|nghi (le|om|benh)|le co (duoc )?tra luong|bau( bi)?(?! (cu|chon))|vo (de|sinh)|(lam|luong) .*ngay le|ngay le .*(lam|luong)',
  'nghi-viec-6-thang': 'cam (6|sau) thang|(6|sau) thang|nghi viec|bi (chu |cho )?(duoi|sa thai|nghi)|duoi viec|sa thai|thoi viec|(doi|chuyen|nhay|sang) (chu|viec|cong ty)|chu (moi|khac)|bo viec|xin nghi|cho nghi (roi|viec)|xin viec (moi|khac)|(chua|khong) het hop dong|het hop dong .*(lam|cho khac|chu)|nghi (ngang|giua chung|som)|that nghiep|mat viec',
  'gia-han-the-lao-dong': '(gia han|het han|sap het han|lam lai|doi) .*(the xanh|the lao dong|visa lao dong|blue card)|(the xanh|the lao dong|blue card) .*(gia han|het han)',
  'gia-han-luu-tru': '(xin|muon) (them|o them)|o them|gia han (visa|luu tru|o lai)|het han (o lai|luu tru|visa)|o lai them|(that nghiep|mat viec) .*o lai|o (them|lai) may ngay',
  'qua-han-luu-tru': 'qua han|qua ngay|o lo|het han .*(phat|o lai)|(phat|tru xuat) .*(qua han|visa)|o (chui|lau)|quen (di )?gia han|tre (han|mot|may|vai|\\d+)( (ngay|tuan|thang))?',
  'vn-o-lai-trai-phep': 'o (lai )?(chui|trai phep)|bo tron|tron (o lai|ra ngoai)|khong ve nuoc|het hop dong .*o lai',
  'ly-lich-tu-phap': 'ly lich( tu phap)?|phieu so 2', 'vn-ly-lich-tu-phap': 'ly lich( tu phap)?|vneid',
  'viec:ly-lich-macao': 'ly lich .*macao?u?|giay (hanh kiem|khong co tien an)|tien an',
  'qua-cua-khau-mong-mat': 'mong mat|quet mat|(qua|di) cua khau|(xep hang|qua) hai quan|cong tu dong',
  'le-phi-bang-lai': '(gia han|doi|phi|le phi|tien) .*bang lai|bang lai .*(gia han|het han|phi|bao nhieu)',
  'lai-xe-bang-nuoc-ngoai': 'bang lai|lai xe|chay xe (may|hoi)?|thi (bang|lai)|giay phep lai|bang quoc te',
  'canh-giac-lua-dao': 'lua dao|bi lua|lua tien|(cho )?(muon|thue|ban) tai khoan|tin nhan la|viec nhe luong cao|lua (tinh|gat)|goi dien gia|trung thuong|(bam|vo|mo) .*link|(cong an|canh sat|ngan hang) .*(goi|keu|doi) .*(tien|ma|the)|(goi|keu|bat|bao) .*chuyen (tien|khoan)|quen (nhau )?(qua |tren )(mang|facebook|app|zalo|tinder)( .*)?|ma otp|otp',
  'kiem-tra-lao-dong-trai-phep': 'lam (chui|lau|trai phep|den)|lao dong (chui|trai phep)|canh sat (bat|kiem tra)|lam them (ben ngoai|cho khac|ngoai gio cho)|lam .*bi bat|(visa|di) du lich .*(di )?lam|tham (vo|chong|than nhan|nguoi nha) .*lam|(hai|2) (viec|cho) (mot luc|cung luc)',
  'lam-7-nam-co-the-cu-tru': '(7|bay) nam|nhap (tich|quoc tich)|thuong tru|cu dan|the cu tru|quoc tich macau?o?|dinh cu|o lai luon',
  'thue-luong-2026': 'thue( luong| thu nhap)?( bao nhieu)?|dong thue|hoan thue|khai thue',
  'phi-tuyen-dung-chu-tra': 'phi tuyen( dung)?|tien tuyen dung|200 (mop|pataca|dong)|tru (vao )?luong|chu (bat|doi|thu) .*(tien|phi)',
  'visa-giay-phep-nhap-canh': 'visa|entry permit|(doi|chuyen|nhay|sang) (chu|viec|cong ty)|chu (moi|khac)|nhap canh|(qua|sang|di) (macau|macao) .*(lam|can|giay)|giay phep nhap canh|bao lanh .*(me|cha|ba|bo|em|anh|chi|ban|nguoi nha)|(me|ba|bo|ban|nguoi nha|gia dinh|em|vo|chong) .*(qua|sang) .*choi|(qua|sang|den) (day|macau|macao)? ?(choi|du lich)',
  'vn-cong-ty-moi-gioi-khong-duoc': 'moi gioi|co (moi|lao dong)|phi moi gioi|thu (tien|phi)( cao| qua)?|tien coc|dat coc di lam|trung gian|mot thang luong( dau)?|luong thang dau|tien cong gioi thieu',
  'vn-khieu-nai-cong-ty-dua-di': 'cong ty (dua|lua|moi gioi|xuat khau)|xuat khau lao dong|(kien|to cao|khieu nai) .*(cong ty|moi gioi)|(cong ty|moi gioi) .*(kien|to cao|khieu nai|lua)',
  'vn-luat-di-lam-nuoc-ngoai-2027': 'luat (moi )?(ve )?di lam (viec )?(o )?nuoc ngoai|luat moi',
  'vn-cap-ho-chieu-trong-nuoc': '(lam|doi|cap|xin) .*(ho chieu|passport)|(ho chieu|passport) .*(viet nam|ve que|trong nuoc|bao lau|bao nhieu|nhieu tien)',
  'vn-le-phi-lanh-su': 'lanh su|dai su( quan)?|(lam|doi|gia han|cap|xin) (lai )?.*(ho chieu|passport)|(ho chieu|passport) .*(het han|lam lai|moi|bao nhieu|nhieu tien)',
  'vn-luat-xuat-nhap-canh-2026': 'ho chieu (cu|rut gon)|xuat (nhap )?canh|xuat canh',
  'vn-bao-mat-ho-chieu': '(mat|rot|lac) .*(ho chieu|passport) .*(viet nam|o que)',
  'vn-can-cuoc-o-nuoc-ngoai': 'can cuoc|cccd|chung minh( nhan dan| thu)?|cmnd', 'vn-hop-dong-tu-ky': 'tu ky|ky hop dong|hop dong (ca nhan|truc tiep)|khong qua moi gioi',
  'vn-bhxh-lam-viec-nuoc-ngoai': 'bao hiem( xa hoi)?|bhxh|luong huu|dong bao hiem',
  'viec:the-xanh-moi': '(lam|xin) the xanh|the xanh lan dau|the lao dong moi|(qua|sang) (macau|macao) lam|lan (dau )?tay|lay van tay', 'viec:the-xanh-gia-han': '(gia han|het han|sap het han|doi) .*(the xanh|the lao dong|blue card)|(the xanh|the lao dong|blue card) .*(gia han|het han)',
  'viec:the-xanh-mat': '(mat|rot|lac|hu|gay|rach|hong) .*(the xanh|the lao dong|blue card)|(the xanh|blue card) .*(bi mat|bi hu|gay)|mat the(?! (ngan hang|atm|tin dung|visa|sim|bao hiem))', 'viec:mat-ho-chieu': '(mat|rot|lac|bi trom|bi giat|hu) .*(ho chieu|passport)|(ho chieu|passport) .*(bi mat|bi trom|that lac)|(ho chieu|passport) .*(uot|rach|nhoe|hu|hong)',
  'viec:xin-o-them': 'xin o them|gia han (visa|luu tru|o lai)|het han (o lai|luu tru|visa)|o lai them|xin them', 'viec:dua-gia-dinh': '(dua|bao lanh|ruoc|don) .*(vo|chong|con|gia dinh)|(vo|chong|con|gia dinh) .*(qua|sang) (day |o |macau|macao)|o cung (vo|chong|con)|doan tu',
  'viec:sinh-con': '(sinh|de) (con|em be)|khai sinh|lam giay to cho (be|con)', 'viec:cong-chung': 'cong chung|chung thuc|sao y', 'viec:apostille': 'apostille|hop phap hoa|dung o (nuoc ngoai|viet nam)',
  'viec:mot-cua': 'mot cua|tai khoan chinh phu|macao one', 'viec:hoi-lao-dong': '(hoi|thac mac|tu van) .*(luong|hop dong|lao dong)|tang ca|lam them gio|ngay nghi|nghi (le|phep|bu)|hop dong|bi (chu )?(duoi|sa thai)|duoi viec|sa thai|(giu|cam) (ho chieu|passport|giay to)|quyen loi|gap doi|(mot|1|moi) tuan .*nghi|nghi (benh|om) .*luong|bao truoc|den bu|boi thuong|(cho|duoi) nghi .*(den|boi|tien)|tru luong|di (lam )?tre|khong luong|thang (13|muoi ba)|thuong (tet|cuoi nam)|tang (ca|luong)|pha san',
  'viec:khieu-nai-lao-dong': '(no|quyt|giam|thieu|cham|khong tra|chua tra|an chan) (tien )?luong|(khieu nai|to cao|kien) .*(chu|luong)|chu (?!(nha|tro|phong)\\b).*(khong tra|no|quyt|danh|chui|ep|giu)|boc lot|(giu|cam) (ho chieu|passport|giay to)|xu ep|bi (duoi|sa thai)|quyt|khong co hop dong|lam khong cong|tai nan lao dong|pha san|hop dong ghi .*tra|(giu|lay|tich thu) .*(the xanh|ho chieu|passport|giay to)',
  'viec:cap-cuu': 'cap cuu|(dau|sot|chay mau|kho tho|chong mat) .*(qua|du doi|nang|cao|nhieu)|xe cuu thuong|bat tinh|tai nan|gay (tay|chan)|kho tho|ngo doc',
  'viec:kham-tram-y-te': 'kham (benh|suc khoe)?|bi (benh|om|cam|sot|ho|di ung)|(con|be|em be|chau|nguoi) (bi )?(sot|om|benh|ho|tieu chay)|(dau|nhuc) (bung|dau|rang|lung|hong|nguoi|mat)|tram y te|bac si|uong thuoc|mua thuoc|benh vien (cong|re)|kham (cam|sot|ho|rang|mat|re)|di kham|chich (ngua|thuoc)|tiem (chung|ngua|phong)|vac ?xin|vaccine',
  'mieu-a-ma': 'a ma|thien hau',
  'giao-duc': '(con|be|chau|em) .*(di hoc|xin hoc|vao truong|hoc truong)|truong (mau giao|tieu hoc|trung hoc|hoc)|mau giao', 'buu-dien': 'buu dien|gui (thu|buu pham|ems)',
  'canh-sat-an-ninh': 'hang xom .*(on|hat|nhac|karaoke|danh nhau)|on ao|karaoke .*(dem|khuya)', 'xuat-nhap-canh': '(so|cuc|phong|toa nha) (xuat )?nhap canh|di tru',
  'can-cuoc': 'cuc nhan dang', 'tai-chinh': '(so|cuc) (thue|tai chinh)', 'lao-dong': '(so|cuc) lao dong',
  'viec:the-vang': 'the vang|the kham benh|kim ca', 'viec:kham-chuyen-khoa': 'chuyen khoa|kham (tim|mat|da|thai|phu khoa)|sieu am|kham thai|noi soi|chup (ct|mri)', 'viec:chup-phoi': 'chup phoi|kham phoi|x quang|benh lao|kham lao|ho lao|ho (keo dai|ra mau)|ho (ca|may|hon) (thang|tuan)|ho (hoai|mai|lau ngay)',
  'viec:trinh-bao': 'trinh bao|bao (canh sat|cong an)|(bi )?(mat cap|mat trom|trom|cuop|moc tui|giat do)|bi lua|lua tien|bi mat (dien thoai|vi|tien|bop)|(mat|rot) (dien thoai|vi|bop)|theo doi (em|minh|toi|tui)|(co )?nguoi theo (sau|em|minh|toi)|rinh rap|nhat duoc', 'viec:the-thu-vien': 'muon sach|doc sach|thu vien',
  'viec:gop-y-do-thi': '(phan anh|gop y) .*(rac|duong|ve sinh|cay)|rac (ban|do bay)|ong nuoc be ngoai duong|cong .*(thui|nghet|hoi qua)|mui hoi .*(duong|nha|cong)|den duong', 'viec:gap-kho-khan': '(chong|vo|ban trai|chu) .*(danh|bao hanh|hanh ha)|bao (hanh|luc)|tam lanh|khong co cho o|vo gia cu|bi danh|(khong|chua) co (cho|noi) (nao )?(de )?(o|ngu)|ngu (ngoai duong|bui)|het tien an|khong (con|co) tien an|doi an',
};
/* Câu hỏi có những chữ này là hỏi sự kiện, hỏi Báo Mèo: tải thêm hai thứ đó. */
const LIVE = { events: /\b(su kien|le hoi|phao hoa|trien lam|bieu dien|hoa nhac|concert|dua xe|grand prix|marathon|di choi|cho dem|hoi cho)\b/, news: /\b(bao meo|tin tuc|tin moi|bai bao)\b/ };

const day = (iso) => `kiểm tra ngày ${iso.split('-').reverse().join('/')}`;
// Bài đã hết hạn (số liệu năm cũ) thôi nhận chữ khóa hỏi: hỏi "đóng thuế bao nhiêu" phải ra bài đang áp dụng.
// Chữ khóa của bài cũ chuyển sang bài nối tiếp (a.next) đang áp dụng, đi qua cả dãy bài cũ nếu nhiều năm chưa sửa.
const listed = listArticles(macaoToday());
const moved = new Map(); // mã bài cũ -> mã bài đang nhận chữ khóa của nó
const nextLive = (a) => {
  const seen = new Set([a.id]);
  for (let x = listed.find((y) => y.id === a.next); x && !seen.has(x.id); x = listed.find((y) => y.id === x.next)) {
    if (x.status !== 'past') return x.id;
    seen.add(x.id);
  }
  return null;
};
for (const a of listed) if (a.status === 'past' && KEYS[a.id]) { const to = nextLive(a); if (to) moved.set(a.id, to); }
const keysIn = (id) => [...moved].filter(([, to]) => to === id).map(([from]) => KEYS[from]);
const law = listed.map((a) => {
  const v = LAW.find((x) => x.id === a.id).text.vi;
  return { id: a.id, href: `#/phap-luat/${a.id}`, title: v.title, text: [v.change, v.who, ...v.todo].join(' '), note: [a.country === 'vn' ? 'luật Việt Nam' : 'luật và quy định Macao', a.checked && day(a.checked)].filter(Boolean).join(', ') };
});
const phoneOf = (o) => o.tel?.[0]?.[0];
const tasks = TASKS.map((x) => {
  const at = x.at.map(getOffice).find(Boolean);
  return { id: `viec:${x.id}`, href: `#/co-quan?viec=${x.id}`, title: x.titles?.[0] ?? x.title, note: `thủ tục ở Macao, ${day(x.checked)}`,
    text: [x.who, x.docs.length && `Giấy tờ: ${x.docs.join('; ')}.`, ...x.steps, x.fee && `Lệ phí: ${x.fee}`, x.time && `Giờ làm việc: ${x.time}.`, at && `Nơi làm: ${at.names[0]}${phoneOf(at) ? `, điện thoại ${phoneOf(at)}` : ''}.`].filter(Boolean).join(' ') };
});
const other = (names) => `Tên khác: ${[...new Set(names.slice(1))].join(', ')}.`;
// Vườn, đồi, bãi biển nằm ở cả hai danh sách: lấy bản có bài giới thiệu.
const offices = OFFICES.filter((o) => o.names).map((o) => ({ id: o.id, href: o.href, title: o.names[0], spot: true, note: 'cơ quan, nơi công cộng ở Macao', names: o.names,
  text: [o.does?.join('. '), o.hours && `Giờ mở cửa: ${o.hours}`, o.addr?.[1] && `Địa chỉ: ${o.addr[1]} (${o.addr[0]}).`, phoneOf(o) && `Điện thoại: ${phoneOf(o)}.`, o.note, other(o.names)].filter(Boolean).join(' ') }));
const places = PLACES.map((p) => ({ id: p.id, href: `#/dia-diem/${p.id}`, title: p.names.vi, spot: true, note: `địa điểm ở Macao, ${day(p.checked)}`, names: Object.values(p.names),
  text: [p.about, p.story, p.tips, p.price && `Giá vé: ${p.price}`, p.address?.[1] && `Địa chỉ: ${p.address[1]} (${p.address[0]}).`, p.hours && `Giờ mở cửa: ${p.hours}`, other(Object.values(p.names))].filter(Boolean).join(' ') }));
// Cách dùng ứng dụng: nút mở ghi tên trang ("Mở Cài đặt"), không ghi lại câu hỏi.
const howTo = openHowTo().map((d) => ({ id: `dung:${d.id}`, href: d.href, title: d.title, go: t('sen.openPage', { name: d.go }), ask: d.ask, note: 'cách dùng ứng dụng', text: d.text }));
// Chuyện hay hỏi (js/data/hoi-dap.js): ý có bài pháp luật thì chữ hỏi của nó dẫn tới bài đó; ý không có bài thì tự nó là một mục.
// Câu lạ, máy không nhận ra ý thì vẫn gửi đúng bài cho AI đọc: chỉ cần chạm tới chuyện đó.
const NEAR = {
  'tang-ca': 'tang ca|lam (lo|qua|them|du|lien) gio|gio lam|gio nghi|giua ca|(lam|ca) (dem|khuya)|\\d+ (tieng|gio) .*(ngay|lam)|nghi trua', 'ngay-nghi-ngay-le': '(nghi|off) .*(ngay|tuan|thang|le|tet)|(ngay|bua) .*(nghi|off)|ngay le|gap doi|nghi bu|nguyen thang|ca thang',
  'nghi-truoc-han': 'nghi (viec|lam|ngang)|(bi|chu|cong ty|sep) .*duoi|duoi (viec|em|minh|toi|tui)|sa thai|cho nghi|thoi viec|thu viec|bao truoc|den (bu|tien)|boi thuong|truoc han|(co|mang) (bau|thai)', 'tra-luong-tru-luong': '(tra|lanh|nhan|dua|phat|tru|cat|hen) .*luong|luong .*(tre|cham|thieu|tru|tien mat|ngan hang|chua|hen)|phieu luong',
  'cho-o-giay-to': 'hop dong|(giu|cat|nop|doi|cam|thu) .*(ho chieu|passport|giay to|the xanh)|cho o|tien nha|ky tuc xa|ktx|(chu|cong ty|hop dong|het han|nghi viec) .*ve (may bay|nuoc)', 'giup-viec-nha': 'giup viec|osin|(keu|bat|sai) .*(nha|quan|trong con|don dep)|nha (con|em|chi|me|ba|ban) .*chu',
  'the-xanh-chi-lam-dung-viec': 'lam them|kiem them|phu quan|(cho|quan|tiem|viec) khac|xach (hang|do|my pham|thuoc)|tien cong|(ban|buon) (hang|banh|com|do (an|cu|online|tren|o))|kinh doanh|mo tiem|(mang|cam|dem|quen|de) .*(the xanh|quen the|the o nha)', 'tai-nan-lao-dong': '(te|truot|nga|dut|cat|phong|bong|gay|thuong) .*(lam|bep|chu|tay|chan)|vien phi|tien thuoc|tai nan',
  'nghi-om': 'nghi .*(benh|om|sot|dau|phep)|(om|sot|benh|dau|cam) .*nghi|giay bac si|bo lam', 'bao-so-8-di-lam': '(bao|gio) so|(treo|troi|co) bao|bao .*(di lam|nghi|luong)', 'moi-gioi-macao': 'moi gioi|co viec lam lay', 'mua-the-xanh-gia': '(mua|ban|thue) .*(the xanh|suat)|hop dong gia|dung ten|lo (gium |ho |cho )?the xanh', 'doi-tien-casino': 'doi tien .*(casino|song bai|lau|chui)',
  'thue-nha': 'chu (nha|tro|phong)|(?<!cho )(thue|muon) (nha|phong|tro)|coc|(thue|tro|phong|nha) .*(hu|hong|khong sua)|doi (lai )?(phong|nha)|don (di|nha|ra)|tang tien (nha|phong)', 'on-ao-ban-dem': 'on ao|am i|(hat|mo loa|mo nhac|karaoke|nhay nhot|tiec) .*(dem|khuya|gio)|(dem|khuya) .*(hat|loa|nhac|on)|(?<!tai )khoan|sua nha', 'thuoc-la-dien-tu': 'thuoc( la)?|vape|pod|hut thuoc', 'tien-mat-qua-hai-quan': 'tien mat|hai quan|khai bao', 'vao-casino': '(casino|song bai) .*(tuoi|vao|vo|choi|lam)|(tuoi|lam|nhan vien) .*(casino|song bai)',
  'y:gia-xe-buyt': '(xe buyt|bus) .*(tien|tra|quet|dong|gia)|(tien|gia|ve) .*(xe buyt|bus)', 'y:chuyen-xe': '(xe buyt|bus) .*(khac|tru|chuyen|doi|tiep)', 'y:gia-taxi': 'taxi|tac xi', 'y:goi-taxi': 'taxi|tac xi', 'y:o-dien': 'o cam|phich cam|cuc chuyen|o dien|\\bvon\\b', 'y:mop-hkd': 'tien hong kong|hkd', 'y:wifi': 'wifi|mang mien phi', 'y:gia-tau-dien': 'tau dien|lrt', 'y:gio-tau-dien': 'tau dien|lrt', 'y:mua-macau-pass': 'macau pass|the xe', 'y:nap-macau-pass': 'nap .*(the|pass)', 'y:tre-em-xe-buyt': '(tre|be|con nit|hoc sinh|gia) .*(xe buyt|bus)', 'y:thoi-tien-xe': '(xe buyt|bus) .*(thoi|tien (giay|le|chan))',
  // Lượt 4: từ khóa rộng hơn mẫu ở hoi-dap.js, để câu gõ sai một chữ vẫn kèm đúng bài cho AI đọc.
  'visa-hong-kong': 'visa .*(hong|kong)|(hong|kong) .*visa|(xin|lam|nop) visa|disney(land)?|(di|qua|sang) hong kong .*(choi|giay)', 'visa-trung-quoc': '(xin|lam|nop) visa|visa .*(trung|quoc|chau hai|chu hai)|(di|qua|sang) (trung quoc|chau hai|chu hai|tham quyen)',
  'do-mang-vao-macao': '(mang|dem|xach|cam) .*(thuoc|ruou|thit|trung|sua|trai cay|do an|cha|nem|kho|hai san|rau) .*(macao|macau|cua khau|hai quan)|hai quan', 'gui-do-ve-viet-nam': '(gui|ship) .*(ky|kg|thung|do|hang|qua) .*(ve|buu dien)|buu dien',
  'vn-hanh-ly-mien-thue': '(mang|dem|xach|gui|qua) .*(ruou|thuoc la|dien thoai|my pham|qua|hang) .*(ve|viet nam)|(danh|dong|chiu|mien) thue', 'vn-mang-tien-vang': '(mang|dem|cam) .*(tien|vang|do la|\\d+ (ngan )?do) .*(ve|viet nam)|ve viet nam .*(tien|vang)|khai bao',
  'phat-giao-thong': '(lai|chay|di) xe .*(phat|ruou|bia|say|bang|dien thoai)|(xe dien|xe dap|scooter|van truot|bang lai|den do|vach|day an toan|nong do con|sang duong|qua duong|dau xe)', 'nhat-duoc-trom-cap': '(?<!(chu|sinh|thu) )nhat (duoc|.*(tien|vi|the|dien thoai|ho chieu))|luom|trom|an cap|moc tui|lua dao|lua tien|sieu thi .*(tra tien|lay)',
  'danh-nhau-quay-roi': 'danh (nhau|nguoi|em|minh|toi)|doa|quay roi|sam so|so (mo|soang|vao)|dung cham|chay mau|bi thuong', 'dang-hinh-noi-xau': '(chup|quay|dang|tung|lay) .*(hinh|anh|clip|video|phim|len)|noi xau|vu (oan|khong)|chui|bia chuyen|xuc pham|danh du|ghi am|boc phot',
  'bao-luc-gia-dinh': '(chong|vo|ban trai|ban gai) .*(danh|say|bao hanh|dam|tat)|bao (hanh|luc)', 'vay-nang-lai': 'vay (tien|nong)|muon tien|cho vay|doi no|lai (cao|suat)|giang ho|xa hoi den', 'co-bac-lau': '(danh|choi) (bai|bac|de|lo)|tien len|so de|ve so|ca (do|cuoc)|casino online|mat chuoc',
  'ma-tuy': 'ma tuy|can sa|thuoc lac|(cam|xach|giu|mang) .*(gium|ho) .*(goi|vali|la)|goi hang', 'ban-do-an-online': '(?<!(viet|viec) )ban .*(com|banh|bun|pho|tra sua|do an) .*(phep|phat|online|nha|dang ky)|nau .*ban |mo (quan|tiem)|tra sua .*giay phep', 'doi-tra-hang': 'tra (lai|hang)|doi hang|hoan tien|mua .*(online|tren mang)',
  'phat-noi-cong-cong': 'tieu bay|(vut|nem) .*(cua so|lau|duong)|phoi (do|quan ao)|may lanh|nho nuoc|(cho|meo) .*(i|ia) .*duong', 'nuoi-cho': 'nuoi (cho|meo|thu)|(cho|meo) .*(giay phep|day dat|ro mom|dang ky)|thu cung', 'ket-hon-macao': 'ket hon|cuoi (nguoi|vo|chong)|lay chong',
  'y:phat-tien': '(chinh phu|nha nuoc|macao) .*(phat|nhan|cho|chia)|phat (tien|10000)|nhan tien', 'y:xe-cau-hong-kong': '(xe|bus) .*(cau|hong kong)|qua cau', 'y:sim': 'sim', 'y:vien-phi': 'vien phi|kham benh|benh vien|cap cuu|mien phi', 'y:sinh-con-giay-to': '(sinh|de) .*(con|be) .*(giay|khai)|giay to .*(con|be)',
  'y:muon-tai-khoan': 'tai khoan ngan hang|rua tien|(nhan|chuyen) tien (gium|ho)', 'y:gio-cua-khau': 'cua khau .*(mo|dong|gio|khuya|dem)',
};
const askOf = (id) => [moved.has(id) ? null : KEYS[id], ...keysIn(id), NEAR[id], ...FACTS.filter((f) => f.law === id).map((f) => f.ask)].filter(Boolean).join('|');
const facts = FACTS.filter((f) => !f.law).map((f) => ({ id: `y:${f.id}`, href: f.href, title: f.q, go: f.go, ask: f.ask, note: `chuyện hay hỏi, ${day(f.checked)}`, text: f.a }));
export const DOCS = [...law, ...tasks, ...offices, ...places, ...facts, ...howTo];

/* ----- tìm ----- */
const STOP = new Set('a ai anh ba bac ban bang bao bi bo ca cac cach cai can chi cho chu chua co con cua da dang dau day de den di do duoc em gi gio hay hoi hom khi khong la lai lam luc may minh moi mot muon nay nen neu nha nhe nhieu nhu no noi o oi phai qua ra roi sao sen se tai the thi toi tren trong tu va vao vay ve vi viec voi xin xong'.split(' '));
// "thuê" bỏ dấu thành "thuế", "nhà vệ sinh" thành chuyện vệ sinh đường phố: đổi sang chữ khác trước khi bỏ dấu.
const wordsIn = (text) => fold(text.normalize('NFC').replace(/thuê/giu, 'muon').replace(/nhà vệ sinh/giu, 'toilet')).split(/[^a-z0-9]+/).filter(Boolean);
// "Việt Nam" có ở khắp nơi, trùng hai chữ đó không nói lên điều gì.
const pairs = (w) => w.slice(1).map((x, i) => `${w[i]} ${x}`).filter((p) => !/\b(viet|nam)\b/.test(p));
const keysOf = (d) => [askOf(d.id), d.ask].filter(Boolean).join('|');
const index = (d) => {
  const [title, body] = [wordsIn([d.title, ...(d.names ?? [])].join(' ')), wordsIn(d.text)];
  // Gọi đúng tên một nơi ("Tháp Macao có gì hay") thì chắc chắn cần bài về nơi đó, dù tên toàn chữ hay gặp.
  const own = d.spot ? [d.title, ...(d.names ?? [])].map((name) => wordsIn(name.replace(/\(.*?\)/g, ' ')).join(' ')).filter((name) => name.includes(' ')) : [];
  return { d, own, title: new Set([...title, ...pairs(title)]), body: new Set([...body, ...pairs(body)]), keys: keysOf(d) ? new RegExp(`\\b(?:${wholeWords(keysOf(d))})(?![a-z0-9])`, 'g') : null };
};
const INDEX = DOCS.map(index);
const seenIn = new Map();
for (const { title, body } of INDEX) for (const w of new Set([...title, ...body])) seenIn.set(w, (seenIn.get(w) ?? 0) + 1);
const rare = (w) => Math.log(1 + INDEX.length / (seenIn.get(w) ?? INDEX.length));
function rate({ d, own, title, body, keys }, said) {
  const plain = said.join(' ');
  const named = Math.max(0, ...own.filter((name) => ` ${plain} `.includes(` ${name} `)).map((name) => name.split(' ').length));
  const hits = keys ? [...plain.matchAll(keys)].map((m) => m[0].split(' ').length) : [];
  let score = hits.reduce((sum, n) => sum + 6 + 2 * Math.min(n, 4), 0);
  const known = said.filter((w) => !STOP.has(w));
  for (const w of new Set(known)) score += rare(w) * (title.has(w) ? 1 : body.has(w) ? 0.3 : 0);
  let near = 0;
  for (const p of new Set(pairs(said))) {
    if (p.split(' ').every((w) => STOP.has(w))) continue;
    if (title.has(p)) near += 2 * rare(p); else if (body.has(p)) near += 0.7 * rare(p);
  }
  return { d, score: score + near + (named && 6 + 2 * named), sure: hits.length > 0 || named > 0 || (!d.go && near >= (d.spot ? 9 : 7)) }; // cách dùng ứng dụng: phải đúng cụm chữ, câu nói lạ thì AI chọn trong mục lục
}
// Câu ngắn hỏi tiếp chuyện đang nói: "vậy phạt bao nhiêu", "cần giấy tờ gì".
const FOLLOWS = /^(vay|the|con|roi|neu|nhung|ma|sao|u|uh|uhm)\b|\b(thi sao|bao nhieu|nhieu tien|bao lau|o dau|giay to gi|giay gi|can gi|may ngay|goi ai|cai do|cho do|vu do)\b/;
/** Tài liệu hợp với câu hỏi, đúng nhất đứng trước. `before`: câu hỏi liền trước, chỉ tính (nửa điểm) khi câu này là hỏi tiếp. */
export function searchDocs(text, { before = '' } = {}) {
  const said = wordsIn(text);
  const old = before && said.length <= 9 && FOLLOWS.test(said.join(' ')) ? wordsIn(before) : null;
  const found = INDEX.map((x) => {
    const now = rate(x, said);
    const then = old && rate(x, old);
    return then ? { ...now, score: now.score + then.score / 2, sure: now.sure || then.sure } : now;
  }).filter((x) => x.sure).sort((a, b) => b.score - a.score);
  const best = found.filter((x) => x.score >= found[0].score * 0.35).map((x) => x.d);
  const how = DOCS.find((d) => d.id === `dung:${aboutApp(text)?.id}`); // chắc chắn hỏi về ứng dụng: mục đó đứng đầu
  return [...new Set(how ? [how, ...best] : best)].slice(0, 5);
}

/* ----- gửi kèm ----- */
const wait = (promise, ms = 2500) => Promise.race([promise, new Promise((done) => { setTimeout(() => done([]), ms); })]).catch(() => []);
async function liveDocs(said) {
  const { eventItems, newsItems } = await import('./sen-tin.js');
  const [events, news] = await Promise.all([LIVE.events.test(said) ? wait(eventItems()) : [], LIVE.news.test(said) ? wait(newsItems(3)) : []]);
  return [...events.slice(0, 4).map((e) => ({ href: e.href, title: e.title, note: 'sự kiện ở Macao', text: `Thời gian: ${e.sub}.` })), ...news.map((n) => ({ href: n.href, title: n.title, note: `Báo Mèo, mèo AI viết, ${n.sub}`, text: n.text }))];
}
const ROW = 700; // tin đăng, nơi chốn: ngắn hơn bài luật
/** Phần tài liệu gửi kèm câu hỏi: { facts: "[1] tựa…", sources: [{ href, title }] }. Không có gì hợp thì rỗng.
    `rows`: dữ liệu vừa tra trong ứng dụng ({ items, note }, rowsFor ở sen-du-lieu.js), đứng trước các bài; nguồn của chúng có `row`. */
export async function documents(text, before = '', rows = null) {
  const said = fold(text);
  const live = Object.values(LIVE).some((re) => re.test(said)) ? await wait(liveDocs(said), 3000) : [];
  const sources = [];
  let facts = rows ? `KẾT QUẢ TRA TRONG ỨNG DỤNG: ${rows.note || 'danh sách vừa hiện cho người hỏi'}.` : '';
  for (const d of [...(rows?.items ?? []).map((x) => ({ href: x.href, title: x.title, row: x, ...x.read, name: x.title })), ...searchDocs(text, { before }), ...live]) {
    if (sources.length === 9) break; // máy chủ chỉ đọc số mục một chữ số
    const part = `[${sources.length + 1}] ${d.title} (${d.note})\n${d.text}`.slice(0, d.row ? ROW : EACH);
    if (facts.length + part.length + 1 > FACTS_MAX) break;
    facts += `${facts && '\n'}${part}`;
    sources.push({ href: d.href, title: d.name ?? d.go ?? d.title, ...(d.row && { row: d.row }) });
  }
  return { facts, sources };
}
