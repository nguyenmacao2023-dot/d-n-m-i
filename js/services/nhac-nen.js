// Cửa vào nhắc hạn giấy tờ và mốc tỷ giá nền (opt-in qua thông báo đẩy).
// Tự động rơi về dữ liệu lưu trên máy (mine.js / canh-bao-ty-gia.js) khi xem thử, chưa đăng nhập, cờ tắt, hoặc máy chủ chưa chạy personal_alerts_push.sql.
import { isDemo, hasFeature } from '../core/config.js';
import { readPapers, writePapers, MAX_PAPERS } from '../core/mine.js';
import { listRateAlerts, saveRateAlert, removeRateAlert } from '../core/canh-bao-ty-gia.js';
import { getUser } from './session.js';
import { rpc } from './supabase.js';

let localPreview = isDemo;

const isMissingRpc = (err) => {
  const code = String(err?.code ?? '');
  const msg = String(err?.message ?? '');
  return code === 'PGRST202' || code === '42883' || /Could not find the function|does not exist/i.test(msg);
};

export const canUseBackgroundAlerts = () => hasFeature('nhacNen') && !isDemo && Boolean(getUser()?.id);
export const isBackgroundAlertsLocalPreview = () => localPreview || !canUseBackgroundAlerts();

async function tryCloud(fn, fallbackFn) {
  if (localPreview || !canUseBackgroundAlerts()) {
    return { items: await fallbackFn(), isLocalPreview: true };
  }
  try {
    return { items: await fn(), isLocalPreview: false };
  } catch (err) {
    if (isMissingRpc(err)) {
      localPreview = true;
      return { items: await fallbackFn(), isLocalPreview: true };
    }
    throw err;
  }
}

const localPapers = () => readPapers().map((p) => ({
  id: p.id, local_id: p.id, name: p.name, kind: p.kind, due_on: p.date, enabled: true,
}));

const upsertLocalPaper = (input) => {
  const localId = String(input?.local_id ?? input?.id ?? `paper-${Date.now().toString(36)}`);
  const due = String(input?.due_on ?? input?.date ?? '');
  const name = String(input?.name ?? '').trim().slice(0, 60);
  const kind = String(input?.kind ?? 'khac').slice(0, 40);
  const all = readPapers();
  const next = [{ id: localId, kind, date: due, name }, ...all.filter((x) => x.id !== localId)].slice(0, MAX_PAPERS);
  writePapers(next);
  return { id: localId, local_id: localId, name, kind, due_on: due, enabled: input?.enabled !== false };
};

const dropLocalPaper = (localId) => {
  const all = readPapers();
  const next = all.filter((x) => x.id !== localId);
  writePapers(next);
  return next.length < all.length;
};

const localRates = () => listRateAlerts().map((a) => ({
  id: a.id, local_id: a.id, code: a.code, to: a.to, direction: a.direction, target: a.target, enabled: true,
}));

export const listCloudPaperReminders = () => tryCloud(
  () => rpc('my_paper_reminders', {}),
  localPapers,
);

const makeLocalId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const saveCloudPaperReminder = (input) => {
  const localId = String(input?.local_id ?? input?.id ?? '').trim() || makeLocalId('paper');
  const next = { ...input, local_id: localId };
  return tryCloud(
    () => rpc('save_paper_reminder', {
      p: {
        local_id: localId,
        name: String(input?.name ?? ''),
        kind: String(input?.kind ?? 'khac'),
        due_on: String(input?.due_on ?? input?.date ?? ''),
        enabled: input?.enabled !== false,
      },
    }),
    () => upsertLocalPaper(next),
  );
};

export const deleteCloudPaperReminder = (localId) => tryCloud(
  () => rpc('delete_paper_reminder', { p_local_id: String(localId ?? '') }),
  () => dropLocalPaper(String(localId ?? '')),
);

export const listCloudRateAlerts = () => tryCloud(
  () => rpc('my_rate_alerts', {}),
  localRates,
);

export const saveCloudRateAlert = (input) => {
  const localId = String(input?.local_id ?? input?.id ?? '').trim() || makeLocalId('fx');
  const next = { ...input, local_id: localId };
  return tryCloud(
    () => rpc('save_rate_alert', {
      p: {
        local_id: localId,
        code: String(input?.code ?? 'MOP'),
        to: String(input?.to ?? 'VND'),
        direction: String(input?.direction ?? ''),
        target: Number(input?.target),
        enabled: input?.enabled !== false,
      },
    }),
    () => {
      const res = saveRateAlert({ ...next, id: localId });
      if (!res.ok) throw new Error(res.error);
      const a = res.item;
      return { id: a.id, local_id: a.id, code: a.code, to: a.to, direction: a.direction, target: a.target, enabled: true };
    },
  );
};

export const deleteCloudRateAlert = (localId) => tryCloud(
  () => rpc('delete_rate_alert', { p_local_id: String(localId ?? '') }),
  () => {
    const before = listRateAlerts().length;
    const after = removeRateAlert(String(localId ?? '')).length;
    return after < before;
  },
);

/** Đồng bộ toàn bộ nhắc giấy tờ và mốc tỷ giá đang lưu trên máy lên tài khoản (opt-in). */
export async function syncBackgroundAlertsToCloud() {
  if (localPreview || !canUseBackgroundAlerts()) {
    return { ok: false, syncedPapers: 0, syncedRates: 0, isLocalPreview: true };
  }
  const papers = readPapers();
  const rates = listRateAlerts();
  let syncedPapers = 0;
  let syncedRates = 0;
  for (const p of papers) {
    const res = await saveCloudPaperReminder({ local_id: p.id, name: p.name, kind: p.kind, due_on: p.date, enabled: true });
    if (res.isLocalPreview) return { ok: false, syncedPapers, syncedRates, isLocalPreview: true };
    syncedPapers += 1;
  }
  for (const a of rates) {
    const res = await saveCloudRateAlert({ local_id: a.id, code: a.code, to: a.to, direction: a.direction, target: a.target, enabled: true });
    if (res.isLocalPreview) return { ok: false, syncedPapers, syncedRates, isLocalPreview: true };
    syncedRates += 1;
  }
  return { ok: true, syncedPapers, syncedRates, isLocalPreview: false };
}
