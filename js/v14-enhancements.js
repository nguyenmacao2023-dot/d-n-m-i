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

  const ADMIN_CONTACT = {
    name: 'Nguyên Phạm',
    wechat: '62034176',
    role: 'ADMIN'
  };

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
      adminWeChat: 'Liên hệ Admin (WeChat: 62034176 - Nguyên Phạm)',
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
      adminWeChat: '联系管理员（微信：62034176 -  Nguyên Phạm）',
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
      adminWeChat: 'Contact Admin (WeChat: 62034176 - Nguyên Phạm)',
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
           <span class="font-bold">${t('adminWeChat')}</span>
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

/* =========================================================================
   CHỢ TỐT MACAO v14 — I18N, POST DETAIL, 4-CHANNEL CONTACT,
   ADMIN WECHAT (62034176), REALTIME 5 FRESH DISHES, FEATURED SPOTLIGHT
   & STOREFRONT MENU MODAL WITH CATEGORY FILTER & FOLLOW
   ========================================================================= */
const V14Upgrade = {
  ADMIN_WECHAT: '62034176',
  LANG_KEY: 'cho_tot_macao_lang_v14',
  FOLLOW_KEY: 'cho_tot_macao_follows_v14',
  POSTS_META_KEY: 'cho_tot_macao_meta_v14',
  lang: 'vi',

  dict: {
    vi: {
      navHome: 'Trang chủ',
      navMarket: 'Đi chợ',
      navPost: 'Đăng tin',
      navBulletin: 'Bản tin',
      navProfile: 'Cá nhân',
      featuredTitle: 'Bản tin nổi bật nhất',
      featuredSub: 'Nhiều thả tim & bình luận nhất — bấm vào để tương tác ngay',
      freshTitle: 'Món mới ra lò hôm nay',
      freshLive: 'LIVE • 5 món mới nhất',
      viewMenu: 'Xem Menu / Gian hàng',
      contactTitle: 'Thông tin liên hệ (4 kênh)',
      mapTitle: 'Vị trí cửa hàng trên bản đồ',
      wechatRequired: 'Vui lòng nhập số WeChat (bắt buộc tối thiểu khi đăng bài)!',
      normalMapLock: 'Tài khoản thường không có quyền gắn bản đồ. Muốn nâng cấp Thương gia vui lòng liên hệ Admin WeChat:',
      follow: 'Theo dõi',
      following: 'Đang theo dõi',
      allCats: 'Tất cả',
      adminCardTitle: 'Hỗ trợ & Liên hệ Admin',
      copy: 'Sao chép',
      copied: 'Đã sao chép!'
    },
    zh: {
      navHome: '首页',
      navMarket: '买菜',
      navPost: '发帖',
      navBulletin: '社区公告',
      navProfile: '个人',
      featuredTitle: '最热精选帖',
      featuredSub: '点赞和评论最多 — 点击直接互动',
      freshTitle: '今日新鲜出炉',
      freshLive: '实时 • 最新5道菜',
      viewMenu: '查看菜单 / 店铺',
      contactTitle: '联系方式 (4渠道)',
      mapTitle: '店铺地图位置',
      wechatRequired: '请至少填写微信号（WeChat 为必填项）！',
      normalMapLock: '普通账号无法添加地图定位。如需升级商家账号请联系管理员微信：',
      follow: '关注',
      following: '已关注',
      allCats: '全部',
      adminCardTitle: '联系管理员支持',
      copy: '复制',
      copied: '已复制！'
    },
    en: {
      navHome: 'Home',
      navMarket: 'Market',
      navPost: 'Post',
      navBulletin: 'Bulletin',
      navProfile: 'Profile',
      featuredTitle: 'Top Featured Post',
      featuredSub: 'Most liked & commented — click to interact',
      freshTitle: 'Fresh Out Today',
      freshLive: 'LIVE • Latest 5 dishes',
      viewMenu: 'View Menu / Store',
      contactTitle: 'Contact Info (4 Channels)',
      mapTitle: 'Store Location Map',
      wechatRequired: 'Please enter a WeChat ID (required for all posts)!',
      normalMapLock: 'Standard accounts cannot attach a map location. To upgrade to Merchant, contact Admin WeChat:',
      follow: 'Follow',
      following: 'Following',
      allCats: 'All',
      adminCardTitle: 'Admin Support & Contact',
      copy: 'Copy',
      copied: 'Copied!'
    }
  },

  t(key) {
    return (this.dict[this.lang] && this.dict[this.lang][key]) || this.dict.vi[key] || key;
  },

  isMerchant() {
    return typeof RoleModule !== 'undefined' &&
      (RoleModule.currentRole === 'merchant' || RoleModule.currentRole === 'admin');
  },

  copyText(text) {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    if (typeof AppCore !== 'undefined' && AppCore.toast) {
      AppCore.toast(`${this.t('copied')} ${text}`);
    } else {
      alert(`${this.t('copied')} ${text}`);
    }
  },

  init() {
    try {
      this.lang = localStorage.getItem(this.LANG_KEY) || 'vi';
    } catch { this.lang = 'vi'; }

    this.injectHeaderLangSwitcher();
    this.injectAdminCardInProfile();
    this.injectStorefrontModal();
    this.enhancePostForm();
    this.renderFeaturedSpotlight();
    this.renderRealtimeFresh5();
    this.applyLanguage();

    // Cập nhật thời gian thực mỗi 30 giây cho 5 món mới ra lò & bản tin nổi bật
    setInterval(() => {
      this.renderRealtimeFresh5();
      this.renderFeaturedSpotlight();
    }, 30000);
  },

  /* 1. LANGUAGE SWITCHER Ở ĐẦU TRANG */
  injectHeaderLangSwitcher() {
    if (document.getElementById('v14-lang-switcher')) return;
    const header = document.querySelector('header') || document.body.firstElementChild;
    if (!header) return;
    const wrap = document.createElement('div');
    wrap.id = 'v14-lang-switcher';
    wrap.className = 'v14-lang-switcher';
    wrap.style.marginLeft = 'auto';
    wrap.innerHTML = `
      <button type="button" class="v14-lang-btn" data-lang="vi" onclick="V14Upgrade.setLang('vi')">🇻🇳 VI</button>
      <button type="button" class="v14-lang-btn" data-lang="zh" onclick="V14Upgrade.setLang('zh')">🇨🇳 中文</button>
      <button type="button" class="v14-lang-btn" data-lang="en" onclick="V14Upgrade.setLang('en')">🇬🇧 EN</button>
    `;
    const row = header.querySelector('.flex') || header;
    row.appendChild(wrap);
  },

  setLang(lang) {
    this.lang = lang;
    try { localStorage.setItem(this.LANG_KEY, lang); } catch {}
    this.applyLanguage();
    this.renderFeaturedSpotlight();
    this.renderRealtimeFresh5();
    this.injectAdminCardInProfile(true);
  },

  applyLanguage() {
    document.querySelectorAll('#v14-lang-switcher .v14-lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === this.lang);
    });
    const navMap = {
      'nav-home': 'navHome',
      'nav-market': 'navMarket',
      'nav-post': 'navPost',
      'nav-bulletin': 'navBulletin',
      'nav-profile': 'navProfile'
    };
    Object.entries(navMap).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const span = el.querySelector('span:last-child') || el;
      if (span && span.childElementCount === 0) span.textContent = this.t(key);
    });
  },

  /* 2. THẺ ADMIN WECHAT 62034176 TRONG THẺ CÁ NHÂN */
  injectAdminCardInProfile(refresh = false) {
    const profileTab = document.getElementById('tab-profile');
    if (!profileTab) return;
    let card = document.getElementById('v14-admin-wechat-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'v14-admin-wechat-card';
      card.className = 'v14-admin-wechat-card mt-3';
      const anchor = document.getElementById('profile-hero-card');
      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(card, anchor.nextSibling);
      } else {
        profileTab.prepend(card);
      }
    } else if (!refresh) {
      return;
    }
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="font-size:11px;font-weight:800;color:#6ee7b7;text-transform:uppercase;letter-spacing:.04em;">
            🛡️ ${this.t('adminCardTitle')}
          </div>
          <div style="font-size:15px;font-weight:900;color:#fff;margin-top:3px;">
            WeChat Admin: <span style="color:#fbbf24;">${this.ADMIN_WECHAT}</span>
          </div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">
            Nâng cấp tài khoản Thương gia • Gắn bản đồ • Tạo Menu gian hàng
          </div>
        </div>
        <button type="button" onclick="V14Upgrade.copyText('${this.ADMIN_WECHAT}')"
          style="padding:7px 14px;border-radius:999px;background:#10b981;color:#052e16;font-size:12px;font-weight:900;border:none;cursor:pointer;">
          📋 ${this.t('copy')}
        </button>
      </div>
    `;
  },

  /* 3. FORM ĐĂNG BÀI: BẮT BUỘC WECHAT + 4 KÊNH + KHÓA BẢN ĐỒ TÀI KHOẢN THƯỜNG */
  enhancePostForm() {
    const formContact = document.getElementById('post-contact');
    if (formContact && !document.getElementById('v14-extra-contacts')) {
      const box = document.createElement('div');
      box.id = 'v14-extra-contacts';
      box.style.marginTop = '10px';
      box.innerHTML = `
        <div style="font-size:12px;font-weight:800;color:#6ee7b7;margin-bottom:6px;">
          Thông tin liên hệ (4 kênh) — <span style="color:#fb7185;">WeChat bắt buộc *</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <input id="post-wechat-req" required placeholder="WeChat * (bắt buộc)" class="w-full px-3 py-2 rounded-xl text-xs bg-slate-900 border border-emerald-500/60 text-white" />
          <input id="post-fb-link" placeholder="Link Facebook (tùy chọn)" class="w-full px-3 py-2 rounded-xl text-xs bg-slate-900 border border-slate-700 text-white" />
          <input id="post-zalo" placeholder="Số/Link Zalo (tùy chọn)" class="w-full px-3 py-2 rounded-xl text-xs bg-slate-900 border border-slate-700 text-white" />
          <input id="post-whatsapp" placeholder="WhatsApp (tùy chọn)" class="w-full px-3 py-2 rounded-xl text-xs bg-slate-900 border border-slate-700 text-white" />
        </div>
      `;
      formContact.parentNode?.appendChild(box);
    }

    const gpsStatus = document.getElementById('post-gps-status');
    if (gpsStatus && !document.getElementById('v14-gps-lock-note')) {
      const lock = document.createElement('div');
      lock.id = 'v14-gps-lock-note';
      if (!this.isMerchant()) {
        lock.style.cssText = 'margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.35);font-size:11px;color:#fecdd3;';
        lock.innerHTML = `🔒 ${this.t('normalMapLock')} <b>${this.ADMIN_WECHAT}</b>`;
        const gpsBtn = gpsStatus.parentElement?.querySelector('button');
        if (gpsBtn) gpsBtn.disabled = true;
      }
      gpsStatus.parentNode?.appendChild(lock);
    }
  },

  /* 4. BẢN TIN NỔI BẬT (NHIỀU TIM & BÌNH LUẬN NHẤT) */
  renderFeaturedSpotlight() {
    const host = document.getElementById('bulletin-feed') || document.getElementById('tab-home');
    if (!host) return;
    const social = (typeof SocialInteractions !== 'undefined') ? SocialInteractions.load() : { likes: {}, comments: {} };
    const pool = [
      ...(window.DataStore?.listings || []).map(x => ({ ...x, _kind: 'listing' })),
      ...(window.DataStore?.bulletins || []).map(x => ({ ...x, _kind: 'bulletin' }))
    ];
    if (!pool.length) return;

    const scored = pool.map(item => {
      const id = item.id || item.title;
      const likes = social.likes?.[id]?.count || item.likes || 0;
      const comments = (social.comments?.[id] || []).length || item.commentsCount || 0;
      return { item, id, likes, comments, score: likes + comments };
    }).sort((a, b) => b.score - a.score);

    const top = scored[0];
    if (!top) return;

    let card = document.getElementById('v14-featured-spotlight');
    if (!card) {
      card = document.createElement('div');
      card.id = 'v14-featured-spotlight';
      card.className = 'v14-featured-card p-3.5 mb-3';
      host.parentNode?.insertBefore(card, host);
    }
    const sellerLabel = top.item.stall ? `🏪 ${top.item.stall}` : (top.item.author || top.item.seller || 'Thành viên');
    card.onclick = () => this.openPostDetail(top.item);
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <span style="font-size:11px;font-weight:900;color:#fbbf24;">🔥 ${this.t('featuredTitle')}</span>
        <span style="font-size:10px;color:#cbd5e1;">❤️ ${top.likes} &nbsp; 💬 ${top.comments}</span>
      </div>
      <div style="font-size:14px;font-weight:900;color:#fff;line-height:1.35;">${top.item.title || top.item.name || 'Bài viết nổi bật'}</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:4px;">${sellerLabel} • ${this.t('featuredSub')}</div>
    `;
  },

  /* 5. MÓN MỚI RA LÒ HÔM NAY (5 MÓN THEO THỜI GIAN THỰC) */
  renderRealtimeFresh5() {
    const box = document.getElementById('fresh-dishes-carousel');
    if (!box || !window.DataStore?.freshDishes) return;
    const sorted = [...window.DataStore.freshDishes]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 5);

    box.innerHTML = sorted.map(d => {
      const isShop = Boolean(d.stall);
      const sellerHtml = isShop
        ? `<div class="text-[9.5px] font-bold text-emerald-400 truncate mt-0.5">🏪 ${d.stall}</div>`
        : `<div class="text-[9.5px] font-semibold text-slate-300 truncate mt-0.5">👤 ${d.seller || 'Người bán'}</div>`;
      return `
        <div onclick="V14Upgrade.openPostDetail(${JSON.stringify(d).replace(/"/g, '&quot;')})"
             class="w-44 shrink-0 soft-card overflow-hidden cursor-pointer bg-slate-900/90 border border-emerald-500/30">
          <div class="h-24 relative bg-slate-800">
            <img src="${d.img || ''}" alt="${d.name}" class="w-full h-full object-cover">
            <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black shadow flex items-center gap-1">
              <span class="v14-live-dot"></span> LIVE
            </span>
            <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-950/85 text-amber-300 text-[10px] font-black">${d.price || ''} MOP</span>
          </div>
          <div class="p-2">
            <div class="text-[11px] font-extrabold text-white line-clamp-1">${d.name}</div>
            ${sellerHtml}
            <div class="text-[9px] text-slate-400 mt-0.5">⏱️ ${d.timeAgo || 'Vừa xong'}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  /* 6. MỞ CHI TIẾT BÀI VIẾT + 4 KÊNH LIÊN HỆ + BẢN ĐỒ + NÚT XEM MENU */
  openPostDetail(item) {
    const modal = document.getElementById('detail-modal');
    const body = document.getElementById('detail-modal-body');
    const cat = document.getElementById('detail-modal-cat');
    if (!modal || !body) return;

    const title = item.title || item.name || 'Chi tiết bài viết';
    const isMerchant = Boolean(item.stall || item.isMerchant);
    const shopName = item.stall || item.seller || item.author || 'Người đăng';
    const wechat = item.wechat || this.ADMIN_WECHAT;
    const fb = item.facebook || item.fb || '';
    const zalo = item.zalo || '';
    const wa = item.whatsapp || '';
    const postId = item.id || title;

    if (cat) cat.textContent = item.category || (isMerchant ? 'Gian hàng' : 'Cộng đồng');

    const mapHtml = (isMerchant && item.lat && item.lng)
      ? `<div style="margin-top:12px;">
           <div style="font-size:12px;font-weight:800;color:#e2e8f0;margin-bottom:6px;">📍 ${this.t('mapTitle')}</div>
           <iframe style="width:100%;height:180px;border:0;border-radius:12px;"
             loading="lazy"
             src="https://maps.google.com/maps?q=${item.lat},${item.lng}&z=15&output=embed"></iframe>
         </div>`
      : '';

    const menuBtnHtml = isMerchant
      ? `<button type="button" onclick="V14Upgrade.openStorefront('${shopName.replace(/'/g, "\\'")}')"
           style="width:100%;margin-top:10px;padding:10px 14px;border-radius:12px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:13px;font-weight:900;border:none;cursor:pointer;">
           🍽️ ${this.t('viewMenu')} (${shopName})
         </button>`
      : '';

    const socialHtml = (typeof SocialInteractions !== 'undefined')
      ? SocialInteractions.buildWidgetHTML(postId)
      : '';

    body.innerHTML = `
      ${item.img ? `<img src="${item.img}" alt="${title}" style="width:100%;max-height:260px;object-fit:cover;border-radius:14px;margin-bottom:10px;">` : ''}
      <div style="font-size:18px;font-weight:900;color:#fff;">${title}</div>
      <div style="font-size:12px;color:#94a3b8;margin-top:4px;">
        ${isMerchant ? `🏪 <b style="color:#6ee7b7;">${shopName}</b> ✓` : `👤 <b>${shopName}</b>`}
        ${item.price ? ` • <span style="color:#fbbf24;font-weight:900;">${item.price} MOP</span>` : ''}
      </div>
      ${item.desc ? `<p style="font-size:13px;color:#e2e8f0;margin-top:8px;line-height:1.5;">${item.desc}</p>` : ''}
      ${menuBtnHtml}
      <div style="margin-top:14px;">
        <div style="font-size:12px;font-weight:800;color:#cbd5e1;margin-bottom:8px;">📞 ${this.t('contactTitle')}</div>
        <div class="v14-contact-grid">
          <button type="button" class="v14-contact-pill wc" onclick="V14Upgrade.copyText('${wechat}')">
            <span>WeChat *</span><small>${wechat}</small>
          </button>
          <a class="v14-contact-pill fb ${fb ? '' : 'disabled'}" ${fb ? `href="${fb}" target="_blank" rel="noopener"` : ''}>
            <span>Facebook</span><small>${fb ? 'Mở link' : 'Chưa có'}</small>
          </a>
          <a class="v14-contact-pill zl ${zalo ? '' : 'disabled'}" ${zalo ? `href="https://zalo.me/${zalo}" target="_blank" rel="noopener"` : ''}>
            <span>Zalo</span><small>${zalo || 'Chưa có'}</small>
          </a>
          <a class="v14-contact-pill wa ${wa ? '' : 'disabled'}" ${wa ? `href="https://wa.me/${wa}" target="_blank" rel="noopener"` : ''}>
            <span>WhatsApp</span><small>${wa || 'Chưa có'}</small>
          </a>
        </div>
      </div>
      ${mapHtml}
      ${socialHtml}
    `;
    modal.classList.remove('hidden');
  },

  /* 7. MENU / GIAN HÀNG CHI TIẾT CÓ BỘ LỌC & NÚT THEO DÕI */
  injectStorefrontModal() {
    if (document.getElementById('v14-storefront-modal')) return;
    const div = document.createElement('div');
    div.id = 'v14-storefront-modal';
    div.className = 'v14-modal-backdrop hidden';
    div.onclick = (e) => { if (e.target === div) div.classList.add('hidden'); };
    div.innerHTML = `<div class="v14-storefront-panel p-4" id="v14-storefront-content"></div>`;
    document.body.appendChild(div);
  },

  getFollows() {
    try { return JSON.parse(localStorage.getItem(this.FOLLOW_KEY)) || {}; } catch { return {}; }
  },

  toggleFollow(shopName) {
    const follows = this.getFollows();
    follows[shopName] = !follows[shopName];
    try { localStorage.setItem(this.FOLLOW_KEY, JSON.stringify(follows)); } catch {}
    this.openStorefront(shopName);
  },

  openStorefront(shopName, selectedCat = 'Tất cả') {
    const modal = document.getElementById('v14-storefront-modal');
    const content = document.getElementById('v14-storefront-content');
    if (!modal || !content) return;

    const allItems = [
      ...(window.DataStore?.freshDishes || []),
      ...(window.DataStore?.listings || [])
    ].filter(x => (x.stall || x.seller || x.author) === shopName);

    const cats = ['Tất cả', ...new Set(allItems.map(x => x.category || 'Món ăn'))];
    const filtered = selectedCat === 'Tất cả'
      ? allItems
      : allItems.filter(x => (x.category || 'Món ăn') === selectedCat);
    const isFollowing = Boolean(this.getFollows()[shopName]);

    content.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
        <div>
          <div style="font-size:19px;font-weight:900;color:#fff;">🏪 ${shopName} <span style="font-size:12px;color:#34d399;">✓</span></div>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${allItems.length} sản phẩm / dịch vụ đang đăng bán</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="v14-follow-btn ${isFollowing ? 'following' : ''}"
            onclick="V14Upgrade.toggleFollow('${shopName.replace(/'/g, "\\'")}')">
            ${isFollowing ? `✓ ${this.t('following')}` : `+ ${this.t('follow')}`}
          </button>
          <button type="button" onclick="document.getElementById('v14-storefront-modal').classList.add('hidden')"
            style="width:32px;height:32px;border-radius:999px;background:#1e293b;color:#fff;border:none;cursor:pointer;">✕</button>
        </div>
      </div>

      <div style="display:flex;gap:6px;overflow-x:auto;padding:12px 0;">
        ${cats.map(c => `
          <button type="button" class="v14-filter-chip ${c === selectedCat ? 'active' : ''}"
            onclick="V14Upgrade.openStorefront('${shopName.replace(/'/g, "\\'")}', '${c.replace(/'/g, "\\'")}')">
            ${c === 'Tất cả' ? this.t('allCats') : c}
          </button>
        `).join('')}
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;">
        ${filtered.map(it => `
          <div class="soft-card" style="overflow:hidden;background:#1e293b;border:1px solid rgba(148,163,184,.2);">
            ${it.img ? `<img src="${it.img}" style="width:100%;height:130px;object-fit:cover;">` : ''}
            <div style="padding:10px;">
              <div style="font-size:10px;color:#6ee7b7;font-weight:800;">${it.category || 'Món ăn'}</div>
              <div style="font-size:13px;font-weight:800;color:#fff;margin-top:2px;">${it.name || it.title}</div>
              ${it.desc ? `<div style="font-size:11px;color:#cbd5e1;margin-top:3px;">${it.desc}</div>` : ''}
              <div style="font-size:13px;font-weight:900;color:#fbbf24;margin-top:6px;">${it.price || 'Liên hệ'} ${it.price ? 'MOP' : ''}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    modal.classList.remove('hidden');
  }
};

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => V14Upgrade.init(), 300);
});
