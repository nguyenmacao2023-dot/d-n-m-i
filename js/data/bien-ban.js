// Biên bản nhận phòng bằng ảnh (#/bien-ban-phong): hạng mục gợi ý và NHÃN CỐ ĐỊNH bằng chữ Trung phồn thể in trên ảnh xuất ra.
// Chủ nhà ở Macao đọc chữ phồn thể, nên mỗi nhãn trên ảnh đi thành cặp: tiếng của người lập (khóa bb.x.* và bb.item.* trong js/i18n) + chữ phồn thể ở đây.
// Đây là câu ngắn soạn sẵn, CHƯA có người bản xứ soát. Sửa ở đây là đủ; tests/bien-ban-phong.test.mjs canh mỗi nhãn đều có đủ cả hai phía.

/** Hạng mục gợi ý khi lập biên bản, theo thứ tự hiện trên trang. */
export const ITEMS = ['cua', 'giuong', 'may-lanh', 'nha-tam', 'tuong', 'o-dien', 'tu', 'dong-ho-dien', 'dong-ho-nuoc'];

/** Tên hạng mục gợi ý bằng chữ phồn thể. */
export const ITEMS_HANT = {
  cua: '房門',
  giuong: '床',
  'may-lanh': '冷氣機',
  'nha-tam': '浴室',
  tuong: '牆壁',
  'o-dien': '電插座',
  tu: '櫃',
  'dong-ho-dien': '電錶',
  'dong-ho-nuoc': '水錶',
};

/** Nhãn cố định trên ảnh xuất ra, chữ phồn thể. Khóa trùng với phần sau "bb.x." trong từ điển. */
export const LABELS_HANT = {
  titleIn: '入住房間狀況記錄',
  titleOut: '退房對照記錄',
  room: '房間',
  dateIn: '入住日期',
  dateOut: '退房日期',
  landlord: '業主',
  tenant: '租客',
  deposit: '按金',
  ok: '良好',
  issue: '有問題',
  note: '備註',
  noPhoto: '沒有相片',
  in: '入住時',
  out: '退房時',
  same: '與入住時相同',
  changed: '與入住時不同',
  disclaimer: '本記錄只供雙方核對房間狀況，並非經公證的合約。',
  confirm: '收到後請回覆「確認」，表示同意以上記錄。',
  stamp: '相片上的時間是相片加入記錄時的澳門時間。',
  made: '由 Chợ Việt Macao 製作，{time}',
  page: '第 {n}／{total} 頁',
};

export const CURRENCIES = ['MOP', 'HKD', 'CNY', 'VND', 'USD'];
