// DỮ LIỆU MẪU cho phần cộng đồng. Người, bài viết và bình luận đều là hư cấu.
// Cấu trúc bám theo các bảng profiles / posts / post_media / post_likes / post_comments.
const H = 60;
const D = 24 * H;
const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
const photo = (name) => `assets/photos/${name}.jpg`;

export const PEOPLE = [
  { id: 'u-lan', displayName: 'Thu Lan', bio: 'Thích nấu ăn và chụp ảnh món Việt.', isPublic: true, createdAt: '2025-02-10T04:00:00Z', followerCount: 46, followingCount: 31 },
  { id: 'u-kiet', displayName: 'Tuấn Kiệt', bio: 'Đá bóng tối thứ Năm. Hay hỏi đường.', isPublic: true, createdAt: '2025-05-21T04:00:00Z', followerCount: 28, followingCount: 40 },
  { id: 'u-ngoc', displayName: 'Bảo Ngọc', bio: 'Chia sẻ kinh nghiệm thuê nhà và đi lại.', isPublic: true, createdAt: '2024-11-03T04:00:00Z', followerCount: 73, followingCount: 25 },
  { id: 'u-phuong', displayName: 'Hà Phương', bio: 'Hồ sơ này để riêng tư.', isPublic: false, createdAt: '2025-08-15T04:00:00Z', followerCount: 12, followingCount: 9 },
];
export const LISTING_OWNERS = {
  'phong-taipa': 'u-ngoc', 'phuc-vu-nha-hang': 'u-kiet', 'gui-do-ha-noi': 'u-lan', 'ban-lam-viec': 'u-ngoc', 've-macao-ha-noi': 'u-kiet',
  'giuong-duoi-pen': 'u-lan', 'giuong-tren-taipa': 'u-kiet', 'tim-viec-phu-bep': 'u-ngoc', 'cho-noi-com': 'u-phuong',
  'nail-taipa': 'u-lan', 'iphone-13-pro': 'u-kiet', 'tim-ban-da-bong': 'u-kiet', 'dich-ho-so': 'u-phuong',
};

const post = (id, authorId, topic, content, media, minutes, likeCount, extra = {}) => ({
  id, authorId, topic, content, media: media.map(photo), visibility: 'public', status: 'published', createdAt: ago(minutes), editedAt: null, likeCount, ...extra,
});

export const POSTS = [
  post('p-pho-nha', 'u-lan', 'share', 'Cuối tuần mình nấu phở bò đãi mấy bạn cùng nhà. Lần đầu ninh xương 6 tiếng, nước trong hơn hẳn!\nAi có mẹo khử mùi xương thì chỉ mình với.', ['pho-bo-2'], 200, 34),
  post('p-xe-buyt', 'u-kiet', 'question', 'Mọi người cho mình hỏi: tan ca sau 23 giờ ở Cotai thì về bán đảo bằng cách nào tiện nhất? Mình mới sang nên chưa rành đường.', [], 95, 12),
  post('p-xem-phong', 'u-ngoc', 'experience', 'Mấy điều mình luôn kiểm tra khi đi xem phòng trọ:\n1. Mở thử vòi nước và máy lạnh.\n2. Hỏi rõ tiền điện nước tính thế nào.\n3. Chụp ảnh hiện trạng trước khi nhận phòng.\n4. Xem hợp đồng ghi tên ai và ngày trả cọc.\n5. Đến vào buổi tối một lần để biết có ồn không.\nMọi người bổ sung giúp mình nhé.', ['phong-tro'], 5 * H, 88),
  post('p-tieng-quang', 'u-lan', 'question', 'Có ai biết lớp tiếng Quảng Đông buổi tối cho người mới bắt đầu không? Mình đi làm ca sáng nên chỉ học được sau 19 giờ.', [], 4 * H, 6),
  post('p-ba-mon', 'u-kiet', 'share', 'Chủ nhật ở nhà nấu ba món cho đỡ nhớ quê. Món nào ngon nhất thì tuần sau nấu tiếp.', ['bun-bo', 'pho-ga', 'banner-am-thuc'], 9 * H, 57),
  post('p-ao-mua', 'u-ngoc', 'share', 'Nhắc nhẹ cả nhà: đi làm nhớ mang áo mưa, hôm nay mình ướt như chuột rồi.', [], 6 * H, 23),
  post('p-ve-que', 'u-ngoc', 'share', 'Đếm ngược ngày về quê. Hành lý thì chưa xếp mà quà thì mua xong rồi.', ['may-bay'], 26 * H, 41),
  post('p-ban-moi', 'u-lan', 'share', 'Góc ăn quen của nhóm mình tối thứ Sáu. Bài này chỉ người theo dõi mới thấy.', ['quan-an'], 7 * H, 9, { visibility: 'followers' }),
  post('p-rieng', 'u-phuong', 'share', 'Bài của hồ sơ riêng tư, người khác không thấy.', [], 3 * H, 2),
  post('p-an-lai', 'u-kiet', 'share', 'Bài mẫu đã bị ẩn sau kiểm duyệt.', [], 2 * H, 0, { status: 'hidden' }),
];
// Bài có sẵn của tài khoản mẫu; bị thay bằng bản lưu trên máy sau lần sửa đầu tiên.
export const DEMO_USER_POSTS = [
  post('p-ca-phe', 'demo-user', 'share', 'Sáng chủ nhật, một ly cà phê sữa đá là đủ vui. Chúc cả nhà cuối tuần thong thả!', ['ca-phe'], 10 * H, 15),
];

const comment = (id, postId, authorId, content, minutes, parentId = null) => ({ id, postId, authorId, content, parentId, status: 'published', createdAt: ago(minutes) });
export const COMMENTS = [
  comment('c1', 'p-pho-nha', 'u-ngoc', 'Chần xương với gừng trước rồi rửa lại là đỡ mùi nhiều lắm.', 170),
  comment('c2', 'p-pho-nha', 'u-lan', 'Cảm ơn bạn, lần sau mình thử!', 160, 'c1'),
  comment('c3', 'p-pho-nha', 'u-kiet', 'Nhìn ngon quá, tuần sau cho mình một suất nhé.', 120),
  comment('c4', 'p-xe-buyt', 'u-ngoc', 'Bạn xem giờ xe đêm trên ứng dụng xe buýt trước khi tan ca cho chắc, lịch có thể thay đổi.', 80),
  comment('c5', 'p-xem-phong', 'u-lan', 'Thêm: hỏi luôn chỗ đổ rác và giờ ra vào của tòa nhà.', 4 * H),
  comment('c6', 'p-ca-phe', 'u-lan', 'Quán nào thế bạn ơi?', 9 * H),
  comment('c7', 'tin-ban-lam-viec', 'u-kiet', 'Bàn rộng bao nhiêu vậy bạn?', 10 * H),
];
