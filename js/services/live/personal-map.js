// Bản đồ cá nhân trên tài khoản Supabase (supabase/proposals/personal_pins.sql).
// Máy chủ chưa chạy personal_pins.sql thì đánh dấu thiếu một lần để ứng dụng tự lùi về lưu trên máy.
import * as api from '../supabase.js';
import { requireUser } from '../session.js';
import { signPhotos, dropFiles } from './files.js';
import { normalizeCloudPin } from '../../core/ban-do-ca-nhan.js';

const BUCKET = 'personal-pins';
let isMissing = false;
const missing = (error) => ['PGRST202', '42883'].includes(error?.code);

function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

async function hydrate(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const paths = list.map((r) => r.photo_path).filter(Boolean);
  const url = paths.length ? await signPhotos(BUCKET, paths) : () => '';
  return list.map((r) => normalizeCloudPin(r, r.photo_path ? url(r.photo_path) : '')).filter(Boolean);
}

export const isCloudMissing = () => isMissing;

export async function fetchPins() {
  if (isMissing) return { ready: false, pins: [] };
  try {
    const rows = await api.rpc('my_personal_pins', {});
    return { ready: true, pins: await hydrate(rows) };
  } catch (error) {
    if (missing(error)) { isMissing = true; return { ready: false, pins: [] }; }
    throw error;
  }
}

export async function savePin(input, { existingPhotoPath = null } = {}) {
  if (isMissing) return { ready: false, pin: null };
  const me = requireUser();
  let nextPath = existingPhotoPath || null;
  let uploadedPath = null;
  const photo = input.photo;
  if (typeof photo === 'string' && photo.startsWith('data:image/')) {
    uploadedPath = `${me.id}/${crypto.randomUUID()}.jpg`;
    await api.uploadFile(BUCKET, uploadedPath, toBlob(photo));
    nextPath = uploadedPath;
  } else if (photo === '') {
    nextPath = null;
  }

  try {
    const row = await api.rpc('save_personal_pin', {
      p_id: input.id || null,
      p: {
        title: input.title,
        kind: input.kind,
        note: input.note ?? '',
        lat: input.lat,
        lng: input.lng,
        area: input.area ?? '',
        remind_on: input.remindOn || '',
        source_ref: input.sourceRef || '',
        photo_path: nextPath,
      },
    });
    if (existingPhotoPath && existingPhotoPath !== nextPath) await dropFiles(BUCKET, [existingPhotoPath]);
    const photoUrl = typeof photo === 'string' && photo.startsWith('data:image/') ? photo : (nextPath ? (await signPhotos(BUCKET, [nextPath]))(nextPath) : '');
    return { ready: true, pin: normalizeCloudPin(row, photoUrl) };
  } catch (error) {
    if (uploadedPath) await dropFiles(BUCKET, [uploadedPath]);
    if (missing(error)) { isMissing = true; return { ready: false, pin: null }; }
    throw error;
  }
}

export async function deletePin(id, photoPath = null) {
  if (isMissing) return { ready: false, ok: false };
  try {
    const ok = await api.rpc('delete_personal_pin', { p_id: id });
    if (photoPath) await dropFiles(BUCKET, [photoPath]);
    return { ready: true, ok: Boolean(ok) };
  } catch (error) {
    if (missing(error)) { isMissing = true; return { ready: false, ok: false }; }
    throw error;
  }
}

export async function mergePins(localPins) {
  if (isMissing) return { ready: false, added: 0, total: 0, pins: [] };
  try {
    const payload = localPins.slice(0, 50).map((p) => ({
      title: p.title,
      kind: p.kind,
      note: p.note ?? '',
      lat: p.lat,
      lng: p.lng,
      area: p.area ?? '',
      remind_on: p.remindOn || '',
      source_ref: p.sourceRef || '',
    }));
    const res = await api.rpc('merge_personal_pins', { p_pins: payload });
    return { ready: true, added: Number(res?.added) || 0, total: Number(res?.total) || 0, pins: await hydrate(res?.pins) };
  } catch (error) {
    if (missing(error)) { isMissing = true; return { ready: false, added: 0, total: 0, pins: [] }; }
    throw error;
  }
}
