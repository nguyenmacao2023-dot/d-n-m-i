/* =========================================================================
   [MODULE JS-1] KHO DỮ LIỆU TRUNG TÂM (MỖI PHẦN ĐỀU CÓ ÍT NHẤT 2 BÀI SINH ĐỘNG)
   ========================================================================= */
const DataStore = {
    MAPTILER_API_KEY: 'mv5jc9PYZPW89yBmn29t',

    CATEGORIES: [
        { key: 'Chợ Việt Macao', label: 'Chợ Việt Macao', icon: 'shopping-basket', img: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=450&q=80' },
        { key: 'Tin tức thời sự', label: 'Tin tức & Luật', icon: 'scale', img: 'https://images.unsplash.com/photo-1589254065878-42c9da997008?auto=format&fit=crop&w=450&q=80' },
        { key: 'Ẩm thực & Đồ ăn Việt', label: 'Ẩm thực Việt', icon: 'utensils', img: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=450&q=80' },
        { key: 'Tìm trọ', label: 'Tìm trọ', icon: 'home', img: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=450&q=80' },
        { key: 'Việc làm', label: 'Việc làm', icon: 'briefcase', img: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=450&q=80' },
        { key: 'Sửa chữa & Chuyển nhà', label: 'Sửa & Chuyển nhà', icon: 'wrench', img: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=450&q=80' },
        { key: 'Gửi đồ', label: 'Gửi đồ VN-MO', icon: 'package', img: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=450&q=80' },
        { key: 'Thanh lý đồ cũ', label: 'Thanh lý đồ', icon: 'recycle', img: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=450&q=80' },
        { key: 'Vé máy bay', label: 'Vé máy bay', icon: 'plane', img: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=450&q=80' },
        { key: 'Làm đẹp (Nail/Tóc/Spa)', label: 'Làm đẹp', icon: 'sparkles', img: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=450&q=80' },
        { key: 'Đồ công nghệ', label: 'Công nghệ', icon: 'smartphone', img: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=450&q=80' },
        { key: 'Thuốc & Mỹ phẩm', label: 'Thuốc & MP', icon: 'pill', img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=450&q=80' },
        { key: 'Gửi tiền', label: 'Gửi tiền', icon: 'banknote', img: 'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=450&q=80' },
        { key: 'Rao vặt', label: 'Rao vặt', icon: 'shopping-bag', img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=450&q=80' },
        { key: 'Chăm sóc sức khỏe', label: 'Sức khỏe', icon: 'heart-pulse', img: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=450&q=80' },
        { key: 'Dịch vụ & Giấy tờ', label: 'Giấy tờ/DV', icon: 'file-check', img: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=450&q=80' }
    ],

    // Danh sách "Món mới ra lò" (Cập nhật từng món trong ngày không spam cả sạp)
    freshDishes: [
        {
            id: 'fd1',
            name: 'Ốc hương xào bơ tỏi nóng hổi',
            stall: 'Sạp Gà Vịt & Ốc Taipa',
            price: 48,
            timeAgo: 'Vừa lên 12 phút trước',
            img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fd2',
            name: 'Chả cá Lã Vọng & Bún tươi mới ép',
            stall: 'Sạp Tam Trản Bán Đảo',
            price: 38,
            timeAgo: 'Vừa lên 28 phút trước',
            img: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fd3',
            name: 'Bánh cuốn nóng nhân thịt mộc nhĩ',
            stall: 'Bếp Việt Cô Ba Cotai',
            price: 32,
            timeAgo: 'Vừa lên 45 phút trước',
            img: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=400&q=80'
        }
    ],

    // Danh sách Flash Sale giới hạn suất
    flashSales: [
        {
            id: 'fs1',
            name: 'Gà ta luộc lá chanh (Xả cuối ngày)',
            stall: 'Sạp Gà Vịt Taipa',
            oldPrice: 95,
            newPrice: 68,
            totalSlots: 5,
            claimedSlots: 3,
            img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fs2',
            name: 'Combo Rau sạch + 500g Ba chỉ heo',
            stall: 'Chợ Việt Tam Trản',
            oldPrice: 62,
            newPrice: 44,
            totalSlots: 6,
            claimedSlots: 4,
            img: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80'
        }
    ],

    // Thực đơn của tiểu thương (để gạt tắt/mở nhanh)
    merchantMenu: [
        { id: 'mm1', name: 'Gà ta thả vườn làm sạch (Con ~1.4kg)', price: '95 MOP', inStock: true },
        { id: 'mm2', name: 'Vịt cỏ quay mắc mật', price: '88 MOP', inStock: true },
        { id: 'mm3', name: 'Ốc hương xào bơ tỏi (Mới thêm chiều nay)', price: '48 MOP', inStock: true },
        { id: 'mm4', name: 'Chân gà sả tắc hộp 500g', price: '35 MOP', inStock: false }
    ],

    // Mỗi chuyên mục chính đều có đủ 2 bài sinh động
    listings: [
        // 1. Chợ Việt Macao (2 bài)
        {
            id: 101,
            category: 'Chợ Việt Macao',
            area: 'Taipa',
            origin: 'Việt Nam',
            priceNum: 35,
            priceText: 'Từ 14 – 95 MOP',
            flashSale: true,
            bumpedText: 'Vừa làm mới 15 phút trước',
            hours: '07:00 – 22:30 (Mở cửa hằng ngày)',
            locationText: 'Khu Nova City, Taipa',
            contact: 'WeChat: choviet_taipa • SĐT: +853 6288 1920',
            image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=450&q=80',
            title: 'Sạp Gà Vịt & Rau Cá Tươi Taipa: Sáng có gà vịt, chiều mới về thêm ốc hương!',
            desc: 'Chuyên gà ta, vịt cỏ làm sạch trong ngày, rau muống Đà Lạt, cá lóc đồng và gia vị Việt đầy đủ. Chiều nay sạp mới nhập thêm mẻ ốc hương và ốc bươu tươi sống. Nhắn Zalo/WeChat chốt đơn ship tận cửa.'
        },
        {
            id: 102,
            category: 'Chợ Việt Macao',
            area: 'Bán đảo Macao',
            origin: 'Việt Nam',
            priceNum: 28,
            priceText: 'Từ 12 – 85 MOP',
            flashSale: false,
            bumpedText: 'Làm mới 1 giờ trước',
            hours: '06:30 – 21:30 (Mở cửa hằng ngày)',
            locationText: 'Chợ Tam Trản, Bán đảo Macao',
            contact: 'WeChat: choviet_bando • SĐT: +853 6301 5542',
            image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=450&q=80',
            title: 'Gian Chợ Việt Tam Trản: Rau thơm, thịt ba chỉ nóng, gạo ST25 & đồ khô',
            desc: 'Mở cửa từ 6h30 sáng phục vụ anh chị em đi làm sớm. Có nhận nhặt rau, thái thịt và làm sạch cá miễn phí trước khi giao.'
        },

        // 2. Tin tức thời sự & Pháp luật (2 bài)
        {
            id: 201,
            category: 'Tin tức thời sự',
            area: 'Bán đảo Macao',
            origin: 'Việt Nam',
            priceNum: 0,
            priceText: 'Pháp luật • Lưu ý',
            flashSale: false,
            bumpedText: 'Ghim cộng đồng',
            hours: 'Cập nhật quy định xuất nhập cảnh',
            locationText: 'Cửa khẩu Việt Nam – Macao',
            contact: 'Nguồn: Quy định quản lý thuế & xuất nhập cảnh',
            image: 'https://images.unsplash.com/photo-1589254065878-42c9da997008?auto=format&fit=crop&w=450&q=80',
            title: 'Lưu ý pháp luật người Việt ở nước ngoài: Nợ thuế có thể bị tạm hoãn xuất cảnh',
            desc: 'Cá nhân hoặc người đại diện theo pháp luật còn nợ tiền thuế, tiền phạt vi phạm hành chính về thuế chưa hoàn thành có thể bị tạm hoãn xuất cảnh cho đến khi nộp đủ ngân sách.'
        },
        {
            id: 202,
            category: 'Tin tức thời sự',
            area: 'Taipa',
            origin: 'Việt Nam',
            priceNum: 0,
            priceText: 'Hải quan • Quà >10tr',
            flashSale: false,
            bumpedText: 'Cập nhật hôm nay',
            hours: 'Quy định hành lý qua cửa khẩu',
            locationText: 'Sân bay & Cửa khẩu nhập cảnh VN',
            contact: 'Lưu ý khai báo hải quan đầy đủ',
            image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=450&q=80',
            title: 'Mang quà biếu giá trị trên 10 triệu đồng về nước: Không khai báo dễ bị phạt',
            desc: 'Hành lý và quà biếu mang theo khi nhập cảnh Việt Nam vượt định mức miễn thuế 10 triệu đồng cần kê khai hải quan để tránh bị xử phạt hành chính.'
        },

        // 3. Ẩm thực & Đồ ăn Việt (2 bài)
        {
            id: 301,
            category: 'Ẩm thực & Đồ ăn Việt',
            area: 'Bán đảo Macao',
            origin: 'Việt Nam',
            priceNum: 42,
            priceText: '35 – 55 MOP',
            flashSale: true,
            bumpedText: 'Vừa làm mới 30 phút trước',
            hours: '07:30 – 22:00',
            locationText: 'Tam Trản, Bán đảo Macao',
            contact: 'WeChat: cobasaigon_mo • SĐT: +853 6288 1920',
            image: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=450&q=80',
            title: 'Quán Phở Bò & Bánh Mì Chả Lụa Sài Gòn – Giao nóng tận nơi khu Bán đảo',
            desc: 'Nước dùng hầm xương 12 tiếng chuẩn vị Sài Gòn, bánh mì giòn rụm đầy ắp chả lụa, pate, đồ chua.'
        },
        {
            id: 302,
            category: 'Ẩm thực & Đồ ăn Việt',
            area: 'Cotai',
            origin: 'Việt Nam',
            priceNum: 48,
            priceText: '45 – 65 MOP',
            flashSale: false,
            bumpedText: 'Làm mới 2 giờ trước',
            hours: '10:30 – 23:30',
            locationText: 'Gần khu Cotai Strip',
            contact: 'WeChat: bepviet_cotai • SĐT: +853 6612 9901',
            image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=450&q=80',
            title: 'Cơm Tấm Sườn Bì Chả & Bún Đậu Mắm Tôm Hà Nội – Ship đêm cho anh chị em tăng ca',
            desc: 'Phục vụ bữa trưa và bữa khuya đến 23h30, sườn nướng mật ong mềm thơm kèm mắm tôm pha sẵn.'
        },

        // 4. Tìm trọ (2 bài)
        {
            id: 401,
            category: 'Tìm trọ',
            area: 'Taipa',
            origin: 'Macao',
            priceNum: 2600,
            priceText: '2.600 MOP/tháng',
            flashSale: false,
            bumpedText: 'Làm mới 40 phút trước',
            hours: 'Xem phòng sau 18:00 hằng ngày',
            locationText: 'Block 6, Nova City, Taipa',
            contact: 'WeChat: lananh_taipa92 • SĐT: +853 6281 7740',
            image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=450&q=80',
            title: 'Tìm 1 bạn nữ ở ghép phòng Master sạch đẹp tại Nova City Taipa, đủ nội thất',
            desc: 'Phòng rộng thoáng có cửa sổ lớn, máy giặt, bếp nấu ăn thoải mái, ngay trạm xe bus đi Cotai rất tiện.'
        },
        {
            id: 402,
            category: 'Tìm trọ',
            area: 'Bán đảo Macao',
            origin: 'Macao',
            priceNum: 2200,
            priceText: '2.200 MOP/tháng',
            flashSale: false,
            bumpedText: 'Làm mới 3 giờ trước',
            hours: 'Dọn vào ở ngay',
            locationText: 'Khu Areia Preta, Bán đảo Macao',
            contact: 'WeChat: phongtro_mo • SĐT: +853 6554 1120',
            image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=450&q=80',
            title: 'Cho thuê phòng riêng 2 giường khu Areia Preta gần chợ Tam Trản, bao điện nước cơ bản',
            desc: 'Khu dân cư an ninh, thang máy, gần siêu thị và chợ Việt, phù hợp cặp đôi hoặc 2 bạn đi làm.'
        },

        // 5. Sửa chữa & Chuyển nhà (2 bài)
        {
            id: 501,
            category: 'Sửa chữa & Chuyển nhà',
            area: 'Taipa',
            origin: 'Macao',
            priceNum: 250,
            priceText: 'Từ 250 MOP',
            flashSale: false,
            bumpedText: 'Làm mới 50 phút trước',
            hours: '08:00 – 21:00',
            locationText: 'Phục vụ toàn Macao & Taipa',
            contact: 'SĐT: +853 6519 4410 • WeChat: suanha_mo88',
            image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=450&q=80',
            title: 'Đội xe tải nhỏ chuyển phòng trọ, tháo lắp máy lạnh & sửa điện nước tại Macao',
            desc: 'Hỗ trợ bốc xếp trọn gói, vệ sinh máy lạnh, thay khóa cửa, thông tắc bồn rửa có mặt sau 30 phút.'
        },
        {
            id: 502,
            category: 'Sửa chữa & Chuyển nhà',
            area: 'Bán đảo Macao',
            origin: 'Việt Nam',
            priceNum: 150,
            priceText: 'Từ 150 MOP',
            flashSale: false,
            bumpedText: 'Làm mới 4 giờ trước',
            hours: '09:00 – 20:00',
            locationText: 'Bán đảo Macao & Coloane',
            contact: 'WeChat: thoviet_macao • SĐT: +853 6390 8821',
            image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=450&q=80',
            title: 'Thợ Việt nhận sửa máy giặt, tủ lạnh, thay bóng đèn & lắp kệ gia đình giá bình dân',
            desc: 'Báo giá trước khi làm, bảo hành chu đáo cho bà con đồng hương.'
        },

        // 6. Việc làm (2 bài)
        {
            id: 601,
            category: 'Việc làm',
            area: 'Cotai',
            origin: 'Macao',
            priceNum: 13500,
            priceText: '13.500 MOP/tháng',
            flashSale: false,
            bumpedText: 'Làm mới 1 giờ trước',
            hours: 'Làm theo ca 8 tiếng',
            locationText: 'Khu nghỉ dưỡng Cotai',
            contact: 'WeChat: hr_vietmacao • SĐT: +853 6881 2034',
            image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=450&q=80',
            title: 'Tuyển 3 nhân viên phụ bếp & phục vụ nhà hàng Việt tại Cotai (Bao ăn ca + Hỗ trợ nhà ở)',
            desc: 'Không yêu cầu tiếng Quảng quá giỏi, ưu tiên nhanh nhẹn, chịu khó, có thưởng chuyên cần hằng tháng.'
        },
        {
            id: 602,
            category: 'Việc làm',
            area: 'Taipa',
            origin: 'Việt Nam',
            priceNum: 65,
            priceText: '65 MOP/giờ',
            flashSale: false,
            bumpedText: 'Làm mới 2 giờ trước',
            hours: 'Ca linh hoạt cuối tuần',
            locationText: 'Taipa & Bán đảo Macao',
            contact: 'WeChat: parttime_mo • SĐT: +853 6211 9402',
            image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=450&q=80',
            title: 'Tuyển cộng tác viên giao hàng đi chợ & dọn dẹp theo giờ khu Taipa (Lương nhận trong ngày)',
            desc: 'Phù hợp các bạn muốn kiếm thêm thu nhập ngoài giờ hành chính, thanh toán tiền mặt hoặc MPay ngay sau ca.'
        }
    ],

    // Thực phẩm trong tab Đi chợ online
    MARKET_PRODUCTS: [
        {
            id: 'm1',
            aisle: 'Rau củ tươi',
            priceMop: 14,
            oldPriceMop: 18,
            unit: 'Bó 500g',
            badge: 'Tươi sáng nay',
            img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=450&q=80',
            name: 'Rau muống & Cải ngọt Đà Lạt tươi',
            desc: 'Rau non mướt nhập chuyến sáng sớm, không dập nát.'
        },
        {
            id: 'm2',
            aisle: 'Thịt & Trứng',
            priceMop: 42,
            oldPriceMop: 48,
            unit: 'Khay 500g',
            badge: 'Bán chạy',
            img: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=450&q=80',
            name: 'Thịt ba chỉ heo rút sườn tươi',
            desc: 'Thịt nóng trong ngày, hỗ trợ thái sẵn miếng vừa ăn.'
        },
        {
            id: 'm3',
            aisle: 'Đồ ăn vặt & Chế biến',
            priceMop: 48,
            oldPriceMop: 55,
            unit: 'Phần 600g',
            badge: 'Mới lên chiều nay',
            img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=450&q=80',
            name: 'Ốc hương xào bơ tỏi / Hấp sả ớt',
            desc: 'Mẻ ốc tươi vừa cập bến chiều nay, kèm nước chấm gừng sả.'
        },
        {
            id: 'm4',
            aisle: 'Thịt & Trứng',
            priceMop: 95,
            oldPriceMop: 110,
            unit: 'Con ~1.4kg',
            badge: 'Gà ta chuẩn',
            img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=450&q=80',
            name: 'Gà ta thả vườn làm sạch (Kèm lá chanh)',
            desc: 'Hỗ trợ chặt sẵn hoặc để nguyên con luộc cúng/ăn gia đình.'
        },
        {
            id: 'm5',
            aisle: 'Cá & Hải sản',
            priceMop: 55,
            oldPriceMop: 65,
            unit: 'Con ~800g',
            badge: 'Làm sạch miễn phí',
            img: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=450&q=80',
            name: 'Cá lóc đồng & Cá diêu hồng tươi sống',
            desc: 'Đánh vảy, làm sạch ruột sẵn để kho tộ hoặc nấu canh chua.'
        },
        {
            id: 'm6',
            aisle: 'Combo Bữa Cơm',
            priceMop: 88,
            oldPriceMop: 112,
            unit: 'Set 2-3 người',
            badge: 'Tiết kiệm 24 MOP',
            img: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=450&q=80',
            name: 'Combo Bữa Cơm Quê (Cá kho + Canh chua + Rau)',
            desc: 'Đủ nguyên liệu sơ chế sẵn cho bữa cơm gia đình 3 người.'
        }
    ],

    // Địa điểm trên bản đồ (Mỗi loại có 2 điểm)
    mapPlaces: [
        { id: 1, type: 'Chợ Việt Macao', lat: 22.1578, lng: 113.5565, hours: '07:00 – 22:30', contact: '+853 6288 1920', name: 'Sạp Gà Vịt & Chợ Việt Taipa', addr: 'Khu Nova City, Taipa' },
        { id: 2, type: 'Chợ Việt Macao', lat: 22.2015, lng: 113.5462, hours: '06:30 – 21:30', contact: '+853 6301 5542', name: 'Gian Chợ Việt Tam Trản', addr: 'Tam Trản, Bán đảo Macao' },
        { id: 3, type: 'Ẩm thực Việt', lat: 22.1992, lng: 113.5498, hours: '07:30 – 22:00', contact: '+853 6288 1920', name: 'Quán Phở & Bánh Mì Sài Gòn', addr: 'Trung tâm Bán đảo Macao' },
        { id: 4, type: 'Ẩm thực Việt', lat: 22.1489, lng: 113.5655, hours: '10:30 – 23:30', contact: '+853 6612 9901', name: 'Bếp Việt Cơm Tấm & Bún Đậu Cotai', addr: 'Gần Cotai Strip' },
        { id: 5, type: 'Tìm trọ', lat: 22.2085, lng: 113.5535, hours: '09:00 – 21:00', contact: '+853 6281 7740', name: 'Khu Trọ Cộng Đồng Areia Preta', addr: 'Bán đảo Macao' },
        { id: 6, type: 'Tìm trọ', lat: 22.1560, lng: 113.5550, hours: '18:00 – 21:30', contact: '+853 6554 1120', name: 'Căn Hộ Ở Ghép Nova City', addr: 'Taipa, Macao' },
        { id: 7, type: 'Gửi đồ', lat: 22.1482, lng: 113.5690, hours: '09:00 – 20:30', contact: '+853 6312 5580', name: 'Điểm Gửi Hàng Việt - MO (Cotai)', addr: 'Khu vực Cotai, Macao' },
        { id: 8, type: 'Gửi đồ', lat: 22.2040, lng: 113.5480, hours: '09:00 – 20:00', contact: '+853 6399 1029', name: 'Chuyển Phát Nhanh Bán Đảo', addr: 'Gần cửa khẩu Quan闸' }
    ],

    // Đánh giá & Bản tin cộng đồng
    bulletinReviews: [
        { id: 1, target: 'Sạp Gà Vịt & Ốc Taipa', stars: 5, rtype: 'quality', author: 'Minh Khôi', comment: 'Sáng đặt gà ta làm sạch, chiều thấy báo có món mới ốc hương đặt thêm ăn cực tươi và ngọt thịt.' },
        { id: 2, target: 'Tin tức thời sự • Pháp luật', stars: 5, rtype: 'fast', author: 'Thanh Hương', comment: 'Thông tin hữu ích về quy định nợ thuế tạm hoãn xuất cảnh và khai báo hải quan quà biếu >10 triệu.' },
        { id: 3, target: 'Quán Phở & Bánh Mì Sài Gòn', stars: 5, rtype: 'price', author: 'Đức Anh', comment: 'Bánh mì giòn, phở nóng giao nhanh mà giá rất hợp lý cho anh em đi làm.' },
        { id: 4, target: 'Đội Xe Tải Chuyển Nhà Taipa', stars: 4, rtype: 'fast', author: 'Ngọc Mai', comment: 'Chuyển phòng trọ nhanh gọn, nhiệt tình hỗ trợ tháo lắp máy lạnh.' }
    ],

    orders: [
        { code: 'CV-8821', item: '[Sạp Taipa] Gà ta làm sạch + Rau muống + Ốc hương', total: '157 MOP', step: 1 },
        { code: 'FS-04', item: '[Giữ suất Flash Sale] Gà ta luộc lá chanh (68 MOP)', total: '68 MOP', step: 0 }
    ],

    pendingApprovals: [
        { id: 'ap1', shop: 'Sạp Bánh Tráng Trộn & Trà Tắc Cô Tư', area: 'Taipa', contact: '+853 6299 4412' },
        { id: 'ap2', shop: 'Tiệm Tóc & Nail Việt Xinh', area: 'Bán đảo Macao', contact: '+853 6388 7710' }
    ]
};
