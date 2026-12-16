import React, { useState } from 'react';
import { Search, ShoppingBag, Utensils, ShoppingBasket, X, CheckCircle2 } from 'lucide-react';
import { GROCERY_STORES, FOOD_STORES } from './data/stores';
import StoreCard from './components/StoreCard';
import StoreMenuModal from './components/StoreMenuModal';

export default function App() {
  const [activeTab, setActiveTab] = useState('grocery'); // 'grocery' | 'food'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStore, setSelectedStore] = useState(null);
  const [cart, setCart] = useState([]);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);

  const currentList = activeTab === 'grocery' ? GROCERY_STORES : FOOD_STORES;

  const filteredStores = currentList.filter((store) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const matchStore = store.name.toLowerCase().includes(q);
    const matchItem = store.menuCategories.some((cat) =>
      cat.items.some((item) => item.name.toLowerCase().includes(q))
    );
    return matchStore || matchItem;
  });

  const handleAddToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const handleRemoveFromCart = (itemId) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === itemId);
      if (!existing) return prev;
      if (existing.qty === 1) return prev.filter((i) => i.id !== itemId);
      return prev.map((i) => (i.id === itemId ? { ...i, qty: i.qty - 1 } : i));
    });
  };

  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  const handleCheckout = () => {
    setOrderSuccess(true);
    setTimeout(() => {
      setCart([]);
      setShowCartDrawer(false);
      setSelectedStore(null);
      setOrderSuccess(false);
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header ứng dụng */}
      <header className="bg-gradient-to-r from-orange-600 to-amber-500 text-white sticky top-0 z-30 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 pt-4 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">Chợ Tốt Macao</h1>
              <p className="text-xs text-orange-100">Đi chợ tươi sống & Ẩm thực Việt giao tận nơi</p>
            </div>

            <button
              onClick={() => setShowCartDrawer(true)}
              className="relative p-2.5 bg-white/15 hover:bg-white/25 rounded-xl transition-colors"
              aria-label="Giỏ hàng"
            >
              <ShoppingBag className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-orange-600">
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          {/* Thanh tìm kiếm món hoặc tên sạp/quán */}
          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'grocery'
                  ? 'Tìm rau muống, thịt ba rọi, nước mắm, tên sạp...'
                  : 'Tìm phở bò, cơm tấm, bánh mì, tên quán...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-gray-900 placeholder-gray-400 text-sm focus:outline-none shadow-sm"
            />
          </div>
        </div>

        {/* Thanh chuyển đổi 2 mục chính: Đi Chợ & Ẩm Thực Việt */}
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-2xl mx-auto px-4 flex">
            <button
              onClick={() => setActiveTab('grocery')}
              className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                activeTab === 'grocery'
                  ? 'border-orange-600 text-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <ShoppingBasket className="w-4 h-4" />
              Đi Chợ ({GROCERY_STORES.length} sạp)
            </button>

            <button
              onClick={() => setActiveTab('food')}
              className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                activeTab === 'food'
                  ? 'border-orange-600 text-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Utensils className="w-4 h-4" />
              Ẩm Thực Việt ({FOOD_STORES.length} quán)
            </button>
          </div>
        </div>
      </header>

      {/* Danh sách dọc từ trên xuống kiểu app đặt đồ ăn */}
      <main className="max-w-2xl mx-auto px-4 pt-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-gray-800 text-sm">
            {activeTab === 'grocery'
              ? 'Các gian hàng đi chợ đang mở cửa'
              : 'Quán ăn Việt Nam đang mở cửa'}
          </h2>
          <span className="text-xs text-gray-500">{filteredStores.length} địa điểm</span>
        </div>

        {filteredStores.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-gray-500 text-sm border border-gray-100">
            Không tìm thấy quán hoặc mặt hàng phù hợp với "{searchQuery}".
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {filteredStores.map((store) => (
              <StoreCard
                key={store.id}
                store={store}
                onSelect={(s) => setSelectedStore(s)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modal Menu chi tiết bên trong từng quán / sạp */}
      <StoreMenuModal
        store={selectedStore}
        cart={cart}
        onAdd={handleAddToCart}
        onRemove={handleRemoveFromCart}
        onClose={() => setSelectedStore(null)}
        onOpenCart={() => setShowCartDrawer(true)}
      />

      {/* Ngăn kéo Giỏ hàng & Đặt đơn */}
      {showCartDrawer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl p-5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 text-base">Giỏ hàng của bạn</h3>
              <button
                onClick={() => setShowCartDrawer(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {orderSuccess ? (
              <div className="py-12 text-center">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
                <h4 className="font-bold text-lg text-gray-900">Đặt đơn thành công!</h4>
                <p className="text-sm text-gray-500 mt-1">
                  Gian hàng đang chuẩn bị đơn và sẽ giao đến bạn sớm nhất.
                </p>
              </div>
            ) : cart.length === 0 ? (
              <div className="py-12 text-center text-gray-400 text-sm">
                Giỏ hàng đang trống. Hãy chọn một sạp chợ hoặc quán ăn để thêm món nhé!
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto py-3 divide-y divide-gray-100">
                  {cart.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-gray-900 truncate">{item.name}</p>
                        <p className="text-[11px] text-gray-400 truncate">{item.storeName}</p>
                        <p className="text-xs font-bold text-orange-600 mt-0.5">
                          {item.price * item.qty} MOP
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleRemoveFromCart(item.id)}
                          className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 font-bold"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold w-5 text-center">{item.qty}</span>
                        <button
                          onClick={() => handleAddToCart(item)}
                          className="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between text-sm font-bold mb-3">
                    <span>Tổng thanh toán</span>
                    <span className="text-lg text-orange-600">{totalPrice} MOP</span>
                  </div>
                  <button
                    onClick={handleCheckout}
                    className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 rounded-xl shadow-md transition-colors"
                  >
                    Xác nhận đặt đơn ({totalItems} món)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
