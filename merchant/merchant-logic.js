/* =========================================================================
   CHO TOT MACAO — MERCHANT LOGIC (merchant/merchant-logic.js)
   Provides window.MerchantLogic.open(merchantOrPost, initialCategory)
   and window.MerchantLogic.close()
   ========================================================================= */
(function () {
  'use strict';

  const CATEGORIES = [
    { key: 'all', label: 'Tất cả' },
    { key: 'food', label: 'Ẩm thực Việt' },
    { key: 'room', label: 'Nhà trọ' },
    { key: 'transfer', label: 'Chuyển tiền' },
    { key: 'secondhand', label: 'Thanh lý đồ cũ' },
    { key: 'post', label: 'Bài viết' }
  ];

  let currentMerchant = null;
  let currentCategory = 'all';

  function ensureModal() {
    let modal = document.getElementById('ctm-merchant-logic-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'ctm-merchant-logic-modal';
    modal.className = 'ctm-modal-backdrop';
    modal.innerHTML = `
      <div class="ctm-modal-sheet" onclick="event.stopPropagation()" style="max-width: 560px; width: 95%; max-height: 88vh; overflow-y: auto; border-radius: 16px; padding: 16px;">
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
          <div class="min-w-0">
            <div id="ctm-ml-name" class="text-base font-extrabold text-white truncate"></div>
            <div class="flex flex-wrap items-center gap-2 mt-1 text-xs">
              <span id="ctm-ml-status" class="px-2 py-0.5 rounded-full font-bold"></span>
              <span id="ctm-ml-hours" class="text-slate-300"></span>
            </div>
          </div>
          <button type="button" id="ctm-ml-close-btn" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white shrink-0">✕</button>
        </div>

        <div id="ctm-ml-filters" class="flex flex-wrap gap-1.5 mt-3"></div>
        <div id="ctm-ml-items" class="mt-3 space-y-2.5"></div>
      </div>
    `;

    modal.addEventListener('click', () => window.MerchantLogic.close());
    document.body.appendChild(modal);

    const closeBtn = document.getElementById('ctm-ml-close-btn');
    if (closeBtn && !closeBtn.dataset.ctmBound) {
      closeBtn.dataset.ctmBound = '1';
      closeBtn.addEventListener('click', () => window.MerchantLogic.close());
    }

    return modal;
  }

  function normalizeCategory(raw) {
    if (!raw) return 'food';
    const s = String(raw).toLowerCase();
    if (/(food|am thuc|ẩm thực|mon|món|an|ăn|quan|quán)/i.test(s)) return 'food';
    if (/(room|nha tro|nhà trọ|phong|phòng|rent)/i.test(s)) return 'room';
    if (/(transfer|chuyen tien|chuyển tiền|exchange|đổi tiền)/i.test(s)) return 'transfer';
    if (/(second|thanh ly|thanh lý|old|cũ|cu)/i.test(s)) return 'secondhand';
    if (/(post|bai viet|bài viết|news|tin)/i.test(s)) return 'post';
    return 'food';
  }

  function normalizeItems(merchantOrPost) {
    if (merchantOrPost && Array.isArray(merchantOrPost.menuItems) && merchantOrPost.menuItems.length) {
      return merchantOrPost.menuItems.map((it, idx) => ({
        id: it.id || `item-${idx}`,
        name: it.name || it.title || 'Sản phẩm',
        price: it.price || 'Liên hệ',
        category: normalizeCategory(it.category || it.type || merchantOrPost.category),
        image: it.image || it.img || '',
        inStock: it.inStock !== false && it.available !== false && it.status !== 'out_of_stock'
      }));
    }
    if (merchantOrPost && Array.isArray(merchantOrPost.items) && merchantOrPost.items.length) {
      return merchantOrPost.items.map((it, idx) => ({
        id: it.id || `item-${idx}`,
        name: it.name || it.title || 'Sản phẩm',
        price: it.price || 'Liên hệ',
        category: normalizeCategory(it.category || it.type || merchantOrPost.category),
        image: it.image || it.img || '',
        inStock: it.inStock !== false && it.available !== false && it.status !== 'out_of_stock'
      }));
    }
    const baseTitle = (merchantOrPost && (merchantOrPost.title || merchantOrPost.shopName)) || 'Món đặc trưng';
    return [
      {
        id: 'default-1',
        name: baseTitle,
        price: (merchantOrPost && merchantOrPost.price) || 'Liên hệ',
        category: normalizeCategory(merchantOrPost && merchantOrPost.category),
        image: (merchantOrPost && merchantOrPost.image) || '',
        inStock: true
      }
    ];
  }

  function render() {
    const modal = ensureModal();
    if (!currentMerchant) return;

    const nameEl = document.getElementById('ctm-ml-name');
    const statusEl = document.getElementById('ctm-ml-status');
    const hoursEl = document.getElementById('ctm-ml-hours');
    const filtersEl = document.getElementById('ctm-ml-filters');
    const itemsEl = document.getElementById('ctm-ml-items');

    const shopName = currentMerchant.shopName || currentMerchant.name || currentMerchant.author || 'Thương gia Macao';
    const isOpen = currentMerchant.isOpen !== false && currentMerchant.status !== 'closed';
    const hours = currentMerchant.openHours || currentMerchant.hours || '08:00 – 22:00';

    nameEl.textContent = shopName;
    statusEl.textContent = isOpen ? 'Đang mở' : 'Tạm nghỉ';
    statusEl.className = isOpen
      ? 'px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
      : 'px-2 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40';
    hoursEl.textContent = `Giờ mở cửa: ${hours}`;

    // Filter pills
    filtersEl.innerHTML = '';
    CATEGORIES.forEach(cat => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = cat.label;
      btn.className = currentCategory === cat.key
        ? 'px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white'
        : 'px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-slate-200 hover:bg-white/20';
      if (!btn.dataset.ctmBound) {
        btn.dataset.ctmBound = '1';
        btn.addEventListener('click', () => {
          currentCategory = cat.key;
          render();
        });
      }
      filtersEl.appendChild(btn);
    });

    // Items list
    const allItems = normalizeItems(currentMerchant);
    const filtered = currentCategory === 'all'
      ? allItems
      : allItems.filter(it => it.category === currentCategory);

    itemsEl.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'text-xs text-slate-400 py-6 text-center bg-white/5 rounded-xl border border-white/10';
      empty.textContent = 'Không có sản phẩm / bài viết nào trong danh mục này.';
      itemsEl.appendChild(empty);
      return;
    }

    filtered.forEach(it => {
      const card = document.createElement('div');
      card.className = 'flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10';

      const imgWrap = document.createElement('div');
      imgWrap.className = 'w-16 h-16 rounded-lg overflow-hidden bg-slate-800 shrink-0 flex items-center justify-center text-lg';
      if (it.image) {
        const img = document.createElement('img');
        img.src = it.image;
        img.alt = it.name;
        img.className = 'w-full h-full object-cover';
        imgWrap.appendChild(img);
      } else {
        imgWrap.textContent = '🛍️';
      }

      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';
      info.innerHTML = `
        <div class="text-sm font-bold text-white truncate">${it.name}</div>
        <div class="text-xs font-extrabold text-amber-400 mt-0.5">${it.price}</div>
        <div class="mt-1">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
            it.inStock
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
              : 'bg-slate-600/40 text-slate-300 border border-white/10'
          }">${it.inStock ? 'Còn món' : 'Hết món'}</span>
        </div>
      `;

      const orderBtn = document.createElement('button');
      orderBtn.type = 'button';
      orderBtn.textContent = 'Đặt nhanh';
      orderBtn.disabled = !it.inStock;
      orderBtn.className = it.inStock
        ? 'px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shrink-0'
        : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 text-slate-500 cursor-not-allowed shrink-0';
      if (it.inStock && !orderBtn.dataset.ctmBound) {
        orderBtn.dataset.ctmBound = '1';
        orderBtn.addEventListener('click', () => {
          alert(`Đã chọn đặt nhanh: ${it.name} (${it.price}) tại ${shopName}`);
        });
      }

      card.appendChild(imgWrap);
      card.appendChild(info);
      card.appendChild(orderBtn);
      itemsEl.appendChild(card);
    });

    modal.classList.add('open');
  }

  window.MerchantLogic = {
    open: function (merchantOrPost, initialCategory) {
      currentMerchant = merchantOrPost || {};
      currentCategory = initialCategory || 'all';
      render();
    },
    close: function () {
      const modal = document.getElementById('ctm-merchant-logic-modal');
      if (modal) modal.classList.remove('open');
    }
  };
})();
