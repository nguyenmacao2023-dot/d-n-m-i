# Giọng nói của Sen

Tiếng Việt: Sen có giọng riêng (nữ dịu dàng, chủ chợ chọn ngày 29/12/2026), máy nào cũng nghe giống nhau. Tiếng Quảng, Trung, Anh vẫn dùng giọng có sẵn của điện thoại.

| Phần | Ở đâu |
|---|---|
| Phát tiếng, giữ chỗ khi hỏng | `js/ui/giong-sen.js`, gọi từ `js/ui/speak.js` |
| Cắt câu | `js/core/cat-cau.js` |
| Máy chủ | `api/giong` trên Vercel: `_tra-loi.mjs` (đăng nhập, lượt), `_chu.mjs` (số, tiền, ngày giờ thành chữ), `_may.mjs` (tạo tiếng) |
| Bộ giọng | Supertonic 3 của Supertone, chạy bằng sherpa-onnx. `_tai.mjs` tải về lúc Vercel dựng web, có kiểm mã từng tệp |
| Lượt mỗi ngày | `supabase/proposals/voice_limit.sql`: cả chợ 4.000 chữ cái, mỗi người 2.500 |

**Khi nào về giọng điện thoại:** chưa đăng nhập, hết lượt, quá 6 giây chưa có tiếng, mất mạng, máy chủ hỏng, hoặc `LIVE_READY.giong` còn `false`.

**Vì sao có mức mỗi ngày:** gói Vercel miễn phí cho 4 giờ máy một tháng, dùng chung với tin tức, thời tiết, thẻ chia sẻ. Quá mức thì các hàm bị khóa tới 30 ngày. Đo ngày 29/12/2026 với 10 bước tạo tiếng: 413 chữ cái ra 50 giây tiếng, tốn 32 giây máy; 4.000 chữ mỗi ngày là khoảng 2,7 giờ một tháng. Từ 30/12/2026 còn 6 bước, nhẹ hơn khoảng 40%.

**Ai làm máy chủ chạy:** chỉ người đã đăng nhập. Gọi đánh thức (GET) hay gửi câu (POST) mà không có phiên thật thì bộ giọng không được nạp.

**Riêng tư:** câu có hạn giấy tờ hay khoảng cách tính từ chỗ người dùng đứng (`private`) không rời khỏi máy, luôn đọc bằng giọng điện thoại. Các câu khác được gửi tới máy chủ của web để tạo tiếng, không ghi nhật ký, không lưu lại. Database chỉ đếm số chữ.

**Đổi giọng:** sửa `sid` trong `api/giong/_may.mjs` (0–4 nữ, 5–9 nam), rồi thu lại ba câu chờ. **Đổi chữ câu chờ** (`sen.wait0`–`2`): sửa `js/data/giong-san.js`, rồi:

```
(cd api/giong && npm ci && node _tai.mjs)
node tools/thu-giong.mjs
```

**Lên web chính:** chạy `voice_limit.sql` trên Production, đổi `giong: true` trong `js/core/config.js`, rồi mới đẩy mã.
