import React from 'react';
import { ArrowLeft, Star, Clock, MapPin, Plus, Minus, ShoppingBag } from 'lucide-react';

export default function StoreMenuModal({ store, cart, onAdd, onRemove, onClose, onOpenCart }) {
  if (!store) return null;

  const getItemQty = (itemId) => {
    const found = cart.find((c) => c.id === itemId);
    return found ? found.qty : 0;
  };

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col overflow-hidden">
      {/* Header cố định trên cùng */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <button
          onClick={onClose}
          className="p-2 -ml-2 rounded-full hover:bg-gray-100 text-gray-700 transition-colors"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-gray-900 text-base truncate">{store.name}</h2>
          <p className="text-xs text-emerald-600 font-medium">
            Đang mở cửa ({store.hours}) • Giao {store.deliveryTime}
          </p>
        </div>
      </div>

      {/* Nội dung cuộn dọc của Menu chi tiết */}
      <div className="flex-1 overflow-y-auto pb-28">
        {/* Banner tóm tắt quán */}
        <div className="bg-white p-4 mb-3 border-b border-gray-100">
          <div className="flex items-center gap-3.5">
            <div className="w-16 h-16 rounded-2xl bg-orange-50 flex items-center justify-center text-4xl border border-orange-100 shrink-0">
              {store.image}
            </div>
            <div>
              <span className="text-xs font-semibold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                {store.tag}
              </span>
              <div className="flex items-center gap-3 text-xs text-gray-600 mt-2">
                <span className="flex items-center gap-1 font-bold text-amber-600">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {store.rating} ({store.reviews} đánh giá)
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  {store.distance}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Danh sách từng nhóm menu bên trong cửa hàng */}
        <div className="max-w-2xl mx-auto px-4 space-y-5">
          {store.menuCategories.map((cat, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wide pb-2.5 mb-3 border-b border-gray-100">
                {cat.title} ({cat.items.length})
              </h3>

              <div className="divide-y divide-gray-100">
                {cat.items.map((item) => {
                  const qty = getItemQty(item.id);
                  return (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl bg-gray-50 flex items-center justify-center text-2xl shrink-0 border border-gray-100">
                        {item.image}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 text-sm">{item.name}</h4>
                        <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">{item.desc}</p>
                        <p className="font-bold text-orange-600 text-sm mt-1">{item.price} MOP</p>
                      </div>

                      {/* Nút tăng giảm số lượng */}
                      <div className="shrink-0">
                        {qty === 0 ? (
                          <button
                            onClick={() => onAdd({ ...item, storeName: store.name })}
                            className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold flex items-center gap-1 shadow-sm transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" /> Chọn
                          </button>
                        ) : (
                          <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-2 py-1">
                            <button
                              onClick={() => onRemove(item.id)}
                              className="w-6 h-6 rounded-lg bg-white text-orange-600 flex items-center justify-center shadow-sm"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold text-gray-900 min-w-[16px] text-center">
                              {qty}
                            </span>
                            <button
                              onClick={() => onAdd({ ...item, storeName: store.name })}
                              className="w-6 h-6 rounded-lg bg-orange-500 text-white flex items-center justify-center shadow-sm"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Thanh giỏ hàng nổi dưới đáy */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 p-3.5 shadow-lg z-20">
          <div className="max-w-2xl mx-auto">
            <button
              onClick={onOpenCart}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-between shadow-md transition-colors"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                <span>Giỏ hàng ({totalItems} món)</span>
              </div>
              <span>{totalPrice} MOP • Xem & Đặt đơn</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
