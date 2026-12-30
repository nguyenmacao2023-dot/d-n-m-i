// Lương thật của nghề mình ở chế độ Xem thử: SỐ MẪU do máy tự sinh (không phải lương của ai), bản báo của người xem thử chỉ lưu trên máy này và không gửi đi đâu.
// Cùng một phép tính với database thật (core/luong-nghe.js): ngưỡng 5 người, lùi khu vực, bỏ 5% hai đầu, làm tròn 100 MOP.
import { summarize } from '../../core/luong-nghe.js';
import { DEMO_PAY } from '../../data/luong-mau.js';
import { getUser } from '../session.js';
import { own, save } from './local.js';

const KEY = 'luongDemo';
const kept = () => own(KEY, []);
const rows = () => { const me = getUser()?.id; return [...DEMO_PAY, ...kept().map((r) => ({ ...r, userId: me, accountAt: '2026-01-01T00:00:00.000Z' }))]; };
export const view = async (job, area) => summarize(rows(), { job, area, me: getUser()?.id ?? null });
export const mine = async () => kept().map((r) => ({ ...r, counted: true }));
export async function put(data) { save(KEY, [...kept().filter((r) => r.job !== data.job), data].sort((a, b) => a.job.localeCompare(b.job))); }
export async function drop(job) { save(KEY, kept().filter((r) => r.job !== job)); }
