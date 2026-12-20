/* =========================================================================
   [MODULE JS-4] BẢN ĐỒ GPS THỜI GIAN THỰC (MAPTILER + LEAFLET)
   ========================================================================= */
const MapModule = {
    leafletMap: null,
    userGpsCoords: { lat: 22.1578, lng: 113.5565 },
    userMarker: null,
    placeMarkers: [],
    mapFilterType: 'Tất cả',

    calcDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
    },

    initLeafletMap() {
        if (typeof L === 'undefined') return;
        if (!this.leafletMap) {
            this.leafletMap = L.map('leaflet-map-box', { zoomControl: true }).setView([this.userGpsCoords.lat, this.userGpsCoords.lng], 12);

            const maptilerStreets = L.tileLayer(
                `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${DataStore.MAPTILER_API_KEY}`,
                { maxZoom: 20, tileSize: 256, attribution: '&copy; MapTiler &copy; OpenStreetMap' }
            );

            const cartoFallback = L.tileLayer(
                'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
                { maxZoom: 19, attribution: '&copy; OpenStreetMap &copy; CARTO' }
            );

            let fallbackAttached = false;
            maptilerStreets.on('tileerror', () => {
                if (!fallbackAttached && this.leafletMap) {
                    fallbackAttached = true;
                    this.leafletMap.removeLayer(maptilerStreets);
                    cartoFallback.addTo(this.leafletMap);
                }
            });

            maptilerStreets.addTo(this.leafletMap);
        }
        setTimeout(() => {
            if (this.leafletMap) {
                this.leafletMap.invalidateSize();
                this.leafletMap.setView([this.userGpsCoords.lat, this.userGpsCoords.lng], this.leafletMap.getZoom() || 13);
            }
        }, 250);
        this.updateMapMarkersAndUserPin();
        this.renderMapPlaces();
    },

    locateUserGps(showMsg = false) {
        const labelEl = document.getElementById('gps-status-label');
        if (labelEl) labelEl.textContent = '📡 Đang dò tín hiệu GPS...';
        if (!navigator.geolocation) {
            if (labelEl) labelEl.textContent = '📍 GPS mặc định: Trung tâm Taipa, Macao';
            if (showMsg) AppCore.showToast('Thiết bị không hỗ trợ GPS');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            pos => {
                this.userGpsCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                if (labelEl) labelEl.textContent = `📍 GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}) • Đã định vị`;
                if (this.leafletMap) {
                    this.leafletMap.invalidateSize();
                    this.leafletMap.setView([this.userGpsCoords.lat, this.userGpsCoords.lng], 14);
                }
                this.updateMapMarkersAndUserPin();
                this.renderMapPlaces();
                if (showMsg) AppCore.showToast('📍 Đã cập nhật tọa độ GPS của bạn!');
            },
            err => {
                let msg = 'Không thể lấy vị trí GPS — hiển thị tâm Taipa, Macao';
                if (err && typeof err.code === 'number') {
                    if (err.code === err.PERMISSION_DENIED) {
                        msg = 'Trình duyệt đã chặn quyền GPS — vui lòng cấp quyền vị trí';
                    } else if (err.code === err.POSITION_UNAVAILABLE) {
                        msg = 'Không xác định được tín hiệu GPS hiện tại';
                    } else if (err.code === err.TIMEOUT) {
                        msg = 'Hết thời gian chờ GPS (12s) — vui lòng thử lại';
                    }
                }
                if (labelEl) labelEl.textContent = '📍 GPS mặc định: Trung tâm Taipa, Macao';
                this.updateMapMarkersAndUserPin();
                this.renderMapPlaces();
                if (showMsg) AppCore.showToast(msg);
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
        );
    },

    updateMapMarkersAndUserPin() {
        if (!this.leafletMap || typeof L === 'undefined') return;
        if (this.userMarker && this.leafletMap.hasLayer(this.userMarker)) this.leafletMap.removeLayer(this.userMarker);

        this.userMarker = L.circleMarker([this.userGpsCoords.lat, this.userGpsCoords.lng], {
            radius: 9, color: '#ffffff', weight: 2.5, fillColor: '#10b981', fillOpacity: 1
        }).addTo(this.leafletMap).bindPopup('📍 Vị trí GPS của bạn');

        this.placeMarkers.forEach(m => { if (this.leafletMap.hasLayer(m)) this.leafletMap.removeLayer(m); });
        this.placeMarkers = [];

        const filtered = DataStore.mapPlaces.filter(p => this.mapFilterType === 'Tất cả' || p.type === this.mapFilterType);
        filtered.forEach(p => {
            const km = this.calcDistanceKm(this.userGpsCoords.lat, this.userGpsCoords.lng, p.lat, p.lng);
            const mk = L.marker([p.lat, p.lng]).addTo(this.leafletMap)
                .bindPopup(`<b>${p.name}</b><br>🕒 ${p.hours}<br>📞 ${p.contact}<br>📍 Cách bạn ${km} km`);
            this.placeMarkers.push(mk);
        });
    },

    resetMapView() {
        if (this.leafletMap) this.leafletMap.setView([this.userGpsCoords.lat, this.userGpsCoords.lng], 12);
    },

    filterMapPlaces(type, btnEl) {
        this.mapFilterType = type;
        document.querySelectorAll('.map-filter-btn').forEach(b => {
            b.className = 'map-filter-btn px-3 py-1.5 rounded-full bg-white text-slate-600 border border-slate-200 text-[11px] font-semibold shrink-0 cursor-pointer';
        });
        if (btnEl) {
            btnEl.className = 'map-filter-btn px-3 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer';
        }
        this.updateMapMarkersAndUserPin();
        this.renderMapPlaces();
    },

    renderMapPlaces() {
        const list = document.getElementById('map-places-list');
        if (!list) return;
        const filtered = DataStore.mapPlaces.filter(p => this.mapFilterType === 'Tất cả' || p.type === this.mapFilterType);
        list.innerHTML = filtered.map(p => {
            const km = this.calcDistanceKm(this.userGpsCoords.lat, this.userGpsCoords.lng, p.lat, p.lng);
            return `
                <div onclick="if(MapModule.leafletMap){ MapModule.leafletMap.setView([${p.lat}, ${p.lng}], 15); }" class="soft-card p-3 space-y-1 cursor-pointer hover:border-emerald-400">
                    <div class="flex items-center justify-between gap-2">
                        <div class="text-xs font-extrabold text-slate-900 truncate">${p.name}</div>
                        <span class="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold shrink-0">${km} km</span>
                    </div>
                    <div class="text-[11px] text-slate-600 truncate">${p.addr}</div>
                    <div class="flex flex-wrap items-center justify-between gap-1 pt-1 text-[10.5px] font-semibold">
                        <span class="text-emerald-700">🕒 ${p.hours}</span>
                        <span class="text-sky-700">📞 ${p.contact}</span>
                    </div>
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
