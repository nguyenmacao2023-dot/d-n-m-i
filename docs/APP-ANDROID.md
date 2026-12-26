# App Android

Thư mục `android/`. App là một cửa sổ (WebView) mở web chính `https://d-n-m-i-tau.vercel.app/`. Sửa web thì app đổi theo, không cần cài lại. Chỉ khi sửa trong `android/` mới phải phát hành bản mới.

## App làm thay những gì

| Việc | Ở đâu |
|---|---|
| Địa chỉ nào mở trong app, địa chỉ nào ra ngoài | `Links.java`, thử bằng `LinksTest.java` |
| Cửa sổ, quyền micro và vị trí, chọn ảnh, chụp ảnh, màn hình mất mạng | `MainActivity.java` |
| Chia sẻ, lưu ảnh, mở tệp lịch | `Files.java` |
| Bù những hàm WebView không có (`navigator.share`, tải `blob:`, `wakeLock`, chép) | `assets/cau-noi.js`, thử bằng `tests/trinh-duyet/kich-ban/33-app-android.mjs` |
| Đọc thành tiếng bằng giọng của máy (câu tiếng Quảng, Sen) | `Speech.java`, trang gọi qua `speechSynthesis` như trên Chrome |
| Báo có bản mới | `Update.java` đọc `ung-dung.json` ở gốc web |

App tự khai `ChoVietApp/<bản>` trong User-Agent; trang nhận biết bằng `isOurApp` (`js/core/device.js`). Quyền chỉ hỏi lúc người dùng bấm việc cần tới. App không xin quyền đọc bộ nhớ, danh bạ hay camera (chụp ảnh nhờ ứng dụng Máy ảnh).

## Phần nằm trên web

- `app-ve.html`, `js/app-ve.js`: Google không cho đăng nhập trong WebView, nên app mở trình duyệt; xong thì Supabase đưa về trang này và trang gọi app mở lại. Trang phải có trên web chính thì đăng nhập Google trong app mới chạy. Redirect URLs của Supabase đã có `https://d-n-m-i-tau.vercel.app/**` nên không phải thêm.
- `.well-known/assetlinks.json`: chữ ký của app, để liên kết của chợ mở thẳng app. Đổi chìa khóa ký thì sửa `sha256_cert_fingerprints`.
- `ung-dung.json`: `so` là `versionCode` mới nhất, `ten` là tên bản, `tai` là nơi tải (chỉ nhận web của chợ, kho GitHub của chợ hoặc Google Play).

## Dựng

Cần JDK 17 trở lên và Android SDK (`platforms;android-36`, `build-tools;35.0.0`), biến `ANDROID_HOME`.

```
cd android
./gradlew testReleaseUnitTest assembleRelease -Pkhoa=/đường/dẫn/khoa.properties
```

Bản thử mở trang chạy trên máy tính: `./gradlew assembleDebug -Ptrang=http://localhost:8123/`, rồi `adb reverse tcp:8123 tcp:8123`.

## Thử

- Phần mã: `./gradlew testReleaseUnitTest lintRelease`.
- Cầu nối với trang: `node tests/trinh-duyet/chay.mjs "app Android"`.
- Trên máy ảo: `.github/workflows/app-android.yml` tự chạy khi đẩy lên nhánh `app-android`, trên Android 14 và 16, dùng database giả lập; riêng bước cuối mở bản cài thật vào web chính, chỉ xem. Bài thử là `android/may-ao/chay.mjs`. Ảnh chụp và nhật ký nằm ở `git fetch origin refs/anh/app-android-34` (và `-36`).

## Phát hành

Tăng `versionCode` và `versionName` trong `android/app/build.gradle`, dựng, đưa tệp lên nơi tải, sửa `ung-dung.json`.

## Chìa khóa ký

Không bao giờ đưa vào kho mã này (kho công khai). `khoa.properties` gồm `storeFile`, `storePassword`, `keyAlias`, `keyPassword`. **Mất chìa khóa thì không ra được bản cài đè**: người dùng phải gỡ app rồi cài lại. Lên Google Play thì chọn "dùng chìa khóa của mình" để người đã cài bằng tệp vẫn cập nhật được.

## Chưa có

- Nói chuyện với Sen bằng micro: WebView không đổi giọng nói thành chữ được, nên trang không hiện nút này trong app. Gõ chữ vẫn dùng được.
- Thông báo khi app đang đóng và chuông cuộc gọi (cần Firebase, thêm chỗ lưu trong database).
- Đăng nhập bằng app Facebook (cần Facebook SDK và ứng dụng Meta ở chế độ công khai).
- Giữ cuộc gọi khi chuyển sang ứng dụng khác: Android ngắt micro của app chạy nền nếu không có dịch vụ chạy nổi.
