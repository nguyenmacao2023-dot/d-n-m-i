// Sen hiểu câu hỏi về xe buýt, tàu điện và đường đi: hỏi điều gì (ask), đi từ đâu tới đâu (ways), xe số mấy (n). Chỉ đọc chữ, không tra dữ liệu.
// Cách làm: gạch bỏ dần những cụm chữ dùng để hỏi ("mấy bến", "xe gì", "bên nào"), phần còn lại là tên chỗ và chữ nối "từ", "tới".
import { fold } from './format.js';
import { AVOIDS, spokenNumbers, passAsked, twoBuses, ROUTE } from './sen-nhanh.js';

/** Chỗ người hỏi đang đứng ("ở đây", "chỗ mình"): phải hỏi định vị của máy. */
export const HERE = 'đây';

/* Chữ có dấu chỉ tính khi đúng dấu: "tối" không phải "tới", "đèn" không phải "đến". Chữ không dấu thì nhận hết. */
const RIGHT = Object.entries({ toi: 'tới', den: 'đến', di: 'đi', ve: 'về', ra: 'ra', qua: 'qua', vao: 'vào', len: 'lên', xuong: 'xuống', sang: 'sang', tu: 'từ', o: 'ở', gan: 'gần', may: 'mấy', tram: 'trạm', bat: 'bắt', don: 'đón', doi: 'đổi',
  cho: 'chỗ cho', nao: 'nào', dau: 'đâu đầu', sao: 'sao', sau: 'sau', duong: 'đường', chieu: 'chiều', ben: 'bên', phia: 'phía', huong: 'hướng', con: 'còn', chay: 'chạy', dung: 'đứng dừng', ghe: 'ghé', bo: 'bộ', cuoi: 'cuối', ga: 'ga', day: 'đây', lau: 'lâu', xa: 'xa', bao: 'bao', muon: 'muốn', tau: 'tàu', cach: 'cách', gio: 'giờ', het: 'hết', kia: 'kia', phut: 'phút', nay: 'này nay', the: 'thế', thi: 'thì', la: 'là', ngoi: 'ngồi', mat: 'mất', tai: 'tại', do: 'đó', ke: 'kế', canh: 'cạnh', truoc: 'trước', luc: 'lúc', dem: 'đêm', trua: 'trưa', khuya: 'khuya', ngay: 'ngay ngày', chua: 'chưa' })
  .reduce((all, [plain, marked]) => all.set(plain, marked.split(' ')), new Map());
const SAME = { vô: 'vao', tôi: 'minh', đờng: 'duong', đưòng: 'duong', đươg: 'duong', đuong: 'duong', thẳn: 'thang', hôg: 'khong', tui: 'minh', em: 'minh', tớ: 'minh', mk: 'minh', đợi: 'don', chờ: 'don', chuyển: 'doi', bus: 'xe', buýt: 'buyt', bít: 'buyt', tối: 'toiz', sáng: 'sangz', trạm: 'tram', lrt: 'tau', mrt: 'tau', metro: 'tau', ko: 'khong', k: 'khong', hông: 'khong', hong: 'khong', hem: 'khong', hok: 'khong', đng: 'dung', hện: 'hien', hin: 'hien', đan: 'dang', muố: 'muon', mún: 'muon', mun: 'muon', mốn: 'muon', kiu: 'kieu', kểu: 'kieu', kiể: 'kieu', trạ: 'tram', pía: 'phia', xuốn: 'xuong', xống: 'xuong', nhấ: 'nhat', hoong: 'khong', hongg: 'khong', j: 'gi', but: 'buyt', dc: 'duoc', xuốg: 'xuong', tuyến: 'xe', chuyến: 'chuyen' };
function tokensOf(typed) {
  const after = (i, n) => typed.slice(i + 1, i + 1 + n).map(fold).join(' ');
  return typed.map((w, i) => {
    const plain = fold(w);
    if ((w === 'nhiêu' && fold(typed[i - 1] ?? '') !== 'bao') || (plain === 'nhieu' && w !== 'nhiều' && !/^(?:bao|co|rat|qua)$/.test(fold(typed[i - 1] ?? ''))) || /^(?:bn|bnhieu|bnhiu|bnhiêu|nhiu)$/.test(w)) return 'may'; // "xe số bn", "nhiêu bến"
    if (plain === 'ben') { // "bến" là trạm xe, trừ "bến phà"; nói nhầm "mấy bên", "xuống bên nào" cũng là bến
      if (/^(pha|tau|cang)$/.test(fold(typed[i + 1] ?? '')) && w !== 'bên') return 'benz';
      if (w === 'ben' && (/^(?:ke tiep|gan nhat)/.test(after(i, 2)) || /^nao (?:gan|quanh)/.test(after(i, 2)) || (after(i, 1) === 'nao' && /^(?:co|nhung|cac)$/.test(fold(typed[i - 1] ?? ''))))) return 'tram'; // "ben nao gan Venetian"
      if (w === 'bến' || /^(may|nhieu)$/.test(fold(typed[i - 1] ?? '')) || (w === 'ben' && /^(xe|cuoi|dau)$/.test(fold(typed[i + 1] ?? '')))) return 'tram';
    }
    if (plain === 'xe' && /^bai (?:do|dau|giu|gui)$/.test(typed.slice(Math.max(0, i - 2), i).map(fold).join(' '))) return 'xez'; // "bãi đỗ xe Pak Kong" là tên chỗ
    if (/^(?:buyt|but|bus|bit)$/.test(plain) && !/^(?:xe|chuyen|tuyen)$/.test(fold(typed[i - 1] ?? ''))) return 'xe'; // "có buýt nào"
    if (w === 'tuyen' && /^(\d|xe$|so$|nao$|buyt$|n\d|mt\d|h\d|ap1$)/.test(typed[i + 1] ?? '')) return 'xe'; // "tuyen nguoi" là tuyển người
    if (w === 'tạm' && /^(?:nao|xe)$/.test(after(i, 1))) return 'tram';
    if (plain === 'phi' && after(i, 1) === 'nao' && /^(?:xe|buyt)$/.test(fold(typed[i - 1] ?? ''))) return 'phia';
    if (plain === 'khi' && fold(typed[i - 1] ?? '') === 'qua' && /^[mtc]\d{1,3}$/.test(typed[i + 1] ?? '')) return 'khoi'; // "qua khi M219"
    if (w === 'cửa' || (w === 'cua' && fold(typed[i + 1] ?? '') === 'khau')) return 'cuaz'; // "cửa khẩu" không phải "của"
    if (/^(?:kong|khog|kg)$/.test(w) && !/^h[oồ]ng$/.test(typed[i - 1] ?? '')) return 'khong'; // "có đáng đi kong"
    if (Object.hasOwn(SAME, w)) return SAME[w];
    if (plain !== w && RIGHT.has(plain) && !RIGHT.get(plain).includes(w)) return `${plain}z`;
    return plain;
  });
}

const re = (source) => new RegExp(`(?<![^ ])(?:${source})(?![^ ])`, 'g');
const NOW = '(?:gio nay|bay gio|luc nay|(?<!cho |tri |noi )hien tai|hien gio|ngay bay gio|toiz? nay|dem nay|khuya nay)';
const WHERE = '(?:(?:o |tai |ngay |cho |ra )*(?:dau|(?:cai )?(?:tram|cho|ga|ben|diem|khuc|doan|noi)(?: xe)?(?: buyt)? (?:nao|gi|may|so may)))';
const GET = '(?:bat|don|len|doi|cho|dung (?:cho|doi|don|bat)|dung)';
const XE = '(?:(?:xe|chuyen)(?: buyt| xe| so)*(?: #)?|#|tau(?: dien| nhe)*)';
/* [việc hỏi, cụm chữ]. Cụm dài, rõ nghĩa đứng trước; gặp cụm nào thì gạch cụm đó khỏi câu. */
const HOUR = '(?:may gio|gio nao|luc nao|khi nao|bao gio|luc may gio)';
const ASKS = [
  ['fare', re(`(?:gia|tien)(?: ve)?(?: (?:di|cua))?(?= tau)|ve(?= tau)|(?:gia |ve )*(?:het |mat |la |ton )*(?:(?<!so |tram |phut |xe )bao nhieu(?: tien)?|may (?:dong|tien|pataca|mop|xu))$`)],
  ['last', re(`(?:(?:chuyen|xe) (?:xe )?(?:cuoi|chot|tre nhat|dau tien|som nhat)|chuyen dau)(?: cung| ngay)?(?: (?:la |luc |thi )*${HOUR})?|(?:(?:toi|den|thi|la|luc|sangz?|som|nhat|tre) )*${HOUR} (?:thi |la |moi )*(?:het|nghi|ngung|dung|con|co|bat dau)(?: (?:xe|chay|co|chuyen|buyt))*|(?:chay|hoat dong) (?:toi|den|tu|luc) ${HOUR}(?: (?:toi|den) ${HOUR})?|(?:toi|den) ${HOUR} (?:thi )?(?:het|nghi|ngung)(?: (?:xe|chay))*|(?:la |luc )?may gio$`)],
  ['live', re(`(?:${XE} )?(?:con )?(?:may|bao nhieu) phut nua(?: thi)?(?: ${XE})?(?: (?:toi|den|co|ra))*(?: noi)?|(?:khi nao|bao gio|chung nao|luc nao|may gio) (?:thi )?${XE} (?:se )?(?:toi|den|co|ra|(?:qua|sang|ghe)$)|(?<=# )(?:(?:gio|bay gio|hien) )?dang (?:o|chay|toi|den)(?: (?:toi|den|o|ngang|qua))* (?:dau|cho nao|khuc nao|tram nao)(?: roi)?|${XE} (?:sap |gan )+(?:qua|ghe|sang|ra) (?:chua|day chua)|${XE} (?:sap |da |gan )*(?:toi|den) (?:chua|dau roi|dau)|chuyen (?:tiep theo|ke tiep|ke|sau|toi)(?: (?:la )?(?:may gio|khi nao|luc nao|chung nao))?|(?:xe )?(?:gio |thoi gian )?(?:xe )?(?:toi|den) tram (?:luc )?(?:may gio|khi nao)`)],
  ['next', re('(?:(?:la|thi) )?(?:(?:toi|den|qua|ghe|sang|dung) )+(?:o )?(?:tram|ga|cho|ben) (?:nao|gi)$(?<=(?:sau|truoc|qua khoi|khoi) .*)|(?:tram|ga) (?:ke tiep|tiep theo|ke|tiep)(?: (?:la )?(?:tram |ga )?(?:nao|gi|dau))?(?= sau| truoc| cua| #| tram|$)|(?:thi )?(?:la )?(?:toi |den )(?:tram|ga|cho) (?:nao|gi)(?: (?:ke tiep|tiep theo|ke))?$|(?:la |toi |den )*(?:tram|ga) (?:nao|gi) (?:ke tiep|tiep theo|ke)')],
  ['ends', re('(?:tram|ga) (?:cuoi|dau|chot)(?: cung| tien)?(?: (?:cua|la|o|nam))*(?: (?:tram |cho )?(?:dau|nao|gi))?|xuat phat (?:tu|o) (?:dau|cho nao)')],
  ['every', re(`(?:don |doi |cho |cu |thi |khoang )*(?:may|bao nhieu) phut (?:thi |la |moi )*(?:(?:co|toi|den|ra|chay) )*(?:(?:mot|1|\\d) )?(?:chuyen|xe)(?: xe| buyt)*|(?:don |doi |cho |cu |thi )*(?:bao lau|lau khong) (?:thi |la |moi )*(?:(?:co|toi|den|ra|chay) )*(?:(?:mot|1|\\d) )?(?:chuyen|xe)(?: xe| buyt| nua)*|tan suat(?: chay)?|gian cach(?: chuyen)?|(?:co )?(?:nhieu|it|day|thua) chuyen(?: khong)?|(?:mot|1) (?:gio|tieng|ngay) (?:co |chay )*(?:may|bao nhieu) chuyen|(?:doi|cho|don) (?:xe )?(?:co )?lau khong`)],
  ['walk', re('(?:thi )?(?:co )?(?:cuoc bo|di bo|lo i bo)(?: (?:thi|co|het|mat|ton|khoang|duoc|noi|bao xa|bao lau|may phut|bao nhieu (?:phut|met|km|cay)|may (?:met|km|cay)|xa|gan|lau|toi|khong))*(?= tu| toi| den| ra| qua| ve| sang|$| \\|)|di bo|(?:cach (?:nhau )?|co |thi )*(?:bao xa|(?:may|bao nhieu) (?:met|km|cay so|cay|cay so)|xa khong|gan khong|xa lam khong)')],
  ['off', re(`(?:thi |phai |can |nen |se )*xuong (?:xe )?(?:${WHERE}|(?:o )?(?:tram|ga|cho)? ?(?:nao|gi))(?: (?:la |cho |thi )*(?:gan|tien|sat) nhat)?|(?:tram|ga|cho) nao (?:de |thi )?xuong(?: xe)?`)],
  ['side', re(`(?:(?:${GET}|o|ra|qua|xe|di|phai|thi|de|nen) )*(?:(?:ben|phia|chieu|huong|le) (?:duong )?nao|ben (?:nay|day) (?:hay|hoac)(?: la)? (?:ben )?(?:kia|do)|ben kia (?:hay|hoac)(?: la)? (?:ben )?(?:nay|day)|ben (?:phai|trai) (?:hay|hoac)(?: la)? (?:ben )?(?:phai|trai))(?: (?:cua )?(?:con )?duong)?(?: (?:de |thi |moi )*(?:${GET})(?: (?:xe|#|buyt))*)?(?: (?:moi )?dung)?`)],
  ['count', re(`(?:(?:khoang|het|mat|la|phai|qua|cach|bao gom|co|tong cong|tat ca|di|ngoi|con|chay|gom) )*(?:may|bao nhieu|bn) (?:cai )?(?:tram|ga|chang|diem dung)(?: xe| buyt)*(?: nua)?(?: (?:thi|la|moi))*(?: (?:toi|den|xuong|ra)(?: noi)?(?=$| \\|))?`)],
  ['change', re(`(?:di |ngoi )?(?:mot|1) (?:chuyen|xe)(?: xe| buyt)* (?:la |thi )?(?:(?:duoc|toi|den|noi|luon|ngay) ?)+(?:khong)?|(?:(?:co|phai|can|co can|nen|thi) )*(?:doi|chuyen|sang) (?:xe|chuyen|tau)(?: (?:khac|gi|nao))?(?: (?:may lan|${WHERE}))?(?: khong)?|(?:khoi|khong can|khong phai) (?:doi|chuyen) xe|(?:co )?(?:(?:xe|chuyen)(?: nao)? )?(?:di|chay) thang(?: (?:toi noi|luon))?(?: (?:duoc )?khong)?`)],
  ['stops', re('(?<=# )(?:(?:chay|di|toi|den|ve|qua|ra) )+(?:nhung )?(?:dau|cho nao|khu nao)|(?:(?:co )?(?:di|chay|dung|ghe|qua|ngang|gom|co|toi|den|la) )*(?:nhung|cac) (?:tram|ga|cho|noi|dau|duong|diem|khu)(?: (?:nao|gi|dau))?|(?:lo trinh|lich trinh|tuyen duong|danh sach (?:tram|ga)|cac tram)(?: (?:cua|the nao|ra sao|la gi|nhu the nao|di sao))*|(?:di|chay|ghe|dung|qua) (?:qua |ngang )?(?:tram|ga|duong) nao')],
  ['back', re('(?:(?:con|the|vay|luc|di) )*(?:chieu|luot|huong|luc) (?:ve|nguoc lai|nguoc|lai|kia)(?: (?:thi )?(?:di )?(?:sao|the nao|dau|xe (?:gi|nao)|o dau))?|(?:con |the |vay |luot |luc )+(?:di |quay )?ve(?: lai)? (?:thi )?(?:sao|the nao)|(?<=^(?:\\| )*(?:(?:con|the|vay|luot|luc) )*)(?:di |quay )?ve(?: lai)?(?=(?: \\|)+$)|(?:luc |con |khi )+(?:di |quay )?ve (?:thi )?(?:sao|the nao|di sao|xe (?:gi|nao))')],
  ['other', re('(?:con|co) (?:xe|cach|tuyen|duong)(?: nao| gi)? (?:khac|nua)(?: khong)?|(?:xe|cach) (?:nao |gi )?khac(?: (?:thi sao|duoc khong|khong))?')],
  ['now', re(`${NOW}(?: thi)?(?: (?:con|co|het))*(?: ${XE})*(?: chay)?(?: (?:nua|khong|chua))*|(?:con|co) (?:${XE} )?chay(?: (?:nua|khong|chua|${NOW}))+|con (?:${XE})(?: (?:nao|chay|nua))*|(?:het|nghi|ngung|dung) (?:xe|chay|chuyen)(?: (?:chua|roi))+|# (?:con|het)(?: (?:chay|xe|khong|chua|nua))+|con khong$|con chay|(?:con|co) khong$|chay chua$`)],
  ['long', re('(?:(?:di|mat|het|ton|chay|ngoi|khoang|thi|la|xe|tau) )*(?:bao lau|(?:may|bao nhieu) (?:phut|tieng|thoi gian)|lau khong|lau lam khong)(?: (?:thi |moi )?(?:toi|den)(?: noi)?(?=$| \\|))?')],
  ['near', re('(?:tram|ga|cho|xe) (?:xe )?(?:buyt )?(?:nao )?(?:gan|sat) (?:minh |day |cho nay )?nhat|(?:gan|sat) (?:minh |day |cho nay )?nhat')],
  ['board', re(`${GET} (?:${XE} )?(?:nay )?(?:(?:thi|phai) )*${WHERE}|${WHERE} (?:de |ma |thi |co the )*${GET}(?: ${XE})?`)],
  ['which', re(`(?:may|bao nhieu) (?:tuyen )?xe(?: buyt)?$|co (?:may|bao nhieu|nhung) (?:tuyen |chuyen )?xe(?: buyt)?(?: (?:gi|nao))?|(?:(?:di|bang|ngoi|don|bat|len|co|nhung|cac|bang|thi|phai|nen|duoc) )*(?:xe buyt|xe|chuyen|tau dien|tau)(?: (?:buyt|xe|so|dien))* (?:nao|gi|so may|may|bao nhieu|so bao nhieu|so nao)|(?:di )?bang (?:gi|phuong tien (?:gi|nao)|cach nao)|(?:di )?so (?:may|bao nhieu)|(?:co |may )(?:xe )?(?:buyt )(?:nao )?`)],
  ['how', re('(?:(?:thi|phai|nen|muon|di|ra|toi|den|ve|qua) )*(?:(?:nhu )?the nao|kieu (?:gi|sao)|lam sao|cach nao|bang cach nao|cach gi|duong nao|di sao|sao(?=(?: (?:vay|a|nhi|sen|ha|duoc|day|gio|ta))*(?: \\||$)))(?: (?:duoc|di|toi|den))?(?: (?:cho )?(?:nhanh|re|tien|gan|le) nhat)?|(?:chi|huong dan|noi|bay)(?: (?:giup|gium|dum|cho|ho|minh))* (?:(?:cach|duong|loi)(?: di)?|di)|(?:cach|duong|loi) di|huong dan')],
  ['where', re(`${WHERE}`)],
  ['', re('(?:nhanh|re|tien|gan|le) nhat')],
];
const LEAD = /^(?:(?:sen|oi|da|a|e|alo|chao|chi(?! (?:duong|cach|loi|giup|dum|gium|minh))|anh|ban|bac|ad|moi nguoi|lam on|(?:cho|xin|muon) (?:(?:minh|chi|anh|ban|xin) )*hoi(?: (?:xiu|ti|chut|nho|thu|la|voi))*|(?:minh |cho )*hoi(?: (?:xiu|ti|chut|nho|thu|la))*|(?:co )?ai biet|(?:minh )?khong biet|vay|the|nay) )*/;
const SO = re('(?:thi |la )*(?:sao|the nao)(?: (?:vay|a|nhi|sen|ha))*$'); // "còn từ Taipa thì sao": hỏi lại đúng điều vừa hỏi
const ENDS = new Set('vay a nhi the sen ha ta nhe nha ne di voi giup gium dum ho minh khong duoc oi ba chi anh em ban roi da hen he luon do thi la co chua cho nay mop xe buyt so chuyen'.split(' '));
/* Chữ đứng đầu, đứng cuối một tên chỗ mà không thuộc về tên. Bản nguyên vẹn vẫn được thử trước. */
const EDGE = new Set('duoc tiep le xem coi kham gap minh dang dung muon can phai dinh tinh thi la co cai choi lam on nhe voi di toi den ra qua sang ve vao len xuong tu o tai de xe buyt don bat ngoi so cua khoi khoi roi xong truoc sau luon gio thang chay cong viec con neu the vay # tau dien ngay ma nhung va dung cho'.split(' '));
const TAIL = new Set('xong nhanh may gio biet quaz minh dang thi la co cho chay khong duoc nua vay a nhi the sen ha ta nhe nha ne di voi roi choi luon xe buyt o tai tu ve toi den ra qua muon can phai don bat ngoi dung lai nay # tau dien hen va ma de moi nhat ay do bang ngoi chua khong cua'.split(' '));
const SELF = /^(?:(?:o )?benz? nay(?: duong)?|(?:(?:o|tai|gan|ngay|tu|quanh|xung|canh|khu|cho|vi|tri|noi|duoi|truoc) )*(?:day|cho (?:minh|nay|hien tai|dang (?:dung|o))|vi tri (?:minh|nay|hien tai|cua minh)|nha minh|(?:cho )?minh(?: dang)? (?:dang |dung|o)|hien tai|minh)(?: (?:dang|dung|o|hien|tai|nay|day|bay|gio|minh))*)$/;

/* Chuyện khác có nhắc tới xe, tới trạm hay "đi … kiểu gì". */
const NOT = /\b(?:(?:co |bi )+phat|phat (?:tien|khong)|bi toi gi|xe truot|den do|luat(?! su)|bao so|treo bao|tieng (?:quang|trung|anh|hoa|bo|viet) (?:noi|la|goi|doc)|mo cua|dong cua|dung cham|gia ve xe|ve xe|tien xe|tra tien|quet the|the xe|macau ?pass|thoi tien|nap (?:tien|the)|mua ve|ban ve|phat bao nhieu|taxi|tac xi|grab|uber|didi|xe om|(?<!(?:bat|don|di|len|ngoi) )xe may|xe dap|xe hoi|xe tai|o to|oto|xe khach|xe cuu thuong|bang lai|lai xe|xe dien dung|quen (?:do|dt|dien thoai|vi|tui|balo|non|du)|de quen|bo quen|roi (?:do|vi)|(?:mat|rot) (?:do|vi|tui|bop|dt|dien thoai|giay to|balo|non|du)|(?:lan dau|chua (?:tung|bao gio))(?: \w+){0,2} di (?:xe|bus|buyt)|khieu nai|phan anh|tram y \w{1,3} te|(?:cam|mang|dem|goi|cay|bao) (?:thuoc|ruou)|thuoc la|(?:xe|bus|buyt) (?:free|mien phi|dua don)|shuttle|(?:xe|bus|buyt) (?:rieng )?cua (?:may |cac )?(?:song|casino|khach san|resort)|viec lam|tim viec|kiem viec|(?:thue|tim|can|con|co|kiem) (?:phong|nha|tro)|phong tro|nha tro|the xanh|visa|ho chieu|passport|gui (?:do|hang|tien)|doi tien|chuyen tien|chuyen (?:viec|chu)|luong|hop dong|giay to|dang tin|ung dung|app|nghi viec|mang bau|thoi tiet|troi)\b/;
/* Chỉ nhắc tới trạm xe, không hỏi trạm hay đường đi. */
const HOME = /^((?:.* )?(?:ve|toi|tu|den|ra) )((?:(?:lai )?(?:nha|phong|cho)(?: tro| lam)?|cong ty)(?: (?:minh|em|tui|toi|cua minh|cua em|cua tui))? (?:o|tai|ben|duoi|gan|khu) )(?!dau|day|cho nao|khu nao|xa hoi)/;
const VISIT = /\b(?:dang|nen) (?:di|toi|xem|choi|thu|ghe) (?:khong|ko)\b|\bco (?:gi|dep|vui|ngon|mat ve|mien phi|ban ve)\b/; // "nhà thờ đó có đáng đi không": hỏi về nơi đó, không phải nói mình đang ở đó
const PASSING = /^(?:(?:tim|kiem|co|cho|hoi|sen|oi|minh|em) )*(?:quan|tiem|nha hang|nha ve sinh|toilet|wc|atm|cay atm|sieu thi) (?!.*\b(?:xe|bus|buyt) (?:gi|nao|so|may)\b).*\b(?:gan|canh|o) (?:tram|ben)\b|\b(?:hut thuoc|xem xe buyt (?:o dau|cho nao)|(?:tram xe|ben xe|tram) .*(?:quan|cho|tiem|gi) .*(?:ngon|an|uong|ban)|gi an|tre (?:em|con|nho)|nguoi gia)\b/;
const MONEY = /\b(?:ve xe|ve tau|gia ve|gia tau|gia xe|gia bao|tien ve|tien tau|tien xe|may dong|bao nhieu tien|(?:them|mat|tinh|tru|ton|tra) (?:them )?tien)\b/;
const DAILY = /^(?:lam|hoc|cho|choi|ngu|an|ve sinh|kham benh|kham|benh vien|du lich|viet nam|que|vn|nuoc ngoai|trung quoc|chau hai|chu hai|zhuhai|hong kong|hongkong|hk|tham quyen|quang chau|sangz?|trua|chieu|toiz?|toi|khuya|dem|gio|nao|dau)$/;

/* Kể chuyện thay vì nói "từ … tới …": "nhà ở A, làm ở B", "mới xuống sân bay, muốn về C", "đi khám ở D". Đổi chữ đánh dấu thành "tu", "toi"; số chữ giữ nguyên. */
const IN = '(?:o|tai|ben|duoi)(?: (?:gan|khu|ngay))*';
const OWNER = '(?: (?:cua )?(?:minh|chi|anh|ban|bon minh))?';
const STAY = new RegExp(`(?<![^ ])(?:(?:minh|dang|hien|con|ma) )*(?:(?:nha|cho o|phong|phong tro|nha tro|cho tro)${OWNER} ${IN}|(?:o tro|tro|thue nha|thue phong|thue|song) (?:${IN}|gan|canh|sat))(?! xa hoi)(?![^ ])`);
const WORK = new RegExp(`(?<![^ ])(?:(?:di|dang|minh|ma|va|con|roi|cho|noi) )*(?:cong ty|cong viec|lam viec|lam (?:tap vu|phuc vu|bep|bao ve|don phong|phu bep|rua chen|giup viec|xay dung|cong nhan|massage|nail)|lam(?: ca (?:sangz?|trua|chieu|toiz?|dem|khuya|ngay|gay|xoay))?(?: \\d{1,2}(?:h|g| gio)?(?:\\d\\d)?)?)${OWNER} ${IN}(?![^ ])`);
const ARRIVED = /(?<![^ ])(?:minh )?(?:moi|vua)(?: (?:moi|vua))?(?: (?:xuong|toi|den|ra khoi|ra|dap|ha canh|bay toi|tan ca|tan lam))(?: (?:o|xe|tai|may bay|phi|tu))*(?= .* (?:ve|toi|den|ra|qua|sang|di) )/;
const ERRAND = /(?<![^ ])(?:(?:di|muon|can|phai) )+(?:lam (?:thez?|giay|ho so|visa|ho chieu)|gia han|doi|lay|nop|xin|kham|choi|an|uong|nhau|mua|xem|coi|tam|gap|hoc|tap|chup|thi|hop|nuong|leo|cau ca|boi|phong van|rut|gui|cho)(?: (?!(?:o|tai|tu|toi|den|ra|qua|ve|di|xe|sang|thi|#|\|)(?: |$))[^ ]+){0,4} (?:o|tai)(?! (?:dau|cho nao|day|khu nao|gan day))(?![^ ])/;
const ABOARD = /(?<![^ ])(?:(?:dang|minh|ngoi|di|o|con) )*tren (?:(?:chiec|con|xe|buyt) )*#(?![^ ])/;
function retell(said) {
  said = said.replace(/(?<![^ ])(?:con (?:minh |trai |gai )?|be (?:minh )?)?(?:di )?hoc (?=(?:o )?§?truong )/, (cut) => cut.trim().split(' ').map(() => '|').join(' ') + ' '); // "con em học trường Pui Ching"
  said = said.replace(/^((?:\| )*)duong (?=(?:di )?(?:toi|den|ra|ve|qua) (?!nao))/, '$1| '); // "đường đến nhà thờ đổ"
  const mark = (cut, word) => cut.split(' ').map((_, i, all) => (i === all.length - 1 ? word : '|')).join(' ');
  const stay = STAY.exec(said);
  const work = WORK.exec(said);
  if (work && (stay || /(?<![^ ])(?:o|tai|tu)(?![^ ])/.test(said.replace(work[0], ' ')))) {
    const home = /(?<![^ ])(?:tan (?:ca|lam)|het ca|xuong ca|ve nha|di ve|(?:xe|chuyen|gi|nao|may|sao) (?:de )?ve)(?![^ ])/.test(said);
    said = said.replace(WORK, (cut) => mark(cut, home ? 'tu' : 'toi'));
    if (stay) said = said.replace(STAY, (cut) => mark(cut, home ? 'toi' : 'tu'));
    return said;
  }
  // "đi chợ đỏ mua cá rồi về cotai": ghé một chỗ rồi đi tiếp.
  said = said.replace(/^((?:\| )*)((?:di |ra |qua |ghe |toi )+)((?:(?!(?:roi|xong|ve|xe|#) )[^ ]+ ){1,5}?)((?:mua|an|uong|choi|kham|lay|lam|xem|coi|cho|gap|don)(?: (?!(?:roi|xong|ve|xe|#)(?: |$))[^ ]+){0,3}) ((?:roi|xong)(?: (?:roi|xong|minh|muon|thi|quay|lai))*) (?=(?:ve|qua|di|toi|den|ra|sang) )/, (_, lead, go, place, what, then) => `${lead}${mark(go.trim(), 'tu')} ${place}${what.replace(/[^ ]+/g, '|')} ${then.replace(/[^ ]+/g, '|')} `);
  return said.replace(ARRIVED, (cut) => mark(cut, 'tu')).replace(ERRAND, (cut) => mark(cut, 'toi'));
}

/* Câu hỏi gọn về đúng một tuyến: thay "xe 26A" bằng #, bỏ lời rào đón, rồi so trọn câu. Khớp trọn câu nên không giành câu của phần khác. */
const LINE_NO = new RegExp(`(?<![^ ])(?:(?:chiec|con|cai|tuyen) )*(?:(?:xe buyt|xe bus|bus|buyt|xe|tuyen)(?: (?:so|tuyen|buyt|bus))* (${ROUTE})|so (${ROUTE})|(\\d{1,3}(?:ax|as|bs|xs|[a-z])|mt\\d|ap1))(?![^ ])`);
const WHEN = '(?:may gio|gio nao|luc nao|khi nao|bao gio|luc may gio)';
const EVENING = '(?:(?:buoi |trong )?toi(?: nay)?|chieu toi)';
const LATE = '(?:(?:ban |buoi |nua |trong )?dem(?: nay| khuya)?|(?:toi |gio |dem )?khuya(?: nay)?)';
const RUNS = '(?:(?:thi|co|con|van|se|chuyen|xe) )*(?:chay |hoat dong )?(?:(?:nua|chua|khong|hay) ?)*';
const FIRST_LAST = '(?:chuyen|xe)(?: xe)? (?:cuoi|dau|chot|som nhat|tre nhat)(?: (?:cung|tien|ngay|trong ngay|nhat))*';
const LINE_ASKS = [
  ['hours', `# (?:co )?${FIRST_LAST}(?: (?:(?:la|luc|thi|chay|vao) )*${WHEN})?|(?:${WHEN} )?(?:(?:thi|la|co) )*${FIRST_LAST}(?: cua)? #(?: (?:(?:la|luc|thi|chay|vao) )*${WHEN})?|# (?:(?:hoat dong|chay|bat dau|khoi hanh|het|ngung|nghi|den|toi|tu|luc|thi|xe|chuyen) )*${WHEN}(?: (?:thi|la|moi|het|nghi|ngung|chay|bat dau|hoat dong|xe|chuyen|khoi hanh))*|gio (?:chay|hoat dong)(?: cua)? #|# gio (?:chay|hoat dong)(?: (?:sao|the nao|ra sao))?`],
  ['evening', `# ${EVENING} ${RUNS}|# ${RUNS}${EVENING} ?(?:khong)?|${EVENING} (?:thi )?(?:co |con )?# ${RUNS}`],
  ['late', `# ${LATE} ${RUNS}|# ${RUNS}${LATE} ?(?:khong)?|${LATE} (?:thi )?(?:co |con )?# ${RUNS}`],
  ['ends', '# (?:(?:bat dau|khoi hanh|xuat phat)(?: chay| di)? (?:tu|o)|(?:chay|di) tu) (?:dau|cho nao|tram nao|ben nao)|# (?:co )?(?:tram|ben) (?:dau|cuoi)(?: (?:va|voi|den|toi))? (?:tram |ben )?(?:dau|cuoi)(?: (?:la|o|nam))*(?: (?:tram |cho )?(?:dau|gi|nao))?|# (?:(?:co|la|chay|di|xe|tuyen) )*vong(?: tron)?(?: (?:hay|hoac)(?: la)? (?:(?:di|chay) )?(?:thang|mot chieu|hai chieu))?(?: khong)?'],
  ['back', '# (?:co )?(?:(?:chay|di) )?(?:quay lai|nguoc lai|quay ve|quay dau|ve lai)(?: khong)?'],
  ['count', '# co nhieu (?:tram|ben)(?: (?:khong|vay))*'],
  ['bridgeName', '# (?:(?:co|chay|di|ngang|bang) )*qua cau (?:nao|gi|ten gi)(?: (?:vay|the))?'],
  ['bridge', '# (?:(?:co|chay|di|ngang|bang) )*qua (?:cau|bien)(?: (?:nao|khong|hay khong))*'],
  ['stops', '(?:(?:lo trinh|thong tin|tim|coi|xem|ve|cua) )*#|# (?:la )?(?:xe )?(?:di|chay) dau|# (?:(?:la|chay|di|xe) )*tu dau (?:den|toi|ve|qua|ra|sang) dau|# (?:(?:co|chay|di|ghe|dung|qua|ngang|gan|may|nhung|cac) )+(?:song(?: bai)?|casino|khach san|truong(?: hoc)?|khu|cho|benh vien|duong) (?:nao|gi)(?: khong)?'],
  ['fare', '(?:(?:di|ngoi|len) )?(?:(?:gia|tien|ve|phi|cua) )*# (?:(?:thi|gia|ve|tien|het|mat|ton|la|tra|phai|(?:mot|1) luot|(?:mot|1) chuyen) )*(?:(?:bao )?nhieu|may (?:dong|tien|mop|pataca))(?: (?:tien|dong|mop|pataca))?(?: (?:mot|1) (?:luot|chuyen|lan|nguoi))?'],
  ['changes', '# (?:(?:hom nay|dao nay|gio|co|bi|moi|vua|dang) )*(?:thay doi|doi|cam|chuyen) (?:duong|lo trinh|tram|tuyen|huong|gio|lich)(?: (?:gi|khong|chua|roi|ha))*'],
  ['now', '# (?:con chay (?:(?:nua|khong|hay) )*)?(?:(?:da|bi) )*(?:bo|huy|dep|khai tu)(?: (?:tuyen|chay|roi|chua|ha|khong|luon))*'],
  ['live', '(?:cho|doi|don) # (?:(?:hoai|mai|lau|nay gio)(?: (?:ma|van|qua|roi|khong|chua|thay|den|toi))*)|(?:(?:tai |lam )?sao )?# (?:(?:hom nay|sao|ma|van|hoai|mai) )*(?:(?:khong|chua|chang) (?:thay|den|toi)|lau (?:den|toi|qua|the)|(?:(?:den|toi) |bi )?tre|(?:den|toi) lau)(?: (?:thay|den|toi|qua|sang|gi|het|the|hoai))*'],
].map(([ask, source]) => [ask, new RegExp(`^(?:${source})$`)]);
const politely = (said, lead = '') => said.replace(new RegExp(`^(?:(?:sen|oi|da|a|e|u|ua|alo|chao|be|vay|the|chi|anh|em|minh|nghe noi|hinh nhu|co ai biet|khong biet|cho biet|(?:cho|xin|muon) (?:(?:minh|chi|anh|em|con|chau|tui|toi) )?(?:xin )?hoi(?: (?:xiu|ti|chut|nho|thu|la|voi|ve))*|hoi) )+${lead}`), '').replace(/(?: (?:vay|a|nhi|sen|ha|ta|the|nha|nhe|voi|em|oi|giup|cam on|ne|luon))+$/, '');
const EVERY_BUS = '(?:(?:cac|may|nhung) )?(?:xe buyt|xe bus|bus|buyt|xe)(?: (?:(?:o )?(?:macao|macau|day|ben nay)|cong cong))?';
const WIDE = [
  ['count', `(?:(?:o )?(?:macao|macau|day|ben nay) )?(?:thi )?co (?:(?:tat ca|tong cong) )?(?:bao nhieu|may) (?:tuyen|so) ${EVERY_BUS}(?: (?:tat ca|(?:o )?(?:macao|macau)))?|(?:macao|macau) (?:thi )?co (?:(?:tat ca|tong cong) )?(?:bao nhieu|may) xe (?:buyt|bus)|(?:xe buyt|xe bus|bus)(?: (?:o )?(?:macao|macau|day|ben nay))? (?:(?:thi|co|gom) )*(?:(?:nhung|bao nhieu|may|cac) )+(?:tuyen|so)(?: (?:nao|gi|xe))?`],
  ['bridges', '(?:(?:nhung|cac|co) )*(?:xe buyt|xe bus|xe|tuyen)(?: xe)? (?:nao|gi|so may)(?: (?:chay|di|co|duoc))* qua (?:cau|bien)(?: (?:taipa|khong|duoc))*'],
  ['hours', `(?:xe buyt|xe bus|bus)(?: (?:(?:o )?(?:macao|macau|day|ben nay)|cong cong))? (?:(?:thi|thuong|chay|hoat dong|het|nghi|ngung|co|bat dau|den|tu|toi|van|moi) )*${WHEN}(?: (?:thi|la|moi|het|nghi|ngung|chay|co|bat dau|hoat dong|xe|(?:den|toi) ${WHEN}))*|may gio(?: sang| toi| dem)? (?:(?:thi|la|moi|bat dau) )*(?:co|het) (?:chuyen )?(?:xe buyt|xe bus|bus|xe)(?: (?:dau tien|som nhat|chay|cuoi|cuoi cung))*|chuyen(?: xe)?(?: buyt| bus)? (?:cuoi|dau|som nhat|tre nhat)(?: (?:cung|tien|trong ngay))*(?: (?:la|luc|thi))* ${WHEN}|(?:(?:sau )?\\d{1,2}(?: gio| h|h)(?: ruoi)?(?: (?:dem|khuya|sang|toi))?|${LATE}|${EVENING}) (?:(?:thi|roi|ma) )*(?:con|co) (?:xe buyt|xe bus|bus)(?: (?:nao|chay|nua))*(?: (?:khong|chua))?|(?:bi )?(?:lo|tre|bo lo|het)(?: mat)? chuyen (?:xe )?(?:buyt |bus )?cuoi(?: cung)?(?: (?:roi|thi|gio|phai|lam|sao|the|nao|di|ve|bang|gi|xe|nha|minh))*|(?:(?:ban |nua )?dem(?: khuya)?|(?:dem |toi )?khuya)(?: (?:ve nha|di ve|di lam|ve|tan ca|muon|thi))* (?:di|bat|co|bang) xe (?:buyt )?(?:gi|nao)`],
].map(([ask, source]) => [ask, new RegExp(`^(?:${source})$`)]);
/** "ga Barra ở đâu" → 'barra'; không phải thì ''. */
export const stationAsked = (text) => /^(?:nha )?ga (?:(?:tau dien|tau|lrt) )?(?!nao|gan|may)(.+?) (?:(?:thi|nam|la) )*(?:o )?(?:dau|cho nao|khu nao)$/.exec(politely(fold(text).replace(/[^a-z0-9]+/g, ' ').trim()))?.[1].replace(/ o$/, '') ?? '';
/** Hỏi chung về cả mạng xe buýt: 'hours' (mấy giờ hết, còn xe khuya không) | 'count' (mấy tuyến) | 'bridges' (xe nào qua cầu); không phải thì ''. */
export function wideAsked(text) {
  const said = politely(fold(text.normalize('NFC').toLowerCase().replace(/(?<!\p{L})tới(?!\p{L})/gu, 'den')).replace(/[^a-z0-9]+/g, ' ').trim());
  return WIDE.find(([, shape]) => shape.test(said))?.[0] ?? '';
}
/** "xe 25 hay 26A đi Venetian nhanh hơn" → { list: ['25', '26a'], from: '', to: 'venetian' }. */
export function pairAsked(text) {
  const typed = spokenNumbers(text.normalize('NFC')).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const said = typed.map((w) => (w === 'tới' ? 'den' : fold(w))).join(' ');
  const two = new RegExp(`(?<![^ ])(?:(?:di|bat|len|bang|nen|thi) )*(?:xe buyt|xe|tuyen)(?: so)? (${ROUTE}) (?:hay la|hay|hoac|voi|va) (?:(?:xe|tuyen|so) )*(${ROUTE})(?![^ ])(?: (?:thi|cai nao|xe nao|con nao|cai|xe|nao|co|cung))*`).exec(said);
  if (!two || two[1] === two[2]) return null;
  const words = (s) => s.split(' ').filter(Boolean).length;
  const LEFT = /^(?:(?:sen|oi|cho|minh|em|hoi|vay|muon|thi) )*(?:(?:tu|o) (.+?) )?(?:(?:di|den|ra|qua|ve|toi|sang) )+(.+?)$/;
  const RIGHT_END = /(?: (?:thi|xe nao|cai nao|con nao|nhanh|gan|it tram|tien|som|tot|hon|nhat|duoc|khong|cung|vay|a|nhi|sen|ha|luon))+$/;
  const before = said.slice(0, two.index).trim();
  const after = said.slice(two.index + two[0].length).trim().replace(RIGHT_END, '');
  const [side, start] = before.split(' ').length > 1 ? [before, 0] : [after, words(said.slice(0, two.index + two[0].length))];
  const m = LEFT.exec(side);
  if (!m) return null;
  const slice = (part, at) => typed.slice(start + words(side.slice(0, at)), start + words(side.slice(0, at)) + words(part)).join(' ');
  const to = slice(m[2], side.length - m[2].length);
  return { list: [two[1], two[2]], from: m[1] ? slice(m[1], side.indexOf(m[1])) : '', to };
}
/** "xe 26A chuyến cuối mấy giờ" → { n: '26a', ask: 'hours', sure }. sure: có chữ "xe", "tuyến" đi trước số. Không phải câu hỏi gọn về một tuyến thì null. */
export function lineAsked(text) {
  const said = fold(spokenNumbers(text).normalize('NFC').toLowerCase().replace(/(?<!\p{L})tới(?!\p{L})/gu, 'den')).replace(/[^a-z0-9]+/g, ' ').trim();
  const m = LINE_NO.exec(said);
  if (!m) return null;
  const rest = politely(`${said.slice(0, m.index)}#${said.slice(m.index + m[0].length)}`, '(?=.*#)');
  const ask = LINE_ASKS.find(([, shape]) => shape.test(rest) || shape.test(`${rest} `))?.[0];
  return ask ? { n: m[1] ?? m[2] ?? m[3], ask, sure: Boolean(m[1]) } : null;
}
/** Nhắc lại một trạm trong danh sách vừa kể ("bến đấy", "trạm thứ hai") → { at: thứ mấy, code: câu đó với mã trạm điền vào, walk: hỏi đường đi bộ ra trạm }. */
export function stopAgain(text) {
  const typed = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const plain = typed.map((w) => (/^bên$/.test(w) ? 'benz' : fold(w))).join(' ');
  const found = /(?<![^ ])(?:cai )?(?:tram|ben)(?: xe)?(?: buyt| bus)? (?:(do|ay|day|nay|dau tien|thu nhat|so mot|so 1)|(thu (?:hai|2)|so (?:hai|2))|(thu (?:ba|3)|so (?:ba|3)))(?![^ ])/.exec(plain);
  // "đi bộ ra trạm bao xa": trạm vừa chỉ
  if (!found) return /^(?:(?:sen|oi|vay|the|con|tu day|tu do) )*(?:di bo |di )?(?:ra|toi|den) (?:tram|ben)(?: xe)?(?: buyt| bus)?(?: (?:thi|mat|het|khoang|co|di))* (?:bao xa|xa khong|gan khong|bao lau|may phut|bao nhieu (?:met|phut)|may met|kieu gi|sao|the nao|duong nao|huong nao)$/.test(plain) ? { at: 0, code: () => text, walk: true } : null;
  const from = plain.slice(0, found.index).split(' ').filter(Boolean).length;
  const rest = `${plain.slice(0, found.index)}| ${plain.slice(found.index + found[0].length)}`.replace(/ +/g, ' ').trim();
  const walk = /^(?:(?:sen|oi|vay|the|minh|em|muon|gio|thi|a) )*(?:(?:di|ra|toi|den|qua|bo|tim|duong|cach|kiem|chi) )*\|(?: (?:thi|o|phai|minh|em|di|ra|toi|den|qua|bo|theo))* ?(?:(?:kieu|cach|duong|loi|huong|phia) (?:gi|nao|sao)|(?:lam )?sao|the nao|nhu the nao|dau|cho nao|bao xa|xa khong|gan khong|bao lau|may phut|)(?: (?:vay|a|nhi|sen|ha|ta|the|duoc))*$/.test(rest) && rest !== '|';
  const name = /^(?:(?:vay|the) )*\| (?:thi |no )?(?:(?:co )?ten(?: la)? gi|la (?:(?:tram|ben) )?(?:nao|gi|so may|so bao nhieu|bao nhieu)|(?:ma )?so (?:may|gi|bao nhieu)|ma (?:so )?(?:gi|may))(?: (?:vay|a|nhi|sen|ha|ta|the))*$/.test(rest); // "bến đấy tên gì", "bến đó số mấy"
  return { at: found[1] ? 0 : found[2] ? 1 : 2, code: (id) => (name ? `trạm ${id} có xe gì` : null) ?? typed.toSpliced(from, found[0].split(' ').length, 'trạm', id).join(' '), walk };
}
/** "tàu điện có những ga nào", "có mấy tuyến", "chạy từ đâu tới đâu": hỏi chung về các ga. */
export const railAsked = (text) => {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  return /\b(?:tau dien|tau nhe|lrt|mrt|metro)\b/.test(said) && /^(?:(?:sen|oi|cho|minh|em|hoi|macao|macau|o|cac|nhung|cai) )*(?:(?:ga|tram) (?:dau|cuoi|cuoi cung)(?: cua)? )?(?:tau dien|tau nhe|lrt|mrt|metro)(?: (?:macao|macau|o macao|o macau|nay|co|gom|bao gom|chay|di|toi|den|ghe|dung|qua|tu|la|thi|tat ca|duoc))* (?:(?:may|bao nhieu|nhung|cac) (?:ga|tram|tuyen|duong)(?: (?:nao|gi))?|(?:nhung |cac )?(?:dau|cho nao|ga nao|tuyen nao|khu nao)(?: (?:toi|den) dau)?|o dau)(?: (?:vay|a|nhi|sen|ha|ta|the))*$/.test(said);
};
/** "ngày lễ xe buýt có chạy không" → 'le' | 'cn'; hỏi một số xe thì để phần khác. */
export function dayOffAsked(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  const day = '(ngay le|dip le|le tet|le|tet|mung (?:1|mot)(?: tet)?|ngay nghi|chu nhat|cuoi tuan)';
  const bus = '(?:cac |may )?(?:xe buyt|xe bus|bus|buyt)(?: macao| macau| o macao)?';
  const run = '(?:thi )?(?:(?:co|con|van) )*(?:chay|hoat dong|nghi)(?: (?:binh thuong|khong|ko|hong|vay|a|nhi|sen|ha|het))*';
  const there = `(?:thi )?(?:(?:co|con) )+${bus}(?: chay| hoat dong)?(?: (?:khong|ko|hong|vay|a|nhi|sen|ha))*`; // "mùng 1 Tết có xe buýt không"
  const m = new RegExp(`^(?:(?:sen|oi|cho|minh|em|hoi|vay|the) )*(?:(?:o )?${day} (?:thi )?${bus} ${run}|${bus} ${day} ${run}|${bus} ${run} ${day}|${day} ${there})$`).exec(said);
  const found = m && (m[1] ?? m[2] ?? m[3] ?? m[4]);
  return found ? (/chu nhat|cuoi tuan/.test(found) ? 'cn' : 'le') : '';
}
/** Đi nhầm, đi lạc: 'huong' (nhầm chiều), 'tram' (xuống nhầm, đi quá trạm), 'xe' (lên nhầm xe), 'lac'; không phải thì ''. */
export function wrongWay(text) {
  const typed = text.normalize('NFC').toLowerCase();
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (/\b(phat|tien|the|mat|quen|tra|gia|con|be|hanh ly)\b/.test(said.replace(/\b(?:lam )?the nao\b|\b(?:qua|lo) mat tram\b|\btram mat roi\b|\bquen xuong\b/g, ''))) return '';
  if (/\b(hom qua|hom truoc|hoi (?:nay|truoc|do)|lan truoc|bua truoc|(?:het|mat) .*(?:tieng|phut)|nua tieng)\b/.test(said)) return ''; // kể lại chuyện đã qua
  const wrong = '(?:nham|lon|lon qua|sai|lo)';
  if (new RegExp(`\\b(?:di|len|bat|don|ngoi|dung) ${wrong} (?:huong|chieu|ben|phia)\\b|\\bnguoc (?:huong|chieu) roi\\b`).test(said)) return 'huong';
  if (new RegExp(`\\b(?:di|xuong|ngoi) ${wrong} (?:tram|ben)\\b|\\blo (?:qua |xuong |di )?(?:mat )?(?:nham )?(?:tram|ben)\\b|\\b(?:qua|quen xuong) (?:mat |lo )?tram(?: roi| mat roi| roi sao)?$|\\b(?:qua|quen xuong) (?:mat |lo )?tram (?:roi|mat roi)\\b|\\b(?:xuong|di) som qua\\b.*\\btram\\b`).test(said)) return 'tram';
  if (new RegExp(`\\b(?:di|len|bat|don|ngoi) ${wrong} (?:xe|chuyen|tuyen|so xe)\\b`).test(said)) return 'xe';
  return /(?<!\p{L})(?:lạc|lac)(?!\p{L})/u.test(typed) && /\b(?:bi|di|dang) lac\b|\blac duong\b|\blac roi\b/.test(said) ? 'lac' : '';
}

function clockOf(said) {
  const spoken = [/(?<![^ ])(?:luc |sau |truoc |khoang |tam |toi |hon )*(\d{1,2})(?: gio(?! nay)|h|g| h)(?: ?(\d{2}|ruoi))?(?: (sangz?|trua|chieu|toiz?|khuya|dem))?(?![^ ])/, /(?<![^ ])(?:luc |sau |qua |gan |toi )*(?:nua dem|khuya|dem khuya|giua dem)(?: khuya)?(?![^ ])/, /(?<![^ ])(?:sangz? som|som)(?![^ ])/];
  const hour = spoken[0].exec(said);
  if (hour && Number(hour[1]) < 25) {
    let h = Number(hour[1]) % 24;
    if (/^(toiz?|chieu)$/.test(hour[3]) && h < 12) h += 12;
    if (!hour[3] && h >= 6 && h < 12 && /(?<![^ ])(?:toiz?|dem|khuya) (?:nay|mai)(?![^ ])/.test(said)) h += 12; // "tối nay 11h30"
    if (/^(dem|khuya)$/.test(hour[3])) h = h === 12 ? 0 : h >= 6 && h < 12 ? h + 12 : h;
    return { time: `${String(h).padStart(2, '0')}:${hour[2] === 'ruoi' ? '30' : hour[2] ?? '00'}`, cut: hour[0] };
  }
  const night = !/khuya nay/.test(said) && spoken[1].exec(said);
  if (night) return { time: '00:30', cut: night[0] };
  if (/(?<![^ ])(?:xe|chuyen|buyt|#) (?:dem|khuya)(?![^ ])/.test(said)) return { time: '00:30', cut: /(?:dem|khuya)(?![^ ])/.exec(said)[0] };
  if (/(?<![^ ])(?:suot|ca|thau|xuyen) dem(?![^ ])/.test(said)) return { time: '02:00', cut: /(?:suot|ca|thau|xuyen) dem/.exec(said)[0] };
  const dawn = /sangz som(?! nhat)/.test(said) && spoken[2].exec(said);
  return dawn ? { time: '05:30', cut: dawn[0] } : null;
}

/* "sáng mai", "thứ bảy", "chủ nhật", "ngày lễ" → { day: 'mai' | 'mot' | '1'…'7' | 'le', cut }. "trạm thứ hai" là đếm trạm. */
const DAYS = { hai: 1, 2: 1, ba: 2, 3: 2, tu: 3, 4: 3, nam: 4, 5: 4, sau: 5, 6: 5, bay: 6, 7: 6 };
function dayOf(said) {
  const m = /(?<![^ ])(?<!(?:tram|ga|ben|xe|chuyen|chang|cai|nguoi|la) )(?:(?:vao|ngay|dip) )*(?:thuz? (hai|ba|tu|nam|sau|bay|[2-7])(?: (?:nay|toi|tuan nay|tuan sau))?|(chu nhat|cuoi tuan)(?: (?:nay|nao))?|((?:ngay )?(?:le|tet)|mung (?:1|mot)(?: tet)?)|(?:(?:sangz?(?: som)?|trua|chieu|toiz?|dem|khuya|ngay) )*(mai|mot)(?! (?:chuyen|xe|chang|tram|lan|minh|nguoi|gio|tieng)))(?![^ ])/.exec(said);
  if (!m) return null;
  return { cut: m[0], day: m[1] ? String(DAYS[m[1]]) : m[2] ? '7' : m[3] ? 'le' : m[4] };
}

/* ----- gõ sai một chữ cái trong chữ dùng để hỏi ----- */
const HINT = /^(?:xe|buyt|bus|tram|ben|tau|lrt|tuyen|chuyen|ga)$/;
const ABROAD = /\b(?:hong ?kong|hk|chu hai|chau hai|zhuhai|tham quyen|trung quoc|viet nam)\b/; // ngoài Macao: không đoán chữ để ra một trạm nào đó
const NEAR_TRAM = /^(?:.* )?(?:tra|tam|trm|ram|trma|tran|trsm) (?:nao|xe|gi|gan)\b/; // "tạm nào gần đây"
let vocabulary = null;
const words = () => (vocabulary ??= [...new Set([...ASKS.map(([, x]) => x.source), 'tu toi den qua sang duong quanh gan day dang dung hien tai cho minh trinh khoi truoc sau'].join(' ').match(/[a-z]{3,}/g))]);
const slip = (a, b) => { // khác nhau đúng một lần gõ: thiếu, thừa, sai một chữ, hay đảo hai chữ
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
};
/* Lời rào đón ở đầu, ở cuối: "em mới qua macao, cho em hỏi …", "… ạ em đang lo quá", "… em cảm ơn nhiều". */
const FRONT = /^(?:(?:da|e|alo|chao|sen|oi|a|moi nguoi|ca nha) )*(?:(?:em|minh|toi|tui|con|chau|chi|anh) )?(?:(?:moi|vua) )+(?:qua|sang|toi|den) (?:macao|macau|ma cao|day)(?= (?:cho|xin|em hoi|minh hoi) )|^(?:(?:da|sen|oi|a) )*(?:tu van|giup|chi giup|noi giup|tra giup|xem giup) (?:(?:giup|gium|dum|cho) )?(?:em|minh|toi|tui|con|chau)(?= )/;
const BACK = / (?:(?:a|da|vay|nha|voi|nhe) )*(?:(?:em|minh|toi|tui|con|chau) )?(?:(?:(?:dang )?(?:lo|gap|roi|so|voi|met|buon) (?:qua|lam)|cam on|cam own|thanks|thank)(?: .*)?|giup (?:em|minh|toi|con) voi)$/;
export function unwrap(text) {
  const words = [...text.normalize('NFC').matchAll(/[\p{L}\p{N}]+/gu)];
  const plain = words.map((m) => fold(m[0])).join(' ');
  const front = FRONT.exec(plain)?.[0].trim().split(' ').length ?? 0;
  const back = BACK.exec(plain)?.[0].trim().split(' ').length ?? 0;
  if ((!front && !back) || words.length - front - back < 2) return text;
  return text.normalize('NFC').slice(words[front].index, words[words.length - back - 1].index + words[words.length - back - 1][0].length);
}
/** "đi lấy thẻ xanh xe gì": nói việc chứ không nói chỗ. Các việc này đều ở tòa nhà Xuất nhập cảnh (js/data/gov-tasks.js). */
export function errandPlace(text) {
  text = text.normalize('NFC').replace(/(?<!\p{L})((?:xe|bus|buýt)(?: buýt| số)* (?:nào|gì|mấy) )(?:có |chạy |đi |qua |ghé |ngang |dừng |tới )*cả (.+?) (?:lẫn|và|với) /iu, '$1đi từ $2 tới '); // "xe nào đi qua cả Lisboa lẫn Venetian"
  const plain = fold(text).replace(/[^a-z0-9]+/g, ' ');
  const paper = /(?<!\p{L})(?:đi |di )?(?:làm|lam|nộp|nop|lấy|lay) (?:giấy tờ|giay to|giấy|hồ sơ|ho so) (?:ở|o|tại|tai|bên|ben) /iu; // "đi làm giấy tờ ở Pac On xe nào"
  if (paper.test(text) && /\b(?:xe|bus|buyt)(?: buyt| bus| so)* (?:gi|nao|may|so may)\b/.test(plain)) return text.normalize('NFC').replace(paper, 'đi ');
  if (!/\b(?:xe|bus|buyt)(?: buyt| bus| so)* (?:gi|nao|may|so may)\b/.test(plain) || /\b(?:o|tai|toi|den|ra|qua|ve|sang) (?!dau|do|day)\w+/.test(plain.replace(/^.*?\btu .*?(?= di )/, ''))) return text;
  return text.normalize('NFC').replace(/(?:(?:đi|di) )?(?:lấy|lay|làm|lam|đổi|doi|gia hạn|gia han|nhận|nhan|làm lại|lam lai) (?:thẻ xanh|the xanh|blue ?card|vân tay|van tay|thẻ lao động|the lao dong)/iu, 'đi Cục Di trú');
}
/** "làm sao biết đứng đúng bên", "trạm nào cũng có mã hả": hỏi cách nhìn trạm, không hỏi một chỗ nào. */
export const signAsked = (text) => {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  return /^(?:(?:sen|oi|cho|em|minh|hoi|vay|ma|the|thi) )*(?:(?:lam )?sao|cach nao|lam the nao)(?: (?:de|ma|minh|em|toi))* (?:biet|nhan ra|phan biet)(?: (?:la|minh|em|duoc|xe|dang|tram|no|thi))* (?:(?:dung|don|chay|di|ngoi)(?: xe)?(?: (?:dung|o))* )?(?:(?:dung )?(?:ben|huong|chieu|phia|tram)(?: (?:duong|nao|xe))*|ben nao duong)(?: (?:vay|a|nhi|sen|ha|chua|khong|dung|chay|ve))*$/.test(said)
    || /^(?:(?:sen|oi|cho|em|minh|hoi|vay) )*(?:(?:tram|ben)(?: xe)?(?: buyt| bus)? nao cung co (?:ma|so)|(?:ma|so)(?: so)?(?: cua)? (?:tram|ben)(?: xe)?(?: buyt| bus)?(?: (?:la|thi|ghi|nam|co|xem|coi|tim))* (?:o dau|la gi|gi|cho nao|the nao|sao))(?: (?:vay|a|nhi|sen|ha))*$/.test(said);
};
/** "trạm này tên tiếng Trung là gì", "trạm M1 ghi chữ gì tiếng Hoa" → tên chỗ, hay HERE; không phải thì null. */
const FILL = new Set('tram ben xe buyt bus ten ghi viet chu bang la gi sao the nao nhu doc goi thi cho minh em hoi sen oi o co nay day do gan tren lam vay a nhi ha'.split(' '));
export function stopNameAsked(text) {
  const typed = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const said = typed.map(fold).join(' ');
  const lang = /(?<![^ ])(?:tieng|chu) (?:trung(?: quoc)?|hoa|quang(?: dong)?|tau|han)(?![^ ])/.exec(said);
  if (!lang || !/(?<![^ ])(?:tram|ben)(?! (?:y te|xa|dung|xang|sac|cuu))(?![^ ])/.test(said) || !/(?<![^ ])(?:ten|ghi|viet|doc|la gi)(?![^ ])/.test(said) || /(?<![^ ])(?:noi|bao|dich|hoi duong|nguoi)(?![^ ])/.test(said)) return null;
  const at = said.slice(0, lang.index).split(' ').filter(Boolean).length;
  return typed.toSpliced(at, lang[0].split(' ').length).filter((w) => !FILL.has(fold(w))).join(' ') || HERE;
}
/** "có app nào coi xe buýt tới chưa", "làm sao biết xe tới trạm chưa". */
export const liveAsked = (text) => { const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim(); return /\b(?:app|ung dung|phan mem|trang web|web) (?:nao|gi) .*\b(?:xe|bus|buyt)\b.*\b(?:toi|den|dau|may phut|sap)\b|\b(?:app|ung dung|phan mem) (?:de )?(?:xem|coi|theo doi|tra) (?:gio |lich )?(?:xe )?(?:buyt|bus|xe)(?: (?:toi|den|chay))? (?:ten )?(?:la )?(?:gi|nao)\b|\b(?:xem|coi) (?:gio )?(?:xe|bus|buyt)(?: buyt| bus)? (?:sap )?(?:toi|den) (?:o dau|cho nao|bang gi)\b|\b(?:lam sao|cach nao|sao) .*\b(?:biet|xem|coi) (?:duoc )?(?:xe|bus)(?: buyt| bus)?(?: \d+[a-z]{0,2})? (?:sap |da )?(?:toi|den)(?: tram| noi)? (?:chua|dau|luc nao|khi nao|may phut)/.test(said); };
/** Câu có thể là hỏi xe, hỏi đường: có chữ chỉ xe hay chữ chỉ hướng đi. Lọc nhanh trước khi tải dữ liệu xe. */
const DASH = /\p{L}\s+(?:-|–|→|->|=>)\s+\p{L}/u; // "Cam Lùng - Venetian"
export const dashed = (text) => DASH.test(text);
export const mayRide = (text) => /(?<![\p{L}\p{N}])(?:xe|buyt|bus|tram|ben|tau|lrt|ga|tuyen|chuyen|tu|toi|den|qua|ra|sang|ve|di|gan|quanh|o|cach|duong|\d+[a-z]{0,2})(?![\p{L}\p{N}])/u.test(fold(text));
/** Các cách đọc lại một câu có nhắc tới xe mà có chữ lạ, mỗi cách sửa một chữ. `keep` như rideAsked. */
export function guessAgain(text, keep = []) {
  const parts = text.normalize('NFC').split(/([\p{L}\p{N}]+)/u); // chữ nằm ở vị trí lẻ
  const plain = parts.filter((_, i) => i % 2).map(fold);
  const whole = plain.join(' ');
  const others = plain.map((w, i) => (keep.some(([a, b]) => i >= a && i < b) ? '§' : w)).join(' ');
  if (ABROAD.test(whole) || PASSING.test(whole) || NOT.test(others) || plain.length > 18 || !(plain.some((w) => HINT.test(w) || (w.length > 3 && slip(w, 'xuong'))) || NEAR_TRAM.test(whole) || /\btu .+ (?:toi|den|qua|ra|ve|sang) /.test(whole))) return [];
  const known = new Set([...words(), ...ENDS, ...TAIL, ...EDGE].filter((w) => w !== 'xong' && w !== 'cay')); // "xống trạm nào"
  return plain.flatMap((w, i) => (w.length < 3 || /\d/.test(w) || known.has(w) || keep.some(([a, b]) => i >= a && i < b) ? [] : words().filter((x) => slip(w, x) && (x !== 'tau' || /^(?:dien|nhe)$/.test(plain[i + 1] ?? ''))).sort((a, b) => b.length - a.length).slice(0, 4).map((x) => parts.with(i * 2 + 1, x).join(''))));
}

const GO = /^(toi|den|ra|qua|sang|di|ve|vao|len|xuong)$/;
const AT = /^(o|tai|gan|canh|quanh|ngay|sat|ke)$/;
/* Tên chỗ nằm giữa hai vị trí: bỏ chữ thừa hai đầu; "ở đây" thành HERE. */
function nameAt(tokens, typed, from, to) {
  while (to > from && tokens[to - 1] === '|') to--; // "chỗ mình | |": chỗ đang đứng
  while (from < to && (tokens[from] === '|' || EDGE.has(tokens[from])) && !SELF.test(tokens.slice(from, to).join(' '))) from++;
  while (to > from && (tokens[to - 1] === '|' || TAIL.has(tokens[to - 1])) && !SELF.test(tokens.slice(from, to).join(' '))) to--;
  if (from >= to) return '';
  const part = tokens.slice(from, to);
  if (SELF.test(part.join(' '))) return HERE;
  return part.includes('|') ? '' : typed.slice(from, to).join(' ');
}
/* Mọi cách tách "từ … tới …", cách hợp lý nhất đứng trước; chỗ nào có thật thì phần tra dữ liệu sẽ chọn. */
function waysOf(tokens, typed) {
  const n = tokens.length;
  const name = (a, b) => nameAt(tokens, typed, a, b);
  const goes = tokens.map((x, i) => (GO.test(x) ? i : -1)).filter((i) => i >= 0);
  const order = (list) => [...list].sort((a, b) => /^(toi|den)$/.test(tokens[b]) - /^(toi|den)$/.test(tokens[a]) || a - b);
  const ways = [];
  const put = (from, to) => { if ((from || to) && !ways.some((w) => w.from === from && w.to === to)) ways.push({ from, to }); };
  const start = tokens.findIndex((x) => x === 'tu');
  const stop = (i) => { const bar = tokens.indexOf('|', i); return bar < 0 ? n : bar; };
  const lastAfter = (i) => { let end = i; while (end < n && (tokens[end] === '|' || EDGE.has(tokens[end]))) end++; return stop(end); };
  if (start >= 0) {
    for (const g of order(goes.filter((i) => i > start + 1))) { const from = name(start + 1, g); const to = name(g + 1, lastAfter(g + 1)); if (from && to) put(from, to); }
    const from = name(start + 1, stop(start + 1));
    const before = goes.filter((i) => i < start).map((g) => name(g + 1, start)).find(Boolean);
    if (before) put(from, before);
    const bare = name(0, start);
    if (!before && bare && bare !== HERE) put(from, bare);
    const after = name(stop(start + 1), n);
    if (after && after !== from) put(from, after);
    if (!ways.length) put(from, '');
    return { ways, at: [] };
  }
  const at = tokens.findIndex((x) => AT.test(x));
  if (at >= 0) {
    for (const g of order(goes.filter((i) => i > at + 1))) { const from = name(at + 1, g); const to = name(g + 1, lastAfter(g + 1)); if (from && to) put(from, to); }
    if (!ways.length) for (const g of goes.filter((i) => i < at)) { const to = name(g + 1, at); const from = name(at + 1, stop(at + 1)); if (to && from) put(from, to); }
    if (ways.length) return { ways, at: [] };
    const near = name(at, stop(at + 1)) === HERE ? HERE : name(at + 1, stop(at + 1)) || name(at + 1, n);
    if (near) return { ways: [], at: [near] };
  }
  for (const g of order(goes)) { const to = name(g + 1, lastAfter(g + 1)); const from = name(0, g); if (to) put(from, to); }
  if (ways.length) return { ways, at: [] };
  const alone = []; // còn lại một tên đứng một mình
  for (let i = 0; i < n;) { if (tokens[i] === '|') { i++; continue; } const end = stop(i); const one = name(i, end); if (one) alone.push(one); i = end; }
  return { ways: [], at: [...new Set(alone)], alone: true };
}

/**
 * Câu hỏi về xe, về đường đi → { ask: ['off', 'count'], n: '25', ways: [{ from, to }], at: ['venetian'], time, rail, strong }; không phải thì null.
 * link: câu nối rõ ràng ("còn từ Taipa thì sao", "mình ở Cam Lùng").
 * from, to, at là chữ người ta nói; rỗng là không nói; HERE là chỗ đang đứng. `follow`: vừa chỉ đường xong, câu cụt cũng nhận. `keep`: các đoạn [từ, tới] là tên một chỗ có thật, không được hiểu là chữ hỏi ("Hắc Sao Bản").
 */
export function rideAsked(text, { follow = false, keep = [] } = {}) {
  let typed = spokenNumbers(text.normalize('NFC')).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!typed.length || typed.length > 32) return null;
  // "về nhà ở Toi San", "tới phòng trọ của em ở Hắc Sao Bản": chỗ cần tới là khu đứng sau.
  const home = HOME.exec(typed.map(fold).join(' '));
  if (home) { const at = home[1] ? home[1].trim().split(' ').length : 0; const cut = home[2].trim().split(' ').length; typed = typed.toSpliced(at, cut); keep = keep.map(([a, b]) => (a >= at + cut ? [a - cut, b - cut] : [a, b])).filter(([a, b]) => b <= typed.length && a < b); }
  const own = (i) => keep.some(([from, to]) => i >= from && i < to);
  const bare = typed.map((w, i) => (own(i) ? '§' : w === 'mấy' ? 'so' : fold(w))).join(' '); // "xe mấy" không phải "xe máy"
  if (NOT.test(bare) || PASSING.test(bare) || AVOIDS.test(bare) || (follow && VISIT.test(bare))) return null;
  if (!follow && ((passAsked(text) && !/(?<![^ ])tu .*(?<![^ ])(?:toi|den|qua|ve|ra|sang) /.test(bare)) || twoBuses(text))) return null;
  if ((MONEY.test(bare) || typed.some((w, i) => w === 'giá' && !own(i))) && !(/\b(?:tau dien|tau nhe|lrt|mrt)\b/.test(bare) && /\b(?:tu|toi|den|ra|qua)\b/.test(bare))) return null; // tiền xe buýt đã có câu trả lời riêng; vé tàu điện thì tính được theo ga
  let tokens = tokensOf(typed);
  tokens = tokens.map((x, i) => (own(i) ? `§${x}` : x));
  let said = tokens.join(' ');
  const wipe = (cut, by = '|') => cut.split(' ').map(() => by).join(' ');
  const lead = LEAD.exec(said)[0];
  if (lead && !SELF.test(said)) said = said.slice(lead.length) ? `${wipe(lead.trim(), '|')}${lead.trim() ? ' ' : ''}${said.slice(lead.length)}` : said;
  // Số tuyến: "xe 25", "tuyến số 3", hay "26a" đứng một mình.
  let n = '';
  const numbers = [new RegExp(`(?<![^ ])(?:(?!so )|(?<!(?:phong|nha|cong|cua|toa|block|tang|lau|can|duong|ngo|hem|ban|mau|size|lop|thoai|khu) ))((?:(?:xe|buyt|so|chuyen|tram(?= \\d+[a-z]{0,2}(?: (?:gan|nao|o)(?![^ ])|$))) )+)(${ROUTE})(?! (?:phut|gio(?! nay)|nguoi|tieng|chuyen|lan|cho|banh))(?![^ ])`), /(?<![^ ])()(\d{1,3}(?:ax|as|bs|xs|[abcsx])|mt\d|n\d[ab]?|ap1|h[123])(?![^ ])/];
  for (const one of numbers) { const m = !n && one.exec(said); if (m) { n = m[2]; const at = m.index + m[1].length; said = `${said.slice(0, m.index)}${wipe(m[0], 'xe').replace(/xe$/, '#')}${said.slice(m.index + m[0].length)}`; if (at < 0) break; } }
  const aboard = Boolean(n) && ABOARD.test(said); // "đang trên xe 25 tới Venetian": đi từ chỗ đang đứng
  if (aboard) said = said.replace(ABOARD, (cut) => cut.split(' ').map((_, i, all) => (i === all.length - 1 ? '#' : '|')).join(' '));
  const clock = clockOf(said);
  said = retell(said);
  const missed = !follow && /(?<![^ ])(?:bi )?lo (?:mat )?(?:chuyen|xe|#)(?: xe| buyt)*(?: (?:cuoi|chot))?(?: cung)?(?: roi)?(?![^ ])|(?<![^ ])het xe(?: roi)?(?= .*(?:ve|toi|den|ra|qua|sang) )/.exec(said); // "lỡ chuyến cuối rồi, giờ về Cam Lùng kiểu gì"
  if (missed && / phai di bo ve(?: (?:luon|roi|hic|huhu|a|nha|ne|do|day))*$/.test(said)) return null; // "em lỡ chuyến xe cuối phải đi bộ về": kể chuyện, không hỏi đường
  if (missed) said = said.replace(missed[0], wipe(missed[0]));
  const rail = /(?<![^ ])tau(?: dien| nhe)?(?![^ ])|(?<![^ ])ga (?:nao|gan)(?![^ ])/.test(said);
  const day = dayOf(said);
  if (clock) said = said.replace(clock.cut, wipe(clock.cut));
  if (day) said = said.replace(day.cut, wipe(day.cut));
  const except = !follow && Boolean(n) && /(?<![^ ])(?:ngoai|tru|khac|khong di|khong bat)(?: (?:xe|cai|chiec|ra|di))* #/.test(said); // "ngoài xe 25 còn xe nào"
  const busy = Boolean(n) || rail || /(?<![^ ])di bo(?![^ ])/.test(said) || /(?<![^ ])(?:xe buyt|xe|tram(?! (?:y te|xa|dung|xang|sac|bien|cuu|kiem|thu))|buyt|ga nao)(?![^ ])/.test(said.replace(/xe (?:may|dap|hoi|dien)/g, ''));
  const ask = [];
  const said0 = said;
  // "còn tàu điện thì sao", "đổi qua đi Wynn thì sao": đổi cách đi, đổi nơi tới
  if (follow) said = said.replace(/^((?:\| )*)(?:con|the|vay) (?=(?:xe buyt|xe|tau dien|tau|di bo)(?: thi)? (?:sao|the nao))/, '$1| ').replace(/^((?:\| )*)(?:doi|chuyen) (?:qua|sang) (?=(?:di|toi|den|ra|ve) )/, '$1| | ');
  const back = /(?<![^ ])truoc(?: tram| ga)?(?![^ ])/.test(said);
  if (follow || /^(?:\| )*(?:con|the|vay|neu) /.test(said)) said = said.replace(SO, (cut) => wipe(cut));
  for (const [id, pattern] of ASKS) said = said.replace(pattern, (cut) => { if (id && !ask.includes(id)) ask.push(id); return wipe(cut); });
  if (ask.includes('fare') && !rail) return null;
  if (n && !ask.includes('next') && /(?<![^ ])(?:truoc|sau|khoi) (?:\| |tram |ga )*§?[mtc]\d{1,3}(?![^ ])/.test(said)) ask.unshift('next'); // "trước trạm T353 xe MT5 ghé đâu"
  if ((clock || day) && !ask.length) ask.push('now');
  if (except) { said = said.replace(/(?<![^ ])(?:ngoai|tru|khac|khong di|khong bat)(?: (?:xe|cai|chiec|ra|di))* #/, (cut) => wipe(cut)); ask.length = 0; ask.push('other'); }
  if (/(?<![^ ])(?:con|co) (?:xe|chuyen|#)(?![^ ])/.test(said) || (clock && /(?<![^ ])con(?![^ ])/.test(said))) { if (!ask.includes('now')) ask.push('now'); said = said.replace(/(?<![^ ])(?:con|co)(?: (?:xe|chuyen|#|buyt))*(?![^ ])/g, (cut) => wipe(cut)); }
  tokens = said.split(' ').map((x) => (x === '#' || x === 'buyt' ? '|' : x));
  // "trạm", "ga", "xe" đứng trước tên chỗ không thuộc về tên, trừ "trạm y tế".
  tokens = tokens.map((x, i) => ((x === 'tram' && !/^(y|xa|dung|cuu|bien)$/.test(tokens[i + 1] ?? '')) || (x === 'ga' && rail) || x === 'xe' || x === 'chuyen' ? '|' : x));
  const hasStop = /(?<![^ ])(?:tram|ga)(?![^ ])/.test(tokensOf(typed).join(' '));
  for (let i = tokens.length - 1; i >= 0 && (tokens[i] === '|' || ENDS.has(tokens[i])) && !SELF.test(tokens.slice(Math.max(0, i - 1), i + 1).join(' ')); i--) tokens[i] = '|';
  const found = waysOf(tokens, typed);
  // "venetian đi xe số mấy": đứng một mình trước "đi xe" là nơi muốn tới.
  const riding = /(?<![^ ])(?:di|bat|don|len|bang|ngoi) (?:xe buyt|xe #|#|tau)(?: \S+)? (?:toi|den|ra|ve|qua|sang) |(?<![^ ])xe buyt (?:(?:co|di|chay|xuong|nao) )+(?:toi|den|ra|qua|ve|sang) /.test(said0); // "đi xe buýt tới Tháp Macao"
  const wish = !follow && !ask.length && !found.at.length && /^(?:\| )*(?:(?:(?:gio|bay gio|dang|minh|van) )*(?:muon|can|phai|dinh|tinh)(?: (?:minh|di))*|(?:lam on )?(?:chi|dua|dan|huong dan)(?: (?:giup|gium|cho|dum))* minh(?: di)?|di) (?:di|ra|toi|den|ve|qua|sang) /.test(said0) && found.ways.length > 0 && !/(?<![^ ])(?:tu|o)(?![^ ])/.test(said0);
  if (wish) ask.push('how');
  if (!follow && !ask.length && /^(?:\| )*(?:xe|#)(?: buyt)? (?:di|toi|den|ra|ve|qua|sang) /.test(said0) && found.ways.length && !n) ask.push('which'); // "xe đi Sai Van"
  const goal = found.alone && found.at.length === 1 && found.at[0] !== HERE && /(?<![^ ])(?:(?:di|bat|don) (?:xe|chuyen)(?: buyt| so)* (?:gi|nao|may|bn|bao nhieu)|di (?:(?:toi|den|ra|qua) )?(?:sao|the nao|nhu the nao|kieu gi|cach nao|bang gi|lam sao))(?![^ ])/.test(tokensOf(typed).join(' ')) && !follow;
  // "cam lùng hắc sao bản xe gì": hai tên đứng cạnh nhau, không có chữ nối. "Chợ Đỏ Fai Chi Kei có xe gì" thì chỉ là một chỗ.
  const pair = !follow && found.alone && (DASH.test(text) || ask.some((x) => ['which', 'how', 'side', 'board', 'off', 'count', 'change', 'long', 'walk'].includes(x))) && !/(?<![^ ])co (?:nhung |may )?(?:xe|tuyen)/.test(said0) && !/(?<![^ ])(?:tram|ga)(?![^ ])/.test(said0) && beside(tokens, typed, keep, DASH.test(text) ? wordsOf(text.normalize('NFC').split(/\s+(?:-|–|→|->|=>)\s+/u)[0]) : 0);
  const nearest = !follow && !found.ways.length && /(?<![^ ])(?:di bo |di )?(?:bao xa|may phut|bao lau|bao nhieu (?:met|phut)|may met) (?:(?:nua|thi|la|moi) )*(?:co|toi|den|ra) (?:tram|ben)(?: (?:xe|buyt|nao|gan nhat))*$/.test(said0); // "đi bộ bao xa thì có trạm xe"
  const across = !follow && !found.ways.length && /(?<![^ ])benz? kia(?: duong)? (?:thi |co |la )*(?:tram|ben|xe)|(?:tram|ben|xe) (?:nao |gi )?(?:o )?benz? kia(?: duong)?(?![^ ])/.test(said0); // "bên kia đường có trạm không"
  if (across || nearest) { if (nearest) ask.length = 0; if (!ask.includes('near')) ask.unshift('near'); found.at = [HERE]; }
  const ways = pair ? [pair] : goal ? [{ from: '', to: found.at[0] }] : wish ? found.ways.map((w) => ({ from: '', to: w.to })) : aboard ? found.ways.map((w) => ({ from: w.from || HERE, to: w.to })) : found.ways;
  const at = pair || goal ? [] : found.at;
  if (!follow && ways.length && !ways[0].from && /(?<![^ ])benz? (?:nay|day) (?:hay|hoac)(?![^ ])/.test(said0)) ways[0] = { from: HERE, to: ways[0].to }; // "về Taipa thì đứng bên này hay bên kia"
  if (!follow && ways.length && !ways[0].from && /^(?:\| )*(?:(?:o|tai|dung|dang) )*(?:tram|ben|cho) nay (?!la)/.test(said0)) ways[0] = { from: HERE, to: ways[0].to }; // "trạm này xe nào đi sân bay"
  if (missed && ways.length) { ways[0] = { from: ways[0].from || HERE, to: ways[0].to }; if (!ask.includes('now')) ask.unshift('now'); }
  if (except) { ask.length = 0; ask.push('other'); }
  return settle({ day: day?.day ?? '', ...(except && { skip: n }), ask, n: except ? '' : n, ways, at, riding, time: clock?.time ?? '', rail, busy, hasStop, follow, back, wish, link: /^(?:con|the|vay|neu|minh|o|dang|tu|gan|dung) |thi (?:sao|the nao)$/.test(tokensOf(typed).join(' ')) });
}

/* Phần còn lại của câu là đúng hai tên chỗ liền nhau, ít nhất một tên đã biết chắc (keep). `dash`: có gạch nối thì phải tách đúng ở đó, kẻo "Hắc Sa – Trúc Loan" thành hai chỗ. */
const wordsOf = (part) => part.split(/[^\p{L}\p{N}]+/u).filter(Boolean).length;
function beside(tokens, typed, keep, dash) {
  const alive = tokens.map((x, i) => (x === '|' ? -1 : i)).filter((i) => i >= 0);
  if (!alive.length || alive.at(-1) - alive[0] !== alive.length - 1) return null;
  const [from, to] = [alive[0], alive.at(-1) + 1];
  for (const [a, b] of keep) {
    const [x, y] = a === from && b < to ? [[a, b], [b, to]] : b === to && a > from ? [[from, a], [a, b]] : [];
    if (x && (!dash || x[1] === dash) && [x, y].every(([p, q]) => keep.some(([c, d]) => c === p && d === q) || q - p <= 2)) return { from: typed.slice(...x).join(' '), to: typed.slice(...y).join(' ') };
  }
  return null;
}
/* Từ những điều đọc được, quyết định có phải hỏi xe không và hỏi gì trước. */
function settle({ day, skip, ask, n, ways, at, riding, time, rail, busy, hasStop, follow, back, wish, link }) {
  if (n && ask.includes('every') && !ways.length) { ask = ['every']; at = []; } // "đứng đợi lâu quá xe 26 mấy phút có một chuyến"
  if (n && day && !ways.length && !at.length && (!ask.length || /^(?:last|hours|every|near|which)$/.test(ask[0]))) ask = ['now']; // "xe 25 chủ nhật chạy mấy giờ"
  // "bắt xe đi Venetian ở đâu" là hỏi chỗ đón; "trạm Nam Vang ở đâu" là hỏi trạm.
  const where = ask.includes('where');
  ask = ask.filter((x) => x !== 'where');
  if (where && ways.length && !ask.length) ask = ['board'];
  if (ask.includes('next')) { // "qua khỏi Venetian là tới trạm nào"
    if (!at.length && ways.length && !ways[0].from) at = [ways[0].to];
    if (at.length || n) return { ask: ['next'], n, ways: [], at, time, rail, prev: back, strong: true };
  }
  // Giờ của cả một tuyến ("xe 25 mấy giờ hết") đã có phần khác trả lời; ở đây chỉ lo chuyến cuối giữa hai nơi. Vé thì phải đủ hai ga.
  if (ask.includes('last')) { if (!follow && !(ways[0]?.from && ways[0].to)) return null; ask = ['last']; time = ''; }
  if (ask.includes('fare')) { if (!(ways[0]?.from && ways[0].to)) return null; ask = ['fare']; }
  const vague = riding && !ask.length && ways.length && !(ways[0].from && ways[0].to); // chỉ nói "đi xe buýt tới X": X phải là nơi có thật mới tính là hỏi đường
  const out = (first) => ({ ask: [...new Set([first, ...ask].filter(Boolean))], n, ways, at, time, rail, strong: busy && !vague, link, ...(day && { day }), ...(skip && { skip }), ...(wish && { wish }) });
  if (ways.length) {
    const [{ from, to }] = ways;
    if (DAILY.test(fold(to)) || DAILY.test(fold(from))) return null;
    if (!from && /^cau(?: (?:macao|macau|taipa|moi|cu|sai van|huu nghi))?$/.test(fold(to))) return null; // "xe nào chạy qua cầu Macau": dữ liệu trạm không nói xe đi cầu nào
    if (ask.includes('near') && !busy) return null;
    if (ask[0] === 'near' && !ways[0].from && !n && !rail) { ask = ['board', ...ask.filter((x) => x !== 'near')]; ways = ways.map((w) => ({ from: w.from || HERE, to: w.to })); } // "trạm nào gần nhất đi được sang Cotai"
    if (!ask.length && !(from && to) && !follow && !(rail && to) && !vague) return null; // "tàu điện có tới Cotai không"
    if (!busy && !follow && !(from && to) && !ask.some((x) => ['how', 'which', 'side', 'board', 'off', 'count'].includes(x))) return null;
    return out();
  }
  if (follow && !ask.length && (at.length || n) && !(where && !busy)) return out(); // "chợ đỏ ở đâu" không phải nói mình đang ở Chợ Đỏ
  if (follow && ask.length && !at.length && !(ask.length === 1 && ask[0] === 'how')) return out();
  if (follow && rail && !at.length) return out(); // "còn tàu điện thì sao"
  if (n && !at.length && !ways.length && (ask.includes('near') || ask.includes('board'))) { at = [HERE]; ask = ['near']; } // "muốn bắt xe 26A thì ra trạm nào"
  if (n && !at.length && ask.length) return out();
  if (at.length || ask.includes('near') || (ask.includes('board') && busy)) {
    if (!busy) return null;
    if (!hasStop && !ask.length && !where) return null;
    if (!at.length && ask.includes('near')) at = [HERE]; // "trạm gần nhất" là gần chỗ đang đứng
    return out('near');
  }
  return null;
}
