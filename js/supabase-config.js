// Cấu hình kết nối Supabase cho Chợ Tốt Macao
const SUPABASE_CONFIG = {
  url: "https://uyasjutdzckjaifmmtck.supabase.co",
  anonKey: "sb_publishable_8Zm8my0QNZqS-UG5Ymm-Bw_llJdMoHz"
};

window.SUPABASE_CONFIG = SUPABASE_CONFIG;

function initSupabaseClient() {
  if (window.__supabaseClient) return window.__supabaseClient;
  if (!window.supabase || !window.supabase.createClient) {
    console.warn("[DB] Chưa tải SDK @supabase/supabase-js");
    return null;
  }
  const client = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  window.__supabaseClient = client;
  console.log("[DB] Đã kết nối Supabase thành công:", SUPABASE_CONFIG.url);
  return client;
}

window.initSupabaseClient = initSupabaseClient;
