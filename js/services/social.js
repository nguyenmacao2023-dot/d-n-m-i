// Cộng đồng: bài viết, bình luận, thích, theo dõi, báo cáo. Xem marketplace.js về cách chọn nguồn dữ liệu.
import { isDemo } from '../core/config.js';
const source = await import(isDemo ? './demo/social.js' : './live/social.js');
export const {
  getPerson, getMyProfile, updateMyProfile, toggleFollowUser, setBlocked, listFollowedPeople, setProfilePublic, getPost, listFeed, questionToAnswer,
  createPost, updatePost, deletePost, toggleLike, listMyPosts, listComments, addComment, deleteComment, reportContent, listMyReports,
} = source;
