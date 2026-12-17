/* =========================================================================
   [MODULE JS-AUTH] ĐĂNG KÝ 3 DÒNG, ĐĂNG NHẬP, ONLINE PRESENCE, ĐỔI TÊN & TƯƠNG TÁC
   Hỗ trợ đồng bộ Supabase (nếu đã điền key) + fallback localStorage mượt mà
   ========================================================================= */
const AuthSystem = {
    STORAGE_KEY_ACCOUNTS: 'ctm_v7_accounts',
    STORAGE_KEY_SESSION: 'ctm_v7_session',
    STORAGE_KEY_NOTIFS: 'ctm_v7_admin_notifs',
    currentUser: null,

    defaultAccounts() {
        return [
            { id: 'acc-m1', username: 'thuonggia1', password: '123456', displayName: 'Cô Tư Rau Củ', shopName: 'Gian 1: Sạp Rau Củ & Trứng Taipa', role: 'merchant', merchantStatus: 'approved', isOnline: true },
            { id: 'acc-m2', username: 'thuonggia2', password: '123456', displayName: 'Anh Minh Thịt Tươi', shopName: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', role: 'merchant', merchantStatus: 'approved', isOnline: true },
            { id: 'acc-m3', username: 'thuonggia3', password: '123456', displayName: 'Chị Lan Hải Sản', shopName: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', role: 'merchant', merchantStatus: 'approved', isOnline: true },
            { id: 'acc-a1', username: 'admin1', password: 'admin123', displayName: 'Admin Tổng (Quản lý 1)', shopName: '', role: 'admin', merchantStatus: 'approved', isOnline: true },
            { id: 'acc-a2', username: 'admin2', password: 'admin123', displayName: 'Admin Phó (Quản lý 2)', shopName: '', role: 'admin', merchantStatus: 'approved', isOnline: false }
        ];
    },

    getAccounts() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY_ACCOUNTS);
            if (!raw) {
                const defs = this.defaultAccounts();
                localStorage.setItem(this.STORAGE_KEY_ACCOUNTS, JSON.stringify(defs));
                return defs;
            }
            return JSON.parse(raw);
        } catch {
            return this.defaultAccounts();
        }
    },

    saveAccounts(list) {
        try { localStorage.setItem(this.STORAGE_KEY_ACCOUNTS, JSON.stringify(list)); } catch {}
    },

    getAdminNotifs() {
        try { return JSON.parse(localStorage.getItem(this.STORAGE_KEY_NOTIFS)) || []; } catch { return []; }
    },

    pushAdminNotif(title, body, type = 'info') {
        const list = this.getAdminNotifs();
        list.unshift({
            id: 'nt-' + Date.now(),
            title,
            body,
            type,
            time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        });
        localStorage.setItem(this.STORAGE_KEY_NOTIFS, JSON.stringify(list.slice(0, 30)));
        this.renderAdminNotifBadge();
        if (window.CTM_DB && window.CTM_DB.isConnected()) {
            window.CTM_DB.client.from('notifications').insert({
                target_role: 'admin',
                title,
                body,
                entity_type: type
            }).then(() => {}).catch(() => {});
        }
    },

    init() {
        // Restore session
        try {
            const sid = localStorage.getItem(this.STORAGE_KEY_SESSION);
            if (sid) {
                const accs = this.getAccounts();
                const found = accs.find(a => a.id === sid);
                if (found) {
                    found.isOnline = true;
                    this.saveAccounts(accs);
                    this.currentUser = found;
                }
            }
        } catch {}

        this.applyUserToUI();
        this.renderOnlineUsersBar();
        this.renderAdminNotifBadge();
    },

    openAuthModal(mode = 'login') {
        this.switchAuthTab(mode);
        AppCore.openModal('auth-modal');
    },

    switchAuthTab(mode) {
        const loginBox = document.getElementById('auth-login-form');
        const regBox = document.getElementById('auth-register-form');
        const tabLogin = document.getElementById('auth-tab-login');
        const tabReg = document.getElementById('auth-tab-register');
        if (!loginBox || !regBox) return;

        if (mode === 'login') {
            loginBox.classList.remove('hidden');
            regBox.classList.add('hidden');
            tabLogin.className = 'flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer';
            tabReg.className = 'flex-1 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer';
        } else {
            loginBox.classList.add('hidden');
            regBox.classList.remove('hidden');
            tabReg.className = 'flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer';
            tabLogin.className = 'flex-1 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer';
        }
    },

    async handleLogin(e) {
        e.preventDefault();
        const username = (document.getElementById('login-username')?.value || '').trim().toLowerCase();
        const password = (document.getElementById('login-password')?.value || '').trim();
        if (!username || !password) return;

        const accs = this.getAccounts();
        const user = accs.find(a => a.username.toLowerCase() === username && a.password === password);
        if (!user) {
            return AppCore.showToast('❌ Sai tài khoản hoặc mật khẩu!');
        }

        user.isOnline = true;
        this.saveAccounts(accs);
        this.currentUser = user;
        localStorage.setItem(this.STORAGE_KEY_SESSION, user.id);

        if (window.CTM_DB && window.CTM_DB.isConnected()) {
            window.CTM_DB.client.from('app_accounts')
                .update({ is_online: true, last_seen_at: new Date().toISOString() })
                .eq('username', user.username).then(() => {}).catch(() => {});
        }

        this.applyUserToUI();
        this.renderOnlineUsersBar();
        AppCore.closeModal('auth-modal');
        e.target.reset();
        AppCore.showToast(`👋 Xin chào ${user.displayName}! (${user.role.toUpperCase()})`);
    },

    async handleRegister(e) {
        e.preventDefault();
        const username = (document.getElementById('reg-username')?.value || '').trim().toLowerCase();
        const password = (document.getElementById('reg-password')?.value || '').trim();
        const confirm = (document.getElementById('reg-password-confirm')?.value || '').trim();
        const isMerchant = document.getElementById('reg-as-merchant')?.checked || false;

        if (!username || !password) return AppCore.showToast('Vui lòng điền đủ tài khoản và mật khẩu!');
        if (password !== confirm) return AppCore.showToast('❌ Mật khẩu nhập lại không khớp!');

        const accs = this.getAccounts();
        if (accs.some(a => a.username.toLowerCase() === username)) {
            return AppCore.showToast('⚠️ Tên tài khoản đã tồn tại!');
        }

        const newAcc = {
            id: 'acc-' + Date.now(),
            username,
            password,
            displayName: username,
            shopName: isMerchant ? `Gian hàng của ${username}` : '',
            role: isMerchant ? 'merchant' : 'user',
            merchantStatus: isMerchant ? 'pending' : 'none',
            isOnline: true
        };

        accs.push(newAcc);
        this.saveAccounts(accs);
        this.currentUser = newAcc;
        localStorage.setItem(this.STORAGE_KEY_SESSION, newAcc.id);

        if (window.CTM_DB && window.CTM_DB.isConnected()) {
            window.CTM_DB.client.from('app_accounts').insert({
                username: newAcc.username,
                password_hash: newAcc.password,
                display_name: newAcc.displayName,
                shop_name: newAcc.shopName,
                role: newAcc.role,
                merchant_status: newAcc.merchantStatus,
                is_online: true
            }).then(() => {}).catch(() => {});
        }

        if (isMerchant) {
            this.pushAdminNotif(
                '🏪 Đăng ký thương gia mới',
                `Tài khoản @${username} vừa đăng ký làm Thương gia (đang chờ Admin duyệt).`,
                'merchant_register'
            );
            DataStore.pendingApprovals.unshift({
                id: 'ap-' + newAcc.id,
                shop: `${newAcc.shopName} (@${username})`,
                area: 'Macao',
                contact: `@${username}`
            });
            AppCore.showToast('✅ Đã đăng ký Thương gia & gửi thông báo tới Admin!');
        } else {
            AppCore.showToast(`✅ Đăng ký thành công! Đã đăng nhập @${username}`);
        }

        this.applyUserToUI();
        this.renderOnlineUsersBar();
        AppCore.closeModal('auth-modal');
        e.target.reset();
    },

    quickFillLogin(u, p) {
        document.getElementById('login-username').value = u;
        document.getElementById('login-password').value = p;
    },

    logout() {
        if (this.currentUser) {
            const accs = this.getAccounts();
            const found = accs.find(a => a.id === this.currentUser.id);
            if (found) found.isOnline = false;
            this.saveAccounts(accs);
        }
        this.currentUser = null;
        localStorage.removeItem(this.STORAGE_KEY_SESSION);
        this.applyUserToUI();
        this.renderOnlineUsersBar();
        AppCore.showToast('👋 Đã đăng xuất');
    },

    applyUserToUI() {
        const user = this.currentUser;
        const authBtn = document.getElementById('header-auth-btn');
        const profileNameEl = document.getElementById('account-role-label');
        const renameCard = document.getElementById('profile-rename-card');
        const logoutBtn = document.getElementById('profile-logout-btn');

        if (!user) {
            if (authBtn) authBtn.innerHTML = '<span>🔐</span><span>Đăng nhập</span>';
            if (renameCard) renameCard.classList.add('hidden');
            if (logoutBtn) logoutBtn.classList.add('hidden');
            if (typeof RoleModule !== 'undefined') RoleModule.switchRole('user');
            return;
        }

        if (authBtn) {
            authBtn.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span class="truncate max-w-[70px]">${user.displayName}</span>`;
        }
        if (renameCard) renameCard.classList.remove('hidden');
        if (logoutBtn) logoutBtn.classList.remove('hidden');

        const renameInput = document.getElementById('rename-display-input');
        const shopInput = document.getElementById('rename-shop-input');
        const shopWrap = document.getElementById('rename-shop-wrap');
        if (renameInput) renameInput.value = user.displayName;
        if (shopInput) shopInput.value = user.shopName || '';
        if (shopWrap) shopWrap.classList.toggle('hidden', user.role !== 'merchant');

        if (typeof RoleModule !== 'undefined') {
            RoleModule.switchRole(user.role);
        }
        if (profileNameEl) {
            profileNameEl.textContent = user.role === 'merchant' && user.shopName
                ? `${user.displayName} • ${user.shopName}`
                : user.displayName;
        }
        const merchantShopTitle = document.getElementById('merchant-panel-shopname');
        if (merchantShopTitle && user.role === 'merchant' && user.shopName) {
            merchantShopTitle.textContent = user.shopName;
        }
    },

    handleRename(e) {
        e.preventDefault();
        if (!this.currentUser) return;
        const newName = (document.getElementById('rename-display-input')?.value || '').trim();
        const newShop = (document.getElementById('rename-shop-input')?.value || '').trim();
        if (!newName) return;

        const accs = this.getAccounts();
        const found = accs.find(a => a.id === this.currentUser.id);
        if (found) {
            found.displayName = newName;
            if (found.role === 'merchant' && newShop) found.shopName = newShop;
            this.saveAccounts(accs);
            this.currentUser = found;
        }

        if (window.CTM_DB && window.CTM_DB.isConnected()) {
            window.CTM_DB.client.from('app_accounts')
                .update({ display_name: newName, shop_name: newShop || null })
                .eq('username', this.currentUser.username).then(() => {}).catch(() => {});
        }

        this.applyUserToUI();
        this.renderOnlineUsersBar();
        AppCore.showToast('✅ Đã cập nhật tên hiển thị!');
    },

    renderOnlineUsersBar() {
        const box = document.getElementById('home-online-users-bar');
        const countEl = document.getElementById('home-online-count');
        if (!box) return;
        const online = this.getAccounts().filter(a => a.isOnline);
        if (countEl) countEl.textContent = `${online.length} đang online`;

        box.innerHTML = online.map(u => {
            const badge = u.role === 'admin'
                ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
                : (u.role === 'merchant' ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200');
            const icon = u.role === 'admin' ? '👑' : (u.role === 'merchant' ? '🏪' : '👤');
            return `
                <div class="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border ${badge} text-[10.5px] font-bold">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>${icon}</span>
                    <span>${u.displayName}</span>
                </div>
            `;
        }).join('');
    },

    renderAdminNotifBadge() {
        const list = this.getAdminNotifs();
        const box = document.getElementById('admin-live-notifs-box');
        if (!box) return;
        if (list.length === 0) {
            box.innerHTML = `<div class="text-[11px] text-slate-400 text-center py-2">Chưa có thông báo mới.</div>`;
            return;
        }
        box.innerHTML = list.slice(0, 6).map(n => `
            <div class="p-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px]">
                <div class="flex justify-between font-extrabold text-slate-800">
                    <span>${n.title}</span>
                    <span class="text-[9.5px] text-slate-400">${n.time}</span>
                </div>
                <div class="text-slate-600 mt-0.5">${n.body}</div>
            </div>
        `).join('');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => AuthSystem.init(), 80);
});
