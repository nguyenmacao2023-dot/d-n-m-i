# Chợ Tốt Macao - Bản cập nhật giao diện dọc (Kiểu App Đặt Đồ Ăn)

## Những điểm đã cập nhật trong bản này:
1. **Bố cục danh sách dọc từ trên xuống (`StoreCard.jsx`)**: Thay thế hiển thị cuộn ngang bằng thẻ cửa hàng xếp dọc trực quan cho cả 2 tab **Đi Chợ** và **Ẩm Thực Việt**.
2. **Hiển thị 2 tầng thông tin**:
   - **Bên ngoài**: Tên quán/sạp chợ, trạng thái *Đang mở cửa*, giờ hoạt động, đánh giá sao, thời gian giao, khoảng cách kèm **2 mặt hàng/món ăn tiêu biểu** có sẵn giá MOP.
   - **Bên trong (`StoreMenuModal.jsx`)**: Khi bấm vào từng quán/sạp sẽ mở ra danh sách menu chi tiết phân theo từng nhóm (ví dụ: *Rau ăn lá*, *Củ quả*, *Thịt tươi*, *Hải sản*, *Gia vị khô* ở phần Đi Chợ; hoặc *Món nước*, *Cơm tấm*, *Ăn kèm* ở phần Ẩm Thực Việt) kèm nút **Chọn** và **Giỏ hàng** đặt đơn trực tiếp.

## Cách cập nhật lên GitHub / Vercel:
1. Giải nén file `cho-tot-macao-updated.zip`.
2. Copy toàn bộ thư mục `src/` (hoặc thay thế trực tiếp các file trong `src/data/stores.js`, `src/components/StoreCard.jsx`, `src/components/StoreMenuModal.jsx`, `src/App.jsx`) vào kho GitHub của bạn.
3. Commit & Push lên nhánh chính để Vercel tự động build lại trang web.
