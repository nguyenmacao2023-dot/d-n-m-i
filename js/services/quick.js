// Đăng nhanh không cần tài khoản (supabase/proposals/quick_posts.sql).
import * as api from './supabase.js';
import { CATEGORIES } from '../data/categories.js';

export const sendQuick = ({ body, phone, images }) => api.rpc('submit_quick_post', { p_body: body, p_phone: phone, p_images: images }, { timeout: 60000 });
export const listQuick = () => api.rpc('admin_quick_posts', {});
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
  return { values: { category, title: title.slice(0, 120), description: description.slice(0, 3000), price, currency, area, attributes }, warnings: ai.warnings };
}
