/* =========================================================================
   [MODULE JS-5] BẢN TIN CỘNG ĐỒNG & ĐÁNH GIÁ SAO
   ========================================================================= */
const BulletinModule = {
    starFilterVal: 0,
    reviewTypeFilterVal: 'all',

    setStarFilter(stars, btnEl) {
        this.starFilterVal = stars;
        document.querySelectorAll('.star-filter-btn').forEach(b => {
            b.className = 'star-filter-btn px-2.5 py-1 rounded-full bg-white text-slate-700 border border-slate-200 text-[11px] font-semibold shrink-0 cursor-pointer';
        });
        if (btnEl) btnEl.className = 'star-filter-btn px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer';
        this.renderBulletinAndReviews();
    },

    setReviewTypeFilter(rtype, btnEl) {
        this.reviewTypeFilterVal = rtype;
        document.querySelectorAll('.rtype-btn').forEach(b => {
            b.className = 'rtype-btn px-2.5 py-1 rounded-lg bg-white text-slate-600 border border-slate-200 text-[10.5px] font-semibold shrink-0 cursor-pointer';
        });
        if (btnEl) btnEl.className = 'rtype-btn px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-300 text-[10.5px] font-bold shrink-0 cursor-pointer';
        this.renderBulletinAndReviews();
    },

    handleAddReview(e) {
        e.preventDefault();
        const target = document.getElementById('review-target-input').value.trim();
        const stars = parseInt(document.getElementById('review-stars-input').value, 10) || 5;
        const rtype = document.getElementById('review-type-input').value;
        const comment = document.getElementById('review-comment-input').value.trim();
        if (!target || !comment) return;

        DataStore.bulletinReviews.unshift({
            id: Date.now(),
            target,
            stars,
            rtype,
            author: RoleModule.currentRole === 'merchant' ? 'Chủ sạp' : 'Thành viên cộng đồng',
            comment
        });
        e.target.reset();
        this.renderBulletinAndReviews();
        AppCore.showToast('★ Đã gửi đánh giá!');
    },

    handleAddBulletinPost(e) {
        e.preventDefault();
        const title = document.getElementById('bulletin-title-input').value.trim();
        const body = document.getElementById('bulletin-body-input').value.trim();
        if (!title || !body) return;
        DataStore.bulletinReviews.unshift({
            id: Date.now(),
            target: title,
            stars: 5,
            rtype: 'fast',
            author: 'Bản tin cộng đồng',
            comment: body
        });
        e.target.reset();
        AppCore.closeModal('new-bulletin-modal');
        this.renderBulletinAndReviews();
        AppCore.showToast('✅ Đã đăng bản tin!');
    },

    renderBulletinAndReviews() {
        const box = document.getElementById('bulletin-feed');
        if (!box) return;
        const filtered = DataStore.bulletinReviews.filter(r => {
            const okStar = this.starFilterVal === 0 || r.stars >= this.starFilterVal;
            const okType = this.reviewTypeFilterVal === 'all' || r.rtype === this.reviewTypeFilterVal;
            return okStar && okType;
        });

        box.innerHTML = filtered.map(r => {
            const starStr = '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars);
            return `
                <div class="soft-card p-3 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-extrabold text-slate-900 truncate">${r.target}</span>
                        <span class="text-xs font-bold text-amber-500 shrink-0">${starStr}</span>
                    </div>
                    <p class="text-xs text-slate-700 leading-relaxed">${r.comment}</p>
                    <div class="text-[10.5px] text-slate-400 font-semibold">${r.author}</div>
                    ${typeof SocialInteractions !== 'undefined' ? SocialInteractions.buildWidgetHTML('rev-' + r.id) : ''}
                </div>
            `;
        }).join('');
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
