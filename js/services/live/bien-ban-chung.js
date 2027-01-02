// Biên bản nhận phòng mức 2 trên Supabase (supabase/proposals/bien_ban_phong.sql).
// Máy chủ chưa chạy bien_ban_phong.sql thì đánh dấu thiếu một lần và ném lỗi not_ready để tầng cửa vào tự rơi về bản chạy thử trên máy.
import * as api from '../supabase.js';
import { signPhotos, dropFiles } from './files.js';

const BUCKET = 'room-records';
let isMissing = false;
const missing = (error) => ['PGRST202', '42883'].includes(error?.code);
const notReady = () => Object.assign(new Error('not_ready'), { code: 'not_ready' });

async function call(name, args = {}) {
  if (isMissing) throw notReady();
  try {
    return await api.rpc(name, args);
  } catch (error) {
    if (missing(error)) { isMissing = true; throw notReady(); }
    throw error;
  }
}

function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

const photoPathFor = (recordId, slot) => {
  const cleanSlot = String(slot || 'item').replace(/[^a-z0-9-]/gi, '').slice(0, 20) || 'item';
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${recordId}/${cleanSlot}-${rand}.jpg`;
};

async function hydrateRecord(rec) {
  if (!rec || typeof rec !== 'object') return null;
  const items = Array.isArray(rec.items) ? rec.items : [];
  const paths = items.map((i) => i.photo).filter(Boolean);
  const url = paths.length ? await signPhotos(BUCKET, paths) : () => '';
  return {
    ...rec,
    items: items.map((i) => ({ ...i, photoUrl: i.photo ? url(i.photo) : '' })),
  };
}

export const listSharedRecordsLive = () => call('my_room_records', {});

export async function getSharedRecordLive(id) {
  const rec = await call('room_record_get', { p_record: id });
  return hydrateRecord(rec);
}

export const saveSharedRecordLive = (id, payload) => call('room_record_save', { p_id: id || null, p: payload });

export async function saveSharedItemLive(recordId, phase, slot, payload = {}, { photoBlob = null, photoDataUrl = '', existingPhoto = null } = {}) {
  let nextPhoto = payload.photo ?? existingPhoto ?? null;
  let uploaded = null;
  const blob = photoBlob || (typeof photoDataUrl === 'string' && photoDataUrl.startsWith('data:image/') ? toBlob(photoDataUrl) : null);
  if (blob) {
    uploaded = photoPathFor(recordId, slot);
    await api.uploadFile(BUCKET, uploaded, blob);
    nextPhoto = uploaded;
  } else if (payload.photo === null || photoDataUrl === '') {
    nextPhoto = null;
  }
  try {
    await call('room_record_item', {
      p_record: recordId,
      p_phase: phase,
      p_slot: slot,
      p: {
        name: payload.name ?? '',
        state: payload.state ?? '',
        note: payload.note ?? '',
        photo: nextPhoto,
      },
    });
    if (existingPhoto && existingPhoto !== nextPhoto) await dropFiles(BUCKET, [existingPhoto]);
    return { photo: nextPhoto };
  } catch (error) {
    if (uploaded) await dropFiles(BUCKET, [uploaded]);
    throw error;
  }
}

export async function dropSharedItemLive(recordId, phase, slot, existingPhoto = null) {
  await call('room_record_item_drop', { p_record: recordId, p_phase: phase, p_slot: slot });
  if (existingPhoto) await dropFiles(BUCKET, [existingPhoto]);
}

export const createInviteCodeLive = (recordId) => call('room_record_invite', { p_record: recordId });
export const joinByInviteCodeLive = (code) => call('room_record_join', { p_code: code });
export const confirmSharedPhaseLive = (recordId, phase) => call('room_record_confirm', { p_record: recordId, p_phase: phase });

export async function deleteSharedRecordLive(recordId, photos = []) {
  const validPhotos = (Array.isArray(photos) ? photos : []).filter(Boolean);
  if (validPhotos.length) await dropFiles(BUCKET, validPhotos);
  await call('room_record_delete', { p_record: recordId });
}
