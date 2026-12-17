// Đồng bộ đăng ký / đăng nhập tài khoản với bảng app_accounts trên Supabase + fallback localStorage
(function () {
  const LOCAL_KEY = "ctm_local_accounts_v2";
  const SESSION_KEY = "ctm_active_account_v2";

  function readLocalAccounts() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function writeLocalAccounts(list) {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  window.getActiveAccount = function () {
    if (window.CTM_CURRENT_ACCOUNT) return window.CTM_CURRENT_ACCOUNT;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const acc = JSON.parse(raw);
      window.CTM_CURRENT_ACCOUNT = acc;
      return acc;
    } catch (_) {
      return null;
    }
  };

  window.setActiveAccount = async function (acc) {
    window.CTM_CURRENT_ACCOUNT = acc || null;
    try {
      if (acc) localStorage.setItem(SESSION_KEY, JSON.stringify(acc));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}

    if (window.initMerchantOrderAlerts) {
      await window.initMerchantOrderAlerts(window.initSupabaseClient ? window.initSupabaseClient() : null, acc);
    }
  };

  window.registerAccountToSupabase = async function ({ username, password, display_name, shop_name, role = "user" }) {
    const cleanUser = String(username || "").trim().toLowerCase();
    const cleanName = String(display_name || cleanUser || "Thành viên").trim();
    const cleanShop = role === "merchant" ? String(shop_name || "").trim() : null;
    const merchantStatus = role === "merchant" ? "pending" : "none";

    const payload = {
      username: cleanUser,
      password_hash: String(password || ""),
      display_name: cleanName,
      shop_name: cleanShop || null,
      role,
      merchant_status: merchantStatus,
      is_online: true,
      last_seen_at: new Date().toISOString()
    };

    const client = window.initSupabaseClient ? window.initSupabaseClient() : null;
    if (client) {
      const { data, error } = await client
        .from("app_accounts")
        .insert([payload])
        .select()
        .single();

      if (error) {
        throw new Error(error.message || "Không thể lưu tài khoản lên Supabase");
      }

      const localList = readLocalAccounts().filter((x) => x.username !== cleanUser);
      localList.push(data);
      writeLocalAccounts(localList);
      await window.setActiveAccount(data);
      return data;
    }

    const localList = readLocalAccounts().filter((x) => x.username !== cleanUser);
    localList.push(payload);
    writeLocalAccounts(localList);
    await window.setActiveAccount(payload);
    return payload;
  };

  window.loginAccountFromSupabase = async function (username, password) {
    const cleanUser = String(username || "").trim().toLowerCase();
    const client = window.initSupabaseClient ? window.initSupabaseClient() : null;

    if (client) {
      const { data, error } = await client
        .from("app_accounts")
        .select("*")
        .eq("username", cleanUser)
        .maybeSingle();

      if (!error && data && data.password_hash === String(password || "")) {
        const { data: updated } = await client
          .from("app_accounts")
          .update({ is_online: true, last_seen_at: new Date().toISOString() })
          .eq("username", cleanUser)
          .select()
          .single();

        const finalAcc = updated || data;
        await window.setActiveAccount(finalAcc);
        return finalAcc;
      }
    }

    const found = readLocalAccounts().find(
      (x) => x.username === cleanUser && x.password_hash === String(password || "")
    );
    if (found) {
      await window.setActiveAccount(found);
      return found;
    }
    throw new Error("Sai tên đăng nhập hoặc mật khẩu");
  };
})();
