/* =========================================================================
   [MODULE JS-FREE] THẢ TIM, BÌNH LUẬN & CHẾ ĐỘ MIỄN PHÍ 100%
   ========================================================================= */
const SocialInteractions = {
    STORAGE_KEY: 'cho_tot_macao_social_v1',

    load() {
        try {
            return JSON.parse(localStorage.getItem(this.STORAGE_KEY)) || { likes: {}, comments: {} };
        } catch {
            return { likes: {}, comments: {} };
        }
    },

    save(data) {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        } catch (e) {}
    },

    toggleLike(targetId) {
        const data = this.load();
        if (!data.likes[targetId]) data.likes[targetId] = { count: 0, liked: false };
        data.likes[targetId].liked = !data.likes[targetId].liked;
        data.likes[targetId].count += data.likes[targetId].liked ? 1 : -1;
        if (data.likes[targetId].count < 0) data.likes[targetId].count = 0;
        this.save(data);
        this.refreshWidget(targetId);
        if (typeof HomeModule !== 'undefined' && HomeModule.renderFeaturedListings) HomeModule.renderFeaturedListings();
    },

    addComment(targetId, inputEl) {
        const text = (inputEl?.value || '').trim();
        if (!text) return;
        const data = this.load();
        if (!data.comments[targetId]) data.comments[targetId] = [];
        data.comments[targetId].push({
            author: (typeof RoleModule !== 'undefined' && RoleModule.currentRole === 'merchant') ? 'Chủ sạp' : 'Thành viên miễn phí',
            text,
            time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        });
        this.save(data);
        inputEl.value = '';
        this.refreshWidget(targetId);
        if (typeof HomeModule !== 'undefined' && HomeModule.renderFeaturedListings) HomeModule.renderFeaturedListings();
    },

    buildWidgetHTML(targetId) {
        const data = this.load();
        const likeInfo = data.likes[targetId] || { count: 0, liked: false };
        const comments = data.comments[targetId] || [];
        return `
            <div class="social-widget mt-2 pt-2 border-t border-slate-100" data-social-id="${targetId}" onclick="event.stopPropagation()">
                <div class="flex items-center gap-2">
                    <button type="button" onclick="SocialInteractions.toggleLike('${targetId}')"
                        class="px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${likeInfo.liked ? 'bg-rose-50 border-rose-300 text-rose-600' : 'bg-slate-50 border-slate-200 text-slate-600'}">
                        ${likeInfo.liked ? '❤️' : '🤍'} <span>${likeInfo.count}</span>
                    </button>
                    <button type="button" onclick="this.closest('.social-widget').querySelector('.social-comments-box').classList.toggle('hidden')"
                        class="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-50 border border-slate-200 text-slate-600 cursor-pointer">
                        💬 Bình luận (${comments.length})
                    </button>
                </div>
                <div class="social-comments-box hidden mt-2 space-y-1.5">
                    <div class="max-h-24 overflow-y-auto space-y-1">
                        ${comments.map(c => `
                            <div class="text-[10px] bg-slate-50 px-2 py-1 rounded-lg text-slate-700">
                                <span class="font-bold text-emerald-700">${c.author}</span> (${c.time}): ${c.text}
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex gap-1">
                        <input type="text" placeholder="Viết bình luận..."
                            onkeydown="if(event.key==='Enter'){event.preventDefault(); SocialInteractions.addComment('${targetId}', this)}"
                            class="flex-1 text-[10px] px-2 py-1 rounded-lg border border-slate-200 text-slate-800">
                        <button type="button"
                            onclick="SocialInteractions.addComment('${targetId}', this.previousElementSibling)"
                            class="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Gửi</button>
                    </div>
                </div>
            </div>
        `;
    },

    refreshWidget(targetId) {
        document.querySelectorAll(`[data-social-id="${targetId}"]`).forEach(el => {
            const wasOpen = !el.querySelector('.social-comments-box')?.classList.contains('hidden');
            el.outerHTML = this.buildWidgetHTML(targetId);
            if (wasOpen) {
                const updated = document.querySelector(`[data-social-id="${targetId}"] .social-comments-box`);
                if (updated) updated.classList.remove('hidden');
            }
        });
    },

    removePaidPrompts() {
        document.querySelectorAll('button, a, span').forEach(el => {
            if (el.children.length > 1) return;
            const t = (el.textContent || '').toLowerCase();
            if (t.includes('nạp tiền') || t.includes('nâng cấp vip') || t.includes('nâng thành viên') || t.includes('vip')) {
                el.textContent = 'Miễn phí';
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    SocialInteractions.removePaidPrompts();
    new MutationObserver(() => SocialInteractions.removePaidPrompts())
        .observe(document.body, { childList: true, subtree: true });
});
/* === DBService Auto-Sync Hook (v9) === */
(function () {
  if (typeof window === 'undefined') return;
  window.addEventListener('db:hydrated', function (e) {
    if (window.DB_CACHE && typeof window.onDBHydrated === 'function') {
      try { window.onDBHydrated(window.DB_CACHE); } catch (err) { console.warn(err); }
    }
  });
})();
