// Lộ trình "Tuần đầu của bạn": việc nên làm khi mới sang Macao. Chữ nằm ở js/i18n (td.<mã>.t, td.<mã>.d).
// Mỗi ý lấy từ dữ liệu đã có nguồn trong ứng dụng (gov-places.js, gov-tasks.js, law*.js, hoi-dap.js) và dẫn về đúng trang đó; không thêm lệ phí, thời hạn hay giấy tờ nào ngoài các trang ấy.
// Việc mà dữ liệu chưa đủ chắc (mở tài khoản ngân hàng) chỉ viết chung và bảo hỏi trước. Đổi nội dung một bài luật hay một cơ quan thì đọc lại dòng tương ứng ở đây.

/** [mã, tuần (1: tuần đầu, 2: tuần 2–4), các lối đi tiếp: [địa chỉ, khóa chữ của nút]]. Không đổi mã: tiến độ của người dùng lưu theo mã. */
const DATA = [
  ['the-xanh', 1, [['#/co-quan/xuat-nhap-canh', 'td.go.immigration'], ['#/phap-luat/visa-giay-phep-nhap-canh', 'td.go.law']]],
  ['hop-dong', 1, [['#/phap-luat/cho-o-giay-to', 'td.go.law']]],
  ['ngan-hang', 1, [['#/phap-luat/tra-luong-tru-luong', 'td.go.law'], ['#/ban-do', 'live.map']]],
  ['xe-buyt', 1, [['#/xe-buyt', 'live.bus'], ['#/ban-do', 'live.map']]],
  ['cau-noi', 1, [['#/cau-noi', 'live.phrases']]],
  ['so-khan', 1, [['#/co-quan', 'live.gov']]],
  ['han-giay-to', 1, [['#/giay-to', 'live.expiry']]],
  ['the-vang', 2, [['#/co-quan/benh-vien-nhan-ba-tuoc', 'td.go.hospital'], ['#/co-quan?viec=the-vang', 'td.go.goldCard']]],
  ['quyen-luong', 2, [['#/phap-luat/luong-toi-thieu', 'td.go.minWage'], ['#/phap-luat/tang-ca', 'td.go.overtime'], ['#/lich-ca', 'live.shifts']]],
  ['dung-viec', 2, [['#/phap-luat/the-xanh-chi-lam-dung-viec', 'td.go.law']]],
  ['lua-dao', 2, [['#/phap-luat/canh-giac-lua-dao', 'td.go.law'], ['#/phap-luat/mua-the-xanh-gia', 'td.go.fakeCard']]],
  ['gui-tien', 2, [['#/ty-gia', 'live.rates'], ['#/so-gui-tien', 'live.remit'], ['#/phap-luat/doi-tien-casino', 'td.go.law']]],
  ['lao-dong', 2, [['#/co-quan/lao-dong', 'td.go.labour']]],
  ['ba-con', 2, [['#/kham-pha?tab=cong-dong', 'nav.explore'], ['#/ban-do', 'hm.title']]],
];
export const WEEK_TASKS = DATA.map(([id, week, links]) => ({ id, week, links }));
export const WEEKS = [1, 2];
