// =========================================================================
// CHỢ TỐT MACAO — DEEP DATABASE SERVICE V9 (Supabase + Realtime + Auto Sync)
// Khớp 100% với schema_complete_merchant_alerts.sql
// =========================================================================

const __sbCfg = window.SUPABASE_CONFIG || {};
const __sbUrl = __sbCfg.url || window.SUPABASE_URL || '';
const __sbKey = __sbCfg.anonKey || window.SUPABASE_ANON_KEY || '';

window.DB_ENABLED = !!(
  __sbUrl &&
  __sbKey &&
  (typeof window.initSupabaseClient === 'function' || (window.supabase && window.supabase.createClient)) &&
  !String(__sbUrl).includes('YOUR_PROJECT') &&
  !String(__sbKey).includes('YOUR_ANON_KEY')
);

window.db = window.DB_ENABLED
  ? (typeof window.initSupabaseClient === 'function'
      ? window.initSupabaseClient()
      : window.supabase.createClient(__sbUrl, __sbKey))
  : null;

window.DBService = {
  isReady() {
    return !!window.db;
  },

  getCurrentUsername() {
    try {
      const acc = window.currentUser || JSON.parse(localStorage.getItem('cho_tot_current_user') || 'null');
      return acc?.username || 'guest';
    } catch { return 'guest'; }
  },

  // -----------------------------------------------------------------------
  // 1. LISTINGS (Tin đăng Trang chủ / Chợ rao vặt)
  // -----------------------------------------------------------------------
  async fetchListings() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) { console.warn('DB fetchListings:', error.message); return null; }
    return data;
  },

  async createListing(item) {
    if (!this.isReady()) return null;
    const payload = {
      id: item.id || ('lst_' + Math.random().toString(36).slice(2, 10)),
      seller_name: item.seller_name || item.seller || 'Thành viên',
      category_id: item.category_id || item.category || null,
      title: item.title || item.name || 'Tin đăng mới',
      description: item.description || item.desc || '',
      price_mop: Number(item.price_mop ?? item.price ?? 0),
      origin: item.origin || '',
      district: item.district || item.area || 'Taipa',
      condition: item.condition || 'Mới',
      images: Array.isArray(item.images) ? item.images : (item.img ? [item.img] : []),
      contact_phone: item.contact_phone || item.phone || '',
      status: item.status || 'active'
    };
    const { data, error } = await window.db.from('listings').upsert([payload]).select();
    if (error) { console.warn('DB createListing:', error.message); return null; }
    return data?.[0] || payload;
  },

  async deleteListing(id) {
    if (!this.isReady() || !id) return false;
    const { error } = await window.db.from('listings').delete().eq('id', id);
    if (error) { console.warn('DB deleteListing:', error.message); return false; }
    return true;
  },

  // -----------------------------------------------------------------------
  // 2. MARKET PRODUCTS (Sản phẩm Đi chợ Việt Online)
  // -----------------------------------------------------------------------
  async fetchProducts() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db
      .from('market_products')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) { console.warn('DB fetchProducts:', error.message); return null; }
    return data;
  },

  async createProduct(prod) {
    if (!this.isReady()) return null;
    const payload = {
      id: prod.id || ('prd_' + Math.random().toString(36).slice(2, 10)),
      category_id: prod.category_id || 'cho_viet',
      shop_name: prod.shop_name || prod.shopName || prod.seller || 'Gian hàng Chợ Tốt',
      merchant_username: prod.merchant_username || prod.merchantUsername || this.getCurrentUsername(),
      name_vi: prod.name_vi || prod.name || 'Sản phẩm mới',
      name_zh: prod.name_zh || '',
      unit: prod.unit || 'phần',
      price_mop: Number(prod.price_mop ?? prod.price ?? 0),
      stock_qty: Number(prod.stock_qty ?? prod.stockQty ?? prod.stock ?? 50),
      image_url: prod.image_url || prod.img || prod.image || '',
      prep_options: prod.prep_options || [],
      is_available: prod.is_available !== false
    };
    const { data, error } = await window.db.from('market_products').upsert([payload]).select();
    if (error) { console.warn('DB createProduct:', error.message); return null; }
    return data?.[0] || payload;
  },

  async updateProduct(id, patch) {
    if (!this.isReady() || !id) return null;
    const payload = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined || patch.name_vi !== undefined) payload.name_vi = patch.name_vi ?? patch.name;
    if (patch.price !== undefined || patch.price_mop !== undefined) payload.price_mop = Number(patch.price_mop ?? patch.price);
    if (patch.stockQty !== undefined || patch.stock_qty !== undefined) payload.stock_qty = Number(patch.stock_qty ?? patch.stockQty);
    if (patch.is_available !== undefined) payload.is_available = !!patch.is_available;
    const { data, error } = await window.db.from('market_products').update(payload).eq('id', id).select();
    if (error) { console.warn('DB updateProduct:', error.message); return null; }
    return data?.[0] || null;
  },

  async deleteProduct(id) {
    if (!this.isReady() || !id) return false;
    const { error } = await window.db.from('market_products').delete().eq('id', id);
    if (error) { console.warn('DB deleteProduct:', error.message); return false; }
    return true;
  },

  // -----------------------------------------------------------------------
  // 3. MARKET ORDERS (Đơn hàng đi chợ)
  // -----------------------------------------------------------------------
  async fetchOrders(filter = {}) {
    if (!this.isReady()) return null;
    let q = window.db.from('market_orders').select('*').order('created_at', { ascending: false });
    if (filter.merchant_username) q = q.eq('merchant_username', filter.merchant_username);
    if (filter.shop_name) q = q.eq('shop_name', filter.shop_name);
    const { data, error } = await q;
    if (error) { console.warn('DB fetchOrders:', error.message); return null; }
    return data;
  },

  async createOrder(order) {
    if (!this.isReady()) return null;
    const payload = {
      customer_name: order.customer_name || order.customerName || 'Khách hàng',
      customer_phone: order.customer_phone || order.phone || '',
      delivery_address: order.delivery_address || order.address || '',
      shop_name: order.shop_name || order.shopName || 'Gian hàng Chợ Tốt',
      merchant_username: order.merchant_username || order.merchantUsername || null,
      items: order.items || [],
      subtotal_mop: Number(order.subtotal_mop ?? order.subtotal ?? order.total ?? 0),
      discount_mop: Number(order.discount_mop ?? order.discount ?? 0),
      total_mop: Number(order.total_mop ?? order.total ?? 0),
      coupon_code: order.coupon_code || order.coupon || null,
      note: order.note || '',
      status: order.status || 'pending'
    };
    const { data, error } = await window.db.from('market_orders').insert([payload]).select();
    if (error) { console.warn('DB createOrder:', error.message); return null; }
    return data?.[0] || payload;
  },

  async updateOrderStatus(orderId, status) {
    if (!this.isReady() || !orderId) return null;
    const { data, error } = await window.db
      .from('market_orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .select();
    if (error) { console.warn('DB updateOrderStatus:', error.message); return null; }
    return data?.[0] || null;
  },

  // -----------------------------------------------------------------------
  // 4. BẢN TIN RAO VẶT (BULLETIN POSTS)
  // -----------------------------------------------------------------------
  async fetchBulletinPosts() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db
      .from('bulletin_posts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) { console.warn('DB fetchBulletinPosts:', error.message); return null; }
    return data;
  },

  async createBulletinPost(post) {
    if (!this.isReady()) return null;
    const payload = {
      id: post.id || ('blt_' + Math.random().toString(36).slice(2, 10)),
      author_name: post.author_name || post.author || 'Thành viên',
      title: post.title || 'Tin cộng đồng',
      content: post.content || post.text || '',
      tag: post.tag || post.category || 'general'
    };
    const { data, error } = await window.db.from('bulletin_posts').insert([payload]).select();
    if (error) { console.warn('DB createBulletinPost:', error.message); return null; }
    return data?.[0] || payload;
  },

  // -----------------------------------------------------------------------
  // 5. ĐÁNH GIÁ CHẤT LƯỢNG (REVIEWS)
  // -----------------------------------------------------------------------
  async fetchReviews(targetType, targetId) {
    if (!this.isReady()) return null;
    let q = window.db.from('reviews').select('*').order('created_at', { ascending: false });
    if (targetType) q = q.eq('target_type', targetType);
    if (targetId) q = q.eq('target_id', targetId);
    const { data, error } = await q;
    if (error) { console.warn('DB fetchReviews:', error.message); return null; }
    return data;
  },

  async createReview(rev) {
    if (!this.isReady()) return null;
    const payload = {
      target_type: rev.target_type || 'shop',
      target_id: String(rev.target_id || 'general'),
      author_name: rev.author_name || rev.author || 'Thành viên',
      rating: Math.max(1, Math.min(5, Number(rev.rating) || 5)),
      comment: rev.comment || rev.text || ''
    };
    const { data, error } = await window.db.from('reviews').insert([payload]).select();
    if (error) { console.warn('DB createReview:', error.message); return null; }
    return data?.[0] || payload;
  },

  // -----------------------------------------------------------------------
  // 6. THẢ TIM & BÌNH LUẬN (SOCIAL LIKES / COMMENTS)
  // -----------------------------------------------------------------------
  async fetchLikes(targetId) {
    if (!this.isReady()) return null;
    let q = window.db.from('social_likes').select('*');
    if (targetId) q = q.eq('target_id', String(targetId));
    const { data, error } = await q;
    if (error) { console.warn('DB fetchLikes:', error.message); return null; }
    return data;
  },

  async toggleLike(targetId, username) {
    if (!this.isReady() || !targetId) return null;
    const user = username || this.getCurrentUsername();
    const { data: existing } = await window.db
      .from('social_likes')
      .select('id')
      .eq('target_id', String(targetId))
      .eq('username', user)
      .maybeSingle();

    if (existing) {
      await window.db.from('social_likes').delete().eq('id', existing.id);
      return { liked: false, targetId: String(targetId) };
    } else {
      await window.db.from('social_likes').insert([{ target_id: String(targetId), username: user }]);
      return { liked: true, targetId: String(targetId) };
    }
  },

  async fetchComments(targetId) {
    if (!this.isReady()) return null;
    let q = window.db.from('social_comments').select('*').order('created_at', { ascending: true });
    if (targetId) q = q.eq('target_id', String(targetId));
    const { data, error } = await q;
    if (error) { console.warn('DB fetchComments:', error.message); return null; }
    return data;
  },

  async createComment(targetId, authorName, content, username) {
    if (!this.isReady() || !targetId || !content) return null;
    const user = username || this.getCurrentUsername();
    const { data, error } = await window.db
      .from('social_comments')
      .insert([{ target_id: String(targetId), author_name: authorName || 'Thành viên', username: user, content }])
      .select();
    if (error) { console.warn('DB createComment:', error.message); return null; }
    return data?.[0] || null;
  },

  // -----------------------------------------------------------------------
  // 7. XẢ HÀNG GIỜ VÀNG (FLASH SALES) & MÓN MỚI RA LÒ (FRESH DISHES)
  // -----------------------------------------------------------------------
  async fetchFlashSales() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db
      .from('flash_sales')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    if (error) { console.warn('DB fetchFlashSales:', error.message); return null; }
    return data;
  },

  async claimFlashSale(id, newClaimedSlots) {
    if (!this.isReady() || !id) return null;
    const { data, error } = await window.db
      .from('flash_sales')
      .update({ claimed_slots: Number(newClaimedSlots) })
      .eq('id', id)
      .select();
    if (error) { console.warn('DB claimFlashSale:', error.message); return null; }
    return data?.[0] || null;
  },

  async fetchFreshDishes() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db
      .from('fresh_dishes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) { console.warn('DB fetchFreshDishes:', error.message); return null; }
    return data;
  },

  async createFreshDish(dish) {
    if (!this.isReady()) return null;
    const { data, error } = await window.db.from('fresh_dishes').insert([dish]).select();
    if (error) { console.warn('DB createFreshDish:', error.message); return null; }
    return data?.[0] || dish;
  },

  // -----------------------------------------------------------------------
  // 8. GIAN HÀNG (STALLS), BẢN ĐỒ GPS & THÔNG BÁO (NOTIFICATIONS)
  // -----------------------------------------------------------------------
  async fetchStalls() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db.from('stalls').select('*').order('name');
    if (error) { console.warn('DB fetchStalls:', error.message); return null; }
    return data;
  },

  async fetchMapLocations() {
    if (!this.isReady()) return null;
    const { data, error } = await window.db.from('map_locations').select('*').order('name');
    if (error) { console.warn('DB fetchMapLocations:', error.message); return null; }
    return data;
  },

  async createMapLocation(loc) {
    if (!this.isReady()) return null;
    const { data, error } = await window.db.from('map_locations').insert([loc]).select();
    if (error) { console.warn('DB createMapLocation:', error.message); return null; }
    return data?.[0] || loc;
  },

  async createNotification(payload) {
    if (!this.isReady()) return null;
    const { data, error } = await window.db.from('notifications').insert([payload]).select();
    if (error) { console.warn('DB createNotification:', error.message); return null; }
    return data?.[0] || null;
  },

  // -----------------------------------------------------------------------
  // 9. REALTIME TỰ ĐỘNG CHO TOÀN BỘ BẢNG
  // -----------------------------------------------------------------------
  subscribeAll(callbacks = {}) {
    if (!this.isReady()) return null;
    const ch = window.db.channel('cho-tot-macao-v9-all');
    const tables = [
      'listings', 'market_products', 'market_orders',
      'bulletin_posts', 'reviews', 'social_likes',
      'social_comments', 'flash_sales', 'fresh_dishes',
      'stalls', 'map_locations', 'notifications'
    ];
    tables.forEach(tbl => {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: tbl }, payload => {
        if (typeof callbacks[tbl] === 'function') callbacks[tbl](payload);
        window.dispatchEvent(new CustomEvent('db:' + tbl, { detail: payload }));
      });
    });
    return ch.subscribe();
  }
};

// -------------------------------------------------------------------------
// 10. BRIDGE TỰ ĐỘNG ĐỒNG BỘ UI -> SUPABASE CHO CÁC MODULE HIỆN CÓ
// -------------------------------------------------------------------------
window.DBBridge = {
  async hydrateAll() {
    if (!window.DBService.isReady()) return;
    const [products, orders, bulletins, reviews, likes, comments, flashSales, freshDishes, stalls, mapLocs] = await Promise.all([
      window.DBService.fetchProducts(),
      window.DBService.fetchOrders(),
      window.DBService.fetchBulletinPosts(),
      window.DBService.fetchReviews(),
      window.DBService.fetchLikes(),
      window.DBService.fetchComments(),
      window.DBService.fetchFlashSales(),
      window.DBService.fetchFreshDishes(),
      window.DBService.fetchStalls(),
      window.DBService.fetchMapLocations()
    ]);

    window.DB_CACHE = {
      products: products || [],
      orders: orders || [],
      bulletins: bulletins || [],
      reviews: reviews || [],
      likes: likes || [],
      comments: comments || [],
      flashSales: flashSales || [],
      freshDishes: freshDishes || [],
      stalls: stalls || [],
      mapLocations: mapLocs || []
    };

    window.dispatchEvent(new CustomEvent('db:hydrated', { detail: window.DB_CACHE }));
    console.log('[DBBridge] Đã đồng bộ dữ liệu thực từ Supabase:', {
      products: window.DB_CACHE.products.length,
      orders: window.DB_CACHE.orders.length,
      bulletins: window.DB_CACHE.bulletins.length,
      reviews: window.DB_CACHE.reviews.length,
      likes: window.DB_CACHE.likes.length,
      comments: window.DB_CACHE.comments.length,
      flashSales: window.DB_CACHE.flashSales.length,
      freshDishes: window.DB_CACHE.freshDishes.length,
      stalls: window.DB_CACHE.stalls.length,
      mapLocations: window.DB_CACHE.mapLocations.length
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (window.DBService && window.DBService.isReady()) {
    window.DBService.subscribeAll();
    window.DBBridge.hydrateAll();
  }
});


// Keep home highlights synchronized when the database cache receives fresh rows.
window.addEventListener('db:listings', function () {
  if (typeof HomeModule !== 'undefined') {
    HomeModule.renderFreshDishesCarousel?.();
    HomeModule.renderFeaturedListings?.();
    HomeModule.applyFiltersAndRender?.();
  }
});
