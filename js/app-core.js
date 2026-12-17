/* =========================================================================
   [MODULE JS-7] ĐIỀU HƯỚNG TAB, TỈ GIÁ, ĐƠN HÀNG & KHỞI TẠO ỨNG DỤNG
   ========================================================================= */
const AppCore = {
    ratesToVnd: { MOP: 3160, HKD: 3255, CNY: 3510, VND: 1 },
    toastTimer: null,
    remainingFlashSec: 1 * 3600 + 45 * 60 + 20,

    normalizeRates() {
        const defaults = { MOP: 3160, HKD: 3255, CNY: 3510, VND: 1 };
        if (!this.ratesToVnd || typeof this.ratesToVnd !== 'object') {
            this.ratesToVnd = { ...defaults };
            return this.ratesToVnd;
        }
        ['MOP', 'HKD', 'CNY', 'VND'].forEach(code => {
            const val = Number(this.ratesToVnd[code]);
            if (!Number.isFinite(val) || val <= 0) {
                this.ratesToVnd[code] = defaults[code];
            }
        });
        return this.ratesToVnd;
    },

    refreshRateWidgets() {
        const r = this.normalizeRates();
        const mopEl = document.getElementById('rate-mop-val');
        const hkdEl = document.getElementById('rate-hkd-val');
        const cnyEl = document.getElementById('rate-cny-val');
        if (mopEl) mopEl.textContent = `${this.fmtVnd(r.MOP)} đ`;
        if (hkdEl) hkdEl.textContent = `${this.fmtVnd(r.HKD)} đ`;
        if (cnyEl) cnyEl.textContent = `${this.fmtVnd(r.CNY)} đ`;
    },

    fmtVnd(n) {
        const num = Number(n);
        return Math.round(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN');
    },

    fmtForeign(n) {
        const num = Number(n);
        const safe = Number.isFinite(num) ? num : 0;
        return safe.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    switchTab(tabName) {
        document.querySelectorAll('.tab-content').forEach(sec => {
            sec.classList.add('hidden');
            sec.classList.remove('block');
        });
        const activeSec = document.getElementById('tab-' + tabName);
        if (activeSec) {
            activeSec.classList.remove('hidden');
            activeSec.classList.add('block');
        }

        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('text-emerald-600');
            btn.classList.add('text-slate-400');
        });
        const activeNav = document.getElementById('nav-' + tabName);
        if (activeNav) {
            activeNav.classList.remove('text-slate-400');
            activeNav.classList.add('text-emerald-600');
        }

        if (tabName === 'map') MapModule.initLeafletMap();
        if (tabName === 'market') {
            MarketModule.renderStallCards();
            MarketModule.renderMarketCatalog();
            MarketModule.renderMarketCart();
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    window.setTetMusicState(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('open');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('open');
    },

    showToast(msg) {
        const box = document.getElementById('toast-box');
        if (!box) return;
        box.textContent = msg;
        box.classList.add('show');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => box.classList.remove('show'), 2400);
    },

    renderOrdersList() {
        const box = document.getElementById('orders-list-container');
        const countLabel = document.getElementById('profile-orders-count');
        if (countLabel) countLabel.textContent = `${DataStore.orders.length} đơn ›`;
        if (!box) return;

        const steps = ['Đã gửi sạp', 'Đang chuẩn bị', 'Đang giao', 'Hoàn tất'];
        box.innerHTML = DataStore.orders.map(ord => {
            const stText = steps[ord.step] || steps[0];
            return `
                <div class="soft-card p-3 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="font-mono text-xs font-extrabold text-slate-900">#${ord.code}</span>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">${stText}</span>
                    </div>
                    <div class="text-xs text-slate-700 font-semibold">${ord.item} • <span class="text-amber-600 font-extrabold">${ord.total}</span></div>
                    <div class="flex items-center justify-between pt-1">
                        <div class="flex gap-1">
                            ${[0, 1, 2, 3].map(s => `<span class="h-1.5 w-6 rounded-full ${s <= ord.step ? 'bg-emerald-500' : 'bg-slate-200'}"></span>`).join('')}
                        </div>
                        <div class="flex gap-1">
                            <button type="button" onclick="AppCore.advanceOrderStep('${ord.code}')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-700 cursor-pointer">
                                ${ord.step === 0 ? '✓ Chờ xác nhận' : (ord.step === 1 ? '🛵 Giao hàng' : (ord.step === 2 ? '✅ Hoàn tất' : 'Đã xong'))}
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    advanceOrderStep(code) {
        const found = DataStore.orders.find(o => o.code === code);
        if (found) {
            found.step = (found.step + 1) % 4;
            this.renderOrdersList();
            this.showToast(`Đã cập nhật đơn #${code}`);
        }
    },

    openCurrencyConverterModal(fromCurr = 'MOP') {
        this.normalizeRates();
        const fEl = document.getElementById('conv-from');
        const tEl = document.getElementById('conv-to');
        if (fEl) fEl.value = this.ratesToVnd[fromCurr] ? fromCurr : 'MOP';
        if (tEl) tEl.value = (fEl && fEl.value === 'VND') ? 'MOP' : 'VND';
        this.calculateCurrency();
        this.openModal('currency-converter-modal');
    },

    swapCurrency() {
        const f = document.getElementById('conv-from');
        const to = document.getElementById('conv-to');
        if (!f || !to) return;
        const tmp = f.value;
        f.value = to.value;
        to.value = tmp;
        this.calculateCurrency();
    },

    calculateCurrency() {
        const r = this.normalizeRates();
        const rawAmt = parseFloat(document.getElementById('conv-amount')?.value);
        const amt = Number.isFinite(rawAmt) && rawAmt >= 0 ? rawAmt : 0;
        const from = r[document.getElementById('conv-from')?.value] ? document.getElementById('conv-from').value : 'MOP';
        const to = r[document.getElementById('conv-to')?.value] ? document.getElementById('conv-to').value : 'VND';

        const val = (amt * r[from]) / r[to];
        const unit = r[from] / r[to];

        const resEl = document.getElementById('conv-result');
        const noteEl = document.getElementById('conv-rate-note');
        if (resEl) {
            resEl.textContent = to === 'VND' ? `${this.fmtVnd(val)} đ` : `${this.fmtForeign(val)} ${to}`;
        }
        if (noteEl) {
            noteEl.textContent = `1 ${from} ≈ ${to === 'VND' ? this.fmtVnd(unit) + ' VND' : this.fmtForeign(unit) + ' ' + to}`;
        }
    },

    copyReferralInfo() {
        const ta = document.createElement('textarea');
        ta.value = 'MACAO2026';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        this.showToast('✅ Đã sao chép mã mời MACAO2026!');
    },

    startFlashCountdown() {
        const el = document.getElementById('flash-countdown');
        setInterval(() => {
            this.remainingFlashSec = this.remainingFlashSec > 0 ? this.remainingFlashSec - 1 : 7200;
            const h = String(Math.floor(this.remainingFlashSec / 3600)).padStart(2, '0');
            const m = String(Math.floor((this.remainingFlashSec % 3600) / 60)).padStart(2, '0');
            const s = String(this.remainingFlashSec % 60).padStart(2, '0');
            if (el) el.textContent = `${h}:${m}:${s}`;
        }, 1000);
    }
};

// Nhạc Tết: Một Năm Mới Bình An - Sơn Tùng M-TP (YouTube Mini-Player)
window.__tetMusicPlaying = false;

window.setTetMusicState = function (play) {
    const btn = document.getElementById('btn-tet-music');
    const playerBox = document.getElementById('tet-music-player');
    const embedBox = document.getElementById('tet-music-embed');

    if (play && !window.__tetMusicPlaying) {
        window.__tetMusicPlaying = true;
        if (btn) {
            btn.classList.add('ring-2', 'ring-yellow-200');
            btn.innerHTML = '<span>🔇</span><span>Tắt nhạc</span>';
        }
        if (playerBox && embedBox) {
            playerBox.classList.remove('hidden');
            embedBox.innerHTML = `
                <iframe
                    width="100%"
                    height="152"
                    src="https://www.youtube.com/embed?listType=search&list=Mot+Nam+Moi+Binh+An+Son+Tung+M-TP+Official&autoplay=1"
                    title="Một Năm Mới Bình An - Sơn Tùng M-TP"
                    frameborder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowfullscreen
                    style="border:0;">
                </iframe>`;
        }
        if (typeof AppCore !== 'undefined' && AppCore.showToast) {
            AppCore.showToast('🎶 Đang mở: Một Năm Mới Bình An - Sơn Tùng M-TP');
        }
    } else if (!play && window.__tetMusicPlaying) {
        window.__tetMusicPlaying = false;
        if (btn) {
            btn.classList.remove('ring-2', 'ring-yellow-200');
            btn.innerHTML = '<span>🎶</span><span>Một Năm Mới Bình An</span>';
        }
        if (playerBox && embedBox) {
            playerBox.classList.add('hidden');
            embedBox.innerHTML = '';
        }
        if (typeof AppCore !== 'undefined' && AppCore.showToast) {
            AppCore.showToast('Đã tắt nhạc Tết.');
        }
    }
};

window.toggleTetMusic = function () {
    window.setTetMusicState(!window.__tetMusicPlaying);
};

window.addEventListener('DOMContentLoaded', () => {
    HomeModule.populatePostCategoryOptions();
    HomeModule.renderFreshDishesCarousel();
    HomeModule.renderFlashSaleCards();
    HomeModule.renderCategoryGrids();
    HomeModule.applyFiltersAndRender();
    MarketModule.renderStallCards();
    MarketModule.renderMarketCatalog();
    MarketModule.renderMarketCart();
    BulletinModule.renderBulletinAndReviews();
    AppCore.refreshRateWidgets();
    AppCore.renderOrdersList();
    AppCore.startFlashCountdown();
    if (typeof lucide !== 'undefined') lucide.createIcons();
});
