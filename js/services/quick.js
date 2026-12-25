// Đăng nhanh không cần tài khoản (supabase/proposals/quick_posts.sql).
import * as api from './supabase.js';

export const sendQuick = ({ body, phone, images }) => api.rpc('submit_quick_post', { p_body: body, p_phone: phone, p_images: images }, { timeout: 60000 });
export const listQuick = () => api.rpc('admin_quick_posts', {});
export const deleteQuick = (id) => api.rpc('delete_quick_post', { p_id: id });
