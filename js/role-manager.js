/* =========================================================================
   [MODULE JS-6] HỆ THỐNG CHUYỂN PHÂN QUYỀN (USER / TIỂU THƯƠNG / ADMIN)
   ========================================================================= */
const RoleModule = {
    currentRole: 'user', // 'user' | 'merchant' | 'admin'
    bumpCooldownSec: 0,
    bumpInterval: null,

    switchRole(role) {
        this.currentRole = role;

        // Cập nhật 3 nút chọn phân quyền trong phần Cài đặt
        ['user', 'merchant', 'admin'].forEach(r => {
            const btn = document.getElementById('role-btn-' + r);
            if (!btn) return;
            if (r === role) {
                btn.className = 'py-2.5 px-2 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold flex flex-col items-center gap-1 shadow cursor-pointer';
            } else {
                btn.className = 'py-2.5 px-2 rounded-xl bg-white text-slate-700 border border-slate-200 text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer';
            }
        });

        // Ẩn/Hiện khối giao diện riêng của từng vai trò
        document.getElementById('role-view-user')?.classList.toggle('hidden', role !== 'user');
        document.getElementById('role-view-merchant')?.classList.toggle('hidden', role !== 'merchant');
        document.getElementById('role-view-admin')?.classList.toggle('hidden', role !== 'admin');

        // Cập nhật Header & Hero Card theo đúng vai trò
        const headerBadge = document.getElementById('header-role-badge');
        const roleLabel = document.getElementById('account-role-label');
        const tierSub = document.getElementById('account-tier-sub');
        const rolePill = document.getElementById('profile-role-pill');
        const avatarBox = document.getElementById('profile-avatar-box');

        if (role === 'admin') {
            if (headerBadge) { headerBadge.textContent = 'ADMIN'; headerBadge.className = 'px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold uppercase'; }
            if (roleLabel) roleLabel.textContent = 'Admin Điều Hành Hệ Thống';
            if (tierSub) tierSub.textContent = 'Toàn quyền kiểm duyệt sạp, chống spam & điều phối';
            if (rolePill) { rolePill.textContent = 'ADMIN TỔNG'; rolePill.className = 'px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold shrink-0'; }
            if (avatarBox) { avatarBox.textContent = 'AD'; avatarBox.className = 'w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-slate-900 text-amber-300 font-black text-base flex items-center justify-center shrink-0 shadow'; }
            AdminModule.renderModerationList();
            AppCore.showToast('👑 Đã chuyển sang giao diện Admin Tổng');
        } else if (role === 'merchant') {
            if (headerBadge) { headerBadge.textContent = 'TIỂU THƯƠNG'; headerBadge.className = 'px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-extrabold uppercase'; }
            if (roleLabel) roleLabel.textContent = 'Sạp Gà Vịt & Ốc Tươi Taipa';
            if (tierSub) tierSub.textContent = 'Quản lý gian hàng • Bump 24h • Thêm món mới';
            if (rolePill) { rolePill.textContent = 'TIỂU THƯƠNG'; rolePill.className = 'px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold shrink-0'; }
            if (avatarBox) { avatarBox.textContent = 'ST'; avatarBox.className = 'w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow'; }
            MerchantModule.renderMerchantMenuToggles();
            AppCore.showToast('🏪 Đã chuyển sang giao diện Tiểu Thương');
        } else {
            if (headerBadge) { headerBadge.textContent = 'KHÁCH'; headerBadge.className = 'px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-extrabold uppercase'; }
            if (roleLabel) roleLabel.textContent = 'Thành Viên Cộng Đồng';
            if (tierSub) tierSub.textContent = 'Chế độ Người dùng thường • Khách quen';
            if (rolePill) { rolePill.textContent = 'USER'; rolePill.className = 'px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold shrink-0'; }
            if (avatarBox) { avatarBox.textContent = 'TV'; avatarBox.className = 'w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow'; }
            AppCore.showToast('👤 Đã chuyển sang giao diện Người dùng thường');
        }

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
};

/* =========================================================================
   [MODULE JS-6B] CHỨC NĂNG CHUYÊN BIỆT CỦA TIỂU THƯƠNG
   ========================================================================= */
const MerchantModule = {
    triggerBumpStall() {
        if (RoleModule.bumpCooldownSec > 0) {
            return AppCore.showToast('⏳ Sạp đang trong thời gian chờ 24h để chống spam!');
        }

        // Đẩy sạp số 101 lên đầu bảng tin
        const idx = DataStore.listings.findIndex(x => x.id === 101);
        if (idx > -1) {
            const [stallItem] = DataStore.listings.splice(idx, 1);
            stallItem.bumpedText = 'Vừa làm mới (Bump) 1 phút trước';
            DataStore.listings.unshift(stallItem);
            HomeModule.applyFiltersAndRender();
        }

        // Bật đếm ngược 24h (86400 giây)
        RoleModule.bumpCooldownSec = 86399;
        const btn = document.getElementById('merchant-bump-btn');
        const timerEl = document.getElementById('merchant-bump-timer');
        if (btn) btn.className = 'w-full py-3 px-3.5 rounded-xl bg-slate-400 text-white text-xs font-black flex items-center justify-between cursor-not-allowed';

        if (RoleModule.bumpInterval) clearInterval(RoleModule.bumpInterval);
        RoleModule.bumpInterval = setInterval(() => {
            if (RoleModule.bumpCooldownSec > 0) {
                RoleModule.bumpCooldownSec--;
                const h = String(Math.floor(RoleModule.bumpCooldownSec / 3600)).padStart(2, '0');
                const m = String(Math.floor((RoleModule.bumpCooldownSec % 3600) / 60)).padStart(2, '0');
                const s = String(RoleModule.bumpCooldownSec % 60).padStart(2, '0');
                if (timerEl) timerEl.textContent = `Chờ ${h}:${m}:${s}`;
            } else {
                clearInterval(RoleModule.bumpInterval);
                if (btn) btn.className = 'w-full py-3 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black flex items-center justify-between shadow cursor-pointer';
                if (timerEl) timerEl.textContent = 'Sẵn sàng';
            }
        }, 1000);

        AppCore.showToast('🚀 Đã đẩy sạp lên đầu trang chủ! Khóa chống spam 24h.');
    },

    handleAddFreshDish(e) {
        e.preventDefault();
        const name = document.getElementById('new-dish-name').value.trim();
        const price = parseFloat(document.getElementById('new-dish-price').value) || 45;
        if (!name) return;

        // 1. Thêm vào dải "Món mới ra lò" đầu trang chủ
        DataStore.freshDishes.unshift({
            id: 'fd-' + Date.now(),
            name,
            stall: 'Sạp Gà Vịt & Ốc Taipa',
            price,
            timeAgo: 'Vừa lên 1 phút trước',
            img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80'
        });

        // 2. Thêm vào thực đơn quản lý của tiểu thương
        DataStore.merchantMenu.unshift({
            id: 'mm-' + Date.now(),
            name: `${name} (Mới thêm hôm nay)`,
            price: `${price} MOP`,
            inStock: true
        });

        e.target.reset();
        HomeModule.renderFreshDishesCarousel();
        this.renderMerchantMenuToggles();
        AppCore.closeModal('merchant-new-dish-modal');
        AppCore.showToast(`✨ Đã gắn nhãn "Mới lên" cho món ${name}!`);
    },

    handleCreateFlashSale(e) {
        e.preventDefault();
        const name = document.getElementById('fs-dish-name').value.trim();
        const oldPrice = parseFloat(document.getElementById('fs-old-price').value) || 95;
        const newPrice = parseFloat(document.getElementById('fs-new-price').value) || 68;
        const totalSlots = parseInt(document.getElementById('fs-slots').value, 10) || 5;

        DataStore.flashSales.unshift({
            id: 'fs-' + Date.now(),
            name,
            stall: 'Sạp Gà Vịt & Ốc Taipa',
            oldPrice,
            newPrice,
            totalSlots,
            claimedSlots: 0,
            img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=400&q=80'
        });

        e.target.reset();
        HomeModule.renderFlashSaleCards();
        AppCore.closeModal('merchant-flash-modal');
        AppCore.showToast('⚡ Đã kích hoạt Flash Sale giờ vàng!');
    },

    renderMerchantMenuToggles() {
        const box = document.getElementById('merchant-menu-toggles');
        if (!box) return;
        box.innerHTML = DataStore.merchantMenu.map(item => `
            <div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="text-xs font-bold ${item.inStock ? 'text-slate-900' : 'text-slate-400 line-through'} truncate">${item.name}</div>
                    <div class="text-[10.5px] font-extrabold text-amber-600">${item.price}</div>
                </div>
                <button type="button" onclick="MerchantModule.toggleDishStock('${item.id}')" class="px-2.5 py-1 rounded-lg ${item.inStock ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'} text-[10px] font-extrabold shrink-0 cursor-pointer">
                    ${item.inStock ? 'Còn hàng ✓' : 'Hết hàng'}
                </button>
            </div>
        `).join('');
    },

    toggleDishStock(dishId) {
        const d = DataStore.merchantMenu.find(x => x.id === dishId);
        if (d) {
            d.inStock = !d.inStock;
            this.renderMerchantMenuToggles();
            AppCore.showToast(d.inStock ? '✅ Đã bật Còn hàng' : '⏸️ Đã gạt Tạm hết hàng');
        }
    },

    handleSaveMerchantStore(e) {
        e.preventDefault();
        const st = document.getElementById('store-open-status').value;
        const hrs = document.getElementById('store-hours-input').value.trim();
        const pill = document.getElementById('merchant-status-pill');
        const sum = document.getElementById('merchant-live-summary');
        if (pill) {
            pill.textContent = st === 'open' ? 'Đang mở' : 'Tạm nghỉ';
            pill.className = st === 'open'
                ? 'px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold'
                : 'px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold';
        }
        if (sum) sum.textContent = `${st === 'open' ? 'Đang mở cửa' : 'Tạm nghỉ'} • ${hrs}`;
        AppCore.closeModal('merchant-manage-modal');
        AppCore.showToast('✅ Đã cập nhật thông tin sạp!');
    },

    openBilingualPosterModal() {
        AppCore.openModal('bilingual-poster-modal');
    },

    copyPosterText() {
        const text = 'CHỢ TỐT MACAO • 澳門好集市
Sạp Gà Vịt & Ốc Tươi Taipa
WeChat: choviet_taipa • +853 6288 1920';
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        AppCore.showToast('📋 Đã sao chép nội dung Poster!');
    },

    handleSendLoyaltyPromo(e) {
        e.preventDefault();
        const grp = document.getElementById('promo-group-select').value;
        AppCore.closeModal('loyalty-promo-modal');
        AppCore.showToast(`📨 Đã gửi thông báo ưu đãi tới ${grp}!`);
    }
};

/* =========================================================================
   [MODULE JS-6C] CHỨC NĂNG QUẢN TRỊ CỦA ADMIN TỔNG
   ========================================================================= */
const AdminModule = {
    renderModerationList() {
        const box = document.getElementById('admin-moderation-list');
        const pendingStat = document.getElementById('admin-stat-pending');
        const postsStat = document.getElementById('admin-stat-posts');
        if (pendingStat) pendingStat.textContent = DataStore.pendingApprovals.length;
        if (postsStat) postsStat.textContent = DataStore.listings.length;
        if (!box) return;

        if (DataStore.pendingApprovals.length === 0) {
            box.innerHTML = `<div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold text-center">✅ Tất cả gian hàng đăng ký mới đã được duyệt sạch!</div>`;
            return;
        }

        box.innerHTML = DataStore.pendingApprovals.map(ap => `
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="text-xs font-extrabold text-slate-900 truncate">${ap.shop}</div>
                    <div class="text-[10.5px] text-slate-500">📍 ${ap.area} • 📞 ${ap.contact}</div>
                </div>
                <button type="button" onclick="AdminModule.approveSingle('${ap.id}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[10.5px] font-extrabold shrink-0 cursor-pointer">
                    Duyệt sạp
                </button>
            </div>
        `).join('');
    },

    approveSingle(id) {
        DataStore.pendingApprovals = DataStore.pendingApprovals.filter(x => x.id !== id);
        this.renderModerationList();
        AppCore.showToast('✅ Admin đã duyệt gian hàng mới!');
    },

    approveAllPending() {
        DataStore.pendingApprovals = [];
        this.renderModerationList();
        AppCore.showToast('✅ Đã duyệt toàn bộ sạp chờ!');
    },

    resetAllBumpLocks() {
        RoleModule.bumpCooldownSec = 0;
        if (RoleModule.bumpInterval) clearInterval(RoleModule.bumpInterval);
        const btn = document.getElementById('merchant-bump-btn');
        const timerEl = document.getElementById('merchant-bump-timer');
        if (btn) btn.className = 'w-full py-3 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black flex items-center justify-between shadow cursor-pointer';
        if (timerEl) timerEl.textContent = 'Sẵn sàng';
        AppCore.showToast('🔓 Admin đã mở khóa giới hạn Bump 24h!');
    }
};
