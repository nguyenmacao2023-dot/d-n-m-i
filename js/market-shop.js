/* =========================================================================
   [MODULE JS-3] ĐI CHỢ ONLINE (3 GIAN HÀNG) & TẠO TIN NHẮN CHỐT ĐƠN ZALO / WECHAT
   ========================================================================= */
const MarketModule = {
    marketAisleFilter: 'Tất cả',
    marketStallFilter: 'all',
    marketCart: { m1: 1, m3: 1 },
    marketCouponDiscount: 0,

    renderStallCards() {
        const box = document.getElementById('mkt-stalls-cards');
        if (!box || !DataStore.STALLS) return;
        box.innerHTML = DataStore.STALLS.map(st => {
            const active = this.marketStallFilter === st.id;
            return `
                <div onclick="MarketModule.selectStall('${st.id}')" class="w-56 shrink-0 soft-card p-3 cursor-pointer ${active ? 'border-2 border-emerald-600 bg-emerald-50/50' : 'border-slate-200'}">
                    <div class="flex items-center justify-between gap-1 mb-1">
                        <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold">${st.badge}</span>
                        <span class="text-[9.5px] font-bold text-slate-500">📍 ${st.area}</span>
                    </div>
                    <div class="text-xs font-black text-slate-900 line-clamp-1">${st.name}</div>
                    <p class="text-[10px] text-slate-600 line-clamp-2 mt-1">${st.summary}</p>
                    <div class="text-[9.5px] font-bold text-amber-700 mt-1.5">🕒 ${st.hours} ${active ? '• Đang xem ✓' : ''}</div>
                    ${typeof SocialInteractions !== 'undefined' ? SocialInteractions.buildWidgetHTML('stall-' + st.id) : ''}
                </div>
            `;
        }).join('');
    },

    selectStall(stallId) {
        this.marketStallFilter = (this.marketStallFilter === stallId) ? 'all' : stallId;
        const sel = document.getElementById('mkt-stall-select');
        if (sel) sel.value = this.marketStallFilter;
        this.updateMarketStallInfo();
    },

    setMarketAisle(aisle, btnEl) {
        this.marketAisleFilter = aisle;
        document.querySelectorAll('.mkt-aisle-btn').forEach(b => {
            b.className = 'mkt-aisle-btn px-3 py-1.5 rounded-full bg-white text-slate-700 border border-slate-200 text-[11px] font-bold shrink-0 cursor-pointer';
        });
        if (btnEl) {
            btnEl.className = 'mkt-aisle-btn px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shrink-0 cursor-pointer';
        }
        this.renderMarketCatalog();
    },

    updateMarketStallInfo() {
        const selVal = document.getElementById('mkt-stall-select')?.value || 'all';
        this.marketStallFilter = selVal;
        const foundStall = DataStore.STALLS.find(s => s.id === selVal);
        const stallTitle = foundStall ? foundStall.name : 'Tất cả 10 gian hàng';
        const sub = document.getElementById('cart-stall-subtitle');
        if (sub) sub.textContent = stallTitle;
        this.renderStallCards();
        this.renderMarketCatalog();
        AppCore.showToast(`🏪 Đang xem: ${stallTitle}`);
    },

    changeCartQty(prodId, delta) {
        const cur = this.marketCart[prodId] || 0;
        const next = cur + delta;
        if (next <= 0) delete this.marketCart[prodId];
        else this.marketCart[prodId] = next;
        this.renderMarketCatalog();
        this.renderMarketCart();
        if (delta > 0) AppCore.showToast('🛒 Đã thêm vào giỏ đi chợ');
    },

    renderMarketCatalog() {
        const grid = document.getElementById('mkt-products-grid');
        if (!grid) return;
        const q = (document.getElementById('mkt-search-input')?.value || '').trim().toLowerCase();

        const filtered = DataStore.MARKET_PRODUCTS.filter(p => {
            const okStall = this.marketStallFilter === 'all' || p.stallId === this.marketStallFilter;
            const okAisle = this.marketAisleFilter === 'Tất cả' || p.aisle === this.marketAisleFilter;
            const okSearch = !q || p.name.toLowerCase().includes(q) || p.aisle.toLowerCase().includes(q) || (p.stallName && p.stallName.toLowerCase().includes(q));
            return okStall && okAisle && okSearch;
        });

        if (filtered.length === 0) {
            grid.innerHTML = `<div class="col-span-2 soft-card p-5 text-center text-xs text-slate-500">Không có sản phẩm phù hợp trong bộ lọc này. Hãy chọn "Tất cả 10 gian hàng" hoặc "Tất cả quầy" nhé!</div>`;
            return;
        }

        grid.innerHTML = filtered.map(p => {
            const qty = this.marketCart[p.id] || 0;
            const vndEst = AppCore.fmtVnd(p.priceMop * AppCore.ratesToVnd.MOP);
            return `
                <div class="soft-card overflow-hidden flex flex-col justify-between border-slate-200/90">
                    <div>
                        <div class="h-28 bg-emerald-50 relative overflow-hidden">
                            <img src="${p.img}" alt="${p.name}" loading="lazy" class="w-full h-full object-cover">
                            <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-emerald-600/95 text-white text-[9.5px] font-extrabold shadow-sm">${p.badge}</span>
                            <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-semibold">${p.unit}</span>
                        </div>
                        <div class="p-2.5">
                            <div class="text-[9.5px] font-bold text-emerald-700 truncate">${p.stallName || p.aisle}</div>
                            <h3 class="text-xs font-extrabold text-slate-900 line-clamp-2 leading-snug mt-0.5">${p.name}</h3>
                            <p class="text-[10px] text-slate-500 line-clamp-1 mt-0.5">${p.desc}</p>
                        </div>
                    </div>

                    <div class="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-1 border-t border-slate-100">
                        <div>
                            <div class="flex items-baseline gap-1">
                                <span class="text-sm font-black text-amber-600">${p.priceMop} MOP</span>
                                <span class="text-[9.5px] text-slate-400 line-through">${p.oldPriceMop}</span>
                            </div>
                            <div class="text-[9.5px] text-slate-400 font-semibold">≈ ${vndEst} đ</div>
                        </div>

                        ${qty === 0
                            ? `<button type="button" onclick="MarketModule.changeCartQty('${p.id}', 1)" class="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center shadow cursor-pointer">+</button>`
                            : `<div class="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-1.5 py-1">
                                    <button type="button" onclick="MarketModule.changeCartQty('${p.id}', -1)" class="w-5 h-5 rounded-lg bg-white text-slate-800 font-extrabold text-xs shadow-sm cursor-pointer">-</button>
                                    <span class="text-xs font-black text-emerald-900 min-w-[14px] text-center">${qty}</span>
                                    <button type="button" onclick="MarketModule.changeCartQty('${p.id}', 1)" class="w-5 h-5 rounded-lg bg-emerald-600 text-white font-extrabold text-xs cursor-pointer">+</button>
                               </div>`
                        }
                    </div>
                </div>
            `;
        }).join('');
    },

    togglePrepNote(tagText) {
        const inp = document.getElementById('cart-prep-note');
        if (!inp) return;
        const cur = inp.value.trim();
        if (!cur.includes(tagText)) {
            inp.value = cur ? `${cur}; ${tagText}` : tagText;
        }
        AppCore.showToast(`🔪 Đã thêm: ${tagText}`);
    },

    applyMarketCoupon() {
        const code = (document.getElementById('cart-coupon-input')?.value || '').trim().toUpperCase();
        if (code === 'CHOVIET15' || code === 'MACAO2026') {
            this.marketCouponDiscount = 15;
            AppCore.showToast('🎉 Giảm ngay 15 MOP!');
        } else if (code) {
            this.marketCouponDiscount = 10;
            AppCore.showToast('🎉 Giảm 10 MOP!');
        } else {
            this.marketCouponDiscount = 0;
        }
        this.renderMarketCart();
    },

    renderMarketCart() {
        const listEl = document.getElementById('cart-items-list');
        const entries = Object.entries(this.marketCart);
        let totalQty = 0;
        let subtotalMop = 0;

        entries.forEach(([id, qty]) => {
            const prod = DataStore.MARKET_PRODUCTS.find(p => p.id === id);
            if (prod) {
                totalQty += qty;
                subtotalMop += prod.priceMop * qty;
            }
        });

        const mode = document.getElementById('mkt-delivery-mode')?.value || 'delivery';
        const shipMop = (totalQty === 0 || mode === 'pickup' || subtotalMop >= 120) ? 0 : 10;
        const discountMop = totalQty > 0 ? Math.min(this.marketCouponDiscount, subtotalMop) : 0;
        const grandMop = Math.max(0, subtotalMop + shipMop - discountMop);
        const grandVnd = AppCore.fmtVnd(grandMop * AppCore.ratesToVnd.MOP);

        const headerBadge = document.getElementById('header-cart-badge');
        const topCount = document.getElementById('mkt-top-cart-count');
        const floatingBar = document.getElementById('mkt-floating-cart-bar');
        const barQty = document.getElementById('mkt-bar-qty');
        const barTotal = document.getElementById('mkt-bar-total');

        if (headerBadge) headerBadge.textContent = totalQty;
        if (topCount) topCount.textContent = `${totalQty} món`;
        if (floatingBar) floatingBar.classList.toggle('hidden', totalQty === 0);
        if (barQty) barQty.textContent = totalQty;
        if (barTotal) barTotal.textContent = `${grandMop} MOP (≈ ${grandVnd} đ)`;

        if (document.getElementById('cart-subtotal-val')) {
            document.getElementById('cart-subtotal-val').textContent = `${subtotalMop} MOP`;
            document.getElementById('cart-ship-val').textContent = shipMop === 0 ? '0 MOP (Freeship)' : `${shipMop} MOP`;
            document.getElementById('cart-discount-val').textContent = `-${discountMop} MOP`;
            document.getElementById('cart-grand-mop').textContent = `${grandMop} MOP`;
            document.getElementById('cart-grand-vnd').textContent = `≈ ${grandVnd} VND`;
        }

        if (!listEl) return;
        if (entries.length === 0) {
            listEl.innerHTML = `<div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">Giỏ đi chợ đang trống. Hãy chọn món ở gian hàng nhé!</div>`;
            return;
        }

        listEl.innerHTML = entries.map(([id, qty]) => {
            const p = DataStore.MARKET_PRODUCTS.find(x => x.id === id);
            if (!p) return '';
            return `
                <div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <img src="${p.img}" alt="${p.name}" class="w-11 h-11 rounded-lg object-cover shrink-0">
                        <div class="min-w-0">
                            <div class="text-xs font-extrabold text-slate-900 truncate">${p.name}</div>
                            <div class="text-[11px] font-bold text-amber-600">${p.priceMop} MOP × ${qty} = ${p.priceMop * qty} MOP</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="MarketModule.changeCartQty('${p.id}', -1)" class="w-6 h-6 rounded-lg bg-slate-100 font-bold text-xs cursor-pointer">-</button>
                        <span class="text-xs font-black w-4 text-center">${qty}</span>
                        <button type="button" onclick="MarketModule.changeCartQty('${p.id}', 1)" class="w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer">+</button>
                    </div>
                </div>
            `;
        }).join('');
    },

    copyOrderMessageForZalo() {
        const entries = Object.entries(this.marketCart);
        if (entries.length === 0) return AppCore.showToast('Giỏ hàng đang trống!');
        const stall = document.getElementById('cart-stall-subtitle')?.textContent || 'Chợ Việt Macao';
        const prep = document.getElementById('cart-prep-note')?.value.trim();
        const grandText = document.getElementById('cart-grand-mop')?.textContent || '0 MOP';
        const lines = entries.map(([id, qty], idx) => {
            const p = DataStore.MARKET_PRODUCTS.find(x => x.id === id);
            return p ? `${idx + 1}. ${p.name} x${qty} (${p.priceMop * qty} MOP)` : '';
        }).filter(Boolean);

        const summary = [
            `🛒 ĐƠN ĐI CHỢ - ${stall}`,
            ...lines,
            prep ? `🔪 Ghi chú: ${prep}` : '',
            `💰 Tổng nhẩm: ${grandText}`
        ].filter(Boolean).join('\n');

        const ta = document.createElement('textarea');
        ta.value = summary;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        AppCore.showToast('📋 Đã copy đơn mẫu! Dán gửi Zalo/WeChat chủ sạp ngay.');
    },

    checkoutMarketOrder() {
        const entries = Object.entries(this.marketCart);
        if (entries.length === 0) return AppCore.showToast('Giỏ hàng trống!');
        const stall = document.getElementById('cart-stall-subtitle')?.textContent || 'Chợ Việt Macao';
        const prep = document.getElementById('cart-prep-note')?.value.trim();
        const grandText = document.getElementById('cart-grand-mop')?.textContent || '0 MOP';
        const code = 'CV-' + Math.floor(1000 + Math.random() * 9000);

        const itemNames = entries.map(([id, qty]) => {
            const p = DataStore.MARKET_PRODUCTS.find(x => x.id === id);
            return p ? `${p.name} (x${qty})` : '';
        }).filter(Boolean).join(', ');

        DataStore.orders.unshift({
            code,
            item: `[${stall}] ${itemNames}${prep ? ' • ' + prep : ''}`,
            total: grandText,
            step: 0
        });

        this.marketCart = {};
        this.marketCouponDiscount = 0;
        this.renderMarketCatalog();
        this.renderMarketCart();
        AppCore.renderOrdersList();
        AppCore.closeModal('market-cart-modal');
        AppCore.openModal('order-tracker-modal');
        AppCore.showToast(`✅ Đã gửi đơn #${code} cho chủ sạp!`);
    }
};
/* === DBService Auto-Sync Hook (v9) === */
(function () {
  if (typeof window === 'undefined') return;
  window.addEventListener('db:hydrated', function (e) {
    if (window.DB_CACHE && typeof window.onDBHydrated === 'function') {
      try { window.onDBHydrated(window.DB_CACHE); } catch (err) { console.warn(err); }
    }
  });
})();
