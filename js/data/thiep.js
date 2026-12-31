// Thiệp của Sen (#/thiep): các dịp, màu thiệp và lời chúc soạn sẵn. Không có AI: mỗi dịp một câu chúc ngắn, phổ thông, ở cả năm thứ tiếng (tiếng Trung có cả chữ giản thể và phồn thể).
// Chỉ dùng câu ai cũng nói; không thêm ý tôn giáo ngoài tên dịp lễ. Sửa câu nào thì nhờ người bản xứ đọc lại câu đó.

/** Thứ tự hiện trên trang. Mã dịp nằm trong đường dẫn chia sẻ (?dip=), đừng đổi mã đã phát hành. */
export const OCCASIONS = ['tet', 'nam-moi', 'lebaran', 'giang-sinh', 'sinh-nhat', 'cam-on'];
/** Tiếng của người nhận (?tieng=): năm ngôn ngữ của ứng dụng, thêm chữ Hán phồn thể (zh-TW) vì chủ nhà, chủ quán ở Macao đọc phồn thể. */
export const TONGUES = ['vi', 'zh-CN', 'zh-TW', 'id', 'tl', 'en'];
/** Hai cách viết của cùng một tiếng: dòng nhỏ trên thiệp chỉ nêu mỗi tiếng một lần. Câu phồn thể chỉ là dạng phồn thể của câu giản thể, không phải câu khác. */
export const SAME_TONGUE = { 'zh-TW': 'zh-CN' };
/** Tên mỗi thứ tiếng viết bằng chính tiếng đó, để người gửi nhận ra dù đang dùng giao diện nào. */
export const TONGUE_NAMES = { vi: 'Tiếng Việt', 'zh-CN': '简体中文', 'zh-TW': '繁體中文', id: 'Indonesia', tl: 'Filipino', en: 'English' };

export const WISHES = {
  tet: { vi: 'Chúc mừng năm mới', 'zh-CN': '新春快乐', 'zh-TW': '新春快樂', id: 'Selamat Tahun Baru Imlek', tl: 'Manigong Bagong Taon', en: 'Happy Lunar New Year' },
  'nam-moi': { vi: 'Chúc mừng năm mới', 'zh-CN': '新年快乐', 'zh-TW': '新年快樂', id: 'Selamat Tahun Baru', tl: 'Manigong Bagong Taon', en: 'Happy New Year' },
  lebaran: { vi: 'Chúc mừng lễ Idul Fitri', 'zh-CN': '开斋节快乐', 'zh-TW': '開齋節快樂', id: 'Selamat Idul Fitri', tl: 'Maligayang Eid’l Fitr', en: 'Happy Eid al-Fitr' },
  'giang-sinh': { vi: 'Chúc mừng Giáng sinh', 'zh-CN': '圣诞快乐', 'zh-TW': '聖誕快樂', id: 'Selamat Natal', tl: 'Maligayang Pasko', en: 'Merry Christmas' },
  'sinh-nhat': { vi: 'Chúc mừng sinh nhật', 'zh-CN': '生日快乐', 'zh-TW': '生日快樂', id: 'Selamat ulang tahun', tl: 'Maligayang kaarawan', en: 'Happy birthday' },
  'cam-on': { vi: 'Xin cảm ơn', 'zh-CN': '谢谢', 'zh-TW': '謝謝', id: 'Terima kasih', tl: 'Maraming salamat', en: 'Thank you' },
};

/* Màu của từng dịp: nền chuyển từ `from` (trên) xuống `to` (dưới), `ink` là màu dòng chúc lớn, `dot` là màu chấm trang trí.
   Chữ nhỏ luôn màu trắng nên nền phải đủ đậm (tương phản từ 4,5 trở lên với trắng ở cả hai đầu). */
export const THEMES = {
  tet: { from: '#a81f16', to: '#c24a1a', ink: '#ffe7a3', dot: '#ffd35c' },
  'nam-moi': { from: '#12254f', to: '#23509a', ink: '#ffe7a3', dot: '#ffd35c' },
  lebaran: { from: '#0c4a5e', to: '#147480', ink: '#fff0b8', dot: '#ffd35c' },
  'giang-sinh': { from: '#0f4d38', to: '#1b7550', ink: '#fff5d6', dot: '#ffffff' },
  'sinh-nhat': { from: '#6a2fa0', to: '#b83d8f', ink: '#ffe7a3', dot: '#ffffff' },
  'cam-on': { from: '#8a3359', to: '#c14f68', ink: '#fff0c9', dot: '#ffd9e2' },
};
