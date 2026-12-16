import React from 'react';
import { Star, Clock, MapPin, ChevronRight } from 'lucide-react';

export default function StoreCard({ store, onSelect }) {
  return (
    <div
      onClick={() => onSelect(store)}
      className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 hover:border-orange-300 hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
    >
      {/* Phần trên: Thông tin chính của quán / gian hàng */}
      <div className="flex items-start gap-3.5">
        <div className="w-16 h-16 rounded-xl bg-orange-50 flex items-center justify-center text-3xl shrink-0 border border-orange-100">
          {store.image}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Đang mở cửa • {store.hours}
            </span>
            <span className="text-[11px] font-medium text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md shrink-0">
              {store.tag}
            </span>
          </div>

          <h3 className="font-bold text-gray-900 text-base mt-1.5 truncate">
            {store.name}
          </h3>

          <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
            <span className="flex items-center gap-1 font-semibold text-amber-600">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {store.rating} ({store.reviews})
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-gray-400" />
              {store.deliveryTime}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-gray-400" />
              {store.distance}
            </span>
          </div>
        </div>
      </div>

      {/* Phần dưới: Hiển thị 1-2 món / mặt hàng tiêu biểu bên ngoài */}
      <div className="mt-3 pt-3 border-t border-dashed border-gray-100">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Mặt hàng tiêu biểu
          </span>
          <span className="text-xs font-semibold text-orange-600 flex items-center gap-0.5">
            Xem toàn bộ menu <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {store.featuredItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded-lg text-xs"
            >
              <span className="text-gray-700 font-medium truncate pr-2">
                {item.name}
              </span>
              <span className="font-bold text-orange-600 shrink-0">
                {item.price} MOP
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
