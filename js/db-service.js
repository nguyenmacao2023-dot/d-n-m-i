/**
 * CHỢ TỐT MACAO - UNIFIED DATABASE SERVICE (Supabase + Realtime + LocalStorage Fallback)
 */
(function () {
  const DB = {
    client: null,

    init() {
      this.client = window.initSupabaseClient ? window.initSupabaseClient() : null;
      if (this.client) {
        this.subscribeRealtime();
      }
      return this.client;
    },

    isConnected() {
      return Boolean(this.client);
    },

    // --- LISTINGS ---
    async fetchListings() {
      if (!this.client) return null;
      const { data, error } = await this.client
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },

    async createListing(listing) {
      if (!this.client) return null;
      const { data, error } = await this.client
        .from('listings')
        .insert(listing)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    // --- MARKET ORDERS ---
    async createOrder(orderPayload) {
      if (!this.client) return null;
      const { data, error } = await this.client
        .from('market_orders')
        .insert(orderPayload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async fetchOrders() {
      if (!this.client) return null;
      const { data, error } = await this.client
        .from('market_orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },

    // --- BULLETIN & REVIEWS ---
    async createReview(review) {
      if (!this.client) return null;
      const { data, error } = await this.client
        .from('reviews')
        .insert(review)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    // --- NOTIFICATIONS (Realtime cho Admin) ---
    async fetchNotifications(role = 'admin', limit = 30) {
      if (!this.client) return [];
      const { data, error } = await this.client
        .from('notifications')
        .select('*')
        .eq('target_role', role)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },

    subscribeRealtime() {
      if (!this.client) return;
      this.client
        .channel('ctm-realtime-admin')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications' },
          (payload) => {
            const note = payload.new;
            if (typeof window.showToast === 'function') {
              window.showToast(`🔔 ${note.title}: ${note.body}`);
            } else {
              console.log('[Realtime Notification]', note);
            }
            window.dispatchEvent(new CustomEvent('ctm:notification', { detail: note }));
          }
        )
        .subscribe();
    },
  };

  window.CTM_DB = DB;
  document.addEventListener('DOMContentLoaded', () => DB.init());
})();
