// Nhóm tương trợ trên Supabase (supabase/proposals/groups.sql).
// Máy chủ chưa chạy groups.sql thì đánh dấu thiếu một lần và ném lỗi not_ready để tầng dịch vụ tự lùi về bản chạy thử trên máy.
import * as api from '../supabase.js';

let isMissing = false;
const missing = (error) => ['PGRST202', '42883'].includes(error?.code);
const notReady = () => Object.assign(new Error('not_ready'), { code: 'not_ready' });

async function call(name, args) {
  if (isMissing) throw notReady();
  try {
    return await api.rpc(name, args);
  } catch (error) {
    if (missing(error)) { isMissing = true; throw notReady(); }
    throw error;
  }
}

export const listGroupsLive = ({ category = '', area = '', q = '', mine = false } = {}) => call('group_list', {
  p_category: category || null,
  p_area: area || null,
  p_q: q || null,
  p_mine: Boolean(mine),
});
export const getGroupLive = (id) => call('group_detail', { p_group: id });
export const createGroupLive = (input) => call('group_create', { p: input });
export const joinGroupLive = (id) => call('group_join', { p_group: id });
export const leaveGroupLive = (id) => call('group_leave', { p_group: id });
export const decideMemberLive = (groupId, userId, action) => call('group_decide_member', { p_group: groupId, p_user: userId, p_action: action });
export const addGroupPostLive = (groupId, content) => call('group_post_add', { p_group: groupId, p_content: content });
export const dropGroupPostLive = (postId) => call('group_post_drop', { p_post: postId });
export const pinGroupPostLive = (postId, on) => call('group_post_pin', { p_post: postId, p_pin: Boolean(on) });
export const createMeetupLive = (groupId, input) => call('group_meetup_create', { p_group: groupId, p: input });
export const rsvpMeetupLive = (meetupId, going) => call('group_meetup_rsvp', { p_meetup: meetupId, p_going: Boolean(going) });
export const cancelMeetupLive = (meetupId) => call('group_meetup_cancel', { p_meetup: meetupId });
export const shareGroupPinLive = (groupId, input) => call('group_pin_share', { p_group: groupId, p: input });
export const dropGroupPinLive = (pinId) => call('group_pin_drop', { p_pin: pinId });
export const reportGroupLive = (targetType, targetId, reason, details = '') => call('group_report', { p_target_type: targetType, p_target_id: targetId, p_reason: reason, p_details: details });
