// Sen dẫn từng bước: mỗi việc một chuỗi bước. n là số câu hướng dẫn (guide.<việc>.<n>), at là nút cần khoanh trên trang thật.
// Việc không có ở đây (cài ra màn hình, quên mật khẩu, đăng tin nhanh) chỉ có hướng dẫn chữ.
const living = 'a[href="#/song-o-macao"]';
const inLiving = (href) => ({ start: '#/', steps: [[1, `#nav ${living}, #main ${living}`], [2, `#main a[href="${href}"]`]] });
const listing = (href) => ({ start: '#/', steps: [[1, `#main a[href="${href}"]`], [2, '#main a[href^="#/tin/"]'], [3, '.action-bar']] });

export const TOURS = {
  post: { start: '#/', steps: [[1, '#main a.qp-go, #nav a[href="#/dang-tin"], #main a[href="#/dang-tin"]'], [2, '#main a[data-self]'], [3, '#main [name=category]'], [4, '#main [name=phone]'], [5, '#main form[data-post] > [type=submit]']] },
  rent: listing('#/danh-muc/tim-tro'),
  job: listing('#/danh-muc/viec-lam'),
  chat: { start: '#/kham-pha?tab=mua-ban', steps: [[1, '#main a[href^="#/tin/"]'], [2, '#main [data-action=chat], .action-bar'], [3, '[data-chat-form]']] },
  bus: inLiving('#/xe-buyt'),
  map: inLiving('#/ban-do'),
  money: inLiving('#/ty-gia'),
  papers: inLiving('#/giay-to'),
  phrase: inLiving('#/cau-noi'),
  night: inLiving('#/macao-ve-dem'),
  lang: { start: '#/', steps: [[1, '#nav a[href="#/tai-khoan"]'], [2, '#main [data-action=lang]']] },
};
