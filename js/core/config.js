// Cấu hình tập trung. Không đặt secret key hoặc service_role key ở đây:
// mọi thứ trong thư mục js/ đều công khai với người xem trang.
import { t, lang } from './i18n.js';
import { readStore } from './storage.js';
export const CONFIG = {
  appName: 'Chợ Việt Macao',
  tagline: t('app.tagline'),
  timeZone: 'Asia/Macau',
  pageSize: 6,
};

// Khóa publishable được phép công khai: mọi quyền do RLS trong database quyết định.
export const PROJECTS = {
  live: ['https://oblkqkabncxrkmldsckv.supabase.co', 'sb_publishable_6872Y3Nku_u7YNSCLwxslQ_Gkx6E5Qq'],
  staging: ['https://orxwmpcytgmdqzpwbwqy.supabase.co', 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'],
};
// Chỉ các tên máy viết đúng nguyên văn ở đây mới được nối database. Địa chỉ khác, kể cả địa chỉ Vercel có mã ngẫu nhiên, nhánh khác và tên miền thêm sau này, không nối vào đâu cả.
// Thêm tên miền chính thức: thêm ở đây và ở đầu js/boot.js (lớp chặn thứ hai, do trình duyệt thi hành).
export const HOSTS = {
  'd-n-m-i-tau.vercel.app': 'live',
  'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app': 'staging',
  localhost: 'staging', '127.0.0.1': 'staging', '[::1]': 'staging',
};
/** Trả về { name, url, key }. Tên máy lạ, thiếu cấu hình, hoặc bản thử trỏ nhầm sang dự án thật thì tất cả đều trống. */
export function databaseFor(host, projects = PROJECTS) {
  const name = Object.hasOwn(HOSTS, host ?? '') ? HOSTS[host] : '';
  const [url = '', key = ''] = (name && projects[name]) || [];
  const isReady = /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) && /^sb_publishable_\w/.test(key) && (name === 'live' || url !== PROJECTS.live[0]);
  return isReady ? { name, url, key } : { name: '', url: '', key: '' };
}
export const { name: ENVIRONMENT, url: SUPABASE_URL, key: SUPABASE_KEY } = databaseFor(globalThis.location?.hostname);

/* Tính năng cần phần database chưa chạy trên web chính. Chạy xong tệp SQL (supabase/proposals) và cài Edge Function trên Production thì đổi thành true.
   dangNhanh: quick_posts*.sql, đã chạy trên Production ngày 26/12/2026. vietTin: AI viết sẵn tin chờ duyệt (quick_posts_ai.sql, hàm viet-tin), đã có trên Production ngày 26/12/2026; tắt thì máy đoán bằng quy tắc và không hứa có AI. anDanh: anonymous_posts.sql. vietGiup: ai_help.sql, hàm viet-giup (AI qua XAI247, chung khóa với Sen), đã có trên Production ngày 26/12/2026; chưa có thì nút "Viết giúp mình" đoán bằng quy tắc có sẵn. nhanhTaiKhoan: đăng nhanh phải đăng nhập (một chạm), quản trị viên nhắn hỏi trong web; quick_posts_account.sql, đã chạy trên Production ngày 26/12/2026. chuyenTin: duyệt tin thì cho đứng tên người gửi; quick_posts_handover.sql, đã chạy trên Production ngày 26/12/2026.
   dich: hàm dich, dịch tin nhắn cho máy không tự dịch được, đã cài trên Production ngày 26/12/2026; chưa có thì nút Dịch nói thật là máy này chưa dịch được.
   botHoi: bot hỏi lại người gửi và nhận câu trả lời ở trang Đăng nhanh; quick_posts_answer.sql rồi mới cài hàm viet-tin, đã chạy trên Production ngày 26/12/2026.
   khoiHoi: nút "Không cần bổ sung" cho người gửi; quick_posts_skip.sql, đã chạy trên Production ngày 28/12/2026.
   viTriNhanh: người gửi Đăng nhanh gắn được vị trí; quick_posts_place.sql, đã chạy trên Production ngày 28/12/2026.
   goiY: gợi ý tin có sẵn cho người đang tìm; hàm push bản mới rồi listing_offers.sql, đã chạy trên Production ngày 28/12/2026.
   phongVien: doi_meo.sql, hàm push, van-phong, sen, viet-tin, viet-giup bản mới (công tắc từng bé và bé Phóng viên). banDoViet: ban_do_viet.sql. quanhDay: quanh_day.sql, rồi ban_do_dong.sql (24 loại, người làm nghề, Đi theo mình). Chạy đúng thứ tự đó; đã chạy trên Production ngày 28/12/2026.
   anhNoi: anh_noi.sql rồi anh_noi_khoa.sql (bà con gửi ảnh cho nơi trong danh mục, quản trị viên duyệt), đã chạy trên Production ngày 02/01/2027.
   sen: sen_chat.sql, hàm sen; chưa có thì trợ lý Sen chỉ có các hướng dẫn soạn sẵn.
   saiRoi: nút "Sen nói sai rồi" (sen_wrong.sql), đã chạy trên Production ngày 02/01/2027.
   giong: giọng riêng của Sen (api/giong); voice_limit.sql, đã chạy trên Production ngày 02/01/2027.
   quanHang: merchant_pages.sql (trang cửa hàng theo nghề, cho nổi trên bản đồ, số liệu), đã chạy trên Production ngày 28/12/2026; boost_4h.sql đổi lượt nổi còn 4 giờ và thêm nút tắt.
   luongThang: salary_unit.sql (cột pay_month), đã chạy trên Production ngày 02/01/2027. Bật thì Việc làm xếp và lọc theo lương quy về một tháng.
   gioDau: badge_reset.sql (đổi số điện thoại, địa chỉ, ghim, nghề cũng mất dấu xác minh, không chỉ đổi tên), đã chạy trên Production ngày 02/01/2027.
   chupHieu: trang Chụp là hiểu (hàm doc-giay, gửi ảnh giấy tờ thẳng cho Anthropic). vietThu: trang Viết giúp thư (hàm viet-thu). Cả hai cần secret ANTHROPIC_API_KEY và CHƯA cài ở đâu; cài hàm, thử thật, đo giá rồi mới bật. Xem docs/CHUP-LA-HIEU.md.
   dichCong: tự dịch tin rao, bài viết, bình luận sang ngôn ngữ giao diện của người đọc (hàm dich-cong, dich_cong.sql), đã chạy và cài hàm trên Production ngày 02/01/2027.
   phienDich: trang Nói hộ (#/phien-dich), chạy hoàn toàn trên máy người dùng, không cần database nên bật sẵn.
   luaDao: trang Kiểm tra lừa đảo (#/kiem-tra-lua-dao); scam_reports.sql, đã chạy trên Production ngày 02/01/2027.
   quangMoiNgay: trang Tiếng Quảng mỗi ngày (#/tieng-quang-moi-ngay), chạy hoàn toàn trên máy người dùng, không cần database nên bật sẵn; tắt thì ẩn trang và mọi lối vào.
   thiepSen: trang Thiệp của Sen (#/thiep), vẽ thiệp chúc bằng canvas ngay trên máy, không cần database nên bật sẵn; tắt thì ẩn mọi lối vào.
   sangNay: trang Sáng nay ở Macao (#/sang-nay), gom thời tiết, tỷ giá, hạn giấy tờ, lịch ca, tin mới 24 giờ và ngày lễ bằng luật soạn sẵn trên máy; chỉ dùng dịch vụ đã có, không cần database nên bật sẵn; tắt thì ẩn trang và mọi lối vào. Chưa có thông báo đẩy mỗi sáng.
   thucDon: Thực đơn nhiều thứ tiếng (#/thuc-don, #/cua-hang/:id/thuc-don): cần thuc_don.sql (bảng thuc_don, hàm save_thuc_don, delete_thuc_don) và Edge Function thuc-don (secret ANTHROPIC_API_KEY, tên mô hình trong THUC_DON_MODEL hoặc DOC_GIAY_MODEL, VIET_TIN_MODEL). CHƯA chạy, chưa cài ở đâu; chạy SQL, cài hàm, thử thật rồi mới bật. Tắt thì ẩn trang và mọi lối vào.
   mucTieu: trang Mục tiêu của tôi (#/muc-tieu), sổ ghi các lần gửi tiền về, chỉ lưu trên máy người dùng, không cần database nên bật sẵn; tắt thì ẩn trang và mọi lối vào.
   macaoCuaToi: trang Macao của tôi (#/macao-cua-toi), gom hạn giấy tờ, lịch ca, ngày lương và mục tiêu đã ghi trên máy, không cần database nên bật sẵn; tắt thì ẩn trang và mọi lối vào.
   banBe: tính năng Bạn bè 2 chiều, QR kết bạn, gửi cho bạn và nâng cấp hồ sơ cá nhân; ban_be.sql và hàm push/sen đã chạy trên Production ngày 02/01/2027. */
const LIVE_READY = { dichCong: true, dangNhanh: true, vietTin: true, anDanh: true, vietGiup: true, dich: true, sen: true, nhanhTaiKhoan: true, chuyenTin: true, botHoi: true, khoiHoi: true, viTriNhanh: true, goiY: true, phongVien: true, banDoViet: true, quanhDay: true, quanHang: true, giong: true, saiRoi: true, sauna: false, video: true, anhNoi: true, luongThang: true, gioDau: true, chupHieu: false, vietThu: false, phienDich: true, luaDao: true, quangMoiNgay: true, thiepSen: true, baoCaoQuan: true, ngonNguKhach: true, nhanQuan: true, sangNay: true, thucDon: false, mucTieu: true, macaoCuaToi: true, luongNghe: true, bienBanPhong: true, bienBanChung: false, cuoiTuan: true, noiTiengBan: true, noiTieng: true, banBe: true };
export const hasFeature = (name, env = ENVIRONMENT) => env !== 'live' || LIVE_READY[name] === true;
/* Bố cục "Sen giúp bạn" (khối riêng để gộp nhánh cho êm). Lối vào trang Chụp là hiểu và Viết giúp thư đi theo cờ chupHieu, vietThu của chính hai trang đó.
   baoBao: băng báo khẩn dưới ô tìm kiếm khi treo bão số 8 trở lên (ui/tin-khan.js), lấy từ cảnh báo thời tiết đang có; cần người thật soát lời dặn rồi mới bật.
   banDoCaNhan: Bản đồ cá nhân (#/ban-do-cua-toi), lưu ghim riêng tư trên máy người dùng (localStorage); đã bật trên web chính ngày 02/01/2027.
   banDoDongBo: đồng bộ Bản đồ cá nhân và ảnh ghim riêng tư lên tài khoản Supabase; personal_pins.sql và hàm account đã chạy trên Production ngày 02/01/2027.
   nhom: Nhóm tương trợ (#/nhom, #/nhom/:id) gồm bài viết, hẹn gặp và bản đồ nhóm; groups.sql, groups_push.sql và hàm push đã chạy trên Production ngày 02/01/2027.
   nhacNen: nhắc hạn giấy tờ và mốc tỷ giá nền qua thông báo đẩy (opt-in); personal_alerts_push.sql và hàm push/van-phong đã chạy trên Production ngày 02/01/2027. */
Object.assign(LIVE_READY, { baoBao: false, banDoCaNhan: true, banDoDongBo: true, nhom: true, nhacNen: true });

/* Trang quán làm sẵn và báo cáo tuần: ba cờ cuối của LIVE_READY.
   baoCaoQuan: trang "Quán của bạn tuần này" (#/quan-cua-toi/tuan) cho chủ cửa hàng: lượt xem, bấm gọi, hỏi đường 7 ngày, so với 7 ngày trước, và Sen gợi ý soạn sẵn.
     Chỉ đọc store_stats của merchant_pages.sql (đã có trên Production ngày 28/12/2026) nên bật sẵn.
   ngonNguKhach: phần "Khách đọc bằng tiếng gì" của trang đó; bao_cao_quan.sql đã chạy trên Production ngày 02/01/2027.
   nhanQuan: nút "Đây là quán của tôi" ở nơi trên bản đồ chưa có chủ, mục duyệt trong Quản trị và tờ mời quán; nhan_quan.sql đã chạy trên Production ngày 02/01/2027. */

/* Lương thật của nghề mình: cờ cuối của LIVE_READY.
   luongNghe: trang #/luong-nghe (bà con báo ẩn danh lương tháng, trang chỉ hiện khoảng lương của một nghề khi đủ 5 người báo) và mọi lối vào;
     luong_nghe.sql đã chạy trên Production ngày 02/01/2027. */

/* Biên bản nhận phòng bằng ảnh: hai cờ cuối của LIVE_READY.
   bienBanPhong: trang #/bien-ban-phong (mức 1). Biên bản và ảnh chỉ nằm trên máy người dùng (IndexedDB), ảnh xuất ra vẽ bằng canvas; không cần database hay hàm máy chủ nên bật sẵn. Tắt thì ẩn trang và mọi lối vào.
   bienBanChung: mức 2, hai bên cùng xác nhận trên web, mỗi bên đọc bằng tiếng của mình. Cần bien_ban_phong.sql (ba bảng, bucket ảnh riêng tư, mã mời dùng một lần), CHƯA chạy ở đâu,
     và giao diện mức 2 CHƯA viết: hiện trang chỉ có một dòng "sắp có". Chạy SQL, viết và thử giao diện rồi mới bật. */

/* Chủ nhật này làm gì và Nơi nói tiếng của bạn: ba cờ cuối của LIVE_READY.
   cuoiTuan: trang "Chủ nhật này làm gì" (#/cuoi-tuan): gợi ý cho ngày nghỉ, gom từ lịch sự kiện, ngày lễ, địa điểm, dự báo thời tiết đã có trên web; ngày nghỉ của người dùng chỉ lưu trên máy.
     Không cần database hay hàm máy chủ mới nên bật sẵn; tắt thì ẩn trang và mọi lối vào.
   noiTiengBan: trang "Nơi nói tiếng của bạn" (#/noi-tieng-ban), phần chạy bằng dữ liệu đã có: tiếng Việt suy từ bản đồ người Việt (cửa hàng trên chợ, nơi bà con mách) và sổ lãnh sự. Bật sẵn; tắt thì ẩn trang và mọi lối vào.
   noiTieng: "tiếng nói được ở đây" do chủ cửa hàng và người mách tự tick (ô tick trong biểu mẫu cửa hàng và biểu mẫu mách nơi, nhãn các tiếng khác trên trang); noi_tieng.sql đã chạy trên Production ngày 02/01/2027. */

/** Việc làm: xếp và lọc theo lương quy về một tháng, để 45 MOP mỗi giờ không đứng dưới 9.000 MOP mỗi tháng. Cần cột pay_month (salary_unit.sql). */
export const paysByMonth = (category) => category === 'viec-lam' && hasPayMonth && hasFeature('luongThang');
/* Bản thử luôn bật mọi cờ, kể cả lúc database thử chưa chạy salary_unit.sql. Database trả lời "không có cột" thì cả phiên quay về cách so cũ, không báo lỗi cho người dùng. */
let hasPayMonth = true;
export function dropPayMonth() { hasPayMonth = false; }

/** Tài khoản của bé Phóng viên (doi_meo.sql). Bài của tài khoản này luôn mang nhãn "Mèo AI viết". */
export const PRESS_ID = '00000000-0000-4000-8000-0000000000c1';

/** Tài khoản hỗ trợ (quản trị viên) mà trang #/ho-tro nhắn tới. Mã tài khoản là công khai, có sẵn trong địa chỉ trang cá nhân. */
export const SUPPORT_ID = { live: 'd7880541-123b-4ac3-950f-eb862d6d978e', staging: '58fbe33e-23cf-4fb8-893f-871421c1d7a0' }[ENVIRONMENT] ?? '';

// Gọi thoại: máy chủ STUN chỉ cho mỗi máy biết địa chỉ mạng của chính nó, không chuyển tiếng nói. Cổng 443 dành cho mạng chặn cổng lạ.
// Máy chủ trung chuyển (TURN) cần mã dùng tạm nên do Edge Function "turn" cấp, không ghi ở đây; xem docs/GOI-THOAI.md.
export const ICE_SERVERS = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] }];

// Trang tĩnh, đọc được cả khi không chạy JavaScript. Mỗi ngôn ngữ một mục trong trang.
export const PRIVACY_URL = `quyen-rieng-tu.html#${{ 'zh-CN': 'zh', id: 'en', tl: 'en' }[lang] ?? lang}`; // trang Quyền riêng tư chưa có bản tiếng Indonesia

// Chế độ xem thử: toàn bộ là dữ liệu mẫu, chỉ lưu trên máy, không bao giờ trộn với dữ liệu thật.
export const isDemo = readStore('demo', false) === true;
// Nút vào xem thử chỉ có ở máy lập trình và bản Preview; người dùng thật không bị dẫn vào chợ mẫu.
export const canTryDemo = !isDemo && ENVIRONMENT === 'staging';
/** Trang cửa hàng theo nghề, cho nổi và số liệu cần database thật đã chạy merchant_pages.sql. */
export const hasShops = !isDemo && hasFeature('quanHang');
/** Dấu xác minh mất cả khi đổi số điện thoại, địa chỉ, ghim, nghề (badge_reset.sql). */
export const strictBadge = !isDemo && hasFeature('gioDau');

export const CURRENCIES = ['MOP', 'VND', 'HKD', 'CNY', 'USD'];

export const AREAS = [
  { id: 'peninsula', name: t('area.peninsula'), short: t('area.peninsula.short') },
  { id: 'taipa', name: t('area.taipa') },
  { id: 'cotai', name: t('area.cotai') },
  { id: 'coloane', name: t('area.coloane') },
];
/** Mã khu vực khớp một chữ đang tìm. Bỏ "Bán đảo Macao": chữ "bàn" hay "macao" sẽ khớp mọi tin ở đó. */
export const areasNamed = (word) => AREAS.filter((a) => a.id !== 'peninsula' && [a.id, a.name.toLowerCase()].includes(word)).map((a) => a.id);
export const shortAreaName = (id) => { const a = AREAS.find((x) => x.id === id); return a?.short ?? a?.name ?? t('area.all'); };
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name ?? t('area.all');
