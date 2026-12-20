/* =========================================================================
   MERCHANT PROFILE & ORDERING MENU CONTROLLER
   Tách riêng trong thư mục merchant/ — mở như trang cá nhân của thương gia
   ========================================================================= */
window.MerchantProfile = {
    currentMerchantId: null,
    activeTab: 'menu', // 'menu' | 'posts'
    activeFilter: 'Tất cả',

    ensureModal() {
        let el = document.getElementById('merchant-profile-overlay');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'merchant-profile-overlay';
        el.className = 'merchant-profile-overlay hidden';
        el.onclick = (e) => {
            if (e.target === el) this.close();
        };
        el.innerHTML = `<div class="merchant-profile-sheet" id="merchant-profile-sheet"></div>`;
        document.body.appendChild(el);
        return el;
    },

    findMerchant(id) {
        const list = (window.MerchantData && window.MerchantData.MERCHANTS) || [];
        return list.find(m => m.id === id) || list[0];
    },

    open(merchantId) {
        const m = this.findMerchant(merchantId);
        if (!m) return;
        this.currentMerchantId = m.id;
        this.activeTab = 'menu';
        this.activeFilter = 'Tất cả';
        const overlay = this.ensureModal();
        overlay.classList.remove('hidden');
        this.render();
    },

    close() {
        const overlay = document.getElementById('merchant-profile-overlay');
        if (overlay) overlay.classList.add('hidden');
    },

    setTab(tab) {
        this.activeTab = tab;
        this.render();
    },

    setFilter(filter) {
        this.activeFilter = filter;
        this.render();
    },

    getFiltersFor(m) {
        const map = (window.MerchantData && window.MerchantData.CATEGORY_FILTERS) || {};
        return map[m.type] || map.all || ['Tất cả'];
    },

    orderItem(merchantName, itemName, priceMop) {
        const priceTxt = priceMop > 0 ? `${priceMop} MOP` : 'Liên hệ báo giá';
        const msg = `Chào ${merchantName}, mình muốn đặt/hỏi về: ${itemName} (${priceTxt}).`;
        if (navigator.clipboard) navigator.clipboard.writeText(msg).catch(() => {});
        if (window.AppCore && typeof AppCore.showToast === 'function') {
            AppCore.showToast(`Đã sao chép đơn "${itemName}" — dán vào WeChat/Zalo để chốt!`);
        } else {
            alert(msg);
        }
    },

    render() {
        const sheet = document.getElementById('merchant-profile-sheet');
        if (!sheet) return;
        const m = this.findMerchant(this.currentMerchantId);
        if (!m) return;

        const filters = this.getFiltersFor(m);
        const filteredMenu = this.activeFilter === 'Tất cả'
            ? m.menu
            : m.menu.filter(item => item.category === this.activeFilter || item.subTag === this.activeFilter);

        const menuHtml = filteredMenu.length === 0
            ? `<div class="text-center py-8 text-xs text-slate-400">Chưa có mục nào trong bộ lọc "${this.activeFilter}".</div>`
            : filteredMenu.map(item => `
                <div class="merchant-menu-card">
                    <img src="${item.img}" alt="${item.name}" class="merchant-menu-img" loading="lazy" />
                    <div class="flex-1 min-w-0">
                        <div class="flex items-start justify-between gap-2">
                            <div class="text-xs font-bold text-white leading-snug">${item.name}</div>
                            <span class="shrink-0 text-[11px] font-black text-amber-400">${item.priceMop > 0 ? item.priceMop + ' MOP' : 'Báo giá'}</span>
                        </div>
                        <p class="text-[11px] text-slate-400 line-clamp-2 mt-1">${item.desc}</p>
                        <div class="flex items-center justify-between mt-2">
                            <span class="${item.inStock ? 'merchant-stock-in' : 'merchant-stock-out'}">
                                ${item.inStock ? '● Còn hàng' : '● Hết hàng'}
                            </span>
                            <button type="button"
                                ${item.inStock ? `onclick="MerchantProfile.orderItem('${m.name.replace(/'/g, '')}','${item.name.replace(/'/g, '')}',${item.priceMop})"` : 'disabled'}
                                class="px-2.5 py-1 rounded-lg text-[10px] font-bold ${item.inStock ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}">
                                ${item.inStock ? 'Đặt / Liên hệ' : 'Tạm hết'}
                            </button>
                        </div>
                    </div>
                </div>
            `).join('');

        const postsHtml = (m.posts || []).map(p => `
            <div class="p-3.5 rounded-xl bg-[#242526] border border-[#3a3b3c] space-y-1.5">
                <div class="flex items-center justify-between">
                    <div class="text-xs font-bold text-white">${p.title}</div>
                    <span class="text-[10px] text-slate-400">${p.time}</span>
                </div>
                <p class="text-[11.5px] text-slate-300 leading-relaxed">${p.body}</p>
                <div class="flex items-center gap-4 pt-1 text-[10px] text-slate-400 font-semibold">
                    <span>❤️ ${p.likes}</span>
                    <span>💬 ${p.comments} bình luận</span>
                </div>
            </div>
        `).join('') || `<div class="text-center py-8 text-xs text-slate-400">Chưa có bài viết nào.</div>`;

        sheet.innerHTML = `
            <div class="merchant-cover" style="background-image:url('${m.cover}')">
                <div class="merchant-cover-gradient"></div>
                <button type="button" onclick="MerchantProfile.close()" class="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center font-bold text-sm cursor-pointer">✕</button>
            </div>
            <div class="merchant-avatar-wrap">
                <img src="${m.avatar}" alt="${m.name}" class="merchant-avatar" />
                <span class="merchant-status-pill ${m.isOpen ? 'merchant-status-open' : 'merchant-status-closed'}">
                    ${m.isOpen ? '● Đang mở cửa' : '● Đã đóng cửa'}
                </span>
            </div>
            <div class="px-4 pt-3 pb-6 space-y-3">
                <div>
                    <div class="flex items-center gap-1.5">
                        <h2 class="text-base font-black text-white">${m.name}</h2>
                        ${m.verified ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold">✓ Xác minh</span>' : ''}
                    </div>
                    <div class="text-[11px] text-slate-400 mt-1">📍 ${m.area} · ⭐ ${m.rating} (${m.reviews} đánh giá)</div>
                    <div class="text-[11px] text-amber-400 font-semibold mt-0.5">🕒 Giờ làm việc: ${m.hours}</div>
                    <p class="text-[11.5px] text-slate-300 mt-2 leading-relaxed">${m.bio}</p>
                </div>

                <!-- 4 Nút liên hệ -->
                <div class="grid grid-cols-4 gap-1.5">
                    <a href="${m.contacts.facebook}" target="_blank" class="py-1.5 rounded-lg bg-[#1877f2]/20 text-[#60a5fa] text-center text-[10px] font-bold border border-[#1877f2]/40">Facebook</a>
                    <button type="button" onclick="navigator.clipboard?.writeText('${m.contacts.wechat}'); AppCore?.showToast?.('Đã copy WeChat: ${m.contacts.wechat}')" class="py-1.5 rounded-lg bg-[#07c160]/20 text-[#4ade80] text-center text-[10px] font-bold border border-[#07c160]/40 cursor-pointer">WeChat</button>
                    <a href="https://zalo.me/${m.contacts.zalo.replace(/[^0-9]/g,'')}" target="_blank" class="py-1.5 rounded-lg bg-sky-500/20 text-sky-300 text-center text-[10px] font-bold border border-sky-500/40">Zalo</a>
                    <a href="https://wa.me/${m.contacts.whatsapp}" target="_blank" class="py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-center text-[10px] font-bold border border-emerald-500/40">WhatsApp</a>
                </div>

                <!-- Tab Trang cá nhân Thương gia: Menu / Bài viết -->
                <div class="grid grid-cols-2 gap-1 bg-[#242526] p-1 rounded-xl border border-[#3a3b3c]">
                    <button type="button" onclick="MerchantProfile.setTab('menu')" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${this.activeTab === 'menu' ? 'bg-emerald-600 text-white' : 'text-slate-400'}">
                        🍽 Menu / Dịch vụ (${m.menu.length})
                    </button>
                    <button type="button" onclick="MerchantProfile.setTab('posts')" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${this.activeTab === 'posts' ? 'bg-emerald-600 text-white' : 'text-slate-400'}">
                        📝 Bài viết (${(m.posts || []).length})
                    </button>
                </div>

                ${this.activeTab === 'menu' ? `
                    <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                        ${filters.map(f => `
                            <button type="button" onclick="MerchantProfile.setFilter('${f}')" class="merchant-filter-pill ${this.activeFilter === f ? 'active' : ''}">${f}</button>
                        `).join('')}
                    </div>
                    <div class="space-y-2.5">${menuHtml}</div>
                ` : `
                    <div class="space-y-2.5">${postsHtml}</div>
                `}
            </div>
        `;
    }
};
