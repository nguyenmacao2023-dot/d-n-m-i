// Cửa vào dữ liệu Nhóm tương trợ (#/nhom, #/nhom/:id).
// Khi ở chế độ Xem thử hoặc máy chủ chưa chạy groups.sql, tự động dùng bản chạy thử trên máy kèm cờ isLocalPreview: true.
import { isDemo } from '../core/config.js';
import { recommendGroups } from '../core/nhom.js';
import { preferredArea, recordInterest } from '../core/so-thich.js';
import {
  listGroupsDemo, getGroupDemo, createGroupDemo, joinGroupDemo, leaveGroupDemo, decideMemberDemo,
  addGroupPostDemo, dropGroupPostDemo, pinGroupPostDemo, createMeetupDemo, rsvpMeetupDemo,
  cancelMeetupDemo, shareGroupPinDemo, dropGroupPinDemo, reportGroupDemo,
} from './demo/groups.js';

let localPreview = isDemo;
export const isGroupLocalPreview = () => localPreview;

const live = () => import('./live/groups.js');

async function run(liveFn, demoFn) {
  if (isDemo || localPreview) return demoFn();
  try {
    const api = await live();
    return await liveFn(api);
  } catch (error) {
    if (error?.code === 'not_ready') {
      localPreview = true;
      return demoFn();
    }
    throw error;
  }
}

export async function listGroups(filters = {}) {
  const items = await run((api) => api.listGroupsLive(filters), () => listGroupsDemo(filters));
  if (!filters?.silent && (filters?.area || filters?.q)) {
    try { recordInterest({ area: filters.area, query: filters.q }); } catch { /* bỏ qua lỗi bộ nhớ */ }
  }
  return { items: Array.isArray(items) ? items : [], isLocalPreview: localPreview, isDemo };
}

export async function getGroup(id) {
  const group = await run((api) => api.getGroupLive(id), () => getGroupDemo(id));
  if (group?.area) {
    try { recordInterest({ area: group.area }); } catch { /* bỏ qua lỗi bộ nhớ */ }
  }
  return { group, isLocalPreview: localPreview, isDemo };
}

export const createGroup = (input) => run((api) => api.createGroupLive(input), () => createGroupDemo(input));
export const joinGroup = (id) => run((api) => api.joinGroupLive(id), () => joinGroupDemo(id));
export const leaveGroup = (id) => run((api) => api.leaveGroupLive(id), () => leaveGroupDemo(id));
export const decideMember = (groupId, userId, action) => run((api) => api.decideMemberLive(groupId, userId, action), () => decideMemberDemo(groupId, userId, action));
export const addGroupPost = (groupId, content) => run((api) => api.addGroupPostLive(groupId, content), () => addGroupPostDemo(groupId, content));
export const dropGroupPost = (postId) => run((api) => api.dropGroupPostLive(postId), () => dropGroupPostDemo(postId));
export const pinGroupPost = (postId, on) => run((api) => api.pinGroupPostLive(postId, on), () => pinGroupPostDemo(postId, on));
export const createMeetup = (groupId, input) => run((api) => api.createMeetupLive(groupId, input), () => createMeetupDemo(groupId, input));
export const rsvpMeetup = (meetupId, going) => run((api) => api.rsvpMeetupLive(meetupId, going), () => rsvpMeetupDemo(meetupId, going));
export const cancelMeetup = (meetupId) => run((api) => api.cancelMeetupLive(meetupId), () => cancelMeetupDemo(meetupId));
export const shareGroupPin = (groupId, input) => run((api) => api.shareGroupPinLive(groupId, input), () => shareGroupPinDemo(groupId, input));
export const dropGroupPin = (pinId) => run((api) => api.dropGroupPinLive(pinId), () => dropGroupPinDemo(pinId));
export const reportGroup = (targetType, targetId, reason, details = '') => run((api) => api.reportGroupLive(targetType, targetId, reason, details), () => reportGroupDemo(targetType, targetId, reason, details));

/** Trả về danh sách nhóm gợi ý theo khu vực, ghim cá nhân và độ sôi động. */
export async function getRecommendedGroups(opts = {}) {
  const { items, isLocalPreview, isDemo: demo } = await listGroups();
  return { items: recommendGroups(items, { ...opts, area: opts.area ?? preferredArea() }), isLocalPreview, isDemo: demo };
}
