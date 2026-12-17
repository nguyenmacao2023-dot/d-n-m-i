/**
 * CẤU HÌNH KẾT NỐI SUPABASE CHO CHỢ TỐT MACAO
 * Thay YOUR_SUPABASE_URL và YOUR_SUPABASE_ANON_KEY bằng thông tin trong Supabase -> Settings -> API
 */
window.SUPABASE_CONFIG = {
  url: localStorage.getItem('CTM_SUPABASE_URL') || 'https://YOUR_PROJECT_ID.supabase.co',
  anonKey: localStorage.getItem('CTM_SUPABASE_ANON_KEY') || 'YOUR_SUPABASE_ANON_KEY',
};

window.initSupabaseClient = function () {
  if (!window.supabase || !window.supabase.createClient) {
    console.warn('[DB] Chưa tải được thư viện @supabase/supabase-js CDN.');
    return null;
  }
  const { url, anonKey } = window.SUPABASE_CONFIG;
  if (!url || !anonKey || url.includes('YOUR_PROJECT_ID')) {
    console.info('[DB] Đang chạy chế độ offline/localStorage. Hãy điền URL & Anon Key trong js/supabase-config.js để đồng bộ Supabase.');
    return null;
  }
  window.sb = window.supabase.createClient(url, anonKey);
  console.info('[DB] Đã kết nối Supabase thành công:', url);
  return window.sb;
};
