// Cửa vào dữ liệu Bản đồ cá nhân: tự chọn đồng bộ tài khoản (personal_pins.sql) hoặc lưu cục bộ trên máy.
// Khi chưa đăng nhập, ở chế độ Xem thử, tắt cờ banDoDongBo, hoặc máy chủ chưa chạy personal_pins.sql thì dùng bản lưu trên máy.
import { isDemo, hasFeature } from '../core/config.js';
import { writeStore } from '../core/storage.js';
import { getUser, onSessionChange } from './session.js';
import {
  MAX_LOCAL_PINS, MAX_CLOUD_PINS,
  validatePin, localPinsToMerge, clearLocalPins,
} from '../core/ban-do-ca-nhan.js';
import { loadLocal, saveLocal, removeLocal, findLocalBySource } from './demo/personal-map.js';

const CLOUD_CACHE_KEY = 'my-pins-cloud-cache';
let cachedCloud = null; // { userId, pins }
const setCloudCache = (userId, pins) => {
  cachedCloud = { userId, pins };
  writeStore(CLOUD_CACHE_KEY, {
    userId,
    pins: pins.map(({ id, title, kind, remindOn, area }) => ({ id, title, kind, remindOn, area })),
  });
};
onSessionChange(() => {
  cachedCloud = null;
  writeStore(CLOUD_CACHE_KEY, null);
});

const canSync = () => !isDemo && Boolean(getUser()) && hasFeature('banDoDongBo');
const live = () => import('./live/personal-map.js');

export async function loadPins() {
  if (!canSync()) {
    return { ...loadLocal(), pendingMergeCount: 0, isDemo };
  }
  const user = getUser();
  try {
    const api = await live();
    const res = await api.fetchPins();
    if (!res.ready) return { ...loadLocal(), pendingMergeCount: 0, isDemo: false };
    setCloudCache(user.id, res.pins);
    return {
      mode: 'cloud',
      max: MAX_CLOUD_PINS,
      pins: res.pins,
      pendingMergeCount: localPinsToMerge().length,
      isDemo: false,
    };
  } catch (error) {
    console.warn('Bản đồ cá nhân (đồng bộ):', error?.message);
    return { ...loadLocal(), pendingMergeCount: 0, isDemo: false, syncError: true };
  }
}

export async function savePin(input, existing = null) {
  if (!canSync()) return { ...saveLocal(input), mode: 'local', max: MAX_LOCAL_PINS };
  const user = getUser();
  const existingCount = cachedCloud?.userId === user.id ? cachedCloud.pins.length : 0;
  const check = validatePin(input, { existingCount, isEdit: Boolean(existing?.id), max: MAX_CLOUD_PINS });
  if (!check.ok) return { ok: false, error: check.error, pin: null, mode: 'cloud', max: MAX_CLOUD_PINS };
  try {
    const api = await live();
    const res = await api.savePin(
      { ...check.value, id: existing?.id ?? null, photo: input.photo },
      { existingPhotoPath: existing?.photoPath || null },
    );
    if (!res.ready) return { ...saveLocal(input), mode: 'local', max: MAX_LOCAL_PINS };
    const saved = res.pin;
    if (cachedCloud?.userId === user.id) {
      setCloudCache(
        user.id,
        existing?.id
          ? cachedCloud.pins.map((p) => (p.id === saved.id ? saved : p))
          : [saved, ...cachedCloud.pins],
      );
    }
    return { ok: true, error: '', pin: saved, mode: 'cloud', max: MAX_CLOUD_PINS };
  } catch (error) {
    if (error?.code === 'CB043') return { ok: false, error: 'full', pin: null, mode: 'cloud', max: MAX_CLOUD_PINS };
    if (error?.code === '22023') return { ok: false, error: 'pin', pin: null, mode: 'cloud', max: MAX_CLOUD_PINS };
    return { ok: false, error: 'network', message: error?.message, pin: null, mode: 'cloud', max: MAX_CLOUD_PINS };
  }
}

export async function removePin(pin) {
  if (!pin?.id) return { ok: false, mode: 'local' };
  if (!canSync()) return { ok: removeLocal(pin.id), mode: 'local' };
  const user = getUser();
  try {
    const api = await live();
    const res = await api.deletePin(pin.id, pin.photoPath || null);
    if (!res.ready) return { ok: removeLocal(pin.id), mode: 'local' };
    if (cachedCloud?.userId === user.id) {
      setCloudCache(user.id, cachedCloud.pins.filter((p) => p.id !== pin.id));
    }
    return { ok: res.ok, mode: 'cloud' };
  } catch (error) {
    console.warn('Xóa ghim cá nhân:', error?.message);
    return { ok: false, mode: 'cloud' };
  }
}

export async function mergeLocalPins() {
  if (!canSync()) return { ok: false, added: 0, total: 0, pins: [] };
  const local = localPinsToMerge();
  if (!local.length) return { ok: true, added: 0, total: cachedCloud?.pins?.length ?? 0, pins: cachedCloud?.pins ?? [] };
  const user = getUser();
  try {
    const api = await live();
    const res = await api.mergePins(local);
    if (!res.ready) return { ok: false, added: 0, total: 0, pins: [] };
    clearLocalPins();
    setCloudCache(user.id, res.pins);
    return { ok: true, added: res.added, total: res.total, pins: res.pins };
  } catch (error) {
    return { ok: false, message: error?.message, added: 0, total: 0, pins: [] };
  }
}

export async function findSavedSource(sourceRef) {
  if (!sourceRef) return null;
  if (!canSync()) return findLocalBySource(sourceRef);
  const user = getUser();
  if (cachedCloud?.userId === user.id) {
    return cachedCloud.pins.find((p) => p.sourceRef === sourceRef) ?? null;
  }
  const loaded = await loadPins();
  return loaded.pins.find((p) => p.sourceRef === sourceRef) ?? null;
}

export async function quickSavePlace(input) {
  if (input.sourceRef) {
    const held = await findSavedSource(input.sourceRef);
    if (held) return { ok: true, already: true, pin: held, mode: canSync() ? 'cloud' : 'local', max: canSync() ? MAX_CLOUD_PINS : MAX_LOCAL_PINS };
  }
  return savePin({ ...input, photo: '' }, null);
}
