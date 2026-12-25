// Đăng nhanh không cần tài khoản (supabase/proposals/quick_posts.sql).
import * as api from './supabase.js';
import { findPhotos } from './photo-split.js';
import { CATEGORIES } from '../data/categories.js';

export const sendQuick = ({ body, phone, images, shots, seller, source }) => api.rpc('submit_quick_post', { p_body: body, p_phone: phone, p_images: images, p_shots: shots, p_seller: seller, p_source: source }, { timeout: 60000 });
export const listQuick = () => api.rpc('admin_quick_posts', {});
// Chỉ lấy mã tin để đếm, không tải ảnh. Lỗi thì coi như 0 để trang vẫn mở.
export const countQuick = () => api.rpc('admin_quick_posts?select=id', {}).then((rows) => rows.length, () => 0);
export const deleteQuick = (id) => api.rpc('delete_quick_post', { p_id: id });

/** Bản viết của AI, đã lọc theo đúng danh mục và lựa chọn của form. Trả về { values, warnings }. */
export async function draftQuick(id) {
  const categories = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, fields: c.fields.map(({ key, label, type, options }) => ({ key, label, type, options })) }));
  const ai = await api.writePost({ id, categories });
  const fields = CATEGORIES.find((c) => c.slug === ai.category)?.fields ?? [];
  const attributes = {};
  for (const { key, value } of ai.attributes) {
    const f = fields.find((x) => x.key === key);
    if (!f || !value) continue;
    if (f.type === 'checks') attributes[key] = value.split(',').map((v) => v.trim()).filter((v) => f.options.includes(v));
    else if (f.type !== 'select' || f.options.includes(value)) attributes[key] = value;
  }
  const { category, title, description, price, currency, area } = ai;
  // Không phải tin rao thì không chọn sẵn danh mục, để không lỡ tay đăng vào chợ.
  return { verdict: ai.verdict, askMessage: ai.ask_message, values: { category: ai.verdict === 'not_listing' ? '' : category, title: title.slice(0, 120), description: description.slice(0, 3000), price, currency, area, attributes }, warnings: ai.warnings, crops: ai.crops ?? [], postedAt: ai.posted_at ?? '' };
}

/** Cắt phần ảnh chụp đồ, phòng ra khỏi ảnh màn hình theo khung (điểm ảnh) AI chỉ. Khung quá nhỏ hoặc sai thì bỏ. */
export async function cropShots(shots, crops) {
  const out = [];
  for (const { shot, x1, y1, x2, y2 } of crops) {
    if (!shots[shot]) continue;
    const img = new Image();
    img.src = shots[shot];
    await img.decode();
    const [left, top] = [Math.max(0, x1), Math.max(0, y1)];
    const [w, h] = [Math.min(img.width, x2) - left, Math.min(img.height, y2) - top];
    if (w < 80 || h < 80) continue;
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    canvas.getContext('2d').drawImage(img, left, top, w, h, 0, 0, w, h);
    out.push(canvas.toDataURL('image/jpeg', 0.82));
  }
  return out;
}

/** Khi chưa có AI: tìm khung các ảnh trong ảnh màn hình, cùng dạng với crops của AI. Dò trên bản thu nhỏ cho nhanh. */
export async function findCrops(shots) {
  const out = [];
  for (const [shot, src] of shots.entries()) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const k = Math.min(1, 360 / img.width);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const b of findPhotos(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)) {
      out.push({ shot, x1: Math.round(b.x1 / k), y1: Math.round(b.y1 / k), x2: Math.round(b.x2 / k), y2: Math.round(b.y2 / k) });
    }
  }
  return out;
}
