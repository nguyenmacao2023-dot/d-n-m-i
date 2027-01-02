// Canh gác: ứng dụng có trang mới hay công tắc tính năng mới mà chưa dạy cho Sen thì bài này hỏng.
// Cách sửa khi hỏng: thêm một mục vào js/data/cach-dung.js (href hoặc pages trỏ tới trang đó, hoặc feature: tên công tắc),
// hoặc, nếu người dùng thường không cần hỏi về nó, ghi vào danh sách miễn bên dưới kèm lý do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
// Những tệp làm nên hiểu biết của Sen: hướng dẫn cách dùng, các bước dẫn, câu đáp nhanh, và mọi phần tra dữ liệu.
const SEN_FILES = ['js/data/cach-dung.js', 'js/data/guide.js', 'js/core/sen-nhanh.js', 'js/core/sen-app.js', 'js/core/sen-lam.js', 'js/core/sen-cua-toi.js', 'js/ui/sen-chat.js',
  ...fs.readdirSync(new URL('../js/services/', import.meta.url)).filter((f) => f.startsWith('sen-')).map((f) => `js/services/${f}`)];
const SEN = SEN_FILES.map(read).join('\n');
const known = new Set([...SEN.matchAll(/#(\/[a-z0-9-]+(?:\/[a-z0-9-]+)*)/g)].map((m) => m[1]));

// Trang Sen không cần biết, mỗi trang một lý do. Đừng thêm vào đây cho qua: trang bà con dùng được thì phải dạy Sen.
const NOT_FOR_SEN = {
  '/': 'trang chủ, Sen mở bằng mục Chợ',
  '/bai/:id/sua': 'biểu mẫu sửa bài, mục sua-bai đã dạy cách tới',
  '/tin/:id/sua': 'biểu mẫu sửa tin, mục sua-tin đã dạy cách tới',
  '/tin/:id/lien-he': 'trang liên hệ của một tin, mở từ chính tin đó',
  '/cua-hang/:id/lien-he': 'trang liên hệ của cửa hàng, mở từ chính cửa hàng đó',
  '/cua-hang/:id/sua': 'biểu mẫu sửa cửa hàng, mục xoa-cua-hang đã dạy cách tới',
  '/cua-hang/:id/trang': 'biểu mẫu trang cửa hàng, mục trang-cua-hang đã dạy cách tới',
  '/cua-hang/:id/nha': 'biểu mẫu nhà trọ, mục nha-tro-chu đã dạy cách tới',
  '/quanh-day/viet': 'biểu mẫu viết của Quanh đây, mục quanh-day đã dạy',
  '/macao-ve-dem/ban-do': 'bản đồ con của Macao về đêm',
  '/ban-do-macao': 'địa chỉ cũ của bản đồ, tự chuyển sang /ban-do',
  '/mat-khau-moi': 'chỉ mở từ thư đặt lại mật khẩu, mục quen-mat-khau đã dạy',
  '/ma-khoi-phuc': 'chỉ mở trong lúc lấy lại tài khoản, mục quen-mat-khau đã dạy',
  '/dang-nhanh': 'trang của quản trị viên',
  '/duyet-tin': 'trang của quản trị viên',
  '/van-phong': 'trang của quản trị viên',
  '/quan-tri': 'trang của quản trị viên',
};
// Công tắc Sen không cần nhắc tên, mỗi cái một lý do.
const FLAGS_NOT_FOR_SEN = {
  noiTieng: 'chưa mở, chờ noi_tieng.sql; mở rồi thì chỉ thêm ô tick tiếng trong biểu mẫu cửa hàng và biểu mẫu mách nơi, mục noi-tieng-ban đã dạy trang xem',
  dichCong: 'tự chạy ngầm khi đọc tin, bài viết; không có trang hay bước nào để chỉ',
  vietTin: 'phần máy chủ viết sẵn tin chờ duyệt; mục dang-ho và cho-duyet dạy phía người dùng',
  vietGiup: 'phần máy chủ của nút nhờ viết giúp; mục dang-ho dạy phía người dùng',
  dich: 'đã mở trên web chính; mục dich-tin dạy cách dùng',
  nhanhTaiKhoan: 'đã mở trên web chính; mục dang-nhap-nhanh dạy cách dùng',
  chuyenTin: 'việc của quản trị viên khi duyệt tin',
  botHoi: 'đã mở trên web chính; mục cho-duyet dạy chuyện được hỏi lại',
  khoiHoi: 'một nút trong phần được hỏi lại, mục cho-duyet đã dạy',
  viTriNhanh: 'đã mở trên web chính; mục vi-tri-tin dạy cách gắn vị trí',
  banDoViet: 'đã mở trên web chính; mục ban-do dạy cách dùng bản đồ',
  giong: 'giọng đọc của Sen, không phải việc người dùng phải làm',
  sauna: 'lớp 18+ chỉ hiện khi người xem tự chọn trong bảng đủ loại của Bản đồ; mục ban-do đã dạy bản đồ',
  luongThang: 'cách xếp lương trong danh sách, chưa mở; mở thì bỏ dòng này và dạy Sen',
  luaDao: 'kiểm tra lừa đảo, chưa mở vì chưa có database; mở thì bỏ dòng này và dạy Sen',
  ngonNguKhach: 'phần đếm ngôn ngữ của người xem trong báo cáo tuần, chạy ngầm; mục bao-cao-tuan dạy trang báo cáo',
  bienBanChung: 'mức 2 của biên bản nhận phòng (hai bên xác nhận trên web), chưa có giao diện; mục bien-ban-phong dạy mức 1; mở thì bỏ dòng này và dạy Sen',
  gioDau: 'luật giữ dấu xác minh khi sửa cửa hàng, chưa mở; mở thì bỏ dòng này và dạy Sen',
};

const routes = [...read('js/main.js').matchAll(/^route\('([^']+)'/gm)].map((m) => m[1]);
const flags = [...read('js/core/config.js').match(/const LIVE_READY = \{([^}]+)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);
/** Trang có tham số (:id) thì tính theo phần đứng trước tham số. */
const base = (route) => route.replace(/\/:.*$/, '') || '/';
const taught = (route) => known.has(base(route)) || (route.includes('/:') && [...known].some((k) => k.startsWith(`${base(route)}/`)));

test('trang nào trong ứng dụng Sen cũng đã được dạy, hoặc có lý do rõ để không dạy', () => {
  assert.ok(routes.length > 60 && known.size > 40, 'Không đọc được danh sách trang');
  const missing = routes.filter((r) => !(r in NOT_FOR_SEN) && !taught(r));
  assert.deepEqual(missing, [], `Trang mới chưa dạy cho Sen: ${missing.join(', ')}. Thêm một mục vào js/data/cach-dung.js (href hoặc pages), hoặc ghi lý do vào NOT_FOR_SEN.`);
});

test('công tắc tính năng nào Sen cũng biết, hoặc có lý do rõ để không cần biết', () => {
  assert.ok(flags.length > 15, 'Không đọc được danh sách công tắc');
  const missing = flags.filter((f) => !(f in FLAGS_NOT_FOR_SEN) && !new RegExp(`['"\`]${f}['"\`]`).test(SEN));
  assert.deepEqual(missing, [], `Công tắc mới Sen chưa biết: ${missing.join(', ')}. Thêm mục có feature: '<tên>' vào js/data/cach-dung.js, hoặc ghi lý do vào FLAGS_NOT_FOR_SEN.`);
});

test('danh sách miễn không giữ dòng thừa: trang đã bỏ hoặc đã dạy rồi thì xóa khỏi danh sách', () => {
  assert.deepEqual(Object.keys(NOT_FOR_SEN).filter((r) => !routes.includes(r)), [], 'Trang không còn trong ứng dụng');
  assert.deepEqual(Object.keys(FLAGS_NOT_FOR_SEN).filter((f) => !flags.includes(f)), [], 'Công tắc không còn trong config.js');
  assert.ok(Object.values({ ...NOT_FOR_SEN, ...FLAGS_NOT_FOR_SEN }).every((why) => why.length > 12), 'Mỗi dòng miễn phải có lý do');
});

test('mỗi việc Sen làm giùm đều có câu nhờ nhận ra được, và có bước làm thật', async () => {
  const core = read('js/core/sen-lam.js');
  const service = read('js/services/sen-lam.js');
  const kinds = [...service.match(/const KINDS = \{([^}]+)\}/)[1].matchAll(/\w+/g)].map((m) => m[0]);
  assert.ok(kinds.length >= 5);
  for (const kind of kinds) {
    assert.ok(core.includes(`kind: '${kind}'`), `Chưa có câu nhờ nào ra việc "${kind}"`);
    assert.ok(service.includes(`kind === '${kind}'`), `Việc "${kind}" có nút mà bấm không làm gì`);
    assert.ok(read('tests/trinh-duyet/kich-ban/62-sen-lam-giup.mjs').length > 0 && read('tests/sen-lam.test.mjs').includes(`kind: '${kind}'`), `Việc "${kind}" chưa có bài thử`);
  }
});

test('sổ lãnh sự của các cộng đồng bạn: ý nào cũng có nguồn chính thức và ngày đọc', async () => {
  const { CONSULS, CHECKED } = await import('../js/data/lanh-su.js');
  assert.match(CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(CONSULS.map((c) => c.id), ['ph', 'id', 'cn']);
  for (const c of CONSULS) {
    assert.match(c.src, /^https:\/\/([\w-]+\.)*(gov\.ph|go\.id|gov\.cn)\//, c.id);
    assert.ok(c.people && c.name && c.does && c.more.length, c.id);
    assert.doesNotMatch(JSON.stringify(c), /undefined|TODO|\?\?/, c.id);
  }
  assert.ok(read('supabase/functions/sen/kien-thuc.ts').includes('Praça Kin Heng Long'), 'Chạy lại node tools/sen-kien-thuc.mjs');
});
