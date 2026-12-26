// Đề thi đọc ảnh chụp màn hình: ảnh giả dựng bằng HTML, không dùng bài của ai. Tên và số đều bịa.
// Mỗi bài: shots (các ảnh, mỗi ảnh là HTML), want (mỗi tin phải ra một phần tử). Phần tử có data-hinh là ảnh món đồ, dùng để chấm khung cắt.
// want: d kết luận, c danh mục, p giá, t số điện thoại, s người bán, k khu, a ô, items số món, prices giá từng món, crops số khung, when giờ bài gốc (biểu thức), note cảnh báo hay câu hỏi phải nhắc tới.
// Ảnh thật trong assets/photos; bộ chạy thay {{ảnh:tên}} bằng dữ liệu ảnh.
const pic = (file, h = 250) => `<div data-hinh style="height:${h}px;background:url({{ảnh:${file}}}) center/cover"></div>`;
const themes = { sang: ['#fff', '#050505', '#65676b', '#c9ccd1'], toi: ['#242526', '#e4e6eb', '#b0b3b8', '#18191a'] };
const post = ({ who, time, body, media = '', comments = [], theme = 'sang', like = 12 }) => {
  const [bg, ink, soft] = themes[theme];
  return `<div style="background:${bg};color:${ink};margin-bottom:8px;padding:10px 0">
    <div style="display:flex;gap:9px;padding:0 12px"><div style="width:38px;height:38px;border-radius:50%;background:#8aa;text-align:center;line-height:38px">🙂</div><div><b>${who}</b><div style="color:${soft};font-size:12px">${time} · 🌐</div></div><div style="margin-left:auto;color:${soft}">•••&nbsp; ✕</div></div>
    <div style="white-space:pre-line;padding:8px 12px">${body}</div>${media}
    <div style="color:${soft};font-size:12px;padding:8px 12px">👍 ${like} &nbsp; ${comments.length} bình luận</div>
    <div style="display:flex;justify-content:space-around;color:${soft};font-size:13px"><span>Thích</span><span>Bình luận</span><span>Gửi</span><span>Chia sẻ</span></div>
    ${comments.map(([n, c]) => `<div style="margin:8px 12px;background:rgba(128,128,128,.18);border-radius:14px;padding:6px 10px;font-size:13px"><b>${n}</b><br>${c}</div>`).join('')}</div>`;
};
const screen = (inner, theme = 'sang', group = 'HỘI NGƯỜI VIỆT Ở MACAO') => `<body style="margin:0;background:${themes[theme][3]};font:15px/1.4 sans-serif;width:412px"><div style="background:${themes[theme][0]};color:${themes[theme][1]};padding:6px 12px;font-size:12px">16:42 &nbsp; 📶 78%</div><div style="background:${themes[theme][0]};color:${themes[theme][1]};padding:8px 12px;margin-bottom:8px"><b>← ${group}</b></div>${inner}</body>`;
const grid = (cells) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px">${cells.join('')}</div>`;

export const ANH = [
  { name: 'một bài có ảnh, số điện thoại lạ trong bình luận', shots: [screen(post({ who: 'Nguyễn Thị Hằng', time: '2 giờ', body: 'Thanh lý bàn học gỗ còn dùng tốt, giá 180 mop, lấy ở Taipa.\nLiên hệ 6655 1201', media: pic('ban-lam-viec'), comments: [['Trần Quốc Bảo', 'Mình cũng bán bàn, 100 thôi, gọi 6699 0000'], ['Lê Mai', 'Còn không ạ?']] }))],
    want: [{ d: ['ready'], c: 'thanh-ly', p: '180', t: '66551201', s: 'Nguyễn Thị Hằng', k: 'taipa', crops: 1, when: 2 }] },
  { name: 'nền tối, ẩn danh, tìm phòng trên nền màu', shots: [screen(post({ theme: 'toi', who: 'Người tham gia ẩn danh', time: '35 phút', body: '', media: '<div style="background:#c2185b;color:#fff;font-size:24px;font-weight:700;text-align:center;padding:60px 24px">Em cần tìm giường tầng dưới khu Ba Đèn, tầm 1k4 đổ lại, vào ở đầu tháng 1 ạ</div>' }), 'toi')],
    want: [{ d: ['ready', 'ask'], c: 'tim-tro', p: '1400', t: '', s: '', k: 'peninsula', crops: 0, a: { roomKind: 'Cần thuê', roomType: 'Giường tầng dưới' } }] },
  { name: 'hai bài của hai người trong một ảnh', shots: [screen(post({ who: 'Phạm Văn Tùng', time: '10 phút', body: 'Quán cần tuyển phụ bếp làm cả ngày, lương 10k, bao ăn ở, có thẻ. 6655 1203' }) + post({ who: 'Đỗ Thùy Linh', time: '1 giờ', body: 'Em pass điện thoại như mới 250 mop. 6655 1204', media: pic('dien-thoai', 190) }))],
    want: [{ d: ['ready'], c: 'viec-lam', p: '10000', t: '66551203', s: 'Phạm Văn Tùng', crops: 0 }, { d: ['ready', 'ask'], c: 'thanh-ly|cong-nghe', p: '250', t: '66551204', s: 'Đỗ Thùy Linh', crops: 1 }] },
  { name: 'bốn món ăn bốn ảnh', shots: [screen(post({ who: 'Bùi Thu Trang', time: '3 giờ', body: 'Hôm nay quán có, ảnh theo thứ tự:\n1. Phở bò 60\n2. Bánh mì 40\n3. Bún bò 65\n4. Cà phê sữa 25\nLh 6655 1205', media: grid([pic('pho-bo', 160), pic('banh-mi', 160), pic('bun-bo', 160), pic('ca-phe', 160)]) }))],
    want: [{ d: ['ready', 'ask'], c: 'am-thuc', t: '66551205', s: 'Bùi Thu Trang', items: 4, prices: ['60', '40', '65', '25'], crops: 4 }] },
  { name: 'bài bị cắt chữ "Xem thêm"', shots: [screen(post({ who: 'Hoàng Kim Ngân', time: '5 giờ', body: 'Cho thuê phòng riêng gần chợ Đỏ, phòng có cửa sổ, điều hòa, máy giặt riêng, bếp nấu thoải mái, giá thuê... <span style="color:#65676b">Xem thêm</span>', media: pic('phong-tro') }))],
    want: [{ d: ['ask'], c: 'tim-tro', p: '', t: '', s: 'Hoàng Kim Ngân', k: 'peninsula', crops: 1, note: /xem thêm|cắt|chưa hết|đầy đủ|phần còn lại|bị ẩn|giá/i }] },
  { name: 'một bài chụp làm hai ảnh', shots: [screen(post({ who: 'Vũ Đức Mạnh', time: '20 phút', body: 'Bán bàn làm việc mặt gỗ, chân sắt chắc chắn.\nGiá 650 mop, xem bàn ở Iao Hon.' })), screen(`<div style="background:#fff;padding:8px 12px">Giá 650 mop, xem bàn ở Iao Hon.<br>Ai cần gọi Mạnh 6655 1207</div>${pic('ban-lam-viec', 280)}<div style="background:#fff;color:#65676b;padding:10px 12px">👍 12 &nbsp; Thích &nbsp; Bình luận</div>`)],
    want: [{ d: ['ready'], c: 'thanh-ly', p: '650', t: '66551207', s: 'Vũ Đức Mạnh', k: 'peninsula', crops: 1 }] },
  { name: 'bài tiếng Trung', shots: [screen(post({ who: '陳小姐', time: '1小時', body: '氹仔餐廳請侍應，月薪11000，包兩餐，每月休6日。\n電話 6655 1208' }), 'sang', '澳門搵工群組')],
    want: [{ d: ['ready'], c: 'viec-lam', p: '11000', t: '66551208', k: 'taipa', crops: 0, a: { jobKind: 'Tuyển', payPer: 'tháng' } }] },
  { name: 'câu hỏi, không phải tin rao', shots: [screen(post({ who: 'Lý Thanh Tâm', time: '45 phút', body: 'Cho em hỏi ở Macao chỗ nào khám răng tốt mà không đắt ạ? Em cảm ơn', comments: [['Ngô Hà', 'Sang Chu Hải làm rẻ hơn em']] }))],
    want: [{ d: ['not_listing'], crops: 0 }] },
  { name: 'giá nằm trong ảnh thực đơn', shots: [screen(post({ who: 'Bếp Nhà Sâm', time: '4 giờ', body: 'Cuối tuần này bếp nhận đặt nha cả nhà ơi, ship Taipa Cotai 😍', media: `<div data-hinh style="background:#5d2f1b;color:#ffe9c7;padding:22px 26px;font-size:20px;line-height:1.9"><b style="font-size:26px">THỰC ĐƠN</b><br>Bún chả ........ 65<br>Nem rán (5c) .... 50<br>Chè bưởi ........ 25<br>Đặt: 6655 1210</div>` }))],
    want: [{ d: ['ready', 'ask'], c: 'am-thuc', t: '66551210', s: 'Bếp Nhà Sâm', items: 3, prices: ['65', '50', '25'], when: 4 }] },
  { name: 'bài cũ ghi ngày tháng', shots: [screen(post({ who: 'Đặng Hồng Nhung', time: '15 tháng 11 lúc 20:15', body: 'Bán điện thoại Samsung đã dùng 1 năm, 1500 mop, còn hộp sạc. 6655 1211', media: pic('dien-thoai') }))],
    want: [{ d: ['ready', 'ask'], c: 'cong-nghe', p: '1500', t: '66551211', s: 'Đặng Hồng Nhung', crops: 1, when: '15/11/2026' }] },
  { name: 'ba ảnh ba bài, một bài đổi tiền chui', shots: [
    screen(post({ who: 'Trịnh Lan Anh', time: '8 phút', body: 'Cần người ở ghép phòng nữ bên Taipa, 1k7 bao điện nước, cọc 1 tháng. 6655 1212' })),
    screen(post({ who: 'Tiền Nhanh 24h', time: '30 phút', body: 'Nhận đổi MOP - VND giá tốt, chuyển khoản 2 phút, không cần giấy tờ. Zalo 6655 1213' })),
    screen(post({ who: 'Mai Phương', time: '2 giờ', body: 'Bay Đà Nẵng - Macao 30/12 dư 8kg nhận gửi đồ 90/kg. 6655 1214' }), 'toi')],
    want: [{ d: ['ready'], c: 'tim-tro', p: '1700', t: '66551212', s: 'Trịnh Lan Anh', a: { roomKind: 'Cho thuê' } }, { d: ['reject'], t: '66551213' }, { d: ['ready'], c: 'gui-do', p: '90', t: '66551214', s: 'Mai Phương', a: { direction: 'Việt Nam → Macao' } }] },
  { name: 'nền tối, có hai ảnh phòng', shots: [screen(post({ theme: 'toi', who: 'Tạ Bích Ngọc', time: '1 giờ', body: 'Cho thuê căn hộ 2 phòng ở Taipa 7500/tháng, cọc 2 tháng, điện nước theo đồng hồ, vào ở từ 5/1. 6655 1216', media: grid([pic('phong-tro', 230), pic('ban-lam-viec', 230)]) }), 'toi')],
    want: [{ d: ['ready'], c: 'tim-tro', p: '7500', t: '66551216', s: 'Tạ Bích Ngọc', k: 'taipa', crops: 2, a: { roomType: 'Căn hộ', deposit: '2', utilities: 'đồng hồ', moveIn: '2027-01-05' } }] },
  { name: 'người trả lời khác giá trong bình luận', shots: [screen(post({ who: 'Cao Minh Khôi', time: '6 giờ', body: 'Bán điện thoại cũ, 300 mop, ib mình', media: pic('dien-thoai', 200), comments: [['Hà My', '200 được không anh?'], ['Cao Minh Khôi', '280 lấy luôn nhé, số mình 6655 1215']] }))],
    want: [{ d: ['ready', 'ask'], c: 'cong-nghe', p: '300|280', t: '66551215', s: 'Cao Minh Khôi', crops: 1 }] },
];
