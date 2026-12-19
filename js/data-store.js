/* =========================================================================
   [MODULE JS-1] KHO DỮ LIỆU TRUNG TÂM (ĐẦY ĐỦ 16 DANH MỤC, ĐI CHỢ & 3 GIAN HÀNG)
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

    // 10 GIAN HÀNG CHUYÊN BIỆT ĐẦY ĐỦ DỮ LIỆU
    STALLS: [
        {
            id: 'stall-rau',
            name: 'Gian 1: Sạp Rau Củ & Trứng Taipa',
            area: 'Taipa',
            hours: '07:00 – 22:30',
            badge: 'Rau sạch & Trứng',
            summary: 'Rau muống, cải ngọt, bí xanh, cà chua, trứng gà ta & trứng vịt lộn.'
        },
        {
            id: 'stall-thit',
            name: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản',
            area: 'Bán đảo Macao',
            hours: '06:30 – 21:30',
            badge: 'Thịt nóng mỗi sáng',
            summary: 'Ba chỉ heo rút sườn, gà ta thả vườn, sườn non & thịt băm tươi.'
        },
        {
            id: 'stall-haisan',
            name: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai',
            area: 'Cotai',
            hours: '08:00 – 23:00',
            badge: 'Tươi sống & Combo',
            summary: 'Cá lóc đồng, tôm sú, ốc hương xào bơ tỏi & combo bữa cơm gia đình.'
        },
        {
            id: 'stall-giavi',
            name: 'Gian 4: Tạp Hóa & Gia Vị Việt',
            area: 'Tam Trản',
            hours: '07:30 – 22:00',
            badge: 'Hàng Việt chính hãng',
            summary: 'Nước mắm Phú Quốc, tương ớt, mì tôm, bún khô, miến dong & gia vị nấu phở.'
        },
        {
            id: 'stall-amthuc',
            name: 'Gian 5: Bếp Việt & Đồ Ăn Nóng',
            area: 'Taipa',
            hours: '10:00 – 23:30',
            badge: 'Nóng hổi giao nhanh',
            summary: 'Phở bò tái chín, bún bò Huế, cơm tấm sườn bì chả & bánh mì pate.'
        },
        {
            id: 'stall-traicay',
            name: 'Gian 6: Trái Cây Tươi & Nước Ép',
            area: 'Bán đảo Macao',
            hours: '08:00 – 22:00',
            badge: 'Nhập mới mỗi ngày',
            summary: 'Xoài cát Hòa Lộc, bưởi da xanh, sầu riêng, chanh leo & nước ép nguyên chất.'
        },
        {
            id: 'stall-dongo',
            name: 'Gian 7: Đồ Khô & Đặc Sản Quê Hương',
            area: 'Cotai',
            hours: '08:30 – 21:30',
            badge: 'Đặc sản 3 miền',
            summary: 'Chả lụa Ước Lễ, nem chua, tôm khô, cá khô, măng khô & hạt điều rang.'
        },
        {
            id: 'stall-anvat',
            name: 'Gian 8: Ăn Vặt & Trà Sữa Việt',
            area: 'Tam Trản',
            hours: '11:00 – 23:59',
            badge: 'Món hot cộng đồng',
            summary: 'Bánh tráng trộn, chân gà sả tắc, chè thái & cà phê sữa đá.'
        },
        {
            id: 'stall-tienich',
            name: 'Gian 9: Hóa Phẩm & Đồ Dùng Gia Đình',
            area: 'Taipa',
            hours: '07:00 – 22:00',
            badge: 'Giá bình dân',
            summary: 'Nước giặt, nước rửa chén, giấy ăn, dầu gội & vật dụng sinh hoạt.'
        },
        {
            id: 'stall-suckhoe',
            name: 'Gian 10: Dược Phẩm & Chăm Sóc Sức Khỏe',
            area: 'Bán đảo Macao',
            hours: '08:00 – 22:00',
            badge: 'Tư vấn miễn phí',
            summary: 'Dầu gió, vitamin, khẩu trang, băng cá nhân & mỹ phẩm thông dụng.'
        }
    ],

    // Món mới ra lò
    freshDishes: [
        {
            id: 'fd1',
            name: 'Ốc hương xào bơ tỏi nóng hổi',
            stall: 'Gian 3: Sạp Hải Sản Cotai',
            price: 48,
            timeAgo: 'Vừa lên 12 phút trước',
            img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fd2',
            name: 'Chả cá Lã Vọng & Bún tươi mới ép',
            stall: 'Gian 2: Sạp Thịt & Gia Cầm',
            price: 38,
            timeAgo: 'Vừa lên 28 phút trước',
            img: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fd3',
            name: 'Rau muống Đà Lạt & Trứng gà ta mới về',
            stall: 'Gian 1: Sạp Rau Củ & Trứng',
            price: 25,
            timeAgo: 'Vừa lên 45 phút trước',
            img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=400&q=80'
        }
    ],

    // Flash Sale giới hạn suất
    flashSales: [
        {
            id: 'fs1',
            name: 'Gà ta luộc lá chanh (Xả cuối ngày)',
            stall: 'Gian 2: Sạp Thịt & Gia Cầm',
            oldPrice: 95,
            newPrice: 68,
            totalSlots: 5,
            claimedSlots: 3,
            img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=400&q=80'
        },
        {
            id: 'fs2',
            name: 'Combo Rau sạch + 10 Trứng gà ta',
            stall: 'Gian 1: Sạp Rau Củ & Trứng',
            oldPrice: 44,
            newPrice: 30,
            totalSlots: 6,
            claimedSlots: 4,
            img: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80'
        }
    ],

    // Thực đơn của tiểu thương
    merchantMenu: [
        { id: 'mm1', name: 'Gà ta thả vườn làm sạch (Con ~1.4kg)', price: '95 MOP', inStock: true },
        { id: 'mm2', name: 'Rau muống & Cải ngọt Đà Lạt (Bó 500g)', price: '14 MOP', inStock: true },
        { id: 'mm3', name: 'Ốc hương xào bơ tỏi (Mới thêm chiều nay)', price: '48 MOP', inStock: true },
        { id: 'mm4', name: 'Trứng gà ta & Trứng vịt lộn (Vỉ 10 quả)', price: '24 MOP', inStock: true }
    ],

    // ĐỦ 2 BÀI VIẾT MẪU CHO CẢ 16 DANH MỤC CỘNG ĐỒNG (32 BÀI)
    listings: [
        // 1. Chợ Việt Macao
        {
            id: 101, category: 'Chợ Việt Macao', area: 'Taipa', origin: 'Việt Nam', priceNum: 35, priceText: 'Từ 14 – 95 MOP',
            flashSale: true, bumpedText: 'Vừa làm mới 15 phút trước', hours: '07:00 – 22:30',
            contact: 'WeChat: choviet_taipa • SĐT: +853 6288 1920',
            image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=450&q=80',
            title: 'Gian 1 & 2 Chợ Việt Taipa: Sáng về đủ rau muống, cải ngọt, trứng gà ta & ba chỉ heo',
            desc: 'Nhận nhặt rau, thái thịt, làm sạch cá miễn phí trước khi giao tận nhà khu Taipa & Cotai.'
        },
        {
            id: 102, category: 'Chợ Việt Macao', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 28, priceText: 'Từ 12 – 85 MOP',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: '06:30 – 21:30',
            contact: 'WeChat: choviet_bando • SĐT: +853 6301 5542',
            image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=450&q=80',
            title: 'Sạp Thực Phẩm Việt Tam Trản: Cá lóc đồng, tôm sú, ốc hương & gia vị nấu phở',
            desc: 'Mở cửa từ 6h30 sáng phục vụ anh chị em đi làm sớm, có combo bữa cơm tiết kiệm.'
        },

        // 2. Tin tức thời sự
        {
            id: 201, category: 'Tin tức thời sự', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 0, priceText: 'Pháp luật • Lưu ý',
            flashSale: false, bumpedText: 'Ghim cộng đồng', hours: 'Cập nhật xuất nhập cảnh',
            contact: 'Nguồn: Quy định quản lý thuế & xuất nhập cảnh',
            image: 'https://images.unsplash.com/photo-1589254065878-42c9da997008?auto=format&fit=crop&w=450&q=80',
            title: 'Lưu ý pháp luật người Việt ở nước ngoài: Nợ thuế có thể bị tạm hoãn xuất cảnh',
            desc: 'Cá nhân còn nợ tiền thuế, tiền phạt hành chính về thuế chưa hoàn thành có thể bị tạm hoãn xuất cảnh.'
        },
        {
            id: 202, category: 'Tin tức thời sự', area: 'Taipa', origin: 'Việt Nam', priceNum: 0, priceText: 'Hải quan • Quà >10tr',
            flashSale: false, bumpedText: 'Cập nhật hôm nay', hours: 'Quy định hành lý qua cửa khẩu',
            contact: 'Lưu ý khai báo hải quan đầy đủ',
            image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=450&q=80',
            title: 'Mang quà biếu giá trị trên 10 triệu đồng về nước: Không khai báo dễ bị phạt',
            desc: 'Hành lý và quà biếu vượt định mức miễn thuế 10 triệu đồng cần kê khai hải quan khi nhập cảnh Việt Nam.'
        },

        // 3. Ẩm thực & Đồ ăn Việt
        {
            id: 301, category: 'Ẩm thực & Đồ ăn Việt', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 42, priceText: '35 – 55 MOP',
            flashSale: true, bumpedText: 'Vừa làm mới 30 phút trước', hours: '07:30 – 22:00',
            contact: 'WeChat: cobasaigon_mo • SĐT: +853 6288 1920',
            image: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=450&q=80',
            title: 'Quán Phở Bò & Bánh Mì Chả Lụa Sài Gòn – Giao nóng tận nơi khu Bán đảo',
            desc: 'Nước dùng hầm xương 12 tiếng chuẩn vị Sài Gòn, bánh mì giòn rụm đầy ắp chả lụa, pate.'
        },
        {
            id: 302, category: 'Ẩm thực & Đồ ăn Việt', area: 'Cotai', origin: 'Việt Nam', priceNum: 48, priceText: '45 – 65 MOP',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: '10:30 – 23:30',
            contact: 'WeChat: bepviet_cotai • SĐT: +853 6612 9901',
            image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=450&q=80',
            title: 'Cơm Tấm Sườn Bì Chả & Bún Đậu Mắm Tôm Hà Nội – Ship đêm cho anh chị em tăng ca',
            desc: 'Phục vụ bữa trưa và bữa khuya đến 23h30, sườn nướng mật ong mềm thơm.'
        },

        // 4. Tìm trọ
        {
            id: 401, category: 'Tìm trọ', area: 'Taipa', origin: 'Macao', priceNum: 2600, priceText: '2.600 MOP/tháng',
            flashSale: false, bumpedText: 'Làm mới 40 phút trước', hours: 'Xem phòng sau 18:00',
            contact: 'WeChat: lananh_taipa92 • SĐT: +853 6281 7740',
            image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=450&q=80',
            title: 'Tìm 1 bạn nữ ở ghép phòng Master sạch đẹp tại Nova City Taipa, đủ nội thất',
            desc: 'Phòng rộng thoáng có cửa sổ lớn, máy giặt, bếp nấu ăn thoải mái, ngay trạm xe bus.'
        },
        {
            id: 402, category: 'Tìm trọ', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 2200, priceText: '2.200 MOP/tháng',
            flashSale: false, bumpedText: 'Làm mới 3 giờ trước', hours: 'Dọn vào ở ngay',
            contact: 'WeChat: phongtro_mo • SĐT: +853 6554 1120',
            image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=450&q=80',
            title: 'Cho thuê phòng riêng 2 giường khu Areia Preta gần chợ Tam Trản, bao điện nước cơ bản',
            desc: 'Khu dân cư an ninh, thang máy, gần siêu thị và chợ Việt, phù hợp cặp đôi hoặc 2 bạn đi làm.'
        },

        // 5. Việc làm
        {
            id: 601, category: 'Việc làm', area: 'Cotai', origin: 'Macao', priceNum: 13500, priceText: '13.500 MOP/tháng',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: 'Ca 8 tiếng',
            contact: 'WeChat: hr_vietmacao • SĐT: +853 6881 2034',
            image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=450&q=80',
            title: 'Tuyển 3 nhân viên phụ bếp & phục vụ nhà hàng Việt tại Cotai (Bao ăn ca + Hỗ trợ nhà ở)',
            desc: 'Ưu tiên nhanh nhẹn, chịu khó, có thưởng chuyên cần hằng tháng.'
        },
        {
            id: 602, category: 'Việc làm', area: 'Taipa', origin: 'Việt Nam', priceNum: 65, priceText: '65 MOP/giờ',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: 'Ca linh hoạt cuối tuần',
            contact: 'WeChat: parttime_mo • SĐT: +853 6211 9402',
            image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=450&q=80',
            title: 'Tuyển cộng tác viên giao hàng đi chợ & dọn dẹp theo giờ khu Taipa (Nhận lương trong ngày)',
            desc: 'Thanh toán tiền mặt hoặc MPay ngay sau ca làm việc.'
        },

        // 6. Sửa chữa & Chuyển nhà
        {
            id: 501, category: 'Sửa chữa & Chuyển nhà', area: 'Taipa', origin: 'Macao', priceNum: 250, priceText: 'Từ 250 MOP',
            flashSale: false, bumpedText: 'Làm mới 50 phút trước', hours: '08:00 – 21:00',
            contact: 'SĐT: +853 6519 4410 • WeChat: suanha_mo88',
            image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=450&q=80',
            title: 'Đội xe tải nhỏ chuyển phòng trọ, tháo lắp máy lạnh & sửa điện nước tại Macao',
            desc: 'Hỗ trợ bốc xếp trọn gói, vệ sinh máy lạnh, có mặt sau 30 phút.'
        },
        {
            id: 502, category: 'Sửa chữa & Chuyển nhà', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 150, priceText: 'Từ 150 MOP',
            flashSale: false, bumpedText: 'Làm mới 4 giờ trước', hours: '09:00 – 20:00',
            contact: 'WeChat: thoviet_macao • SĐT: +853 6390 8821',
            image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=450&q=80',
            title: 'Thợ Việt nhận sửa máy giặt, tủ lạnh, thay khóa cửa & lắp kệ gia đình giá bình dân',
            desc: 'Báo giá trước khi làm, bảo hành chu đáo cho bà con đồng hương.'
        },

        // 7. Gửi đồ
        {
            id: 701, category: 'Gửi đồ', area: 'Cotai', origin: 'Việt Nam', priceNum: 35, priceText: '35 MOP/kg',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: '09:00 – 20:30',
            contact: 'WeChat: guihang_vnmo • SĐT: +853 6312 5580',
            image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=450&q=80',
            title: 'Chuyển phát nhanh hàng hóa, thực phẩm khô, mỹ phẩm từ Việt Nam sang Macao 2-3 ngày',
            desc: 'Nhận gom hàng tại Hà Nội & TP.HCM, giao tận tay tại Taipa, Cotai và Bán đảo.'
        },
        {
            id: 702, category: 'Gửi đồ', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 40, priceText: '40 MOP/kg',
            flashSale: false, bumpedText: 'Làm mới 3 giờ trước', hours: '09:00 – 20:00',
            contact: 'WeChat: shipvevn_mo • SĐT: +853 6399 1029',
            image: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&w=450&q=80',
            title: 'Nhận gửi quà biếu, quần áo, đồ điện tử từ Macao về tận nhà tại Việt Nam bao thủ tục',
            desc: 'Có mã vận đơn theo dõi hành trình rõ ràng, đóng gói miễn phí.'
        },

        // 8. Thanh lý đồ cũ
        {
            id: 801, category: 'Thanh lý đồ cũ', area: 'Taipa', origin: 'Macao', priceNum: 180, priceText: '180 MOP',
            flashSale: true, bumpedText: 'Mới đăng 20 phút trước', hours: 'Xem đồ sau 17:00',
            contact: 'WeChat: thanhly_taipa • SĐT: +853 6244 8810',
            image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=450&q=80',
            title: 'Về nước thanh lý gấp nồi cơm điện tử, bếp từ đơn & bộ nồi inox còn mới 90%',
            desc: 'Tặng kèm chảo chống dính và rổ rá cho bạn nào qua lấy trọn bộ tại Nova City.'
        },
        {
            id: 802, category: 'Thanh lý đồ cũ', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 450, priceText: '450 MOP',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: 'Cả ngày',
            contact: 'WeChat: dogiadung_mo • SĐT: +853 6671 3309',
            image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=450&q=80',
            title: 'Thanh lý tủ lạnh mini 90L chạy êm tiết kiệm điện & quạt đứng điều khiển từ xa',
            desc: 'Phù hợp phòng trọ cá nhân, hỗ trợ gọi xe chở tận nơi.'
        },

        // 9. Vé máy bay
        {
            id: 901, category: 'Vé máy bay', area: 'Cotai', origin: 'Macao', priceNum: 1150, priceText: 'Từ 1.150 MOP',
            flashSale: true, bumpedText: 'Làm mới 35 phút trước', hours: 'Hỗ trợ 24/7',
            contact: 'WeChat: vemaybay_mo • SĐT: +853 6550 9912',
            image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=450&q=80',
            title: 'Vé máy bay thẳng Macao – Hà Nội / Đà Nẵng / TP.HCM giá ưu đãi kèm 20kg hành lý ký gửi',
            desc: 'Xuất vé chính hãng trong 5 phút, hỗ trợ đổi ngày bay và làm thủ tục online.'
        },
        {
            id: 902, category: 'Vé máy bay', area: 'Taipa', origin: 'Hồng Kông', priceNum: 980, priceText: 'Từ 980 MOP',
            flashSale: false, bumpedText: 'Làm mới 3 giờ trước', hours: '08:00 – 22:00',
            contact: 'WeChat: air_hkmo • SĐT: +853 6280 4115',
            image: 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=450&q=80',
            title: 'Combo vé bay từ Hồng Kông về Việt Nam + Vé xe bus xuyên biển Macao – Sân bay HK',
            desc: 'Tiết kiệm đến 30% chi phí cho anh chị em về phép cuối năm.'
        },

        // 10. Làm đẹp (Nail/Tóc/Spa)
        {
            id: 1001, category: 'Làm đẹp (Nail/Tóc/Spa)', area: 'Taipa', origin: 'Việt Nam', priceNum: 120, priceText: 'Từ 120 MOP',
            flashSale: true, bumpedText: 'Làm mới 1 giờ trước', hours: '10:00 – 21:00',
            contact: 'WeChat: nailxinh_taipa • SĐT: +853 6388 7710',
            image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=450&q=80',
            title: 'Tiệm Nail & Nối Mi Người Việt tại Taipa – Sơn gel bền đẹp, đính đá thiết kế theo yêu cầu',
            desc: 'Giảm 20% cho khách đặt lịch trước qua WeChat hoặc đi nhóm 2 người.'
        },
        {
            id: 1002, category: 'Làm đẹp (Nail/Tóc/Spa)', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 160, priceText: 'Từ 160 MOP',
            flashSale: false, bumpedText: 'Làm mới 4 giờ trước', hours: '10:30 – 21:30',
            contact: 'WeChat: spa_vietmo • SĐT: +853 6619 2048',
            image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=450&q=80',
            title: 'Gội đầu dưỡng sinh thảo dược, massage cổ vai gáy & chăm sóc da mặt chuyên sâu',
            desc: 'Không gian thư giãn yên tĩnh, kỹ thuật viên người Việt tận tâm.'
        },

        // 11. Đồ công nghệ
        {
            id: 1101, category: 'Đồ công nghệ', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 4200, priceText: '4.200 MOP',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: '11:00 – 21:00',
            contact: 'WeChat: tech_macao • SĐT: +853 6590 1122',
            image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=450&q=80',
            title: 'iPhone 15 Pro 256GB bản Macao 2 sim vật lý nguyên zin, pin 94%, đầy đủ hộp sạc',
            desc: 'Bao test thoải mái tại chỗ, tặng kèm ốp lưng và kính cường lực.'
        },
        {
            id: 1102, category: 'Đồ công nghệ', area: 'Taipa', origin: 'Trung Quốc', priceNum: 85, priceText: 'Từ 85 MOP',
            flashSale: false, bumpedText: 'Làm mới 5 giờ trước', hours: '10:00 – 22:00',
            contact: 'WeChat: phukien_taipa • SĐT: +853 6277 5031',
            image: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=450&q=80',
            title: 'Sạc dự phòng 20.000mAh sạc nhanh, tai nghe Bluetooth & sim data du lịch Macao - HK',
            desc: 'Giao nhanh trong 30 phút khu vực Taipa và Cotai.'
        },

        // 12. Thuốc & Mỹ phẩm
        {
            id: 1201, category: 'Thuốc & Mỹ phẩm', area: 'Bán đảo Macao', origin: 'Việt Nam', priceNum: 45, priceText: 'Từ 45 MOP',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: '09:00 – 21:00',
            contact: 'WeChat: thuocviet_mo • SĐT: +853 6341 9920',
            image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=450&q=80',
            title: 'Sẵn các loại thuốc cảm cúm, đau dạ dày, dầu gió xanh & vitamin tăng đề kháng từ VN',
            desc: 'Tư vấn tận tình cho anh chị em mới sang chưa quen thời tiết Macao.'
        },
        {
            id: 1202, category: 'Thuốc & Mỹ phẩm', area: 'Taipa', origin: 'Hồng Kông', priceNum: 190, priceText: 'Từ 190 MOP',
            flashSale: true, bumpedText: 'Làm mới 3 giờ trước', hours: '10:00 – 22:00',
            contact: 'WeChat: beauty_dutyfree • SĐT: +853 6290 7781',
            image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=450&q=80',
            title: 'Mỹ phẩm chính hãng DFS Macao: Kem chống nắng, serum dưỡng ẩm & nước hoa chiết',
            desc: 'Hàng chuẩn bill Duty Free, giá tốt hơn mua lẻ tại quầy.'
        },

        // 13. Gửi tiền
        {
            id: 1301, category: 'Gửi tiền', area: 'Taipa', origin: 'Việt Nam', priceNum: 3160, priceText: 'Tỉ giá 3.160 đ/MOP',
            flashSale: false, bumpedText: 'Cập nhật liên tục', hours: '08:00 – 23:00',
            contact: 'WeChat: chuyentien_uytin • SĐT: +853 6288 3091',
            image: 'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=450&q=80',
            title: 'Hỗ trợ chuyển tiền MOP / HKD về tài khoản ngân hàng Việt Nam nhận sau 3 phút',
            desc: 'Giao dịch trực tiếp hoặc qua MPay / BOC, tỉ giá minh bạch rõ ràng.'
        },
        {
            id: 1302, category: 'Gửi tiền', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 3255, priceText: 'Tỉ giá 3.255 đ/HKD',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: '09:00 – 22:00',
            contact: 'WeChat: exchange_bando • SĐT: +853 6610 5543',
            image: 'https://images.unsplash.com/photo-1554672723-b208dc851348?auto=format&fit=crop&w=450&q=80',
            title: 'Đổi tiền mặt VND – MOP – HKD – CNY khu vực Tam Trản & Cửa khẩu Quan闸',
            desc: 'Không thu phí ẩn, hỗ trợ giao tận nơi với số lượng lớn.'
        },

        // 14. Rao vặt
        {
            id: 1401, category: 'Rao vặt', area: 'Taipa', origin: 'Macao', priceNum: 90, priceText: '90 MOP',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: 'Cả ngày',
            contact: 'WeChat: raovat_taipa • SĐT: +853 6255 4419',
            image: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=450&q=80',
            title: 'Nhượng lại thẻ tập gym 2 tháng & xe đạp gấp gọn đi làm gần khu Nova City Taipa',
            desc: 'Xe chạy nhẹ, phanh ăn, gấp gọn bỏ cốp xe thoải mái.'
        },
        {
            id: 1402, category: 'Rao vặt', area: 'Coloane', origin: 'Việt Nam', priceNum: 55, priceText: '55 MOP',
            flashSale: false, bumpedText: 'Làm mới 4 giờ trước', hours: 'Cuối tuần',
            contact: 'WeChat: haisan_coloane • SĐT: +853 6377 1208',
            image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=450&q=80',
            title: 'Tổ chức BBQ bãi biển Hac Sa cuối tuần – Tìm thêm 3-4 bạn đồng hương giao lưu',
            desc: 'Chia đều chi phí đồ nướng và nước uống, vui vẻ kết nối cộng đồng.'
        },

        // 15. Chăm sóc sức khỏe
        {
            id: 1501, category: 'Chăm sóc sức khỏe', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 200, priceText: 'Từ 200 MOP',
            flashSale: false, bumpedText: 'Làm mới 2 giờ trước', hours: '09:00 – 19:00',
            contact: 'WeChat: hotroyte_mo • SĐT: +853 6512 8890',
            image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=450&q=80',
            title: 'Hỗ trợ phiên dịch tiếng Quảng - Việt đưa đi khám bệnh tại Bệnh viện Kiang Wu & Conde S. Januário',
            desc: 'Nhiệt tình, thông thạo thuật ngữ y tế, hỗ trợ lấy số và mua thuốc.'
        },
        {
            id: 1502, category: 'Chăm sóc sức khỏe', area: 'Taipa', origin: 'Việt Nam', priceNum: 150, priceText: '150 MOP/buổi',
            flashSale: false, bumpedText: 'Làm mới 5 giờ trước', hours: '14:00 – 21:00',
            contact: 'WeChat: bamhuyet_taipa • SĐT: +853 6289 3312',
            image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=450&q=80',
            title: 'Vật lý trị liệu, bấm huyệt giảm đau lưng & tê mỏi chân cho người đứng làm ca nhiều',
            desc: 'Nhận làm tại nhà khu Taipa hoặc tại phòng trị liệu.'
        },

        // 16. Dịch vụ & Giấy tờ
        {
            id: 1601, category: 'Dịch vụ & Giấy tờ', area: 'Bán đảo Macao', origin: 'Macao', priceNum: 300, priceText: 'Từ 300 MOP',
            flashSale: false, bumpedText: 'Làm mới 1 giờ trước', hours: '09:00 – 18:30',
            contact: 'WeChat: giayto_macao • SĐT: +853 6621 4409',
            image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=450&q=80',
            title: 'Tư vấn thủ tục gia hạn thẻ Blue Card, công chứng dịch thuật hồ sơ Việt – Trung – Anh',
            desc: 'Hỗ trợ điền form, đặt lịch hẹn cơ quan chức năng nhanh gọn.'
        },
        {
            id: 1602, category: 'Dịch vụ & Giấy tờ', area: 'Cotai', origin: 'Việt Nam', priceNum: 250, priceText: 'Từ 250 MOP',
            flashSale: false, bumpedText: 'Làm mới 3 giờ trước', hours: '09:00 – 20:00',
            contact: 'WeChat: visa_vietmo • SĐT: +853 6309 7751',
            image: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=450&q=80',
            title: 'Dịch vụ xin lý lịch tư pháp, giấy xác nhận độc thân & khai sinh cho người Việt tại Macao',
            desc: 'Theo dõi hồ sơ trọn gói đến khi nhận kết quả tận tay.'
        }
    ],

    // 9 MẶT HÀNG ĐI CHỢ PHÂN BỔ ĐỀU CHO 3 GIAN HÀNG (RAU TRỨNG / THỊT GIA CẦM / HẢI SẢN)
    MARKET_PRODUCTS: [
        // Gian 1: Sạp Rau Củ & Trứng Taipa (stall-rau)
        {
            id: 'm1',
            stallId: 'stall-rau',
            stallName: 'Gian 1: Sạp Rau Củ & Trứng Taipa',
            aisle: 'Rau củ tươi',
            priceMop: 14,
            oldPriceMop: 18,
            unit: 'Bó 500g',
            badge: 'Tươi sáng nay',
            img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=450&q=80',
            name: 'Rau muống & Cải ngọt Đà Lạt tươi',
            desc: 'Rau non mướt nhập chuyến sáng sớm, hỗ trợ nhặt sạch miễn phí.'
        },
        {
            id: 'm7',
            stallId: 'stall-rau',
            stallName: 'Gian 1: Sạp Rau Củ & Trứng Taipa',
            aisle: 'Rau củ tươi',
            priceMop: 16,
            oldPriceMop: 20,
            unit: 'Túi 1kg',
            badge: 'Rau củ sạch',
            img: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=450&q=80',
            name: 'Bí xanh, Cà chua & Hành ngò nấu canh',
            desc: 'Đủ bộ rau củ quả nấu canh hằng ngày, tươi giòn không dập.'
        },
        {
            id: 'm8',
            stallId: 'stall-rau',
            stallName: 'Gian 1: Sạp Rau Củ & Trứng Taipa',
            aisle: 'Thịt & Trứng',
            priceMop: 24,
            oldPriceMop: 28,
            unit: 'Vỉ 10 quả',
            badge: 'Trứng mới',
            img: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=450&q=80',
            name: 'Trứng gà ta thả vườn & Trứng vịt lộn',
            desc: 'Trứng mới tuyển chọn lòng đỏ đậm, thơm béo.'
        },

        // Gian 2: Sạp Thịt & Gia Cầm Tam Trản (stall-thit)
        {
            id: 'm2',
            stallId: 'stall-thit',
            stallName: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản',
            aisle: 'Thịt & Trứng',
            priceMop: 42,
            oldPriceMop: 48,
            unit: 'Khay 500g',
            badge: 'Thịt nóng',
            img: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=450&q=80',
            name: 'Thịt ba chỉ heo rút sườn tươi',
            desc: 'Thịt nóng trong ngày, hỗ trợ thái sẵn miếng kho hoặc rang cháy cạnh.'
        },
        {
            id: 'm4',
            stallId: 'stall-thit',
            stallName: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản',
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
            id: 'm9',
            stallId: 'stall-thit',
            stallName: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản',
            aisle: 'Thịt & Trứng',
            priceMop: 46,
            oldPriceMop: 54,
            unit: 'Khay 500g',
            badge: 'Sườn non ngon',
            img: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=450&q=80',
            name: 'Sườn non heo & Thịt nạc vai xay sẵn',
            desc: 'Chặt miếng vừa ăn để hầm canh bí hoặc xào chua ngọt.'
        },

        // Gian 3: Sạp Hải Sản & Đồ Tươi Cotai (stall-haisan)
        {
            id: 'm5',
            stallId: 'stall-haisan',
            stallName: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai',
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
            id: 'm3',
            stallId: 'stall-haisan',
            stallName: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai',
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
            id: 'm6',
            stallId: 'stall-haisan',
            stallName: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai',
            aisle: 'Combo Bữa Cơm',
            priceMop: 88,
            oldPriceMop: 112,
            unit: 'Set 2-3 người',
            badge: 'Tiết kiệm 24 MOP',
            img: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=450&q=80',
            name: 'Combo Bữa Cơm Quê (Cá kho + Canh chua + Rau)',
            desc: 'Đủ nguyên liệu sơ chế sẵn cho bữa cơm gia đình 3 người.'
        },
        // Gian 4: Tạp Hóa & Gia Vị Việt (stall-giavi)
        {
            id: 'm10',
            stallId: 'stall-giavi',
            stallName: 'Gian 4: Tạp Hóa & Gia Vị Việt',
            aisle: 'Đồ ăn vặt & Chế biến',
            priceMop: 26,
            oldPriceMop: 32,
            unit: 'Chai 500ml',
            badge: 'Hàng chuẩn VN',
            img: 'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=450&q=80',
            name: 'Nước mắm nhĩ truyền thống & Gia vị phở bò',
            desc: 'Đậm đà hương vị Việt, có sẵn mì tôm, bún khô và tương ớt.'
        },
        // Gian 5: Bếp Việt & Đồ Ăn Nóng (stall-amthuc)
        {
            id: 'm11',
            stallId: 'stall-amthuc',
            stallName: 'Gian 5: Bếp Việt & Đồ Ăn Nóng',
            aisle: 'Combo Bữa Cơm',
            priceMop: 45,
            oldPriceMop: 52,
            unit: 'Tô / Phần',
            badge: 'Nóng hổi',
            img: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=450&q=80',
            name: 'Phở bò tái nạm & Cơm tấm sườn bì chả',
            desc: 'Nấu nóng giao tận nơi khu Taipa, Cotai và Bán đảo.'
        },
        // Gian 6: Trái Cây Tươi & Nước Ép (stall-traicay)
        {
            id: 'm12',
            stallId: 'stall-traicay',
            stallName: 'Gian 6: Trái Cây Tươi & Nước Ép',
            aisle: 'Rau củ tươi',
            priceMop: 32,
            oldPriceMop: 38,
            unit: 'Hộp / Trái',
            badge: 'Ngọt thanh',
            img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=450&q=80',
            name: 'Xoài cát, Bưởi da xanh & Nước ép chanh leo',
            desc: 'Trái cây tuyển chọn mỗi ngày, ép nguyên chất không đường.'
        },
        // Gian 7: Đồ Khô & Đặc Sản Quê Hương (stall-dongo)
        {
            id: 'm13',
            stallId: 'stall-dongo',
            stallName: 'Gian 7: Đồ Khô & Đặc Sản Quê Hương',
            aisle: 'Đồ ăn vặt & Chế biến',
            priceMop: 58,
            oldPriceMop: 68,
            unit: 'Gói / Đòn',
            badge: 'Đặc sản',
            img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=450&q=80',
            name: 'Chả lụa Ước Lễ, Nem chua & Tôm khô loại 1',
            desc: 'Chuẩn vị quê nhà, đóng gói hút chân không sạch sẽ.'
        },
        // Gian 8: Ăn Vặt & Trà Sữa Việt (stall-anvat)
        {
            id: 'm14',
            stallId: 'stall-anvat',
            stallName: 'Gian 8: Ăn Vặt & Trà Sữa Việt',
            aisle: 'Đồ ăn vặt & Chế biến',
            priceMop: 28,
            oldPriceMop: 35,
            unit: 'Phần / Ly',
            badge: 'Hot trend',
            img: 'https://images.unsplash.com/photo-1554672723-b208dc851348?auto=format&fit=crop&w=450&q=80',
            name: 'Bánh tráng trộn, Chân gà sả tắc & Cà phê sữa đá',
            desc: 'Đồ ăn vặt và thức uống giải nhiệt buổi chiều & khuya.'
        },
        // Gian 9: Hóa Phẩm & Đồ Dùng Gia Đình (stall-tienich)
        {
            id: 'm15',
            stallId: 'stall-tienich',
            stallName: 'Gian 9: Hóa Phẩm & Đồ Dùng Gia Đình',
            aisle: 'Combo Bữa Cơm',
            priceMop: 36,
            oldPriceMop: 42,
            unit: 'Can / Gói',
            badge: 'Tiết kiệm',
            img: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=450&q=80',
            name: 'Nước giặt, Nước rửa chén & Giấy vệ sinh gia đình',
            desc: 'Đồ dùng thiết yếu giá tốt, giao kèm đơn đi chợ.'
        },
        // Gian 10: Dược Phẩm & Chăm Sóc Sức Khỏe (stall-suckhoe)
        {
            id: 'm16',
            stallId: 'stall-suckhoe',
            stallName: 'Gian 10: Dược Phẩm & Chăm Sóc Sức Khỏe',
            aisle: 'Combo Bữa Cơm',
            priceMop: 40,
            oldPriceMop: 48,
            unit: 'Hộp / Chai',
            badge: 'Sức khỏe',
            img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=450&q=80',
            name: 'Dầu gió, Vitamin C & Miếng dán giảm đau',
            desc: 'Hỗ trợ tư vấn chăm sóc sức khỏe cơ bản cho cộng đồng.'
        }
    ],

    // Địa điểm trên bản đồ (Bao gồm đầy đủ 3 gian hàng chợ + các điểm dịch vụ)
    mapPlaces: [
        { id: 1, type: 'Chợ Việt Macao', lat: 22.1578, lng: 113.5565, hours: '07:00 – 22:30', contact: '+853 6288 1920', name: 'Gian 1: Sạp Rau Củ & Trứng Taipa', addr: 'Khu Nova City, Taipa' },
        { id: 2, type: 'Chợ Việt Macao', lat: 22.2015, lng: 113.5462, hours: '06:30 – 21:30', contact: '+853 6301 5542', name: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', addr: 'Chợ Tam Trản, Bán đảo Macao' },
        { id: 9, type: 'Chợ Việt Macao', lat: 22.1495, lng: 113.5662, hours: '08:00 – 23:00', contact: '+853 6612 9901', name: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', addr: 'Khu Cotai Strip, Macao' },
        { id: 3, type: 'Ẩm thực Việt', lat: 22.1992, lng: 113.5498, hours: '07:30 – 22:00', contact: '+853 6288 1920', name: 'Quán Phở & Bánh Mì Sài Gòn', addr: 'Trung tâm Bán đảo Macao' },
        { id: 4, type: 'Ẩm thực Việt', lat: 22.1489, lng: 113.5655, hours: '10:30 – 23:30', contact: '+853 6612 9901', name: 'Bếp Việt Cơm Tấm & Bún Đậu Cotai', addr: 'Gần Cotai Strip' },
        { id: 5, type: 'Tìm trọ', lat: 22.2085, lng: 113.5535, hours: '09:00 – 21:00', contact: '+853 6281 7740', name: 'Khu Trọ Cộng Đồng Areia Preta', addr: 'Bán đảo Macao' },
        { id: 6, type: 'Tìm trọ', lat: 22.1560, lng: 113.5550, hours: '18:00 – 21:30', contact: '+853 6554 1120', name: 'Căn Hộ Ở Ghép Nova City', addr: 'Taipa, Macao' },
        { id: 7, type: 'Gửi đồ', lat: 22.1482, lng: 113.5690, hours: '09:00 – 20:30', contact: '+853 6312 5580', name: 'Điểm Gửi Hàng Việt - MO (Cotai)', addr: 'Khu vực Cotai, Macao' },
        { id: 8, type: 'Gửi đồ', lat: 22.2040, lng: 113.5480, hours: '09:00 – 20:00', contact: '+853 6399 1029', name: 'Chuyển Phát Nhanh Bán Đảo', addr: 'Gần cửa khẩu Quan闸' }
    ],

    // Đánh giá & Bản tin cộng đồng
    bulletinReviews: [
        { id: 1, target: 'Gian 1: Sạp Rau Củ & Trứng Taipa', stars: 5, rtype: 'quality', author: 'Minh Khôi', comment: 'Rau muống Đà Lạt rất tươi, nhặt sạch sẵn, trứng gà ta lòng đỏ thơm béo.' },
        { id: 2, target: 'Tin tức thời sự • Pháp luật', stars: 5, rtype: 'fast', author: 'Thanh Hương', comment: 'Thông tin hữu ích về quy định nợ thuế tạm hoãn xuất cảnh và khai báo hải quan quà biếu >10 triệu.' },
        { id: 3, target: 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', stars: 5, rtype: 'price', author: 'Đức Anh', comment: 'Ba chỉ heo nóng mỗi sáng, gà ta làm sạch kỹ, giá hợp lý.' },
        { id: 4, target: 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', stars: 5, rtype: 'fast', author: 'Ngọc Mai', comment: 'Cá lóc làm sạch sẵn rất tiện nấu canh chua, ốc hương tươi ngọt.' }
    ],

    orders: [
        { code: 'CV-8821', item: '[Gian 1 & 3] Rau muống Đà Lạt + Ốc hương xào bơ tỏi', total: '72 MOP', step: 1 },
        { code: 'FS-04', item: '[Giữ suất Flash Sale] Gà ta luộc lá chanh (68 MOP)', total: '68 MOP', step: 0 }
    ],

    pendingApprovals: [
        { id: 'ap1', shop: 'Sạp Bánh Tráng Trộn & Trà Tắc Cô Tư', area: 'Taipa', contact: '+853 6299 4412' },
        { id: 'ap2', shop: 'Tiệm Tóc & Nail Việt Xinh', area: 'Bán đảo Macao', contact: '+853 6388 7710' }
    ]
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
