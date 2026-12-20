// V11 SHOWCASE MODE: Tắt thông báo/polling đơn hàng phức tạp
if (window.SHOWCASE_MODE) {
  window.openMerchantOrdersPanel = function () {
    if (window.AppCore && AppCore.showToast) {
      AppCore.showToast('Chế độ trưng bày: khách liên hệ trực tiếp qua SĐT/Zalo.');
    }
  };
  console.log('[Showcase Mode] Đã tắt thông báo đơn hàng phức tạp.');
} else {
// Luồng tạo đơn hàng, nhận thông báo realtime & xem danh sách đơn cho tài khoản Tiểu thương
(function () {
  let merchantChannel = null;
  let activeAccount = null;

  function ensureMerchantModal() {
    if (document.getElementById("ctm-merchant-orders-modal")) return;

    const modal = document.createElement("div");
    modal.id = "ctm-merchant-orders-modal";
    modal.className = "fixed inset-0 z-50 hidden items-center justify-center bg-black/70 p-4";
    modal.innerHTML = `
      <div class="w-full max-w-2xl rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 shadow-2xl overflow-hidden">
        <div class="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-emerald-950/60">
          <div>
            <h3 id="ctm-merchant-modal-title" class="text-lg font-bold text-amber-300">Đơn hàng & Thông báo tiệm</h3>
            <p id="ctm-merchant-modal-subtitle" class="text-xs text-slate-300 mt-0.5"></p>
          </div>
          <button type="button" onclick="closeMerchantOrdersPanel()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold">
            Đóng
          </button>
        </div>
        <div id="ctm-merchant-orders-body" class="p-5 max-h-[70vh] overflow-y-auto space-y-3 text-sm">
          <div class="text-slate-400">Đang tải dữ liệu...</div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function buildMerchantFilter(query, account) {
    const conditions = [];
    if (account.username) conditions.push(`merchant_username.eq.${account.username}`);
    if (account.shop_name) conditions.push(`shop_name.eq.${account.shop_name}`);
    if (!conditions.length) return query;
    return query.or(conditions.join(","));
  }

  async function refreshMerchantBadge(client, account) {
    const badge = document.getElementById("merchant-order-badge");
    if (!badge || !client || !account) return;

    const conditions = [];
    if (account.username) conditions.push(`recipient_username.eq.${account.username}`);
    if (account.shop_name) conditions.push(`shop_name.eq.${account.shop_name}`);
    if (!conditions.length) {
      badge.textContent = "0";
      return;
    }

    const { count, error } = await client
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false)
      .or(conditions.join(","));

    if (!error) {
      badge.textContent = String(count || 0);
    }
  }

  window.submitMarketOrderToMerchant = async function (orderInput) {
    const client = window.initSupabaseClient ? window.initSupabaseClient() : null;
    if (!client) throw new Error("Chưa kết nối được Supabase");

    const subtotal = Number(orderInput.subtotal_mop ?? orderInput.total_mop ?? 0);
    const discount = Number(orderInput.discount_mop ?? 0);
    const total = Number(orderInput.total_mop ?? Math.max(0, subtotal - discount));

    const payload = {
      customer_name: orderInput.customer_name || "Khách hàng",
      customer_phone: orderInput.customer_phone || "",
      delivery_address: orderInput.delivery_address || "",
      shop_name: orderInput.shop_name || "Gian 1: Sạp Rau Củ & Trứng Taipa",
      merchant_username: orderInput.merchant_username || "thuonggia1",
      items: orderInput.items || [],
      subtotal_mop: subtotal,
      discount_mop: discount,
      total_mop: total,
      exchange_rate_vnd: Number(orderInput.exchange_rate_vnd || 3160),
      coupon_code: orderInput.coupon_code || null,
      note: orderInput.note || "",
      status: "pending"
    };

    const { data, error } = await client
      .from("market_orders")
      .insert([payload])
      .select()
      .single();

    if (error) {
      throw new Error(error.message || "Không thể đặt đơn hàng");
    }
    return data;
  };

  window.openMerchantOrdersPanel = async function () {
    ensureMerchantModal();
    const modal = document.getElementById("ctm-merchant-orders-modal");
    const body = document.getElementById("ctm-merchant-orders-body");
    const subtitle = document.getElementById("ctm-merchant-modal-subtitle");
    const client = window.initSupabaseClient ? window.initSupabaseClient() : null;
    const account = activeAccount || (window.getActiveAccount ? window.getActiveAccount() : null);

    if (!modal || !body) return;
    modal.classList.remove("hidden");
    modal.classList.add("flex");

    if (!account || account.role !== "merchant") {
      subtitle.textContent = "Chế độ tài khoản tiểu thương";
      body.innerHTML = '<div class="text-amber-300">Vui lòng đăng nhập bằng tài khoản tiểu thương để xem đơn của tiệm.</div>';
      return;
    }

    subtitle.textContent = `${account.display_name} • ${account.shop_name || "@" + account.username}`;
    body.innerHTML = '<div class="text-slate-400">Đang tải danh sách đơn hàng...</div>';

    if (!client) {
      body.innerHTML = '<div class="text-rose-400">Chưa kết nối được Supabase.</div>';
      return;
    }

    let ordersQuery = client
      .from("market_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    ordersQuery = buildMerchantFilter(ordersQuery, account);

    const { data: orders, error } = await ordersQuery;

    const notifConds = [];
    if (account.username) notifConds.push(`recipient_username.eq.${account.username}`);
    if (account.shop_name) notifConds.push(`shop_name.eq.${account.shop_name}`);
    if (notifConds.length) {
      await client
        .from("notifications")
        .update({ is_read: true })
        .eq("is_read", false)
        .or(notifConds.join(","));
      await refreshMerchantBadge(client, account);
    }

    if (error) {
      body.innerHTML = `<div class="text-rose-400">Lỗi tải đơn hàng: ${error.message}</div>`;
      return;
    }

    if (!orders || !orders.length) {
      body.innerHTML = '<div class="rounded-xl bg-slate-800/70 p-4 text-slate-300">Chưa có đơn hàng nào gửi tới gian hàng của bạn.</div>';
      return;
    }

    body.innerHTML = orders
      .map((ord) => {
        const itemsText = Array.isArray(ord.items)
          ? ord.items.map((it) => `${it.name || it.name_vi || "Món"} x${it.qty || 1}`).join(", ")
          : "";
        return `
          <div class="rounded-xl bg-slate-800/90 border border-slate-700 p-4 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-amber-300">${ord.order_code || "Đơn mới"}</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                ${ord.status || "pending"}
              </span>
            </div>
            <div class="text-slate-200">Khách: <b>${ord.customer_name || "Khách hàng"}</b> • SĐT: <b>${ord.customer_phone || "—"}</b></div>
            <div class="text-slate-300">Địa chỉ: ${ord.delivery_address || "—"}</div>
            ${itemsText ? `<div class="text-slate-300">Món đặt: ${itemsText}</div>` : ""}
            <div class="text-emerald-300 font-bold pt-1">Tổng tiền: ${ord.total_mop || 0} MOP</div>
          </div>
        `;
      })
      .join("");
  };

  window.closeMerchantOrdersPanel = function () {
    const modal = document.getElementById("ctm-merchant-orders-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  };

  window.initMerchantOrderAlerts = async function (supabaseClient, currentAccount) {
    const client = supabaseClient || (window.initSupabaseClient ? window.initSupabaseClient() : null);
    const account = currentAccount || activeAccount || (window.getActiveAccount ? window.getActiveAccount() : null);
    const btn = document.getElementById("btn-merchant-orders");

    activeAccount = account;
    window.CTM_CURRENT_ACCOUNT = account;

    if (!btn) return;
    if (!account || account.role !== "merchant") {
      btn.classList.add("hidden");
      return;
    }

    btn.classList.remove("hidden");
    if (!client) return;

    await refreshMerchantBadge(client, account);

    if (merchantChannel) {
      await client.removeChannel(merchantChannel);
      merchantChannel = null;
    }

    merchantChannel = client
      .channel("merchant-orders-live-" + account.username)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        async (payload) => {
          const row = payload.new || {};
          const matchesUser = row.recipient_username && row.recipient_username === account.username;
          const matchesShop = row.shop_name && account.shop_name && row.shop_name === account.shop_name;

          if (matchesUser || matchesShop) {
            await refreshMerchantBadge(client, account);
            alert(`🔔 ${row.title}\n${row.body}`);
          }
        }
      )
      .subscribe();
  };

  window.addEventListener("DOMContentLoaded", () => {
    const acc = window.getActiveAccount ? window.getActiveAccount() : null;
    if (acc && acc.role === "merchant") {
      window.initMerchantOrderAlerts(window.initSupabaseClient ? window.initSupabaseClient() : null, acc);
    }
  });
})();

}
