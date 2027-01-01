# Trợ lý Sen

Sen là chú mèo nhỏ nổi trên màn hình (`js/ui/cat.js` vẽ, `js/ui/buddy.js` điều khiển). Kéo đi được và nhớ chỗ; nép sang mép khi đang gõ; ẩn ở bản đồ, trang có thanh hành động, ô soạn tin.

| Lựa chọn | Mã | Trạng thái |
| --- | --- | --- |
| **Hỗ trợ**: hướng dẫn soạn sẵn, nút đọc | `js/pages/guide.js`, `js/ui/speak.js` | Chạy trên máy, không tốn tiền |
| **Nói chuyện**: gõ, bấm để nói, trò chuyện liên tục (không cần gọi tên) | `js/ui/sen-talk.js`, `js/ui/sen-chat.js` | Bật trên web chính (`LIVE_READY.sen`); cần đăng nhập |
| **Chơi**: cho ăn, vuốt ve, ném len, đố tiếng Quảng | `js/ui/sen-play.js` | Chạy trên máy |
| **Cho nghỉ** | `js/ui/buddy.js` | Chạy trên máy |

Phần nói dùng nhận giọng nói của trình duyệt; máy không có thì nút micro ẩn đi. Chưa thử trên điện thoại thật.
Nghe liên tục chỉ chạy khi ứng dụng đang mở trên màn hình.

## Bật trò chuyện trên web chính

Làm trên staging trước, rồi mới làm trên Production.

1. Chạy `supabase/proposals/sen_chat.sql` (hoàn tác: `sen_chat_rollback.sql`).
2. Đặt secret `DEEPSEEK_API_KEY` trong Supabase. Không đưa khóa vào kho mã.
3. Cài hàm: `supabase functions deploy sen`.
4. Hỏi thử trên bản staging: câu gõ không dấu, câu ngoài lề, câu về tính năng không có.
5. Đổi `sen: false` thành `sen: true` rồi đưa lên.

Chỉ người đăng nhập mới trò chuyện được. Trần: 30 câu mỗi người một ngày, 500 câu cả ứng dụng một ngày.
Trả lời qua XAI247 (`https://xai247.xyz/v1`): `glm-5.4` trả lời trước, lỗi hay lâu quá thì `deepseek-v4.1-flash-1214`, sau cùng là `gpt-6.1-sol` nếu có `SEN_GPT_KEY` (khóa riêng của gói GPT). Chọn theo bài so trong `docs/SO-MODEL.md`. Khóa mua qua nơi bán lại thì đặt thêm secret `SEN_API_URL` và nêu tên nơi đó trong trang Quyền riêng tư, đổi thứ tự model thì sửa `MODELS` trong `supabase/functions/sen/index.ts` (secret `SEN_MODEL` cũ không còn dùng).

## Dạy Sen việc mới

1. Thêm một dòng vào `js/data/guide.js` và các khóa `guide.<mã>.*` trong ba tệp `js/i18n`.
2. Chạy `node tools/sen-kien-thuc.mjs`.
3. Cài lại hàm `sen` để phần trò chuyện biết việc mới.

## Dạy Sen cách dùng một chức năng

`js/data/cach-dung.js` có một mục cho mỗi việc trong ứng dụng (sửa tin, chặn người, bật thông báo…). Chỉ tiếng Việt, tên nút lấy từ `js/i18n/vi.js` nên đổi chữ trên nút thì Sen đổi theo. Sen dùng theo ba cách:

1. Câu chỉ hỏi cách làm ("sửa tin ở đâu"): đáp ngay `steps`, không qua AI (`onlyHow` trong `js/core/sen-app.js`).
2. Câu hỏi sâu hơn ("chặn rồi họ có biết không"): gửi `steps` và `more` của mục đó cho AI đọc rồi trả lời.
3. Câu nói lạ, không khớp chữ nào: AI đọc mục lục (mã và tựa của mọi mục), trả `look` là "cách: mã", ứng dụng hiện `steps` của mục đó.

Thêm mục: thêm một dòng vào `cach-dung.js`, vài câu hỏi vào `tests/sen-cach-dung.test.mjs`, chạy `node tools/sen-kien-thuc.mjs`, rồi cài lại hàm `sen` để AI biết mục mới. `ask` viết hẹp thôi: khớp là Sen thôi không tra phòng, tra việc nữa. Chức năng đổi cách làm thì phải sửa mục đó. Tính năng đang đóng trên web chính thì ghi `feature`; muốn Sen nói "chưa có" thì thêm mục `chua-<mã>` với `without`.

## Sen dẫn từng bước

Mỗi việc trong `js/data/tours.js` là một chuỗi bước: số câu hướng dẫn và nút cần khoanh trên trang. Đổi giao diện (đổi nút, đổi trang) thì sửa bộ chọn ở đó; bài thử `32-dan-duong` sẽ báo khi vòng sáng không còn khớp.

Câu Sen đáp ngay trên máy (không qua AI, chỉ tiếng Việt): thời tiết, lễ tết, ngày giờ, đổi tiền, quán ăn, phòng trọ (lọc theo khu, giá trần), việc làm, "còn nữa không", "cái thứ hai", "mở bản đồ…", chào hỏi, số khẩn cấp, câu tiếng Quảng, tìm đồ đang bán, tuyến xe buýt, địa chỉ cơ quan, thời tiết ngày mai, đếm ngày tới lễ, tính nhẩm, "nói lại"/"nói chậm", hỏi nối sau khi xem phòng, việc ("còn ở Taipa thì sao", "rẻ hơn không"), chuyện cười, lời than buồn, lời khen. Câu nói không muốn sống được đáp nhẹ nhàng kèm số gọi khẩn cấp. Ô trò chuyện có nút gợi ý, đổi theo câu vừa trả lời. Sen còn đọc hạn giấy tờ đã ghi và tóm tắt "hôm nay có gì"; câu chứa hạn giấy tờ không được gửi cho AI. Số nói bằng chữ được đổi ra số; hỏi "có tin nhắn mới không" thì đếm tin và thông báo chưa đọc. Trêu Sen thì có nhiều câu đáp xoay vòng, rồi Sen rủ một việc trong ứng dụng; người ta "ừ" thì làm luôn. AI rủ thì ghi việc đó vào `offer` (chưa làm, hiện thành nút), và ứng dụng xoay vòng `VIỆC NÊN RỦ` gửi kèm để AI không rủ mãi một thứ. Đang buồn thì Sen chỉ an ủi, không mời chào. Hỏi thủ tục (gia hạn thẻ xanh, mất hộ chiếu, nợ lương, khám bệnh…) thì đọc lại `js/data/gov-tasks.js`, kèm nguồn và ngày xem. Luật nhận câu ở `js/core/sen-nhanh.js`, câu trả lời ở `js/services/sen-du-lieu.js`.

Câu không khớp luật nào thì tới AI; số điện thoại, số tài khoản trong câu (kể cả đọc bằng chữ) được thay bằng `[số]` trước khi gửi, ở web và ở hàm `sen`. AI trả thêm `look`: một câu tra cứu theo dạng cho sẵn trong `supabase/functions/sen/index.ts`; ứng dụng tự tra bằng `lookUp` rồi hiện kết quả dưới lời dẫn. AI không thấy dữ liệu trên máy và không tự mở trang được. Bản web mới chạy được với hàm cũ (không có `look`), nên cài hàm trước hay sau đều được.

## Khi nào Sen đáp ngay, khi nào hỏi AI

`js/core/sen-nhanh.js` nhận ra loại câu; `isSure` chỉ cho đáp ngay khi mọi chữ trong câu đều thuộc loại đó. Có chữ lạ thì để AI trả lời. AI hỏng thì mới dùng cách đoán rộng (`dataAnswer(text, { loose: true })`), để người hỏi vẫn có gì đó xem.
Sen đáp nhầm một câu: thêm câu đó vào `tests/sen-nhanh.test.mjs`, xem nó hỏng, rồi sửa bảng `VOCAB`, `PLACE` hoặc `FILL`.

## Sen tra tài liệu trong ứng dụng

`js/services/sen-tra.js` tìm trong 28 bài luật, 22 thủ tục, các cơ quan và 49 địa điểm, thêm sự kiện và Báo Mèo khi câu hỏi nhắc tới, rồi gửi tối đa 4.000 chữ kèm câu hỏi (`docs`). AI trả `use`: số thứ tự bài đã dùng; ứng dụng hiện nút mở đúng các bài đó. AI nghỉ thì Sen đưa luôn các bài tìm được.
Sức khỏe, luật, tiền bạc: AI chỉ được nói theo tài liệu gửi kèm, không có thì chỉ tới nơi cần hỏi. Các chuyện khác (nấu ăn, dịch câu, mẹo vặt) thì nói bằng hiểu biết chung.
Dạy thêm cách nói đời thường: thêm chữ không dấu vào bảng `KEYS` của tệp đó, rồi thêm câu vào `tests/sen-tra.test.mjs`. Hàm bản cũ bỏ qua `docs`, nên cài hàm trước hay sau web đều được.
Bài pháp luật đã hết hạn (`status === 'past'`) thôi nhận chữ khóa: chữ khóa của nó chuyển sang bài nối tiếp (`next`) đang áp dụng, nên hỏi "đóng thuế bao nhiêu" vẫn ra bài của năm nay. Thêm bài luật mới thay bài cũ thì chỉ cần ghi `until` và `next` trong `js/data/law.js`; `tests/sen-tra.test.mjs` canh việc này bằng ngày giả (`TRA_NGAY`).

## Sen đọc tin thật rồi mới trả lời

Hỏi phòng trọ, việc làm, đồ đang bán, quán và nơi chốn, hay "bà con nói gì về…": ứng dụng tra trước (`rowsFor` trong `js/services/sen-du-lieu.js`), đổi tối đa 5 mục thành chữ (`js/services/sen-doc-tin.js`) rồi gửi trong `docs`, đứng trước các bài luật, mở đầu bằng dòng `KẾT QUẢ TRA TRONG ỨNG DỤNG`. AI chọn và so sánh, ghi số mục vào `use`; ứng dụng hiện nút mở đúng các tin đó. Tra không có thì dòng đó ghi rõ là không có, để AI nói thật.
AI nhờ tra bằng `look` thì ứng dụng tra xong gọi AI thêm một lượt cho nó đọc kết quả (`readFound` trong `js/ui/sen-chat.js`); lượt này tính thêm một lượt trong trần 30 câu mỗi ngày. Lượt đó chậm quá 7 giây, lỗi hay hết lượt thì hiện danh sách như trước.
Hỏi nối ("cái nào có bếp", "so cái 1 với cái 2") thì gửi lại các mục vừa hiện.
Không gửi: tên người đăng, số điện thoại và số tài khoản trong bài (được che), bài không công khai, địa chỉ của người làm tại nhà, khoảng cách tính từ chỗ người hỏi đang đứng. Câu "gần đây" vẫn do máy tự xếp, không qua bước này.
Thêm một loại dữ liệu cho Sen đọc: viết hàm đổi ra `{ title, note, text }` trong `sen-doc-tin.js`, gắn vào `read` của từng mục, thêm bài vào `tests/sen-doc-tin.test.mjs` và `tests/trinh-duyet/kich-ban/61-sen-doc-tin.mjs`, rồi sửa trang Quyền riêng tư. Hàm `sen` bản cũ vẫn chạy với web mới, nhưng phải cài lại hàm thì AI mới được dặn cách so sánh.

## Sen trả lời về đồ của chính người hỏi, và nhớ điều được dặn

`js/core/sen-cua-toi.js` nhận câu, `js/services/sen-cua-toi.js` trả lời: tin đã đăng (đang hiện, sắp hết hạn), tin đã lưu, tìm kiếm đã lưu, cửa hàng (người theo dõi, số liệu 7 ngày), gợi ý cho tin tìm của mình. Mọi câu này là `private`: đáp trên máy, không gửi cho AI, không có nút "Sen nói sai rồi". Luật viết hẹp; câu hỏi cách làm ("tin đã lưu xem ở đâu") vẫn do `cach-dung.js` trả lời.
Nói "nhớ giùm mình là…" thì Sen ghi vào máy (`senNotes` trong `js/core/mine.js`, tối đa 5 điều, mỗi điều 120 chữ, số điện thoại được che) và gửi kèm trong `now` (dòng `NGƯỜI HỎI ĐÃ DẶN SEN NHỚ`). "Sen nhớ gì về mình" kể lại; "quên hết đi" xóa. Sen không tự ghi khi chưa được nhờ.
Đang trò chuyện bằng giọng nói: nút "Nói câu khác" cho Sen thôi đọc và nghe câu mới ngay.

## Sen làm giùm, luôn có nút xác nhận

`js/core/sen-lam.js` nhận câu nhờ (`doAsked`), `js/services/sen-lam.js` soạn câu trả lời kèm `acts` (`doAnswer`) và làm thật khi người dùng bấm (`runAct`). `js/ui/sen-chat.js` vẽ mỗi việc thành một nút `data-do`; bấm xong nút đổi thành dòng "✓ đã xong" và không bấm lại được.
Năm việc: gia hạn tin của mình, đánh dấu tin đã xong, lưu tin Sen vừa hiện, lưu tìm kiếm và bật chuông ("có phòng ở Taipa dưới 4000 thì báo mình"), ghi hạn giấy tờ. Không có việc xóa, không đăng tin, không nhắn tin thay người dùng. AI không ra lệnh được cho các việc này: chỉ câu người dùng tự gõ hoặc nói mới soạn nút.
Thêm việc mới: thêm luật ở `doAsked`, hàm soạn ở `KINDS`, nhánh ở `runAct`, rồi bài thử ở `tests/sen-lam.test.mjs` và `tests/trinh-duyet/kich-ban/62-sen-lam-giup.mjs` (phải có bước "chưa bấm thì chưa đổi gì").

## Sen nói tiếng của người hỏi: Việt, Trung, Tagalog, Indonesia, Anh

Ứng dụng phục vụ bốn cộng đồng lớn ở Macao. Giao diện có ba thứ tiếng (Việt, Trung giản thể, Anh); Sen thì trả lời theo tiếng người hỏi đang gõ, kể cả khi giao diện để tiếng Việt.
- `js/core/sen-tieng.js` đoán tiếng của câu hỏi. Chỉ đoán khi chắc: tiếng Việt không dấu không được nhận nhầm. Không đoán ra thì AI tự báo qua trường `lang` trong câu trả lời.
- Dữ liệu, tài liệu và các câu tra của ứng dụng đều bằng tiếng Việt. Với người hỏi tiếng khác, phần hiểu câu trên máy được bỏ qua: AI hiểu ý rồi ghi `look` bằng tiếng Việt, ứng dụng tra như thường.
- Tra ra tin đăng, bài viết: AI đọc rồi trả lời bằng tiếng của người hỏi (`readFound`). Tra ra chữ soạn sẵn tiếng Việt (các bước, bài luật, giờ xe): gửi lại cho AI với dòng đầu `LƯỢT KỂ LẠI` để AI kể lại đủ ý (`retell`); máy chủ dùng lời dặn riêng, ngắn cho lượt này. Hỏng hay chậm quá thì hiện nguyên kết quả tiếng Việt.
- Tên nút trong ngoặc kép, tên riêng, địa chỉ, giá tiền, số điện thoại không dịch. Chuyện riêng trên máy (hạn giấy tờ, tin của mình) không gửi đi để kể lại.
- Tỷ giá: trang Tỷ giá và Sen đổi được MOP ra peso Philippines (PHP) và rupiah Indonesia (IDR), cùng nguồn với tiền Việt (`rate()` trong `js/services/rates.js`). Người hỏi tiếng Tagalog, Indonesia thì tỷ giá tiền nước họ được gửi sẵn cho AI.
- Sổ lãnh sự (`js/data/lanh-su.js`): nơi lo giấy tờ cho người Philippines, Indonesia, Trung Quốc nội địa, mỗi ý có nguồn chính thức và ngày đọc; luôn gửi cho AI, vì có khi ứng dụng không đoán ra tiếng của người hỏi. Luật Macao về lao động áp dụng cho mọi lao động nước ngoài nên Sen trả lời theo tài liệu sẵn có. Đọc lại nguồn rồi mới đổi `CHECKED`.
- Giao diện có tiếng Indonesia (`id`) và Filipino (`tl`), đều là máy dịch; xem mục ngôn ngữ trong `docs/KNOWN_ISSUES.md`.
- Chưa có: lệ phí, hồ sơ, luật riêng của Philippines, Indonesia, Trung Quốc; trang So chỗ gửi tiền và Tính lương mới ra tiền Việt; giọng đọc ngoài tiếng Việt.

Dạng tra `tin về …` tìm bài Báo Mèo đang đăng theo chủ đề (`pressItems`), chỉ lấy bài có đúng chữ người hỏi gõ.

## Canh gác: có chức năng mới thì phải dạy Sen

`tests/sen-biet-het.test.mjs` đọc danh sách trang trong `js/main.js` và công tắc trong `LIVE_READY` (`js/core/config.js`). Trang hay công tắc nào không được nhắc trong các tệp của Sen (`cach-dung.js`, `guide.js`, `sen-*.js`) và cũng không nằm trong danh sách miễn có lý do thì bài thử hỏng, kèm lời chỉ cách sửa.
Thêm trang mới: thêm một mục vào `js/data/cach-dung.js` với `href` trỏ tới trang đó; nếu một mục sẵn có đã dạy thì thêm trang vào `pages` của mục đó. Chạy `node tools/sen-kien-thuc.mjs`. Chỉ ghi vào danh sách miễn khi người dùng thường không cần hỏi (trang quản trị, biểu mẫu con).
Bài thử cũng kiểm mỗi việc Sen làm giùm có câu nhờ, có bước làm thật và có bài thử.

## Nút "Sen nói sai rồi"

Người dùng bấm nút, đọc lời dặn rồi bấm Gửi thì mới gửi câu hỏi, câu trả lời và lời góp ý (`js/ui/sen-sai.js`). Câu có ngày hết hạn giấy tờ hoặc khoảng cách từ chỗ đang đứng không có nút này.
Quản trị viên xem ở Quản trị, mục Sen nói sai: chép cả danh sách đưa cho người sửa, xong câu nào bấm xóa câu đó. Danh sách không cho biết ai gửi. Mỗi người 20 câu một ngày; tự xóa sau 90 ngày.
Lên web chính: chạy `supabase/proposals/sen_wrong.sql` trên Production, đổi `saiRoi: true` trong `js/core/config.js`, rồi mới đẩy mã.

## Tên địa điểm nói lệch

`js/services/sen-cho-nao.js` gom tên các khu (`js/data/khu-vuc.js`), mốc quen (`js/data/moc-macao.js`) và mọi nơi trên bản đồ; `js/core/gan-am.js` so theo âm đọc nên "cam lùn", "hắc sau bản" vẫn ra Khu Cam Lùng, Hắc Sao Bản. Chạy trên máy, không tốn lượt AI.
Không đúng hẳn tên thì Sen nói là đang đoán; giống hai chỗ thì đưa cả hai. Câu có tên chỗ nhưng nói chuyện khác thì AI trả lời, kèm tên đúng trong phần thông tin gửi đi.
Dạy thêm cách gọi: ghi vào `khac` của khu đó, hoặc thêm một mốc vào `LANDMARKS`. Hai âm hay lẫn mà chưa nhận ra thì thêm vào bảng `CLOSE`, rồi thêm câu vào `tests/gan-am.test.mjs`.

## Tốc độ trả lời

- Hàm `sen` trả chữ dần khi ứng dụng gửi `stream: true`; ứng dụng bản cũ vẫn nhận trọn câu một lần.
- Thứ tự: `glm-5.4`, `deepseek-v4.1-flash-1214`, GPT (nếu có `SEN_GPT_KEY`). Model trước lỗi, hoặc im quá 2,7 giây (model vừa chậm trong 5 phút qua: 0,8 giây), thì hàm gọi thêm model sau, bên nào có chữ trước thì lấy. Tán gẫu quá 4 giây chưa có chữ thì ứng dụng dùng câu soạn sẵn.
- Mở bảng trò chuyện là ứng dụng gửi `{ warm: true }` để đánh thức hàm; việc này không tính lượt.
- Khi nói chuyện: ngừng nói 1,5 giây thì bảo máy chốt câu rồi gửi bản đã chốt (máy im thêm 1,2 giây thì gửi bản đang nghe). App xin máy 5 cách nghe, chọn cách có tên chỗ quen, rồi sửa tên chỗ và số xe bị chép theo âm (`js/core/sen-nghe.js`); các cách nghe khác gửi kèm cho AI trong `spoken`, và Sen đọc câu đầu ngay khi câu đó viết xong.
