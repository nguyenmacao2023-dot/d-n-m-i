export const GROCERY_STORES = [
  {
    id: 'g1',
    name: 'Sạp Rau Sạch Cô Ba - Chợ Tam Giác',
    category: 'grocery',
    isOpen: true,
    hours: '06:30 - 20:30',
    rating: 4.9,
    reviews: 128,
    deliveryTime: '20-30 phút',
    distance: '0.8 km',
    tag: 'Rau tươi mỗi sáng',
    image: '🥬',
    featuredItems: [
      { id: 'gi1', name: 'Rau muống đồng tươi (bó 500g)', price: 12, unit: 'bó' },
      { id: 'gi2', name: 'Cải ngọt Đà Lạt (500g)', price: 14, unit: 'gói' }
    ],
    menuCategories: [
      {
        title: 'Rau ăn lá tươi trong ngày',
        items: [
          { id: 'gi1', name: 'Rau muống đồng tươi (500g)', desc: 'Ngọn non, nhặt sạch, giao trong sáng', price: 12, image: '🥬' },
          { id: 'gi2', name: 'Cải ngọt Đà Lạt (500g)', desc: 'Giòn ngọt, thích hợp luộc hoặc xào tỏi', price: 14, image: '🥬' },
          { id: 'gi3', name: 'Rau dền đỏ & mồng tơi (500g)', desc: 'Combo nấu canh cua giải nhiệt', price: 15, image: '🌿' },
          { id: 'gi4', name: 'Xà lách lô lô xanh (300g)', desc: 'Rau sống ăn kèm bánh xèo, thịt nướng', price: 13, image: '🥗' }
        ]
      },
      {
        title: 'Củ quả & Gia vị tươi',
        items: [
          { id: 'gi5', name: 'Cà chua chín cây (500g)', desc: 'Trái mọng nước, nấu canh trứng chuẩn vị', price: 11, image: '🍅' },
          { id: 'gi6', name: 'Hành lá, ngò rí, ớt hiểm', desc: 'Gói gia vị nêm nếm tổng hợp', price: 8, image: '🌶️' },
          { id: 'gi7', name: 'Khoai tây & Cà rốt (1kg)', desc: 'Combo hầm xương nấu súp', price: 18, image: '🥕' }
        ]
      }
    ]
  },
  {
    id: 'g2',
    name: 'Thịt Tươi & Hải Sản Chú Tư - Khu Sé',
    category: 'grocery',
    isOpen: true,
    hours: '07:00 - 19:30',
    rating: 4.8,
    reviews: 95,
    deliveryTime: '25-35 phút',
    distance: '1.2 km',
    tag: 'Thịt nóng mỗi ngày',
    image: '🥩',
    featuredItems: [
      { id: 'gi10', name: 'Ba rọi heo rút sườn (500g)', price: 38, unit: 'khay' },
      { id: 'gi11', name: 'Tôm sú tươi sống (500g)', price: 65, unit: 'hộp' }
    ],
    menuCategories: [
      {
        title: 'Thịt heo & Thịt bò tươi',
        items: [
          { id: 'gi10', name: 'Ba rọi heo rút sườn (500g)', desc: 'Tỷ lệ nạc mỡ đều, kho tàu hay rang cháy cạnh đều ngon', price: 38, image: '🥓' },
          { id: 'gi12', name: 'Sườn non heo chặt sẵn (500g)', desc: 'Sườn nhiều thịt, thích hợp rim mặn ngọt hoặc nấu cháo', price: 42, image: '🍖' },
          { id: 'gi13', name: 'Thăn bò mềm thái lát (300g)', desc: 'Thái mỏng sẵn cho món bò xào lúc lắc hoặc nhúng lẩu', price: 45, image: '🥩' }
        ]
      },
      {
        title: 'Cá & Hải sản',
        items: [
          { id: 'gi11', name: 'Tôm sú tươi size lớn (500g)', desc: 'Tôm chắc thịt, hấp bia hoặc rim mặn', price: 65, image: '🦐' },
          { id: 'gi14', name: 'Cá diêu hồng làm sạch (1 con ~800g)', desc: 'Đã đánh vảy, bỏ mang, sẵn sàng chiên xù hoặc hấp xì dầu', price: 48, image: '🐟' }
        ]
      }
    ]
  },
  {
    id: 'g3',
    name: 'Tạp Hóa Việt Nam Hương Quê - Taipa',
    category: 'grocery',
    isOpen: true,
    hours: '08:30 - 22:00',
    rating: 4.9,
    reviews: 210,
    deliveryTime: '30-40 phút',
    distance: '2.4 km',
    tag: 'Đủ gia vị Việt',
    image: '🏪',
    featuredItems: [
      { id: 'gi20', name: 'Nước mắm Phú Quốc 40 độ đạm (500ml)', price: 28, unit: 'chai' },
      { id: 'gi21', name: 'Bánh tráng cuốn gỏi Tân Nhiên', price: 15, unit: 'xấp' }
    ],
    menuCategories: [
      {
        title: 'Nước chấm & Gia vị khô',
        items: [
          { id: 'gi20', name: 'Nước mắm Phú Quốc 40 độ đạm', desc: 'Chai thủy tinh 500ml, thơm ngon đậm đà', price: 28, image: '🍾' },
          { id: 'gi22', name: 'Hạt nêm & Bột canh Hải Châu', desc: 'Combo gói gia vị nêm chuẩn vị Bắc - Nam', price: 16, image: '🧂' },
          { id: 'gi23', name: 'Tương ớt Chinsu chai lớn', desc: 'Chai 500g cay dịu chấm đồ chiên', price: 18, image: '🌶️' }
        ]
      },
      {
        title: 'Đồ khô, Bún phở & Ăn vặt',
        items: [
          { id: 'gi21', name: 'Bánh tráng siêu mỏng Tân Nhiên', desc: 'Không cần nhúng nước, cuốn cực dẻo', price: 15, image: '🫓' },
          { id: 'gi24', name: 'Phở khô & Bún gạo Safoco (500g)', desc: 'Sợi dai ngon không bở nát', price: 19, image: '🍜' },
          { id: 'gi25', name: 'Cà phê sữa hòa tan G7 (Hộp 21 gói)', desc: 'Đậm vị cà phê Việt cho buổi sáng', price: 32, image: '☕' }
        ]
      }
    ]
  }
];

export const FOOD_STORES = [
  {
    id: 'f1',
    name: 'Phở Bò & Bún Bò Huế Cô Lan',
    category: 'food',
    isOpen: true,
    hours: '07:00 - 21:30',
    rating: 4.9,
    reviews: 342,
    deliveryTime: '20-30 phút',
    distance: '0.6 km',
    tag: 'Bán chạy nhất',
    image: '🍲',
    featuredItems: [
      { id: 'fi1', name: 'Phở Bò Đặc Biệt Thập Cẩm', price: 52, unit: 'tô' },
      { id: 'fi2', name: 'Bún Bò Huế Giò Heo Chả Cua', price: 55, unit: 'tô' }
    ],
    menuCategories: [
      {
        title: 'Món Nước Đặc Trưng',
        items: [
          { id: 'fi1', name: 'Phở Bò Đặc Biệt Thập Cẩm', desc: 'Tái, nạm, gầu, gân, bò viên kèm rau thơm giá đỗ', price: 52, image: '🍲' },
          { id: 'fi2', name: 'Bún Bò Huế Giò Heo Chả Cua', desc: 'Nước dùng hầm xương 12 tiếng thơm mùi sả ruốc Huế', price: 55, image: '🍜' },
          { id: 'fi3', name: 'Phở Gà Ta Chặt Đùi', desc: 'Gà ta da giòn vàng ươm, hành chẻ & lá chanh', price: 48, image: '🍗' }
        ]
      },
      {
        title: 'Món Ăn Kèm & Giải Khát',
        items: [
          { id: 'fi4', name: 'Quẩy giòn nóng (Đĩa 3 cái)', desc: 'Chiên mới mỗi lượt khách đặt', price: 10, image: '🥖' },
          { id: 'fi5', name: 'Trà đá chanh đường / Trà tắc', desc: 'Ly lớn 700ml mát lạnh', price: 14, image: '🧋' }
        ]
      }
    ]
  },
  {
    id: 'f2',
    name: 'Cơm Tấm Sườn Bì Chả Sài Gòn 88',
    category: 'food',
    isOpen: true,
    hours: '10:00 - 22:00',
    rating: 4.8,
    reviews: 215,
    deliveryTime: '25-35 phút',
    distance: '1.1 km',
    tag: 'Sườn nướng than hoa',
    image: '🍛',
    featuredItems: [
      { id: 'fi10', name: 'Cơm Tấm Sườn Bì Chả Trứng Ốp La', price: 50, unit: 'phần' },
      { id: 'fi11', name: 'Cơm Sườn Cốt Lết Mật Ong', price: 45, unit: 'phần' }
    ],
    menuCategories: [
      {
        title: 'Cơm Tấm Nướng Than',
        items: [
          { id: 'fi10', name: 'Cơm Tấm Sườn Bì Chả Trứng Ốp La', desc: 'Đầy đủ sườn nướng, bì thính, chả trứng hấp, mỡ hành & đồ chua', price: 50, image: '🍛' },
          { id: 'fi11', name: 'Cơm Sườn Cốt Lết Mật Ong', desc: 'Miếng sườn lớn ướp mật ong mềm thơm, kèm canh rong biển', price: 45, image: '🥩' },
          { id: 'fi12', name: 'Cơm Ba Rọi Nướng Muối Ớt', desc: 'Da giòn rụm, thịt mềm mọng nước', price: 48, image: '🥓' }
        ]
      },
      {
        title: 'Canh & Món Thêm',
        items: [
          { id: 'fi13', name: 'Canh khổ qua nhồi thịt', desc: 'Chén canh thanh mát ăn kèm cơm tấm', price: 15, image: '🥣' },
          { id: 'fi14', name: 'Chả trứng hấp thêm', desc: '1 miếng lớn vàng ươm', price: 12, image: '🍳' }
        ]
      }
    ]
  },
  {
    id: 'f3',
    name: 'Bánh Mì Hội An & Gỏi Cuốn Tôm Thịt',
    category: 'food',
    isOpen: true,
    hours: '06:30 - 20:00',
    rating: 4.9,
    reviews: 189,
    deliveryTime: '15-25 phút',
    distance: '0.5 km',
    tag: 'Giao siêu tốc',
    image: '🥖',
    featuredItems: [
      { id: 'fi20', name: 'Bánh Mì Thập Cẩm Pate Đặc Biệt', price: 28, unit: 'ổ' },
      { id: 'fi21', name: 'Combo 3 Gỏi Cuốn Tôm Thịt Mắm Nêm', price: 32, unit: 'hộp' }
    ],
    menuCategories: [
      {
        title: 'Bánh Mì Nóng Giòn',
        items: [
          { id: 'fi20', name: 'Bánh Mì Thập Cẩm Pate Đặc Biệt', desc: 'Pate gan béo ngậy, chả lụa, thịt xá xíu, bơ trứng & đồ chua', price: 28, image: '🥖' },
          { id: 'fi22', name: 'Bánh Mì Thịt Nướng Sả Ớt', desc: 'Thịt nướng nóng hổi kèm sốt chan đậm đà', price: 30, image: '🥪' }
        ]
      },
      {
        title: 'Gỏi Cuốn & Ăn Vặt',
        items: [
          { id: 'fi21', name: 'Combo 3 Gỏi Cuốn Tôm Thịt', desc: 'Cuốn chắc tay, kèm tương đậu phộng hoặc mắm nêm pha', price: 32, image: '🌯' },
          { id: 'fi23', name: 'Chả giò rế chiên giòn (6 cuốn)', desc: 'Nhân khoai môn thịt bằm, kèm rau sống nước mắm chua ngọt', price: 35, image: '🥟' }
        ]
      }
    ]
  }
];
