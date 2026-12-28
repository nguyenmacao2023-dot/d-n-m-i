// Câu Sen trả lời sai mà người dùng tự bấm gửi về (supabase/proposals/sen_wrong.sql). Không bấm thì không gửi gì.
import { isDemo, hasFeature } from '../core/config.js';
import * as api from './supabase.js';

export const canReport = () => !isDemo && hasFeature('saiRoi');
export const NOTE_MAX = 300;
export const reportSen = ({ question, answer, note = '' }) => api.rpc('report_sen', { p_question: question.slice(0, 500), p_answer: answer.slice(0, 1500), p_note: note.trim() });
const missing = (error) => ['PGRST202', '42883'].includes(error.code); // máy chủ chưa có hàm
/** Quản trị viên: các câu chờ xem, mới nhất trước; null khi máy chủ chưa có phần này. */
export const listWrong = async () => (canReport() ? (await api.rpc('sen_wrong_list', {}).catch((error) => { if (missing(error)) return null; throw error; }))?.map((r) => ({ id: r.id, question: r.question, answer: r.answer, note: r.note ?? '', createdAt: r.created_at })) ?? null : null);
export const dropWrong = (id) => api.rpc('sen_wrong_done', { p_id: id });
