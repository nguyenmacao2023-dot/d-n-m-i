// Cửa vào dịch vụ Biên bản nhận phòng mức 2 (hai bên cùng xác nhận trên web, tương ứng supabase/proposals/bien_ban_phong.sql).
// Giữ nguyên cờ LIVE_READY.bienBanChung = false trên web chính cho tới khi giao diện mức 2 hoàn tất và SQL được chạy.
import { isDemo, hasFeature } from '../core/config.js';
import {
  listSharedRecordsDemo, getSharedRecordDemo, saveSharedRecordDemo, saveSharedItemDemo,
  dropSharedItemDemo, createInviteCodeDemo, joinByInviteCodeDemo, confirmSharedPhaseDemo, deleteSharedRecordDemo,
} from './demo/bien-ban-chung.js';

let localPreview = isDemo;
export const canUseSharedRecord = () => hasFeature('bienBanChung');
export const isSharedRecordLocalPreview = () => localPreview;
export const formatInviteCode = (code) => {
  const clean = String(code ?? '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12);
  return clean.match(/.{1,4}/g)?.join('-') ?? clean;
};

const live = () => import('./live/bien-ban-chung.js');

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

export async function listSharedRecords() {
  const items = await run((api) => api.listSharedRecordsLive(), () => listSharedRecordsDemo());
  return { items: Array.isArray(items) ? items : [], isLocalPreview: localPreview, isDemo };
}

export async function getSharedRecord(id) {
  const record = await run((api) => api.getSharedRecordLive(id), () => getSharedRecordDemo(id));
  return { record, isLocalPreview: localPreview, isDemo };
}

export const saveSharedRecord = (id, payload) => run((api) => api.saveSharedRecordLive(id, payload), () => saveSharedRecordDemo(id, payload));
export const saveSharedItem = (recordId, phase, slot, payload, opts = {}) => run((api) => api.saveSharedItemLive(recordId, phase, slot, payload, opts), () => saveSharedItemDemo(recordId, phase, slot, payload, opts));
export const dropSharedItem = (recordId, phase, slot, existingPhoto = null) => run((api) => api.dropSharedItemLive(recordId, phase, slot, existingPhoto), () => dropSharedItemDemo(recordId, phase, slot));
export const createInviteCode = (recordId) => run((api) => api.createInviteCodeLive(recordId), () => createInviteCodeDemo(recordId));
export const joinByInviteCode = (code) => run((api) => api.joinByInviteCodeLive(code), () => joinByInviteCodeDemo(code));
export const confirmSharedPhase = (recordId, phase) => run((api) => api.confirmSharedPhaseLive(recordId, phase), () => confirmSharedPhaseDemo(recordId, phase));
export const deleteSharedRecord = (recordId, photos = []) => run((api) => api.deleteSharedRecordLive(recordId, photos), () => deleteSharedRecordDemo(recordId));
