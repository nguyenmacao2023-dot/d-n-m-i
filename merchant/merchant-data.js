/* =========================================================================
   MERCHANT DATA MODULE (Tách riêng thư mục merchant/ để dễ chỉnh sửa)
   Bao gồm: thông tin cửa hàng, giờ mở cửa, phân loại bộ lọc động, menu món ăn / dịch vụ, bài viết
   ========================================================================= */
window.MerchantData = {
    CATEGORY_FILTERS: {
        food: ['Tất cả', 'Ẩm thực Việt', 'Món nước', 'Cơm & Mì', 'Ăn vặt', 'Đồ uống'],
        room: ['Tất cả', 'Phòng đơn', 'Phòng đôi', 'Nguyên căn', 'Ở ghép', 'Ngắn hạn'],
        remittance: ['Tất cả', 'Chuyển tiền', 'Đổi ngoại tệ', 'Rút tiền mặt', 'Hỗ trợ 24/7'],
        secondhand: ['Tất cả', 'Điện tử', 'Nội thất', 'Gia dụng', 'Quần áo', 'Khác'],
        all: ['Tất cả', 'Ẩm thực Việt', 'Phòng trọ', 'Chuyển tiền', 'Thanh lý đồ cũ']
    },

    MERCHANTS: [
        {
            id: 'stall-viet-bep',
            name: 'Bếp Việt Macao — Quán Phở & Cơm Tấm',
            type: 'food',
            typeLabel: 'Ẩm thực Việt',
            area: 'Bán đảo Macao · gần Tam Ba',
            address: 'Rua de São Paulo No. 28, Macau',
            hours: '10:00 – 22:30 (Hằng ngày)',
            isOpen: true,
            rating: 4.9,
            reviews: 128,
            verified: true,
            bio: 'Chuyên ẩm thực Việt chuẩn vị: Phở bò, Bún bò Huế, Cơm tấm sườn bì chả, Trà sữa & Cà phê sữa đá. Giao nhanh toàn Macao & Taipa.',
            cover: 'https://images.unsplash.com/photo-1582878836629-254ad6f80573?auto=format&fit=crop&w=900&q=80',
            avatar: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=300&q=80',
            contacts: {
                wechat: 'bepviet_macao88',
                zalo: '+85362034176',
                whatsapp: '85362034176',
                facebook: 'https://facebook.com'
            },
            menu: [
                {
                    id: 'bv1', name: 'Phở Bò Tái Nạm Đặc Biệt', category: 'Món nước', subTag: 'Ẩm thực Việt',
                    priceMop: 68, inStock: true,
                    desc: 'Nước dùng hầm xương 12 tiếng, thịt bò tươi mềm, đầy đủ rau thơm & chanh ớt.',
                    img: 'https://images.unsplash.com/photo-1582878836629-254ad6f80573?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'bv2', name: 'Bún Bò Huế Giò Heo', category: 'Món nước', subTag: 'Ẩm thực Việt',
                    priceMop: 72, inStock: true,
                    desc: 'Chuẩn vị Huế cay nồng, chả cua, bắp bò, giò heo hầm mềm.',
                    img: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'bv3', name: 'Cơm Tấm Sườn Bì Chả', category: 'Cơm & Mì', subTag: 'Ẩm thực Việt',
                    priceMop: 65, inStock: true,
                    desc: 'Sườn nướng mật ong thơm lừng, bì thính, chả trứng hấp, nước mắm kẹo.',
                    img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'bv4', name: 'Gỏi Cuốn Tôm Thịt (4 cuốn)', category: 'Ăn vặt', subTag: 'Ẩm thực Việt',
                    priceMop: 40, inStock: false,
                    desc: 'Tạm hết hôm nay — sẽ có lại vào ca chiều mai 16:00.',
                    img: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'bv5', name: 'Cà Phê Sữa Đá Sài Gòn', category: 'Đồ uống', subTag: 'Ẩm thực Việt',
                    priceMop: 28, inStock: true,
                    desc: 'Đậm vị phin Robusta rang mộc, sữa đặc béo ngậy.',
                    img: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=400&q=80'
                }
            ],
            posts: [
                {
                    id: 'bp1', time: '2 giờ trước',
                    title: 'Món mới ra lò: Phở bò gầu giòn ca tối',
                    body: 'Hôm nay bếp mới hầm thêm nồi nước lèo xương ống mới, anh em ca đêm ghé ăn hoặc nhắn WeChat giao tận cửa nhé!',
                    likes: 42, comments: 11
                },
                {
                    id: 'bp2', time: 'Hôm qua',
                    title: 'Thông báo giờ mở cửa cuối tuần',
                    body: 'Cuối tuần quán mở xuyên trưa từ 10:00 đến 22:30. Miễn phí giao hàng cho đơn từ 150 MOP khu vực Bán đảo.',
                    likes: 29, comments: 6
                }
            ]
        },
        {
            id: 'stall-tro-taipa',
            name: 'Nhà Trọ & Căn Hộ Taipa Việt',
            type: 'room',
            typeLabel: 'Phòng trọ',
            area: 'Taipa · gần Galaxy & Venetian',
            address: 'Rua de Évora, Taipa, Macau',
            hours: '09:00 – 21:00 (Xem phòng hẹn trước)',
            isOpen: true,
            rating: 4.8,
            reviews: 54,
            verified: true,
            bio: 'Chuyên cho thuê phòng trọ sạch đẹp, căn hộ dịch vụ, phòng ở ghép cho anh chị em đi làm ca tại Cotai & Taipa.',
            cover: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80',
            avatar: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=300&q=80',
            contacts: {
                wechat: 'trotaipa_macao',
                zalo: '+85362034176',
                whatsapp: '85362034176',
                facebook: 'https://facebook.com'
            },
            menu: [
                {
                    id: 'tr1', name: 'Phòng Đơn Ban Công Taipa', category: 'Phòng đơn', subTag: 'Phòng trọ',
                    priceMop: 4800, inStock: true,
                    desc: 'Đầy đủ máy lạnh, máy giặt, wifi mạnh. Gần trạm xe bus đi Cotai 5 phút.',
                    img: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'tr2', name: 'Phòng Đôi Rộng Có Bếp Riêng', category: 'Phòng đôi', subTag: 'Phòng trọ',
                    priceMop: 6200, inStock: true,
                    desc: 'Thích hợp cho 2 người hoặc cặp đôi. Bao điện nước cơ bản.',
                    img: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'tr3', name: 'Giường Ở Ghép Cao Cấp', category: 'Ở ghép', subTag: 'Phòng trọ',
                    priceMop: 2100, inStock: false,
                    desc: 'Hiện đã kín chỗ, nhận đặt cọc giữ chỗ tháng sau.',
                    img: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80'
                }
            ],
            posts: [
                {
                    id: 'tp1', time: '5 giờ trước',
                    title: 'Trống 2 phòng đơn sạch đẹp khu Taipa',
                    body: 'Vừa dọn phòng xong, có thể dọn vào ở ngay trong tuần. Nhắn WeChat gửi video thực tế.',
                    likes: 18, comments: 7
                }
            ]
        },
        {
            id: 'stall-chuyentien-24h',
            name: 'Dịch Vụ Chuyển Tiền & Thanh Lý Đồ Cũ 24H',
            type: 'remittance',
            typeLabel: 'Chuyển tiền',
            area: 'Bán đảo & Cotai',
            address: 'Hỗ trợ giao dịch trực tiếp & online toàn Macao',
            hours: '08:00 – 23:59 (Hằng ngày)',
            isOpen: true,
            rating: 4.9,
            reviews: 89,
            verified: true,
            bio: 'Nhận chuyển tiền Việt - Macao tỉ giá tốt, đổi ngoại tệ MOP/HKD/CNY/VND. Đồng thời thu mua & thanh lý đồ cũ giá rẻ.',
            cover: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=900&q=80',
            avatar: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=300&q=80',
            contacts: {
                wechat: 'chuyentien_macao24h',
                zalo: '+85362034176',
                whatsapp: '85362034176',
                facebook: 'https://facebook.com'
            },
            menu: [
                {
                    id: 'ct1', name: 'Chuyển Tiền Nhanh Macao -> VN', category: 'Chuyển tiền', subTag: 'Chuyển tiền',
                    priceMop: 0, inStock: true,
                    desc: 'Tỉ giá cập nhật theo giờ, tiền về tài khoản VN sau 3-5 phút.',
                    img: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'ct2', name: 'Đổi Tiền Mặt MOP / HKD / CNY', category: 'Đổi ngoại tệ', subTag: 'Chuyển tiền',
                    priceMop: 0, inStock: true,
                    desc: 'Giao dịch trực tiếp an toàn khu vực trung tâm & Taipa.',
                    img: 'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=400&q=80'
                },
                {
                    id: 'ct3', name: 'Thanh Lý Nồi Cơm Điện & Quạt Đứng', category: 'Gia dụng', subTag: 'Thanh lý đồ cũ',
                    priceMop: 180, inStock: true,
                    desc: 'Đồ còn mới 90%, bao test tận nơi trước khi lấy.',
                    img: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=400&q=80'
                }
            ],
            posts: [
                {
                    id: 'cp1', time: '1 giờ trước',
                    title: 'Cập nhật tỉ giá MOP -> VND ca chiều',
                    body: 'Anh em cần chuyển tiền về nhà nhắn tin riêng qua WeChat để chốt tỉ giá tốt nhất nhé.',
                    likes: 35, comments: 9
                }
            ]
        }
    ]
};
