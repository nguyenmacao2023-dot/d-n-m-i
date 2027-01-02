# Hợp đồng API dữ liệu & thuật toán

Tài liệu này là ranh giới làm việc giữa **bên giao diện** và **bên dữ liệu / thuật toán** trên nhánh `preview-ui` của Chợ Việt Macao.

## 1. Ranh giới thư mục

- **Bên giao diện sở hữu:** `css/`, `js/ui/`, `js/pages/` (trừ phần nối sẵn một dòng dữ liệu như `pins` ở `js/ui/sang-nay.js`).
- **Bên dữ liệu & thuật toán sở hữu:** `js/core/`, `js/data/`, `js/services/`, `supabase/`.
- **Quy tắc chung:** không bước build, không `package.json`, không cài npm package. Mọi chuỗi hiện ra màn hình phải đi qua `t('...')` và có mặt đồng bộ ở cả 5 tệp `js/i18n/{vi,zh-CN,en,id,tl}.js`.

## 2. Bản đồ cá nhân (`banDoCaNhan`)

- **Tệp:** `js/core/ban-do-ca-nhan.js`, `js/services/personal-map.js`
- **Cờ:** `hasFeature('banDoCaNhan')`
- **SQL (chưa áp dụng staging/Production):** `supabase/proposals/personal_pins.sql` (+ bucket `personal-pins`; đã có dọn folder trong `supabase/functions/account/index.ts`).

| Hàm | Đầu vào | Đầu ra |
| --- | --- | --- |
| `loadPins()` | — | `{ pins, source }` |
| `savePin(input, existing = null)` | thông tin ghim | ghim đã chuẩn hóa |
| `removePin(pin)` | ghim | kết quả xóa |
| `mergeLocalPins()` | — | số ghim gộp lên cloud |
| `findSavedSource(sourceRef)` | chuỗi tham chiếu | ghim hoặc `null` |
| `quickSavePlace(input)` | địa điểm | ghim đã lưu |
| `exportPinPack(pins, { name, kind })` | mảng ghim, tùy chọn lọc | `{ v: 1, name, exportedAt, pins }` (tối đa 50 ghim, bỏ ảnh để giữ riêng tư) |
| `parsePinPack(raw)` | chuỗi JSON hoặc đối tượng | `{ ok, error, name, pins }` |
| `upcomingReminders(pins, todayIso, withinDays = 7)` | mảng ghim, ngày `YYYY-MM-DD` | các ghim có `remindOn` trong `[today - 1, today + withinDays]`, kèm `daysLeft`, sắp gấp nhất lên trước |

## 3. Nhóm tương trợ & gợi ý nhóm (`nhom`)

- **Tệp:** `js/core/nhom.js`, `js/services/groups.js`
- **Cờ:** `hasFeature('nhom')`
- **SQL (chưa áp dụng staging/Production):** `supabase/proposals/groups.sql`, `supabase/proposals/groups_push.sql`

| Hàm | Đầu vào | Đầu ra |
| --- | --- | --- |
| `listGroups(filters)` | `{ category, area, q, mine }` | `{ items, isLocalPreview }` |
| `getGroup(id)` | mã nhóm | chi tiết nhóm (kèm bài, kèo, ghim, thành viên) |
| `createGroup`, `joinGroup`, `leaveGroup`, `decideMember` | theo nhóm/thành viên | trạng thái mới |
| `addGroupPost`, `dropGroupPost`, `pinGroupPost` | theo bài viết | kết quả |
| `createMeetup`, `rsvpMeetup`, `cancelMeetup` | theo kèo hẹn | kết quả |
| `shareGroupPin`, `dropGroupPin`, `reportGroup` | theo ghim / báo cáo | kết quả |
| `scoreGroupActivity(group, now)` | nhóm | `{ score, isDormant, daysIdle }` |
| `recommendGroups(groups, { area, personalPins, preferredCats, excludeJoined, now, limit })` | mảng nhóm + ngữ cảnh | mảng nhóm có thêm `_score`, `_reasons` |
| `getRecommendedGroups(opts)` | tùy chọn giống `recommendGroups` | mảng nhóm gợi ý (tự gọi `listGroups()` nếu không truyền sẵn) |

## 4. Biên bản phòng mức 2 (`bienBanChung`)

- **Tệp:** `js/services/bien-ban-chung.js` (nền: `live/bien-ban-chung.js`, `demo/bien-ban-chung.js`)
- **Cờ:** `hasFeature('bienBanChung')` — hiện giữ `false` cho đến khi giao diện mức 2 hoàn tất và `supabase/proposals/bien_ban_phong.sql` được chạy.
- **Mã lỗi mới (`js/services/supabase.js`):**
  - `CB040` → `bb.err.limit`
  - `CB041` → `bb.err.locked`
  - `CB042` → `bb.err.needPhoto`

| Hàm | Ghi chú |
| --- | --- |
| `canUseSharedRecord()`, `isSharedRecordLocalPreview()` | kiểm tra cờ và trạng thái giả lập trên máy (`demo-room-records-v1`) |
| `formatInviteCode(code)` | định dạng mã mời 12 ký tự hex dễ đọc |
| `listSharedRecords()`, `getSharedRecord(id)` | đọc danh sách và chi tiết (kèm ảnh ký URL ngắn hạn) |
| `saveSharedRecord(id, payload)` | tạo/cập nhật biên bản |
| `saveSharedItem(recordId, phase, slot, payload, opts)` | lưu mục và ảnh (`${recordId}/${slot}-${rand}.jpg` ở bucket riêng `room-records`); sửa sẽ hủy xác nhận cũ |
| `dropSharedItem(recordId, phase, slot, existingPhoto)` | xóa mục và ảnh khi chưa khóa |
| `createInviteCode(recordId)`, `joinByInviteCode(code)` | mã mời 1 lần hiệu lực 72 giờ cho 2 vai `owner` / `peer` |
| `confirmSharedPhase(recordId, phase)` | đủ 2 bên xác nhận sẽ khóa giai đoạn (sửa sau đó ném `CB041`) |
| `deleteSharedRecord(recordId, photos)` | xóa biên bản chưa khóa |

## 5. Từ đồng nghĩa & xếp hạng bản đồ

- **Tệp:** `js/data/tu-dong-nghia.js`, `js/services/vn-map.js`
- **Lưu ý an toàn dấu tiếng Việt:** không gộp hai từ có dấu khác nghĩa (ví dụ `phở` không khớp `Phố cổ`).

| Hàm | Đầu vào | Đầu ra |
| --- | --- | --- |
| `AREA_ALIASES`, `ZONE_SYNONYMS`, `MARKET_SYNONYMS`, `SYNONYM_CATS` | hằng số | từ điển đồng nghĩa đa ngôn ngữ (Việt/Hoa/Anh/Bồ) |
| `synonymAreaFor(word)`, `synonymCatsFor(word)` | từ khóa | mã khu vực hoặc danh sách danh mục |
| `expandQueryTerms(word, { max, mode })`, `expandPhrase(phraseText)` | từ/cụm | danh sách biến thể an toàn |
| `editDistance1(a, b)`, `correctTypo(word, vocabulary)` | chuỗi | kiểm tra khoảng cách Damerau-Levenshtein 1 bước (`boolean`) và gợi ý sửa chính tả |
| `findOnMap(places, { q, khu, vung, on }, from)` | địa điểm, bộ lọc | địa điểm khớp (có dự phòng từ đồng nghĩa đa ngôn ngữ, sắp gần nhất khi có `from`) |
| `rankMapPlaces(places, { q, from, preferOpen, spokenLang })` | địa điểm + ưu tiên | địa điểm xếp hạng theo khớp tên, khoảng cách, giờ mở cửa, ngôn ngữ nói được |

## 6. Tìm kiếm mở rộng, ghép nối 2 chiều & xếp hạng bảng tin

- **Tệp:** `js/services/search-rule.js`, `js/services/live/marketplace.js`, `js/services/demo/marketplace.js`, `js/data/goi-y.js`, `js/services/ranking.js`
- `search-rule.js`, `live/marketplace.js`, `demo/marketplace.js` tự mở rộng danh mục/khu vực/từ đồng nghĩa an toàn; vẫn giữ `ruleOf({ q: 'phở' }).words` là `[{ w: 'pho' }]`.

| Hàm | Tệp | Đầu ra |
| --- | --- | --- |
| `matchScore(a, b, now)` | `js/data/goi-y.js` | `{ score, percent, tier, reasons }` (việc làm chuẩn hóa qua `payMonth`, phòng trọ theo tiện ích/ngày dọn vào, đồ đạc theo từ khóa) |
| `matchListings(source, candidates, { limit, minScore, now })` | `js/data/goi-y.js` | mảng `{ listing, score, percent, tier, reasons }` xếp từ cao xuống thấp |
| `qualityScore(listing, now)` | `js/services/ranking.js` | `{ score, signals }` (0–100) |
| `detectDuplicates(listings, { windowHours, threshold })` | `js/services/ranking.js` | `Set<string>` mã tin lặp nên hạ hạng |
| `rankFeed(posts, { now, preferredArea, demoteIds, riskPenalty })` | `js/services/ranking.js` | bảng tin xếp theo điểm + đa dạng mềm tối đa 2 bài cùng tác giả/danh mục liên tiếp |

## 7. Chấm điểm rủi ro tin đăng

- **Tệp:** `js/core/rui-ro.js`, `js/services/lua-dao.js`

| Hàm | Đầu vào | Đầu ra |
| --- | --- | --- |
| `extractContacts(text)` | văn bản | `{ phones, wechat, telegram, urls }` (SĐT chuẩn hóa `+853/+852/+84/+86`) |
| `assessListingRisk(listing, { warnedPhones, medianPay })` | tin đăng | `{ level: 'safe'\|'caution'\|'high', score: 0..100, flags: [{ code, severity, key }] }` |
| `checkListingRisk(listing, opts)` | tin đăng | hàm bất đồng bộ, tự tra thêm báo cáo lừa đảo nếu `luaDao` bật |

**8 mã cờ (`risk.<code>`):** `forbidden_service`, `passport_trafficking`, `upfront_job_fee`, `reported_contact`, `deposit_before_view`, `unrealistic_salary`, `suspicious_link`, `offplatform_crypto_lure`.

## 8. Sen: Bản đồ cá nhân & Nhóm tương trợ

- **Tệp:** `js/core/sen-cua-toi.js`, `js/services/sen-cua-toi.js`, `js/services/sen-du-lieu.js`
- `mineAsked(text)` nhận thêm `'pins'` (dùng được cả khi chưa đăng nhập) và `'my_groups'` (cần đăng nhập).
- `groupAsked(text)` nhận câu hỏi tìm/gợi ý nhóm công khai (`{ category, area, meetup }`), được điều phối bởi `groupsAnswer(asked, now)` trong `dataAnswer()`.
- Khóa chữ: `sen.mine.pins`, `sen.mine.pinsRemind`, `sen.mine.pinsRemindLine`, `sen.mine.noPins`, `sen.mine.groups`, `sen.mine.noGroups`, `sen.grp.found`, `sen.grp.foundArea`, `sen.grp.none`, `sen.grp.open`.

## 9. Thẻ nhắc ghim buổi sáng

- **Tệp:** `js/core/sang-nay.js`, `js/ui/sang-nay.js`
- `buildMorning({ ...input, pins }, tools)` thêm thẻ `{ id: 'pins', icon: 'map-pin', href: '#/ban-do-cua-toi?chon=<id>', tone?, main, sub }` nằm giữa thẻ giấy tờ và ca làm (chỉ nhắc trong `[-1, 7]` ngày; bỏ qua nếu không truyền `pins`).
- `js/ui/sang-nay.js` truyền `pins: hasFeature('banDoCaNhan') ? listMyPins({ demo: false }) : []`.

## 10. Thông báo đẩy nhóm

- **SQL (chưa áp dụng staging/Production):** `supabase/proposals/groups_push.sql` (cần chạy sau `groups.sql`), hoàn tác `groups_push_rollback.sql`, kiểm thử `groups_push_test.sql`.
- **Edge Function:** `supabase/functions/push/index.ts` hỗ trợ đủ 5 ngôn ngữ (`vi`, `zh-CN`, `en`, `id`, `tl`):
  - `group_join_request` → `#/nhom/${ref}` (tag `grp-join-${ref}`)
  - `group_approved` → `#/nhom/${ref}` (tag `grp-ok-${ref}`)
  - `group_meetup_soon` → `#/nhom/${ref}?tab=hen-gap` (tag `grp-mt-${ref}`)
- **Khóa đồng bộ với `js/i18n/*.js`:** `notif.group_join_request`, `notif.group_approved`, `notif.group_meetup_soon`.

## 11. Tự động hóa rủi ro, bảng tin & gợi ý 2 chiều

- **`js/services/quick-rules.js`:** `guessQuick()` trả thêm `risk` (`assessListingRisk`), thêm cảnh báo crypto (`offplatform_crypto_lure`), tự nâng `verdict` lên `'reject'`/`'ask'`.
- **`js/services/quick-publish.js`:** chặn tự cắt ảnh / vẽ ảnh minh họa nếu `ai.risk?.level === 'high'`.
- **`supabase/functions/viet-tin/chuan.js`:** ép `verdict: 'reject'` và thêm ghi chú tiếng Việt khi `assessListingRisk` chấm mức `high`.
- **`supabase/functions/van-phong/index.ts`:** trong `guard` (`readListings`), lọc trước tin mức `high` thành `odd: true` mà không tốn lượt gọi AI.
- **`js/services/live/social.js` & `js/services/demo/social.js`:** tab `for-you` tự xếp tin rao bằng `rankFeed` + `detectDuplicates` + `preferredArea()` + phạt điểm tin rủi ro (`high: -20`, `caution: -4`).
- **`js/services/offers.js`:** `myOffers(wantedId, wanted = null)` tự gắn `match` và xếp giảm dần khi truyền `wanted`; thêm `suggestedOffers(wanted, candidates, opts)`.

## 12. Mặt bằng giá & lương thị trường + Sen

- **Logic thuần:** `js/core/gia-thi-truong.js` — `MIN_MARKET_SAMPLE = 3`, `summarizePrices`, `summarizeRooms` (lùi khu/loại phòng), `summarizeJobs` (quy lương tháng qua `payMonth`, ghép `payReport`), `compareToMarket(amount, band)` → `{ verdict: 'deal'|'fair'|'high'|'unknown', ratio, diff, labelKey }`.
- **Dịch vụ (cache 5 phút):** `js/services/gia-thi-truong.js` — `getRoomMarket`, `getJobMarket`, `assessListingPrice`, `clearMarketCache`.
- **Sen:** `js/core/sen-gia.js` (`marketAsked`), `js/services/sen-gia.js` (`marketAnswer`), điều phối trong `js/services/sen-du-lieu.js`.
- **Khóa chữ:** `mkt.{deal,fair,high,unknown}`, `sen.mkt.{room,job,range,fallback,notEnough,openRooms,openJobs,openPay}`.

## 13. Hồ sơ sở thích trên máy & Cảnh báo tỷ giá

- **`js/core/so-thich.js`** (khóa `so-thich-v1`, suy giảm 30 ngày, bỏ số điện thoại trong từ khóa): `recordInterest`, `getPreferences`, `preferredArea`, `preferredCategories`, `recentQueries`, `clearPreferences`. Đã nối mặc định vào `getRecommendedGroups` và tab `for-you`.
- **`js/core/canh-bao-ty-gia.js`** (khóa `rate-alerts-v1`, tối đa 10 mốc): `validateRateAlert`, `listRateAlerts`, `saveRateAlert`, `removeRateAlert`, `evaluateRateAlerts`.
- **Thẻ Sáng nay:** `buildMorning({ ...input, rateAlerts })` thêm thẻ `{ id: 'rateAlert', tone: 'good', href: '#/ty-gia', main, sub }` ngay sau thẻ tỷ giá khi chạm mốc (`js/ui/sang-nay.js` đọc `rate-alerts-v1`).
- **Khóa chữ:** `sn.fxa.{above,below,sub,subMore}`.

## 14. Chuông tìm kiếm đã lưu thông minh

- **SQL (chưa áp dụng staging/Production):** `supabase/proposals/saved_searches_smart.sql` (sau `salary_unit.sql`), hoàn tác `saved_searches_smart_rollback.sql`, kiểm thử `saved_searches_smart_test.sql`.
- **Thứ tự triển khai:** xem [TRIEN-KHAI-DOT-MOI.md](TRIEN-KHAI-DOT-MOI.md).

## 15. Sao lưu cục bộ toàn diện & khép kín vòng dữ liệu

- **`js/core/sao-luu.js`:** `BACKUP_VERSION = 1`, `exportLocalBackup({ includePhotos = false })`, `parseLocalBackup(raw)`, `importLocalBackup(raw, { mode = 'merge' | 'replace' })`. Bao phủ 8 mục (`papers`, `shifts`, `goal`, `pins`, `rateAlerts`, `prefs`, `savedSearches`, `senNotes`); bỏ ảnh ghim theo mặc định, không chạm `auth`/`demo`, không nhập mô-đun bản đồ nặng.
- **Vòng dữ liệu:** `searchListings`/`getListing` (`marketplace.js`, bỏ qua khi `silent: true`) và `listGroups`/`getGroup` (`groups.js`) tự ghi nhận sở thích vào `so-thich.js`. `checkListingRisk` (`lua-dao.js`) tự tra `getJobMarket` khi `category === 'viec-lam' && medianPay == null && opts.useMarket !== false`.

## 16. So sánh đi lại đa phương thức Macao & điểm tin cậy khách quan

- **Đi lại (`js/core/di-chuyen.js`, `js/services/di-chuyen.js`):** `isPeakClock`, `isLrtOpen`, `compareTransitOptions({ from, to, bus, when, maxOptions })`, `planMultimodalTrip(from, to, opts)`. So sánh `walk`, `bus` (thẳng + chuyển 1 lần, miễn phí chuyển Macau Pass 45 phút, tuyến `X` 4 MOP / thường 3 MOP / tiền mặt 6 MOP), `lrt` (giảm 50% Macau Pass), và `bus_lrt` qua `LRT_HUBS`; gắn nhãn `fastest`, `cheapest`, `least_walk`, `peak`, `night`.
- **Điểm tin cậy (`js/core/tin-cay.js`, `js/services/tin-cay.js`):** `scoreListingTrust(listing, opts)` (điểm nền 50, thang 0–100, mức `high`/`standard`/`limited`) và `evaluateListingTrust(listing, opts)` (tự ghép giá thị trường + rủi ro).
- **8 khóa chữ (`trust.*`):** `verified_store`, `established_account`, `complete_info`, `market_fair`, `market_outlier`, `duplicate_post`, `risk_caution`, `risk_high`.

## 17. Nhắc hạn giấy tờ & mốc tỷ giá nền (opt-in)

- **SQL (chưa áp dụng staging/Production):** `supabase/proposals/personal_alerts_push.sql` (mã lỗi giới hạn **`CB047`**, `private.rate_alerts_wake()`, lịch `pg_cron` `v17-paper-reminders-sweep` & `v17-rate-alerts-check`), hoàn tác `personal_alerts_push_rollback.sql`, kiểm thử `personal_alerts_push_test.sql`.
- **Edge Functions:** `van-phong` (`kind: 'rates'` lấy tỷ giá `MOP` và gọi `rate_alerts_trigger`); `account` dọn thêm `room-records/<record_id>` qua `public.room_records_of_owner(uuid)` (chỉ mở cho `service_role`).
- **Dịch vụ:** `js/services/nhac-nen.js` (`canUseBackgroundAlerts`, `isBackgroundAlertsLocalPreview`, `listCloudPaperReminders`, `saveCloudPaperReminder`, `deleteCloudPaperReminder`, `listCloudRateAlerts`, `saveCloudRateAlert`, `deleteCloudRateAlert`, `syncBackgroundAlertsToCloud`), tự động rơi về dữ liệu cục bộ khi cờ `nhacNen` tắt, chưa đăng nhập hoặc máy chủ chưa chạy SQL; `js/services/admin.js` bổ sung `hideGroup(id, hidden)`.
- **Tương thích ghim cloud với Sáng nay:** `js/services/personal-map.js` ghi bản tóm tắt nhẹ không ảnh vào `my-pins-cloud-cache` (xóa khi đổi phiên); `js/ui/sang-nay.js` chỉ đọc qua `readStore`.
- **Thông báo đẩy (`push/index.ts`, đủ 5 ngôn ngữ):** `paper_due_soon` → `#/giay-to` (tag `paper-${ref}`), `rate_target_hit` → `#/ty-gia` (tag `fx-${ref}`). Khóa đồng bộ: `notif.paper_due_soon`, `notif.rate_target_hit`, `alerts.err.limit`.


