// Bạn bè 2 chiều và mã QR kết bạn cá nhân. Tự chọn live/ (Supabase) hoặc demo/ (Xem thử).
import { isDemo } from '../core/config.js';
const source = await import(isDemo ? './demo/friends.js' : './live/friends.js');
export const {
  listFriends, getFriendStatus, getMutuals, sendFriendRequest, respondFriendRequest,
  cancelFriendRequest, removeFriend, getMyFriendCode, lookupFriendCode,
  countIncomingRequests, forgetFriends,
} = source;
