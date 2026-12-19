/* =========================================================================
   [MODULE JS-2] TRANG CHỦ, MÓN MỚI RA LÒ, FLASH SALE & BẢNG TIN CỘNG ĐỒNG
   ========================================================================= */
const HomeModule = {
    selectedCategory: 'Tất cả',
    flashSaleOnly: false,
    uploadedListingImgData: null,
    sellerCoords: null,
    fixedAreas: ['Tất cả', 'Bán đảo Macao', 'Bán đảo Macau', 'Taipa', 'Cotai', 'Coloane'],

    toggleCustomAreaInput() {
        const val = document.getElementById('post-area')?.value;
        const wrap = document.getElementById('post-custom-area-wrap');
        if (wrap) wrap.classList.toggle('hidden', val !== 'Khác');
    },

    captureSellerLocation() {
        const statusEl = document.getElementById('post-gps-status');
        if (!navigator.geolocation) {
            if (statusEl) statusEl.textContent = 'Thiết bị không hỗ trợ GPS.';
            return;
        }
        if (statusEl) statusEl.textContent = 'Đang lấy vị trí...';
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                this.sellerCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                if (statusEl) statusEl.textContent = `Đã gắn (${this.sellerCoords.lat.toFixed(4)}, ${this.sellerCoords.lng.toFixed(4)})`;
            },
            () => {
                if (statusEl) statusEl.textContent = 'Không lấy được vị trí.';
            }
        );
    },

    renderFreshDishesCarousel() {
        const box = document.getElementById('fresh-dishes-carousel');
        if (!box) return;
        box.innerHTML = DataStore.freshDishes.map(d => `
            <div onclick="AppCore.switchTab('market')" class="w-44 shrink-0 soft-card overflow-hidden cursor-pointer border-emerald-200/90">
                <div class="h-24 relative bg-amber-50">
                    <img src="${d.img}" alt="${d.name}" class="w-full h-full object-cover">
                    <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black shadow">MỚI LÊN</span>
                    <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/85 text-amber-300 text-[10px] font-black">${d.price} MOP</span>
                </div>
                <div class="p-2">
                    <div class="text-[11px] font-extrabold text-slate-900 line-clamp-1">${d.name}</div>
                    <div class="text-[9.5px] font-semibold text-emerald-700 truncate mt-0.5">🏪 ${d.stall}</div>
                    <div class="text-[9px] text-slate-400 mt-0.5">${d.timeAgo}</div>
                </div>
            </div>
        `).join('');
    },

    renderFlashSaleCards() {
        const box = document.getElementById('flash-sale-cards');
        if (!box) return;
        box.innerHTML = DataStore.flashSales.map(fs => {
            const left = Math.max(0, fs.totalSlots - fs.claimedSlots);
            const pct = Math.min(100, Math.round((fs.claimedSlots / fs.totalSlots) * 100));
            return `
                <div class="p-2.5 rounded-xl bg-white border border-amber-200 flex flex-col justify-between shadow-sm">
                    <div>
                        <div class="flex items-center gap-1.5 mb-1">
                            <img src="${fs.img}" class="w-9 h-9 rounded-lg object-cover shrink-0">
                            <div class="min-w-0">
                                <div class="text-[10.5px] font-extrabold text-slate-900 line-clamp-2 leading-tight">${fs.name}</div>
                            </div>
                        </div>
                        <div class="flex items-baseline gap-1.5 mt-1">
                            <span class="text-xs font-black text-rose-600">${fs.newPrice} MOP</span>
                            <span class="text-[9.5px] text-slate-400 line-through">${fs.oldPrice}</span>
                        </div>
                        <div class="mt-1">
                            <div class="flex justify-between text-[9px] font-bold text-slate-600 mb-0.5">
                                <span>Đã giữ ${fs.claimedSlots}/${fs.totalSlots}</span>
                                <span class="text-rose-600">Còn ${left} suất</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div class="h-full bg-rose-500 rounded-full" style="width:${pct}%"></div>
                            </div>
                        </div>
                    </div>
                    <button type="button" onclick="HomeModule.claimFlashSaleSlot('${fs.id}')" ${left === 0 ? 'disabled' : ''} class="mt-2 w-full py-1.5 rounded-lg ${left === 0 ? 'bg-slate-200 text-slate-500' : 'bg-rose-600 hover:bg-rose-700 text-white'} text-[10px] font-black cursor-pointer">
                        ${left === 0 ? 'Đã hết suất' : '⚡ Giữ suất ngay'}
                    </button>
                </div>
            `;
        }).join('');
    },

    claimFlashSaleSlot(fsId) {
        const item = DataStore.flashSales.find(x => x.id === fsId);
        if (!item || item.claimedSlots >= item.totalSlots) return;
        item.claimedSlots += 1;
        const holdCode = 'FS-' + Math.floor(10 + Math.random() * 89);
        DataStore.orders.unshift({
            code: holdCode,
            item: `[Giữ suất 10p] ${item.name} (${item.stall})`,
            total: `${item.newPrice} MOP`,
            step: 0
        });
        this.renderFlashSaleCards();
        AppCore.renderOrdersList();
        AppCore.showToast(`⚡ Đã giữ suất #${holdCode} trong 10 phút!`);
    },

    renderCategoryGrids() {
        const grid2Row = document.getElementById('category-grid-2row');
        const allList = document.getElementById('all-categories-list');

        if (grid2Row) {
            grid2Row.innerHTML = DataStore.CATEGORIES.map(cat => {
                const active = this.selectedCategory === cat.key;
                return `
                    <button type="button" onclick="HomeModule.selectCategoryFromGrid('${cat.key}')" class="w-16 flex flex-col items-center gap-1.5 cursor-pointer ${active ? 'scale-105' : ''}">
                        <div class="w-11 h-11 rounded-2xl ${active ? 'bg-emerald-600 text-white shadow-md' : 'bg-amber-50 text-amber-700 border border-amber-200/70'} flex items-center justify-center">
                            <i data-lucide="${cat.icon}" class="w-5 h-5"></i>
                        </div>
                        <span class="text-[10px] font-bold text-slate-700 text-center leading-tight line-clamp-2">${cat.label}</span>
                    </button>
                `;
            }).join('');
        }

        if (allList) {
            allList.innerHTML = DataStore.CATEGORIES.map(cat => `
                <button type="button" onclick="HomeModule.selectCategoryFromGrid('${cat.key}'); AppCore.closeModal('all-categories-modal');" class="soft-card p-3 flex items-center gap-2.5 text-left cursor-pointer hover:border-emerald-400">
                    <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                        <i data-lucide="${cat.icon}" class="w-4 h-4"></i>
                    </div>
                    <span class="text-xs font-bold text-slate-800 leading-tight">${cat.label}</span>
                </button>
            `).join('');
        }

        if (typeof lucide !== 'undefined') lucide.createIcons();
    },

    populatePostCategoryOptions() {
        const sel = document.getElementById('post-category');
        if (!sel) return;
        sel.innerHTML = DataStore.CATEGORIES.map(c => `<option value="${c.key}">${c.label}</option>`).join('');
    },

    selectCategoryFromGrid(catKey) {
        this.selectedCategory = (this.selectedCategory === catKey && catKey !== 'Tất cả') ? 'Tất cả' : catKey;
        this.renderCategoryGrids();
        this.applyFiltersAndRender();
        const target = document.getElementById('current-category-label') || document.getElementById('listings-feed');
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    },

    toggleFlashSaleOnly() {
        this.flashSaleOnly = !this.flashSaleOnly;
        this.applyFiltersAndRender();
        AppCore.showToast(this.flashSaleOnly ? '⚡ Đang lọc tin có ưu đãi' : 'Hiển thị tất cả tin');
    },

    resetAllHomeFilters() {
        this.selectedCategory = 'Tất cả';
        this.flashSaleOnly = false;
        document.getElementById('search-input').value = '';
        document.getElementById('area-filter-select').value = 'Tất cả';
        document.getElementById('price-filter-select').value = 'all';
        if (document.getElementById('area-zone-filter-select')) document.getElementById('area-zone-filter-select').value = 'Tất cả';
        this.renderCategoryGrids();
        this.applyFiltersAndRender();
    },

    matchPriceRange(priceNum, rangeKey) {
        const p = Number(priceNum) || 0;
        if (rangeKey === 'under100') return p < 100;
        if (rangeKey === '100to500') return p >= 100 && p <= 500;
        if (rangeKey === '500to3000') return p > 500 && p <= 3000;
        if (rangeKey === 'over3000') return p > 3000;
        return true;
    },

    applyFiltersAndRender() {
        const feed = document.getElementById('listings-feed');
        const labelEl = document.getElementById('current-category-label');
        const resetBtn = document.getElementById('reset-filter-btn');
        if (!feed) return;

        const q = (document.getElementById('search-input')?.value || '').trim().toLowerCase();
        const area = document.getElementById('area-filter-select')?.value || 'Tất cả';
        const priceRange = document.getElementById('price-filter-select')?.value || 'all';
        const areaZone = document.getElementById('area-zone-filter-select')?.value || 'Tất cả';

        const filtered = DataStore.listings.filter(item => {
            const okCat = this.selectedCategory === 'Tất cả' || item.category === this.selectedCategory;
            const okArea = area === 'Tất cả' || (area === 'Khác' ? (!this.fixedAreas.includes(item.area) || Boolean(item.isCustomArea)) : item.area === area);
            const okPrice = this.matchPriceRange(item.priceNum, priceRange);
            const okAreaZone = areaZone === 'Tất cả' || (areaZone === 'Khác' ? (!this.fixedAreas.includes(item.area) || Boolean(item.isCustomArea)) : ((item.area && item.area.toLowerCase().includes(areaZone.toLowerCase())) || (item.title && item.title.toLowerCase().includes(areaZone.toLowerCase())) || (item.desc && item.desc.toLowerCase().includes(areaZone.toLowerCase()))));
            const okFlash = !this.flashSaleOnly || Boolean(item.flashSale);
            const okSearch = !q ||
                item.title.toLowerCase().includes(q) ||
                item.desc.toLowerCase().includes(q) ||
                item.contact.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q);
            return okCat && okArea && okPrice && okAreaZone && okFlash && okSearch;
        });

        const hasFilter = this.selectedCategory !== 'Tất cả' || area !== 'Tất cả' || priceRange !== 'all' || areaZone !== 'Tất cả' || this.flashSaleOnly || Boolean(q);
        if (labelEl) {
            labelEl.textContent = this.selectedCategory === 'Tất cả' ? `Bảng tin cộng đồng (${filtered.length})` : `${this.selectedCategory} (${filtered.length})`;
        }
        if (resetBtn) resetBtn.classList.toggle('hidden', !hasFilter);

        if (filtered.length === 0) {
            feed.innerHTML = `<div class="soft-card p-5 text-center text-xs text-slate-500">Không tìm thấy bài đăng phù hợp. Thử bấm "Đặt lại" bộ lọc nhé!</div>`;
            return;
        }

        feed.innerHTML = filtered.map(item => `
            <article onclick="HomeModule.openListingDetail(${item.id})" class="soft-card p-3 flex gap-3 cursor-pointer hover:border-emerald-400">
                <div class="w-24 h-24 rounded-xl overflow-hidden bg-amber-50 border border-slate-200/80 shrink-0 relative">
                    <img src="${item.image}" alt="${item.title}" loading="lazy" class="w-full h-full object-cover">
                    ${item.flashSale ? `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold">⚡ SALE</span>` : ''}
                </div>
                <div class="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center justify-between gap-1 mb-1">
                            <span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-bold truncate">${item.category}</span>
                            <span class="text-[9.5px] text-emerald-700 font-bold shrink-0">${item.bumpedText || 'Mới cập nhật'}</span>
                        </div>
                        <h3 class="text-xs font-extrabold text-slate-900 line-clamp-2 leading-snug">${item.title}</h3>
                        <div class="text-[10.5px] text-sky-700 font-semibold truncate mt-0.5">📞 ${item.contact}</div>
                    </div>
                    <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px]">
                        <span class="font-extrabold text-amber-600 truncate">${item.priceText}</span>
                        <span class="text-slate-500 font-semibold shrink-0">📍 ${item.area}</span>
                    </div>
                    ${typeof SocialInteractions !== 'undefined' ? SocialInteractions.buildWidgetHTML('post-' + item.id) : ''}
                </div>
            </article>
        `).join('');
    },

    openListingDetail(id) {
        const item = DataStore.listings.find(x => x.id === id);
        if (!item) return;
        document.getElementById('detail-modal-cat').textContent = item.category;
        document.getElementById('detail-modal-body').innerHTML = `
            <div class="w-full h-44 rounded-2xl overflow-hidden border border-slate-200 mb-3">
                <img src="${item.image}" alt="${item.title}" class="w-full h-full object-cover">
            </div>
            <div class="flex items-center justify-between mb-1">
                <span class="text-base font-extrabold text-amber-600">${item.priceText}</span>
                <span class="text-xs font-semibold text-slate-500">📍 ${item.area} • ${item.origin}</span>
            </div>
            <h3 class="text-sm font-extrabold text-slate-900 mb-2">${item.title}</h3>
            ${item.hours ? `<div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 mb-2">🕒 ${item.hours}</div>` : ''}
            <div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900 mb-2.5">
                📞 ${item.contact}
            </div>
            <p class="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200 mb-3">${item.desc}</p>
            <div class="grid grid-cols-2 gap-2">
                <button type="button" onclick="AppCore.closeModal('detail-modal'); AppCore.switchTab('map');" class="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                    🗺️ Xem bản đồ
                </button>
                <button type="button" onclick="AppCore.closeModal('detail-modal'); AppCore.switchTab('market');" class="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer">
                    🛒 Đi chợ / Đặt món
                </button>
            </div>
        `;
        AppCore.openModal('detail-modal');
    },

    handlePostImageSelect(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            this.uploadedListingImgData = e.target.result;
            document.getElementById('post-image-preview').innerHTML = `<img src="${this.uploadedListingImgData}" class="w-full h-28 object-cover rounded-lg">`;
        };
        reader.readAsDataURL(file);
    },

    handleCreateListing(e) {
        e.preventDefault();
        const category = document.getElementById('post-category').value;
        const rawArea = document.getElementById('post-area').value;
        const customArea = document.getElementById('post-custom-area')?.value.trim() || '';
        const isCustomArea = rawArea === 'Khác' && Boolean(customArea);
        const area = isCustomArea ? customArea : rawArea;
        const origin = document.getElementById('post-origin').value;
        const title = document.getElementById('post-title').value.trim();
        const priceNum = parseFloat(document.getElementById('post-price-num').value) || 0;
        const priceText = priceNum > 0 ? `${priceNum.toLocaleString('vi-VN')} MOP` : 'Thỏa thuận';
        const contact = document.getElementById('post-contact').value.trim() || 'Liên hệ trực tiếp';
        const desc = document.getElementById('post-desc').value.trim() || title;

        const catObj = DataStore.CATEGORIES.find(c => c.key === category);
        const finalImage = this.uploadedListingImgData || (catObj ? catObj.img : DataStore.CATEGORIES[0].img);

        DataStore.listings.unshift({
            id: Date.now(),
            category,
            area,
            isCustomArea,
            coords: this.sellerCoords,
            origin,
            priceNum,
            priceText,
            flashSale: false,
            bumpedText: 'Vừa đăng xong',
            hours: 'Liên hệ trực tiếp',
            contact,
            image: finalImage,
            title,
            desc
        });

        this.uploadedListingImgData = null;
        this.sellerCoords = null;
        const gpsSt = document.getElementById('post-gps-status'); if (gpsSt) gpsSt.textContent = '';
        const cWrap = document.getElementById('post-custom-area-wrap'); if (cWrap) cWrap.classList.add('hidden');
        e.target.reset();
        this.populatePostCategoryOptions();
        this.resetAllHomeFilters();
        AppCore.closeModal('post-listing-modal');
        AppCore.switchTab('home');
        if (typeof AuthSystem !== 'undefined') {
            const who = AuthSystem.currentUser ? AuthSystem.currentUser.displayName : 'Khách';
            AuthSystem.pushAdminNotif('📝 Tin đăng mới', `${who} vừa đăng: "${title}" (${category})`, 'listing');
        }
        AppCore.showToast('✅ Đã đăng tin lên trang chủ & báo Admin!');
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
