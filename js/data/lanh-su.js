// Nơi lo giấy tờ và giúp đỡ công dân cho ba cộng đồng bạn ở Macao: Philippines, Indonesia, Trung Quốc nội địa. Sen dùng để chỉ đúng nơi, không đoán số.
// Danh sách nhập tay. Mỗi ý lấy từ trang chính thức ghi ở `src`, đọc ngày `checked`; ý nào nguồn không ghi thì không viết. Sửa xong chạy node tools/sen-kien-thuc.mjs.
export const CHECKED = '2026-12-30';
export const CONSULS = [
  { id: 'ph', people: 'người Philippines',
    name: 'Tổng lãnh sự quán Philippines tại Macao (Philippine Consulate General in Macau SAR)',
    address: 'Units C-J, 7/F, Praça Kin Heng Long, Alameda Dr. Carlos d’Assumpção No. 258, NAPE, Macao',
    tel: '2875 7111', hours: 'Chủ nhật đến thứ Năm, 9:00 đến 17:00, nghỉ ngày lễ',
    more: ['Đường dây giúp công dân gặp nạn (ATN): 6698 1900', 'Văn phòng Lao động di cư (MWO) và OWWA, lo hợp đồng, OEC, quyền lợi người đi làm: 6687 2509, ở cùng địa chỉ'],
    does: 'hộ chiếu, giấy tờ hộ tịch, công chứng, giúp công dân gặp nạn',
    src: 'https://macaupcg.dfa.gov.ph/96-contact-us' },
  { id: 'id', people: 'người Indonesia',
    name: 'Tổng lãnh sự quán Indonesia tại Hồng Kông, phụ trách cả Macao (KJRI Hong Kong)',
    address: '127-129 Leighton Road, 6-8 Keswick Street, Causeway Bay, Hồng Kông',
    tel: '+852 3651 0200', hours: 'Thứ Hai đến thứ Sáu và Chủ nhật, 9:30 đến 16:30, nghỉ trưa 12:30 đến 14:30, nghỉ ngày lễ',
    more: ['Đường dây nóng, có WhatsApp: +852 5242 2240', 'Macao không có lãnh sự quán Indonesia riêng; lịch phục vụ lưu động ở Macao thì hỏi đường dây nóng'],
    does: 'hộ chiếu, giấy tờ, bảo vệ lao động Indonesia (PMI)',
    src: 'https://www.kemlu.go.id/hongkong/tentang-perwakilan/tentang-pelayanan-perwakilan' },
  { id: 'cn', people: 'người Trung Quốc nội địa',
    name: 'Không có lãnh sự quán, vì Macao thuộc Trung Quốc',
    address: '', tel: '', hours: '',
    more: ['Giấy thông hành đi lại Hồng Kông, Macao (tên tiếng Trung: 往来港澳通行证, không phải 回乡证) và ký chú lưu trú để đi làm (逗留签注): làm ở cơ quan quản lý xuất nhập cảnh của công an trong nội địa, nơi nào cũng nộp được; đi theo công ty lao vụ thì cần thư của công ty lao vụ', 'Chuyện lương, hợp đồng, bị đuổi việc ở Macao: Cục Lao động Macao, như mọi lao động ngoài Macao'],
    does: 'giấy thông hành và ký chú do công an nội địa cấp',
    src: 'https://www.gov.cn/zhengce/202305/content_6853165.htm' },
];
