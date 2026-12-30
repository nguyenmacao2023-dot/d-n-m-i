// Tiến độ "Tuần đầu của bạn", chỉ nằm trên máy này: việc nào đã xong, và người dùng đã bấm Ẩn thẻ ở trang Đời sống chưa.
import { readStore, writeStore } from './storage.js';
import { WEEK_TASKS } from '../data/tuan-dau.js';

const KEY = 'tuan-dau';
const IDS = WEEK_TASKS.map((x) => x.id);
/** @returns {{ done: string[], hidden: boolean }} chỉ giữ mã việc còn trong danh sách. */
export function readWeek() {
  const v = readStore(KEY, null);
  const done = Array.isArray(v?.done) ? IDS.filter((id) => v.done.includes(id)) : [];
  return { done, hidden: v?.hidden === true };
}
const save = (state) => writeStore(KEY, { done: state.done, hidden: state.hidden });
/** Đánh dấu xong hoặc bỏ dấu một việc. Trả về false nếu máy không ghi được. */
export function markTask(id, on) {
  const state = readWeek();
  if (!IDS.includes(id)) return true;
  return save({ ...state, done: IDS.filter((x) => (x === id ? on : state.done.includes(x))) });
}
export const hideWeekCard = (hidden) => save({ ...readWeek(), hidden });
/** Số việc xong, tổng số, việc kế tiếp (null khi xong hết). */
export function weekProgress(state = readWeek()) {
  return { n: state.done.length, total: IDS.length, next: WEEK_TASKS.find((x) => !state.done.includes(x.id)) ?? null };
}
/** Thẻ ở trang Đời sống còn hiện: chưa bấm Ẩn và chưa xong hết. */
export const showsWeekCard = (state = readWeek()) => !state.hidden && state.done.length < IDS.length;
