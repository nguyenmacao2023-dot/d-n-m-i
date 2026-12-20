/* =========================================================================
   CHO TOT MACAO V14 ENHANCEMENTS
   - Top Language Switcher (VI / ZH / EN)
   - Admin Contact in Profile (WeChat: 62034176 - Nguyên Phạm)
   - Mandatory WeChat on Post/Merchant creation + Merchant-only Map/Location
   - Post Detail Modal with Map + 4 Contacts (FB, WeChat, Zalo, WhatsApp)
   - Merchant Menu Modal with category filter (Food, Rooms, Flights, etc.)
   - Top Featured Post (most hearts + comments) with direct link + like/comment
   - Fresh Dishes Today (real-time rolling ~5 items, Seller vs Restaurant name)
   ========================================================================= */
(function () {
  'use strict';

  const ADMIN_CONTACT = { name: "Admin", wechat: "", note: "Moved to #role-view-admin" };

  const LANG_KEY = 'ctm_lang_v14';
  const I18N = {
    vi: {
      featuredTitle: 'BẢN TIN NỔI BẬT NHẤT',
      featuredSub: 'Nhiều tim & bình luận nhất',
      freshTitle: 'MÓN MỚI RA LÒ HÔM NAY',
      freshSub: 'Thời gian thực · ~5 món',
      viewMenu: 'Đến xem menu',
      contactsTitle: 'Thông tin liên hệ chủ cửa hàng',
      mapTitle: 'Bản đồ & Vị trí cửa hàng',
      merchantOnlyMap: 'Chỉ tài khoản Thương gia mới có quyền gắn bản đồ/vị trí cho bài đăng. Tài khoản thường vui lòng liên hệ Admin.',
      wechatRequired: 'Bắt buộc nhập số/ID WeChat tối thiểu để đăng bài hoặc mở gian hàng.',
      adminViewOnly: 'Liên hệ Admin (WeChat: 62034176 - Nguyên Phạm)',
      restaurantLabel: 'Nhà hàng',
      sellerLabel: 'Người bán',
      allFilter: 'Tất cả',
      foodFilter: 'Ẩm thực',
      roomFilter: 'Nhà trọ',
      flightFilter: 'Vé máy bay',
      otherFilter: 'Khác',
      openDetail: 'Xem chi tiết & liên hệ',
      heartBtn: 'Thả tim',
      commentPlaceholder: 'Viết bình luận cho bài viết này...',
      sendComment: 'Gửi'
    },
    zh: {
      featuredTitle: '最热门精选动态',
      featuredSub: '点赞与评论最多',
      freshTitle: '今日新鲜出炉美食',
      freshSub: '实时更新 · 约5道菜',
      viewMenu: '查看菜单',
      contactsTitle: '店主联系方式',
      mapTitle: '地图与门店位置',
      merchantOnlyMap: '仅商家账号可为帖子绑定地图位置；普通账号如需绑定请联系管理员。',
      wechatRequired: '发布帖子或开店必须填写微信号/ID。',
      adminViewOnly: '联系管理员（微信：62034176 -  Nguyên Phạm）',
      restaurantLabel: '餐厅',
      sellerLabel: '卖家',
      allFilter: '全部',
      foodFilter: '美食',
      roomFilter: '租房',
      flightFilter: '机票',
      otherFilter: '其他',
      openDetail: '查看详情与联系',
      heartBtn: '点赞',
      commentPlaceholder: '写下你的评论...',
      sendComment: '发送'
    },
    en: {
      featuredTitle: 'TOP FEATURED POST',
      featuredSub: 'Most hearts & comments',
      freshTitle: 'FRESH DISHES TODAY',
      freshSub: 'Real-time · ~5 items',
      viewMenu: 'View Menu',
      contactsTitle: 'Store Owner Contact Info',
      mapTitle: 'Map & Location',
      merchantOnlyMap: 'Only Merchant accounts can attach map locations. Regular users can contact Admin.',
      wechatRequired: 'WeChat ID/number is required to publish a post or shop.',
      adminViewOnly: 'Contact Admin (WeChat: 62034176 - Nguyên Phạm)',
      restaurantLabel: 'Restaurant',
      sellerLabel: 'Seller',
      allFilter: 'All',
      foodFilter: 'Food',
      roomFilter: 'Rooms',
      flightFilter: 'Flights',
      otherFilter: 'Other',
      openDetail: 'Details & Contact',
      heartBtn: 'Heart',
      commentPlaceholder: 'Write a comment for this post...',
      sendComment: 'Send'
    }
  };

  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'vi';
  }
  function t(key) {
    const lang = getLang();
    return (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
  }

  function getPosts() {
    const sources = [
      window.CTM_POSTS,
      window.POSTS,
      window.DB_CACHE && window.DB_CACHE.posts
    ];
    for (const s of sources) {
      if (Array.isArray(s) && s.length) return s;
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /post/i.test(k)) {
          const val = JSON.parse(localStorage.getItem(k));
          if (Array.isArray(val) && val.length && val[0] && (val[0].title || val[0].content || val[0].body)) {
            return val;
          }
        }
      }
    } catch (_) {}
    return [
      {
        id: 'demo-1',
        title: 'Bánh mì nướng bơ tỏi & Cà phê muối Macao',
        content: 'Ra lò nóng hổi mỗi sáng, giao nhanh khu Taipa & Cotai. Nhận đặt tiệc văn phòng.',
        author: 'Quán Cô Tư',
        shopName: 'Nhà hàng Cô Tư Macao',
        isMerchant: true,
        category: 'food',
        createdAt: Date.now() - 1000 * 60 * 4,
        likes: 128,
        comments: [{ author: 'Minh Anh', text: 'Ngon lắm luôn!' }, { author: 'Hoàng Nam', text: 'Còn suất trưa không shop?' }],
        contacts: { fb: 'https://facebook.com', wechat: 'coti_macao', zalo: '0901234567', whatsapp: '+85366112233' },
        location: { lat: 22.1578, lng: 113.5597, label: 'Taipa, Macao' },
        menuItems: [
          { name: 'Bánh mì bơ tỏi', price: '28 MOP', type: 'food' },
          { name: 'Cà phê muối', price: '25 MOP', type: 'food' },
          { name: 'Combo vé máy bay khứ hồi HK-VN', price: '1,250 MOP', type: 'flight' },
          { name: 'Phòng trọ ngắn hạn Taipa', price: '3,200 MOP/tháng', type: 'room' }
        ]
      },
      {
        id: 'demo-2',
        title: 'Phở bò tái nạm chuẩn vị Nam Định',
        content: 'Nước dùng ninh xương 18 tiếng, thịt mềm ngọt.',
        author: 'Anh Khoa',
        shopName: '',
        isMerchant: false,
        category: 'food',
        createdAt: Date.now() - 1000 * 60 * 11,
        likes: 64,
        comments: [{ author: 'Lan', text: 'Cho xin địa chỉ' }],
        contacts: { wechat: 'khoa_nd88', whatsapp: '+85362223344' },
        location: null,
        menuItems: []
      },
      {
        id: 'demo-3',
        title: 'Gỏi cuốn tôm thịt & Nem chua rán',
        content: 'Làm mới trong ngày, có nhận ship khu vực Cổng Quan.',
        author: 'Bếp Xinh',
        shopName: 'Bếp Xinh Macao',
        isMerchant: true,
        category: 'food',
        createdAt: Date.now() - 1000 * 60 * 2,
        likes: 49,
        comments: [],
        contacts: { wechat: 'bepxinh_mo', zalo: '+84912345678' },
        location: { lat: 22.2145, lng: 113.5498, label: 'Portas do Cerco, Macao' },
        menuItems: [
          { name: 'Gỏi cuốn tôm thịt', price: '35 MOP', type: 'food' },
          { name: 'Nem chua rán', price: '30 MOP', type: 'food' }
        ]
      }
    ];
  }

  function isMerchantUser() {
    const role = (window.CTM_CURRENT_ACCOUNT && (window.CTM_CURRENT_ACCOUNT.role || window.CTM_CURRENT_ACCOUNT.accountType)) ||
      localStorage.getItem('ctm_role') || '';
    return /merchant|thuong_gia|vendor|shop/i.test(String(role));
  }

  function ensureModals() {
    if (!document.getElementById('ctm-post-detail-modal')) {
      const m = document.createElement('div');
      m.id = 'ctm-post-detail-modal';
      m.className = 'ctm-modal-backdrop';
      m.innerHTML = `
        <div class="ctm-modal-sheet" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div id="ctm-detail-title" class="text-base font-extrabold"></div>
            <button onclick="window.closePostDetailModal()" class="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold">✕</button>
          </div>
          <div id="ctm-detail-body" class="mt-3 space-y-3 text-sm"></div>
        </div>`;
      m.addEventListener('click', () => window.closePostDetailModal());
      document.body.appendChild(m);
    }

    if (!document.getElementById('ctm-merchant-menu-modal')) {
      const m = document.createElement('div');
      m.id = 'ctm-merchant-menu-modal';
      m.className = 'ctm-modal-backdrop';
      m.innerHTML = `
        <div class="ctm-modal-sheet" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div id="ctm-menu-title" class="text-base font-extrabold"></div>
            <button onclick="window.closeMerchantMenuModal()" class="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold">✕</button>
          </div>
          <div id="ctm-menu-filters" class="flex flex-wrap gap-1.5 mt-3"></div>
          <div id="ctm-menu-list" class="mt-3 space-y-2 text-sm"></div>
        </div>`;
      m.addEventListener('click', () => window.closeMerchantMenuModal());
      document.body.appendChild(m);
    }
  }

  window.closePostDetailModal = function () {
    const el = document.getElementById('ctm-post-detail-modal');
    if (el) el.classList.remove('open');
  };

  window.closeMerchantMenuModal = function () {
    const el = document.getElementById('ctm-merchant-menu-modal');
    if (el) el.classList.remove('open');
  };

  function getEngagementState(postId) {
    try {
      return JSON.parse(localStorage.getItem('ctm_v14_eng_' + postId) || 'null');
    } catch (_) {
      return null;
    }
  }

  function saveEngagementState(postId, data) {
    localStorage.setItem('ctm_v14_eng_' + postId, JSON.stringify(data));
  }

  window.togglePostHeart = function (postId) {
    const posts = getPosts();
    const p = posts.find(x => String(x.id) === String(postId)) || posts[0];
    if (!p) return;
    const st = getEngagementState(p.id) || {
      liked: false,
      likes: Number(p.likes || 0),
      comments: Array.isArray(p.comments) ? p.comments.slice() : []
    };
    st.liked = !st.liked;
    st.likes = Math.max(0, st.likes + (st.liked ? 1 : -1));
    saveEngagementState(p.id, st);
    renderWidgets();
    if (document.getElementById('ctm-post-detail-modal')?.classList.contains('open')) {
      window.openPostDetailModal(p.id);
    }
  };

  window.submitPostComment = function (postId, inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    const posts = getPosts();
    const p = posts.find(x => String(x.id) === String(postId)) || posts[0];
    if (!p) return;
    const st = getEngagementState(p.id) || {
      liked: false,
      likes: Number(p.likes || 0),
      comments: Array.isArray(p.comments) ? p.comments.slice() : []
    };
    st.comments.push({ author: (window.CTM_CURRENT_ACCOUNT && window.CTM_CURRENT_ACCOUNT.name) || 'Bạn', text });
    saveEngagementState(p.id, st);
    input.value = '';
    renderWidgets();
    window.openPostDetailModal(p.id);
  };

  window.openPostDetailModal = function (postId) {
    ensureModals();
    const posts = getPosts();
    const p = posts.find(x => String(x.id) === String(postId)) || posts[0];
    if (!p) return;
    const st = getEngagementState(p.id) || {
      liked: false,
      likes: Number(p.likes || 0),
      comments: Array.isArray(p.comments) ? p.comments.slice() : []
    };
    const contacts = p.contacts || {};
    const sellerDisplay = p.isMerchant && p.shopName
      ? `${t('restaurantLabel')}: ${p.shopName}`
      : `${t('sellerLabel')}: ${p.author || 'Thành viên'}`;

    document.getElementById('ctm-detail-title').textContent = p.title || 'Chi tiết bài viết';

    const mapHtml = (p.isMerchant && p.location)
      ? `<div class="p-3 rounded-xl bg-white/5 border border-white/10">
           <div class="text-xs font-bold text-amber-400 mb-1.5">📍 ${t('mapTitle')} — ${p.location.label || 'Macao'}</div>
           <iframe class="w-full h-44 rounded-lg border border-white/10" loading="lazy"
             src="https://www.openstreetmap.org/export/embed.html?bbox=${(p.location.lng-0.015).toFixed(4)}%2C${(p.location.lat-0.012).toFixed(4)}%2C${(p.location.lng+0.015).toFixed(4)}%2C${(p.location.lat+0.012).toFixed(4)}&layer=mapnik&marker=${p.location.lat}%2C${p.location.lng}"></iframe>
         </div>`
      : `<div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
           ⚠️ ${t('merchantOnlyMap')}<br/>
           <span class="font-bold">${t('adminViewOnly')}</span>
         </div>`;

    const menuBtnHtml = p.isMerchant
      ? `<button onclick="window.openMerchantMenuModal('${p.id}')" class="w-full py-2.5 px-3 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white">🍽️ ${t('viewMenu')}</button>`
      : '';

    const commentsHtml = st.comments.map(c =>
      `<div class="px-3 py-2 rounded-lg bg-white/5 text-xs"><span class="font-bold text-amber-300">${c.author}:</span> ${c.text}</div>`
    ).join('') || `<div class="text-xs text-slate-400">Chưa có bình luận nào.</div>`;

    document.getElementById('ctm-detail-body').innerHTML = `
      <div class="text-xs text-amber-300 font-bold">${sellerDisplay}</div>
      <p class="text-slate-200 leading-relaxed">${p.content || ''}</p>
      <div class="flex items-center gap-2">
        <button onclick="window.togglePostHeart('${p.id}')" class="px-3 py-1.5 rounded-xl text-xs font-bold ${st.liked ? 'bg-rose-600 text-white' : 'bg-white/10 text-slate-100'}">
          ❤️ ${t('heartBtn')} (${st.likes})
        </button>
        <span class="text-xs text-slate-400">💬 ${st.comments.length}</span>
      </div>
      ${menuBtnHtml}
      <div class="space-y-1.5">
        <div class="text-xs font-bold text-slate-300">${t('contactsTitle')}</div>
        <div class="ctm-contact-grid">
          <a class="ctm-contact-btn ${contacts.fb ? '' : 'disabled'}" href="${contacts.fb || '#'}" target="_blank" rel="noopener">Facebook ↗</a>
          <button class="ctm-contact-btn ${contacts.wechat ? '' : 'disabled'}" onclick="navigator.clipboard?.writeText('${contacts.wechat || ''}');alert('WeChat: ${contacts.wechat || ''}')">WeChat: ${contacts.wechat || '—'}</button>
          <a class="ctm-contact-btn ${contacts.zalo ? '' : 'disabled'}" href="${contacts.zalo ? 'https://zalo.me/' + contacts.zalo.replace(/\D/g,'') : '#'}" target="_blank" rel="noopener">Zalo: ${contacts.zalo || '—'}</a>
          <a class="ctm-contact-btn ${contacts.whatsapp ? '' : 'disabled'}" href="${contacts.whatsapp ? 'https://wa.me/' + contacts.whatsapp.replace(/\D/g,'') : '#'}" target="_blank" rel="noopener">WhatsApp: ${contacts.whatsapp || '—'}</a>
        </div>
      </div>
      ${mapHtml}
      <div class="space-y-2 pt-2 border-t border-white/10">
        <div class="text-xs font-bold">Bình luận</div>
        <div class="space-y-1.5 max-h-40 overflow-y-auto">${commentsHtml}</div>
        <div class="flex gap-2">
          <input id="ctm-detail-comment-input" class="flex-1 px-3 py-2 rounded-xl text-xs bg-white/10 border border-white/15" placeholder="${t('commentPlaceholder')}" />
          <button onclick="window.submitPostComment('${p.id}','ctm-detail-comment-input')" class="px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white">${t('sendComment')}</button>
        </div>
      </div>
    `;
    document.getElementById('ctm-post-detail-modal').classList.add('open');
  };

  window.openMerchantMenuModal = function (postId, filterType) {
    ensureModals();
    const posts = getPosts();
    const p = posts.find(x => String(x.id) === String(postId)) || posts[0];
    if (!p) return;
    const activeFilter = filterType || 'all';
    const items = Array.isArray(p.menuItems) && p.menuItems.length
      ? p.menuItems
      : [
          { name: p.title || 'Món đặc trưng', price: 'Liên hệ', type: p.category || 'food' }
        ];
    const filtered = activeFilter === 'all' ? items : items.filter(it => (it.type || 'food') === activeFilter);

    document.getElementById('ctm-menu-title').textContent = `Menu — ${p.shopName || p.author || 'Gian hàng'}`;
    const filters = [
      ['all', t('allFilter')],
      ['food', t('foodFilter')],
      ['room', t('roomFilter')],
      ['flight', t('flightFilter')],
      ['other', t('otherFilter')]
    ];
    document.getElementById('ctm-menu-filters').innerHTML = filters.map(([k, label]) =>
      `<button onclick="window.openMerchantMenuModal('${p.id}','${k}')" class="px-2.5 py-1 rounded-full text-xs font-bold ${activeFilter === k ? 'bg-amber-500 text-white' : 'bg-white/10 text-slate-200'}">${label}</button>`
    ).join('');

    document.getElementById('ctm-menu-list').innerHTML = filtered.map(it =>
      `<div class="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
         <div>
           <div class="font-bold text-sm">${it.name}</div>
           <div class="text-[11px] text-slate-400 uppercase">${it.type || 'food'}</div>
         </div>
         <div class="text-xs font-extrabold text-amber-400">${it.price || ''}</div>
       </div>`
    ).join('') || `<div class="text-xs text-slate-400">Không có mặt hàng thuộc bộ lọc này.</div>`;

    document.getElementById('ctm-merchant-menu-modal').classList.add('open');
  };

  function injectLanguageBar() {
    if (document.getElementById('ctm-lang-bar-v14')) return;
    const header = document.querySelector('header.sticky') || document.querySelector('header');
    if (!header) return;
    const lang = getLang();
    const bar = document.createElement('div');
    bar.id = 'ctm-lang-bar-v14';
    bar.className = 'flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-black/25 text-xs';
    bar.innerHTML = `
      <span class="text-[11px] text-amber-300 font-semibold truncate">WeChat Admin: ${ADMIN_CONTACT.wechat} (${ADMIN_CONTACT.name})</span>
      <div class="flex items-center gap-1 shrink-0">
        <button class="ctm-lang-pill ${lang === 'vi' ? 'active' : ''}" data-lang="vi">🇻🇳 VI</button>
        <button class="ctm-lang-pill ${lang === 'zh' ? 'active' : ''}" data-lang="zh">🇨🇳 中文</button>
        <button class="ctm-lang-pill ${lang === 'en' ? 'active' : ''}" data-lang="en">🇬🇧 EN</button>
      </div>`;
    bar.querySelectorAll('.ctm-lang-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        localStorage.setItem(LANG_KEY, btn.dataset.lang);
        bar.querySelectorAll('.ctm-lang-pill').forEach(b => b.classList.toggle('active', b === btn));
        renderWidgets();
      });
    });
    header.prepend(bar);
  }

  function renderWidgets() {
    ensureModals();
    injectLanguageBar();

    const container = document.querySelector('.app-container') || document.body;
    const posts = getPosts();

    // 1. Top Featured Post (most hearts + comments)
    let featuredHost = document.getElementById('ctm-top-featured-v14');
    if (!featuredHost) {
      featuredHost = document.createElement('section');
      featuredHost.id = 'ctm-top-featured-v14';
      featuredHost.className = 'mx-3 my-2.5 glass-panel p-3.5';
      const anchor = document.getElementById('fresh-dishes-carousel') || container.firstElementChild;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(featuredHost, anchor);
      else container.prepend(featuredHost);
    }

    const scored = posts.map(p => {
      const st = getEngagementState(p.id);
      const likes = st ? st.likes : Number(p.likes || 0);
      const comments = st ? st.comments.length : (Array.isArray(p.comments) ? p.comments.length : 0);
      return { post: p, likes, comments, score: likes * 2 + comments * 3 };
    }).sort((a, b) => b.score - a.score);

    const top = scored[0];
    if (top) {
      const p = top.post;
      const sellerText = p.isMerchant && p.shopName ? `${t('restaurantLabel')}: ${p.shopName}` : `${t('sellerLabel')}: ${p.author || 'Thành viên'}`;
      featuredHost.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/40">★ ${t('featuredTitle')}</span>
            <span class="text-[11px] text-slate-400">${t('featuredSub')}</span>
          </div>
          <button onclick="window.openPostDetailModal('${p.id}')" class="text-[11px] font-bold text-sky-400 hover:underline">${t('openDetail')} →</button>
        </div>
        <div class="cursor-pointer" onclick="window.openPostDetailModal('${p.id}')">
          <div class="text-sm font-extrabold text-white">${p.title || ''}</div>
          <div class="text-[11px] text-amber-300/90 mt-0.5">${sellerText}</div>
          <p class="text-xs text-slate-300 mt-1 line-clamp-2">${p.content || ''}</p>
        </div>
        <div class="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-white/10">
          <div class="flex items-center gap-2">
            <button onclick="window.togglePostHeart('${p.id}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/20 text-rose-200 border border-rose-400/30">❤️ ${top.likes}</button>
            <button onclick="window.openPostDetailModal('${p.id}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/10 text-slate-200">💬 ${top.comments}</button>
          </div>
          ${p.isMerchant ? `<button onclick="window.openMerchantMenuModal('${p.id}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-white">🍽️ ${t('viewMenu')}</button>` : ''}
        </div>`;
    }

    // 2. Fresh Dishes Today (~5 items rolling in real-time)
    let freshHost = document.getElementById('ctm-fresh-realtime-v14');
    if (!freshHost) {
      freshHost = document.createElement('section');
      freshHost.id = 'ctm-fresh-realtime-v14';
      freshHost.className = 'mx-3 my-2.5 glass-panel p-3.5';
      featuredHost.insertAdjacentElement('afterend', freshHost);
    }

    const rotated = posts.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const offset = Math.floor(Date.now() / 6000) % Math.max(1, rotated.length);
    const liveFive = [];
    for (let i = 0; i < Math.min(5, rotated.length); i++) {
      liveFive.push(rotated[(offset + i) % rotated.length]);
    }

    freshHost.innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <div class="flex items-center gap-2">
          <span class="ctm-live-dot"></span>
          <span class="text-xs font-extrabold tracking-wide text-amber-300">${t('freshTitle')}</span>
        </div>
        <span class="text-[11px] text-slate-400">${t('freshSub')}</span>
      </div>
      <div class="space-y-2">
        ${liveFive.map((p, idx) => {
          const ownerLabel = p.isMerchant && p.shopName
            ? `${t('restaurantLabel')}: ${p.shopName}`
            : `${t('sellerLabel')}: ${p.author || 'Thành viên'}`;
          return `
            <div class="ctm-fresh-item flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:border-amber-400/50" style="animation-delay:${idx * 60}ms" onclick="window.openPostDetailModal('${p.id}')">
              <div class="min-w-0">
                <div class="text-xs font-bold text-white truncate">${p.title || ''}</div>
                <div class="text-[11px] text-slate-400 truncate">${ownerLabel}</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${p.isMerchant ? `<button onclick="event.stopPropagation();window.openMerchantMenuModal('${p.id}')" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">${t('viewMenu')}</button>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>`;

    // 3. Enforce WeChat requirement & merchant-only map on forms
    document.querySelectorAll('form').forEach(form => {
      if (form.dataset.ctmV14Bound) return;
      form.dataset.ctmV14Bound = '1';
      form.addEventListener('submit', function (e) {
        const wechatField = form.querySelector('input[name*="wechat" i], input[id*="wechat" i], input[placeholder*="wechat" i]');
        if (wechatField && !wechatField.value.trim()) {
          e.preventDefault();
          alert(t('wechatRequired'));
          wechatField.focus();
          return;
        }
        const mapField = form.querySelector('input[name*="lat" i], input[name*="map" i], input[id*="map" i], input[data-merchant-map]');
        if (mapField && mapField.value && !isMerchantUser()) {
          e.preventDefault();
          alert(t('merchantOnlyMap'));
        }
      });
    });

    // 4. Inject Admin WeChat card into profile sections if present
    document.querySelectorAll('[id*="profile" i], [data-tab="profile"], #tab-profile').forEach(sec => {
      if (sec.querySelector('.ctm-admin-wechat-card')) return;
      const card = document.createElement('div');
      card.className = 'ctm-admin-wechat-card mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-xs';
      card.innerHTML = `<div class="font-extrabold text-amber-300">ADMIN · ${ADMIN_CONTACT.name}</div><div class="text-slate-200 mt-0.5">WeChat: <span class="font-mono font-bold">${ADMIN_CONTACT.wechat}</span></div>`;
      sec.appendChild(card);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderWidgets();
    setInterval(renderWidgets, 6000);
  });
})();
