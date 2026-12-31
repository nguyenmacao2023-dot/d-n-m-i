// Kho biên bản nhận phòng trên máy (IndexedDB). localStorage không đủ chỗ cho ảnh nên biên bản và ảnh đều nằm ở đây; không có gì gửi lên mạng.
// Hai ngăn: 'bien-ban' (một dòng một biên bản) và 'anh' (một dòng một ảnh, tệp ảnh giữ nguyên dạng Blob). Chế độ xem thử dùng kho riêng, không trộn với kho thật.
// Lỗi ném ra là StoreError có code: 'none' máy không cho dùng IndexedDB; 'full' máy hết chỗ; 'limit' vượt giới hạn dung lượng của tính năng; 'failed' lỗi khác.
import { isDemo } from '../core/config.js';
import { LIMITS, normalize, photoIds, bytesOf } from '../core/bien-ban.js';

const NAME = isDemo ? 'ctm17-bien-ban-thu' : 'ctm17-bien-ban';
const [RECORDS, PHOTOS] = ['bien-ban', 'anh'];

export class StoreError extends Error {
  constructor(code, cause) { super(code); this.code = code; this.cause = cause; }
}
const codeOf = (error) => (error instanceof StoreError ? error.code : error?.name === 'QuotaExceededError' ? 'full' : 'failed');
const wrap = (error) => (error instanceof StoreError ? error : new StoreError(codeOf(error), error));

let opening = null;
const open = () => (opening ??= new Promise((done, fail) => {
  if (!globalThis.indexedDB) { fail(new StoreError('none')); return; }
  let ask;
  try { ask = indexedDB.open(NAME, 1); } catch (error) { fail(new StoreError('none', error)); return; }
  ask.onupgradeneeded = () => { ask.result.createObjectStore(RECORDS, { keyPath: 'id' }); ask.result.createObjectStore(PHOTOS, { keyPath: 'id' }); };
  ask.onsuccess = () => { ask.result.onversionchange = () => { ask.result.close(); opening = null; }; done(ask.result); };
  ask.onerror = () => fail(new StoreError('none', ask.error));
  ask.onblocked = () => fail(new StoreError('failed'));
}).catch((error) => { opening = null; throw error; }));

/** Chạy work(ngăn...) trong một giao dịch; xong hẳn (đã ghi xuống máy) mới trả kết quả. Hết chỗ thì giao dịch hủy với QuotaExceededError. */
async function run(names, mode, work) {
  const db = await open();
  return new Promise((done, fail) => {
    let tx; let result;
    try { tx = db.transaction(names, mode); } catch (error) { fail(wrap(error)); return; }
    tx.oncomplete = () => done(result);
    tx.onabort = tx.onerror = () => fail(wrap(tx.error));
    try { result = work(...names.map((n) => tx.objectStore(n))); } catch (error) { try { tx.abort(); } catch { /* giao dịch đã hủy */ } fail(wrap(error)); }
  });
}
const read = (request) => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });

/** Mọi biên bản trên máy, mới sửa đứng trước. Dòng hỏng thì bỏ qua. */
export async function listRecords() {
  const rows = await run([RECORDS], 'readonly', (s) => read(s.getAll())).catch((error) => { throw wrap(error); });
  return rows.map(normalize).filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function getRecord(id) {
  return normalize(await run([RECORDS], 'readonly', (s) => read(s.get(id))).catch((error) => { throw wrap(error); }));
}
/** Ghi biên bản (tạo mới hoặc sửa chữ). drop: mã các ảnh xóa theo trong cùng giao dịch. */
export async function saveRecord(record, drop = []) {
  const next = { ...record, updatedAt: Date.now() };
  await run([RECORDS, PHOTOS], 'readwrite', (records, photos) => { records.put(next); for (const id of drop) photos.delete(id); });
  return next;
}
/** Ghi một ảnh mới cùng biên bản đã trỏ tới nó, và xóa ảnh cũ bị thay, trong MỘT giao dịch: hết chỗ giữa chừng thì không có gì đổi. */
export async function savePhoto(record, photo, drop = []) {
  const used = (await listRecords()).filter((r) => r.id !== record.id).reduce((sum, r) => sum + bytesOf(r), 0);
  if (used + bytesOf(record) > LIMITS.bytes) throw new StoreError('limit');
  const next = { ...record, updatedAt: Date.now() };
  await run([RECORDS, PHOTOS], 'readwrite', (records, photos) => { photos.put({ id: photo.id, record: record.id, blob: photo.blob }); records.put(next); for (const id of drop) photos.delete(id); });
  // Xin trình duyệt đừng tự dọn kho này khi máy chật. Không được cũng không sao.
  navigator.storage?.persist?.().catch(() => {});
  return next;
}
/** Tệp ảnh (Blob) hoặc null nếu ảnh không còn. */
export async function getPhoto(id) {
  const row = await run([PHOTOS], 'readonly', (s) => read(s.get(id))).catch((error) => { throw wrap(error); });
  return row?.blob instanceof Blob ? row.blob : null;
}
/** Xóa biên bản cùng mọi ảnh của nó. */
export async function deleteRecord(record) {
  await run([RECORDS, PHOTOS], 'readwrite', (records, photos) => { records.delete(record.id); for (const id of photoIds(record)) photos.delete(id); });
}
/** Tổng dung lượng ảnh biên bản trên máy, tính bằng byte. */
export const usedBytes = async () => (await listRecords()).reduce((sum, r) => sum + bytesOf(r), 0);
