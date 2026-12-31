// "Macao về đêm": quán ăn, bar, câu lạc bộ, biểu diễn, vui chơi. Cách cập nhật và độ tin cậy của từng trường: docs/NGUON-DU-LIEU.md.
// Mục có `verified` là đã mở trang chính thức ngày đó và đối chiếu (đợt 30/12/2026: 32 nơi, bảng nguồn ở docs/NGUON-DU-LIEU.md). Mục chưa có `verified` vẫn là "chưa xác minh": lấy từ tóm tắt kết quả tìm kiếm ngày ghi ở `checked`, chưa mở được trang nguồn.
// Đối chiếu xong một nơi thì ghi verified: 'YYYY-MM-DD' và đổi `checked` cùng ngày. Giờ mở cửa hết hạn sau HOURS_TTL ngày tính từ `verified`, chưa có thì từ `checked` (js/services/night.js).
// Tọa độ từ Overture Maps bản 2026-12-16.0 (dữ liệu mở); near: true là chỉ tới tòa nhà. Không có đánh giá và không có ảnh vì chưa có nguồn được phép dùng.
export const NIGHT = [
 {
  "id": "lord-stows-bakery-coloane",
  "cats": [
   "an"
  ],
  "kind": "cafe",
  "name": "Lord Stow's Bakery (Original Shop)",
  "zh": "安德魯餅店",
  "area": "coloane",
  "address": [
   "",
   "1 Rua do Tassara, Coloane Town Square"
  ],
  "lat": 22.11816,
  "lng": 113.5513,
  "near": false,
  "about": [
   "Tiệm bánh ở làng Coloane, gắn với bánh tart trứng kiểu Bồ Đào Nha.",
   "位于路环市区的饼店，以葡式蛋挞闻名。",
   "Bakery in Coloane Village associated with the Portuguese egg tart."
  ],
  "hours": [
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ],
   [
    [
     "07:00",
     "21:00"
    ]
   ]
  ],
  "hoursText": "Daily 7am to 9pm",
  "price": "",
  "phone": "+853 2888 2534",
  "site": "https://lordstow.com/",
  "sources": [
   {
    "url": "https://lordstow.com/macau-outlet/lord-stows-bakery/",
    "official": true
   },
   {
    "url": "https://lordstow.com/contact-us/",
    "official": true
   },
   {
    "url": "https://guide.michelin.com/ph/en/macau-region/macau/restaurant/lord-stow-s-bakery-rua-do-tassara",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "cafe-nga-tim",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Café Nga Tim",
  "zh": "雅憩",
  "area": "coloane",
  "address": [
   "路環計單奴街8號地下",
   ""
  ],
  "lat": 22.11713,
  "lng": 113.55131,
  "near": false,
  "about": [
   "Quán cạnh nhà thờ Thánh Phanxicô Xaviê ở Coloane, phục vụ món Macao, món Quảng Đông và đồ nướng.",
   "位于路环圣方济各圣堂旁，主打土生葡菜、粤菜和烧烤。",
   "Eatery beside St Francis Xavier chapel in Coloane serving Macanese, Cantonese and barbecue dishes."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2888 2086",
  "site": "",
  "sources": [
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_MO/store_detail.jsp?id=89",
    "official": true
   },
   {
    "url": "https://jp.openrice.com/en/macau/r-cafe-nga-tim-coloane-downtown-international-r24094",
    "official": false
   },
   {
    "url": "https://macaulifestyle.com/dining/local-eats/nga-tim-coloanes-open-air-joint-with-wholesome-local-delicacies/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "fernandos-hac-sa",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Fernando's",
  "zh": "",
  "area": "coloane",
  "address": [
   "",
   "9 Praia de Hac Sa, Coloane"
  ],
  "lat": null,
  "lng": null,
  "near": false,
  "about": [
   "Nhà hàng Bồ Đào Nha ở bãi biển Hac Sá, Coloane.",
   "位于路环黑沙海滩的葡国餐厅。",
   "Portuguese restaurant at Hac Sa beach, Coloane."
  ],
  "hours": [
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ],
   [
    [
     "12:00",
     "21:30"
    ]
   ]
  ],
  "hoursText": "12:00–21:30",
  "price": "",
  "phone": "",
  "site": "",
  "sources": [
   {
    "url": "https://macaulifestyle.com/city-guide/fernandos-restaurant/",
    "official": false
   },
   {
    "url": "https://www.openrice.com/en/macau/r-restaurante-fernando-praia-de-hac-sa-portuguese-r24035",
    "official": false
   },
   {
    "url": "https://www.frommers.com/destinations/macau/restaurants/fernandos/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "cafe-hanoi-taipa",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Café Hanoi (Taipa Village)",
  "zh": "上河內咖啡",
  "area": "taipa",
  "address": [
   "氹仔施督憲正街67號新興花園地下A座",
   "Block A, G/F, 67 Rua Direita Carlos Eugenio, Taipa"
  ],
  "lat": 22.15384,
  "lng": 113.55828,
  "near": false,
  "about": [
   "Quán Việt Nam trong khu phố cổ Taipa, có phở và bún bò Huế.",
   "氹仔旧城区的越南餐厅，供应越南河粉和顺化牛肉粉。",
   "Vietnamese restaurant in Old Taipa Village serving pho and bun bo Hue."
  ],
  "hours": null,
  "hoursText": "12:00 pm – 9:00 pm",
  "price": "",
  "phone": "+853 6300 2166",
  "site": "https://www.taipavillagemacau.com/directory/cafe-hanoi/",
  "sources": [
   {
    "url": "https://www.taipavillagemacau.com/directory/cafe-hanoi/",
    "official": true
   },
   {
    "url": "https://www.consumer.gov.mo/shop/Shop.aspx?ShopCode=3530&lang=zh",
    "official": true
   },
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_MO/store_detail.jsp?id=24301",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "cafe-hanoi-broadway",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Café Hanoi (Broadway Food Street)",
  "zh": "上河內咖啡",
  "area": "cotai",
  "address": [
   "",
   "E-G031-G032, Broadway Food Street, Broadway Macau, Avenida Marginal Flor de Lotus, Cotai"
  ],
  "lat": 22.14637,
  "lng": 113.55158,
  "near": false,
  "about": [
   "Chi nhánh quán Việt Café Hanoi tại phố ẩm thực Broadway, Cotai.",
   "越南餐厅上河内咖啡在百老汇美食街的分店。",
   "Cotai branch of the Vietnamese Café Hanoi on Broadway Food Street."
  ],
  "hours": [
   [
    [
     "11:30",
     "23:00"
    ]
   ],
   [
    [
     "11:30",
     "22:00"
    ]
   ],
   [
    [
     "11:30",
     "22:00"
    ]
   ],
   [
    [
     "11:30",
     "22:00"
    ]
   ],
   [
    [
     "11:30",
     "22:00"
    ]
   ],
   [
    [
     "11:30",
     "23:00"
    ]
   ],
   [
    [
     "11:30",
     "23:00"
    ]
   ]
  ],
  "hoursText": "Monday to Thursday: 11:30 – 22:00; Friday to Sunday: 11:30 – 23:00",
  "price": "",
  "phone": "+853 6330 2166",
  "site": "https://www.galaxymacau.com/dining/restaurants/cafe-hanoi/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/cafe-hanoi/",
    "official": true
   },
   {
    "url": "https://www.broadwaymacau.com.mo/broadway-food-street/",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "pho-vietnam-kam-ut",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Pho Vietnam (Kam Ut)",
  "zh": "金越越南牛肉粉",
  "area": "peninsula",
  "address": [
   "東望洋新街206號定威大廈地下",
   ""
  ],
  "lat": 22.19427,
  "lng": 113.54552,
  "near": false,
  "about": [
   "Quán phở bò Việt Nam trên bán đảo Macao, được cơ quan kinh tế Macao giới thiệu là cửa hàng đặc sắc.",
   "澳门半岛的越南牛肉粉店，获经济部门列为特色店。",
   "Vietnamese beef-noodle shop on the peninsula, listed as a distinctive shop by the Macao economic bureau."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2853 3078",
  "site": "",
  "sources": [
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_MO/store_detail.jsp?id=408",
    "official": true
   },
   {
    "url": "https://www.consumer.gov.mo/Shop/Shop.aspx?ShopCode=3691&lang=zh",
    "official": true
   },
   {
    "url": "https://content.macaotourism.gov.mo/uploads/mgto_main/2021_CNY_FoodGuide_sc.pdf",
    "official": true
   }
  ],
  "late": true,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "a-lorcha",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "A Lorcha",
  "zh": "船屋葡國餐廳",
  "area": "peninsula",
  "address": [
   "澳門河邊新街289號A地下",
   "289 AA Rua do Almirante Sérgio, G/F, Macau"
  ],
  "lat": 22.18707,
  "lng": 113.5311,
  "near": false,
  "about": [
   "Nhà hàng Bồ Đào Nha gần Đền A-Ma, mới được Michelin trao Bib Gourmand trong bản 2026.",
   "妈阁庙附近的葡国餐厅，2026年新获米其林必比登推介。",
   "Portuguese restaurant near A-Ma Temple, newly awarded a Michelin Bib Gourmand in 2026."
  ],
  "hours": null,
  "hoursText": "Closed on Tuesdays",
  "price": "",
  "phone": "+853 2831 3193",
  "site": "https://alorcha.com/",
  "sources": [
   {
    "url": "https://www.alorcha.com/en/contact/",
    "official": true
   },
   {
    "url": "https://alorcha.com/ch/contact/",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/dining/qtsas-restaurant/4116",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "litoral-taipa",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Restaurante Litoral (Taipa)",
  "zh": "海灣餐廳（氹仔分店）",
  "area": "taipa",
  "address": [
   "氹仔地堡街53-67號泉福新邨第二期第四座偉展閣地下S、T、U及V座",
   ""
  ],
  "lat": 22.15157,
  "lng": 113.5549,
  "near": false,
  "about": [
   "Chi nhánh Taipa của nhà hàng Litoral.",
   "海湾餐厅的氹仔分店。",
   "Taipa branch of Restaurante Litoral."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2882 5255",
  "site": "",
  "sources": [
   {
    "url": "https://www.consumer.gov.mo/shop/Shop.aspx?ShopCode=5376&lang=zh",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/dining/qtsas-restaurant/13534",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "fat-siu-lau",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Restaurante Fat Siu Lau",
  "zh": "佛笑樓餐廳",
  "area": "peninsula",
  "address": [
   "澳門福隆新街64號",
   "64 Rua da Felicidade"
  ],
  "lat": 22.1947,
  "lng": 113.53757,
  "near": false,
  "about": [
   "Nhà hàng mở từ năm 1903 trên phố Felicidade; món nổi bật có bồ câu quay.",
   "1903年创业的老字号葡菜馆，推荐菜包括烧乳鸽。",
   "Long-running restaurant founded in 1903 on Rua da Felicidade; roast pigeon is a recommended dish."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2857 3580",
  "site": "",
  "sources": [
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/dining/specialty-foods/specialty-restaurants/restaurante-fat-siu-lau",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/dining/qtsas-restaurant/4726",
    "official": true
   },
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_MO/store_detail.jsp?id=24225",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "wong-chi-kei-senado",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Wong Chi Kei (Largo do Senado)",
  "zh": "黃枝記",
  "area": "peninsula",
  "address": [
   "澳門議事亭前地17號",
   "17 Largo do Senado"
  ],
  "lat": 22.19398,
  "lng": 113.54016,
  "near": false,
  "about": [
   "Quán mì và cháo lâu đời ngay quảng trường Senado, nổi tiếng với mì trứng tôm.",
   "议事亭前地的老字号粥面店，以虾子面闻名。",
   "Old-established noodle and congee shop on Senado Square, known for shrimp-roe noodles."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2833 1313",
  "site": "",
  "sources": [
   {
    "url": "https://dsedt.gov.mo/celebr-dine-2025/docs/tc/restaurants.pdf?20251119=",
    "official": true
   },
   {
    "url": "https://www.mlocal.biz/eng/biz/4ce2d4d887819e5f11440300",
    "official": false
   },
   {
    "url": "https://www.trip.com/travel-guide/macau-39-restaurant/wong-chi-kei-11758799/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "cheong-kei",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Loja Sopa de Fita Cheong Kei",
  "zh": "祥記麵家",
  "area": "peninsula",
  "address": [
   "福隆新街68號地下",
   ""
  ],
  "lat": 22.19475,
  "lng": 113.53749,
  "near": false,
  "about": [
   "Tiệm mì trúc truyền thống trên phố Felicidade, có món mì khô trứng tôm.",
   "福隆新街的传统竹升面店，有虾子捞面。",
   "Traditional bamboo-pole noodle shop on Rua da Felicidade, serving shrimp-roe lo mein."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2857 4310",
  "site": "",
  "sources": [
   {
    "url": "https://www.consumer.gov.mo/Shop/Shop.aspx?ShopCode=3124&lang=zh",
    "official": true
   },
   {
    "url": "https://hk.trip.com/restaurant/china/macau/detail/loja-sopa-de-fita-cheong-kei-10355078/",
    "official": false
   },
   {
    "url": "https://guide.michelin.com/us/en/macau-region/restaurants/bib-gourmand",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "chan-kwong-kei",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Chan Kwong Kei BBQ Shop",
  "zh": "陳光記燒味飯店",
  "area": "peninsula",
  "address": [
   "澳門羅保博士街19號",
   ""
  ],
  "lat": 22.19208,
  "lng": 113.54156,
  "near": false,
  "about": [
   "Tiệm cơm thịt quay kiểu Quảng Đông ở trung tâm bán đảo, được biết đến với ngỗng quay.",
   "澳门半岛的烧味饭店，以烧鹅知名。",
   "Cantonese roast-meat rice shop on the peninsula, known for roast goose."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2831 4116",
  "site": "",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/zh-hant/discover/food/siumei/",
    "official": false
   },
   {
    "url": "https://www.mlocal.biz/biz/5982011c40b45504bfb50454",
    "official": false
   },
   {
    "url": "https://content.macaotourism.gov.mo/uploads/mgto_main/2021_CNY_FoodGuide_sc.pdf",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "lai-kei-sorvetes",
  "cats": [
   "an"
  ],
  "kind": "cafe",
  "name": "Lai Kei Sorvetes",
  "zh": "禮記雪糕",
  "area": "peninsula",
  "address": [
   "荷蘭園正街12號地下",
   ""
  ],
  "lat": 22.19628,
  "lng": 113.54532,
  "near": false,
  "about": [
   "Tiệm kem lâu đời, do ông Kwong Lai King sáng lập năm 1933, nay do thế hệ thứ ba tiếp quản.",
   "1933年创立的老冰室，现由第三代经营。",
   "Old ice-cream parlour founded in 1933, now run by the third generation."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2837 5781",
  "site": "",
  "sources": [
   {
    "url": "https://content.macaotourism.gov.mo/uploads/mgto_main/2021_CNY_FoodGuide_sc.pdf",
    "official": true
   },
   {
    "url": "https://www.timeout.com/macau/restaurants/lai-kei-sorvetes",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "tai-lei-loi-kei",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Tai Lei Loi Kei",
  "zh": "大利來記餐廳",
  "area": "taipa",
  "address": [
   "氹仔告利雅施利華街35號",
   ""
  ],
  "lat": 22.15245,
  "lng": 113.55585,
  "near": false,
  "about": [
   "Quán ở Taipa nổi tiếng với bánh mì kẹp sườn heo và cà ri.",
   "氹仔的猪扒包名店，也供应秘制咖喱。",
   "Taipa shop known for its pork chop bun and curry."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2882 7150",
  "site": "",
  "sources": [
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_MO/store_detail.jsp?id=53",
    "official": true
   },
   {
    "url": "https://www.consumer.gov.mo/Shop/Shop.aspx?ShopCode=3288&lang=zh",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "mok-yee-kei",
  "cats": [
   "an"
  ],
  "kind": "cafe",
  "name": "Mok Yee Kei",
  "zh": "莫義記",
  "area": "taipa",
  "address": [
   "氹仔官也街9號A鋪",
   ""
  ],
  "lat": null,
  "lng": null,
  "near": false,
  "about": [
   "Tiệm đồ ngọt trên phố Cunha, có rau câu, kem sầu riêng và pudding mùn cưa.",
   "官也街的甜品老店，有大菜糕、榴梿雪糕和木糠布丁。",
   "Dessert shop on Rua do Cunha with agar jelly, durian ice cream and serradura."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 6669 5194",
  "site": "",
  "sources": [
   {
    "url": "https://www.dsedt.gov.mo/lcp/zh_TW/store_detail.jsp?id=74",
    "official": true
   },
   {
    "url": "https://guide.michelin.com/mo/zh_HK/macau-region/macau/restaurant/mok-yee-kei",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "tsui-wah-broadway",
  "cats": [
   "an"
  ],
  "kind": "restaurant",
  "name": "Tsui Wah Restaurant (Broadway Food Street)",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "E-G009-15, Broadway Food Street, Broadway Macau, Cotai"
  ],
  "lat": 22.14721,
  "lng": 113.55225,
  "near": false,
  "about": [
   "Quán kiểu trà xan teng Hồng Kông ở phố ẩm thực Broadway, có thực đơn khuya từ 21:00.",
   "百老汇美食街的港式茶餐厅，21:00起供应宵夜菜单。",
   "Hong Kong-style cafe-restaurant on Broadway Food Street with a late-night menu from 21:00."
  ],
  "hours": [
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ],
   [
    [
     "12:00",
     "23:59"
    ]
   ]
  ],
  "hoursText": "Monday – Sunday: 12:00 – 23:59 (A la carte & set menu: 12:00 - 21:00) (Late night menu: 21:00 - 23:59)",
  "price": "",
  "phone": "+853 8883 1828",
  "site": "https://www.broadwaymacau.com.mo/restaurant/tsui-wah-restaurant/",
  "sources": [
   {
    "url": "https://www.broadwaymacau.com.mo/restaurant/tsui-wah-restaurant/",
    "official": true
   },
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/tsui-wah-restaurant/",
    "official": true
   }
  ],
  "late": true,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "cafe-gausiu-broadway",
  "cats": [
   "an"
  ],
  "kind": "cafe",
  "name": "Cafe Gausiu",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "A-G019, Broadway Food Street, Broadway Macau, Cotai"
  ],
  "lat": 22.14721,
  "lng": 113.55225,
  "near": true,
  "about": [
   "Quán cà phê ở phố ẩm thực Broadway, Cotai.",
   "路氹百老汇美食街的咖啡店。",
   "Cafe on Broadway Food Street, Cotai."
  ],
  "hours": [
   [
    [
     "08:00",
     "21:00"
    ]
   ],
   [
    [
     "08:00",
     "20:00"
    ]
   ],
   [
    [
     "08:00",
     "20:00"
    ]
   ],
   [
    [
     "08:00",
     "20:00"
    ]
   ],
   [
    [
     "08:00",
     "20:00"
    ]
   ],
   [
    [
     "08:00",
     "21:00"
    ]
   ],
   [
    [
     "08:00",
     "21:00"
    ]
   ]
  ],
  "hoursText": "Monday to Thursday: 08:00 - 20:00 Friday to Sunday: 8:00 - 21:00",
  "price": "",
  "phone": "+853 2822 6038",
  "site": "https://www.galaxymacau.com/dining/restaurants/cafe-gausiu/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/cafe-gausiu/",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "single-origin",
  "cats": [
   "an"
  ],
  "kind": "cafe",
  "name": "Single Origin Coffee",
  "zh": "",
  "area": "peninsula",
  "address": [
   "",
   "G/F, Edf. Tong Fat, 19 Rua de Abreu Nunes"
  ],
  "lat": 22.19695,
  "lng": 113.54616,
  "near": false,
  "about": [
   "Quán cà phê đặc sản pha pour-over và espresso trên đường Abreu Nunes.",
   "提供手冲和意式浓缩的精品咖啡店。",
   "Specialty coffee bar doing pour-over and espresso on Rua de Abreu Nunes."
  ],
  "hours": [
   [],
   [
    [
     "12:00",
     "20:00"
    ]
   ],
   [
    [
     "12:00",
     "20:00"
    ]
   ],
   [
    [
     "12:00",
     "20:00"
    ]
   ],
   [
    [
     "12:00",
     "20:00"
    ]
   ],
   [
    [
     "12:00",
     "20:00"
    ]
   ],
   [
    [
     "12:00",
     "20:00"
    ]
   ]
  ],
  "hoursText": "12:00–20:00",
  "price": "",
  "phone": "+853 6698 7475",
  "site": "",
  "sources": [
   {
    "url": "https://www.openrice.com/en/macau/r-single-origin-coffee-ferreira-de-almeida-western-r131608",
    "official": false
   },
   {
    "url": "https://beany.app/shop/2a8ef8",
    "official": false
   },
   {
    "url": "https://i-discoverasia.com/walks/st-lazarus-quarter-macau/locations/single-origin/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "the-st-regis-bar",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "The St. Regis Bar",
  "zh": "瑞吉酒吧",
  "area": "cotai",
  "address": [
   "澳門路氹連貫公路澳門倫敦人澳門瑞吉酒店2樓",
   "2/F, The St. Regis Macao, The Londoner Macao, Estrada do Istmo, Cotai"
  ],
  "lat": 22.14755,
  "lng": 113.5655,
  "near": true,
  "about": [
   "Quầy bar trong khách sạn The St. Regis Macao ở Cotai, được nhắc đến với các phiên bản Bloody Mary riêng.",
   "位于路氹澳门瑞吉酒店内的酒吧，以特调血腥玛丽闻名。",
   "Bar inside The St. Regis Macao in Cotai, known for its signature Bloody Mary."
  ],
  "hours": [
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ],
   [
    [
     "12:00",
     "02:00"
    ]
   ]
  ],
  "hoursText": "12:00 PM - 2:00 AM",
  "price": "",
  "phone": "+853 2882 8898",
  "site": "https://www.marriott.com/en-us/hotels/mfmxr-the-st-regis-macao/dining/",
  "sources": [
   {
    "url": "https://www.marriott.com/en-us/hotels/mfmxr-the-st-regis-macao/dining/",
    "official": true
   },
   {
    "url": "https://www.londonermacao.com/macau-restaurants/st-regis-bar.html",
    "official": true
   },
   {
    "url": "https://100toptables.scmp.com/restaurants-profile-2026/the-st-regis-bar-macau",
    "official": false
   }
  ],
  "late": false,
  "age": "Smart casual (Londoner Macao page: applies after 7:00 PM; no open-toed shoes, sandals, shorts, sleeveless shirts, caps or slippers)",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "ritz-carlton-bar-lounge",
  "cats": [
   "bar"
  ],
  "kind": "lounge",
  "name": "The Ritz-Carlton Bar & Lounge",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "51/F, The Ritz-Carlton, Macau, Galaxy Macau, Cotai"
  ],
  "lat": 22.1463,
  "lng": 113.55469,
  "near": false,
  "about": [
   "Bar kiêm lounge của khách sạn The Ritz-Carlton tại Galaxy Macau, phục vụ trà chiều, cocktail và champagne.",
   "澳门银河丽思卡尔顿酒店的酒吧及酒廊，供应下午茶、特色鸡尾酒和香槟。",
   "Hotel bar and lounge at The Ritz-Carlton in Galaxy Macau serving afternoon tea, cocktails and champagne."
  ],
  "hours": [
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ],
   [
    [
     "14:30",
     "01:00"
    ]
   ]
  ],
  "hoursText": "14:30 – 01:00",
  "price": "",
  "phone": "+853 8886 6712",
  "site": "https://www.galaxymacau.com/dining/restaurants/ritz-bar-lounge/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/ritz-bar-lounge/",
    "official": true
   },
   {
    "url": "https://img.galaxymacau.com/2026-02/A%20LA%20CARTE%20Menu%202026.pdf",
    "official": true
   },
   {
    "url": "https://www.timeout.com/macau/bars-and-pubs/the-ritz-carlton-bar-lounge",
    "official": false
   }
  ],
  "late": false,
  "age": "Persons aged below 18 are not allowed in the bar after 18:00.",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "wing-lei-bar",
  "cats": [
   "bar"
  ],
  "kind": "lounge",
  "name": "Wing Lei Bar",
  "zh": "永利吧",
  "area": "cotai",
  "address": [
   "",
   "G/F, West Esplanade, Wynn Palace, Cotai"
  ],
  "lat": 22.1468,
  "lng": 113.57154,
  "near": false,
  "about": [
   "Cocktail lounge tại Wynn Palace; nhận khách vãng lai.",
   "永利皇宫内的鸡尾酒酒廊，欢迎现场到访。",
   "Cocktail lounge at Wynn Palace that accepts walk-ins."
  ],
  "hours": [
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "Daily 5:00 pm to 1:00 am",
  "price": "",
  "phone": "+853 8889 3663",
  "site": "https://www.wynnresortsmacau.com/en/wynn-palace/dining/wing-lei-bar",
  "sources": [
   {
    "url": "https://www.wynnresortsmacau.com/en/wynn-palace/dining/wing-lei-bar",
    "official": true
   },
   {
    "url": "https://www.tatlerasia.com/dining/wing-lei-bar-macau",
    "official": false
   }
  ],
  "late": false,
  "age": "18+. Casual elegant; no hats or caps; gentlemen need full-length trousers, no sleeveless shirts or open-toe shoes.",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "vida-rica-bar",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Vida Rica Bar",
  "zh": "",
  "area": "peninsula",
  "address": [
   "澳門孫逸仙大馬路945號",
   "945 Avenida Dr. Sun Yat Sen, Macau (Mandarin Oriental, Macau)"
  ],
  "lat": 22.18446,
  "lng": 113.54706,
  "near": false,
  "about": [
   "Quầy cocktail của khách sạn Mandarin Oriental, Macau, nằm trong không gian Vida Rica.",
   "澳门文华东方酒店的鸡尾酒吧，属于 Vida Rica 餐饮空间。",
   "Cocktail bar of Mandarin Oriental, Macau, part of the Vida Rica space."
  ],
  "hours": [
   [
    [
     "18:00",
     "24:00"
    ]
   ],
   [
    [
     "18:00",
     "24:00"
    ]
   ],
   [
    [
     "18:00",
     "24:00"
    ]
   ],
   [
    [
     "18:00",
     "24:00"
    ]
   ],
   [
    [
     "18:00",
     "24:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "6pm - midnight (Sunday - Thursday); 6pm - 1am (Friday - Saturday)",
  "price": "",
  "phone": "+853 8805 8928",
  "site": "https://www.mandarinoriental.com/en/macau/one-central/dine/vida-rica-bar",
  "sources": [
   {
    "url": "https://www.mandarinoriental.com/en/macau/one-central/dine/vida-rica-bar",
    "official": true
   },
   {
    "url": "https://www.mandarinoriental.com/en/macau/one-central/contact-us",
    "official": true
   },
   {
    "url": "https://thebay.mo/partner-feature/vida-rica-bar-wedding-mandarin-oriental-macao/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "long-bar-raffles",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Long Bar",
  "zh": "長廊酒吧",
  "area": "cotai",
  "address": [
   "",
   "Raffles at Galaxy Macau, Estrada da Baía da Nossa Senhora da Esperança, Cotai"
  ],
  "lat": 22.14897,
  "lng": 113.55433,
  "near": true,
  "about": [
   "Quầy bar của khách sạn Raffles tại Galaxy Macau, nghỉ thứ Hai.",
   "澳门银河莱佛士酒店的酒吧，周一休息。",
   "Bar at Raffles at Galaxy Macau, closed on Mondays."
  ],
  "hours": [
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "18:00 – 01:00, Tuesday to Sunday",
  "price": "",
  "phone": "+853 8883 2221",
  "site": "https://www.rafflesmacau.com/dining/restaurants/long-bar/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/long-bar/",
    "official": true
   },
   {
    "url": "https://www.rafflesmacau.com/dining/restaurants/long-bar/",
    "official": true
   },
   {
    "url": "https://www.capellamacau.com/zh-hant/dining/restaurants/long-bar/",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "andaz-bar",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Andaz Bar",
  "zh": "安達仕酒吧",
  "area": "cotai",
  "address": [
   "澳門安達仕酒店北翼大樓6樓",
   "Level 6, North Tower, Andaz Macau, Galaxy Macau, Cotai"
  ],
  "lat": 22.14696,
  "lng": 113.55665,
  "near": true,
  "about": [
   "Quầy bar của khách sạn Andaz Macau, mở từ trưa đến khuya.",
   "澳门安达仕酒店内的酒吧，从中午前营业至深夜。",
   "Bar at Andaz Macau, open from late morning to midnight or later."
  ],
  "hours": [
   [
    [
     "11:00",
     "24:00"
    ]
   ],
   [
    [
     "11:00",
     "24:00"
    ]
   ],
   [
    [
     "11:00",
     "24:00"
    ]
   ],
   [
    [
     "11:00",
     "24:00"
    ]
   ],
   [
    [
     "11:00",
     "24:00"
    ]
   ],
   [
    [
     "11:00",
     "01:00"
    ]
   ],
   [
    [
     "11:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "11:00 - 24:00 Sunday to Thursday; 11:00 - 01:00 Friday to Saturday",
  "price": "",
  "phone": "+853 8883 2221",
  "site": "https://www.galaxymacau.com/dining/restaurants/andaz-bar/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/andaz-bar/",
    "official": true
   },
   {
    "url": "https://www.hyatt.com/andaz/en-US/macaz-andaz-macau/dining",
    "official": true
   },
   {
    "url": "https://you.ctrip.com/food/39/15315990.html",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "bar-patua",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Bar Patuá",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "MGM COTAI, Avenida da Nave Desportiva, Cotai"
  ],
  "lat": 22.14554,
  "lng": 113.56807,
  "near": false,
  "about": [
   "Quầy cocktail lấy cảm hứng từ văn hóa Macanese tại MGM Cotai, có đêm nhạc cuối tuần.",
   "美狮美高梅内以土生葡人文化为灵感的鸡尾酒吧，周末设音乐之夜。",
   "Macanese-inspired cocktail bar at MGM COTAI with weekend music nights."
  ],
  "hours": [
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ],
   [
    [
     "18:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "Daily: 6:00 PM - 1:00 AM; Music Night Friday - Sunday: 9:30 PM - 12:15 AM",
  "price": "",
  "phone": "+853 8806 2398",
  "site": "https://www.mgm.mo/en/dining/mgm-cotai/bar-patua",
  "sources": [
   {
    "url": "https://www.mgm.mo/en/dining/mgm-cotai/bar-patua",
    "official": true
   },
   {
    "url": "https://www.mgm.mo/en/cotai/about-us/operating-hours-update",
    "official": true
   }
  ],
  "late": false,
  "age": "18+",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "aba-bar",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "ABA Bar",
  "zh": "",
  "area": "peninsula",
  "address": [
   "",
   "Aux Beaux Arts, MGM MACAU"
  ],
  "lat": 22.18557,
  "lng": 113.5479,
  "near": true,
  "about": [
   "Quầy bar thuộc nhà hàng Pháp Aux Beaux Arts trong MGM Macau.",
   "澳门美高梅法式餐厅 Aux Beaux Arts 内的酒吧。",
   "Bar within the French restaurant Aux Beaux Arts at MGM MACAU."
  ],
  "hours": [
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "24:00"
    ]
   ],
   [
    [
     "12:00",
     "15:00"
    ],
    [
     "17:30",
     "24:00"
    ]
   ]
  ],
  "hoursText": "Sun - Thu: 12:00 PM - 3:00 PM | 5:30 PM - 11:00 PM; Fri & Sat: 12:00 PM - 3:00 PM | 5:30 PM - 12:00 AM",
  "price": "",
  "phone": "+853 8802 2319",
  "site": "https://www.mgm.mo/en/dining/mgm-macau/aux-beaux-arts",
  "sources": [
   {
    "url": "https://www.mgm.mo/en/visit/operating-hours",
    "official": true
   },
   {
    "url": "https://macaudailytimes.com.mo/mgm-wins-honors-at-tatler-best-hong-kong-and-macau-awards-2026.html",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "blind-tiger",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Blind Tiger",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "Level 40, W Macau - Studio City, Avenida de Cotai"
  ],
  "lat": 22.14231,
  "lng": 113.55968,
  "near": false,
  "about": [
   "Quầy bar trên tầng 40 của khách sạn W Macau tại Studio City.",
   "新濠影汇 W 酒店40楼的酒吧。",
   "Bar on level 40 of W Macau at Studio City."
  ],
  "hours": [
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ],
   [
    [
     "17:00",
     "01:00"
    ]
   ]
  ],
  "hoursText": "17:00-01:00",
  "price": "",
  "phone": "+853 8865 1366",
  "site": "https://www.studiocity-macau.com/en/dining/blind-tiger",
  "sources": [
   {
    "url": "https://www.studiocity-macau.com/en/dining/blind-tiger",
    "official": true
   },
   {
    "url": "https://www.tatlerasia.com/dining/blind-tiger-macau?listId=349",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "para-club",
  "cats": [
   "club"
  ],
  "kind": "club",
  "name": "Para Club",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "Level 2, City of Dreams, Cotai"
  ],
  "lat": 22.14824,
  "lng": 113.56551,
  "near": false,
  "about": [
   "Hộp đêm hai tầng tại City of Dreams với các phòng VIP theo chủ đề.",
   "新濠天地的两层夜店，设有主题VIP房。",
   "Two-level nightclub at City of Dreams with themed VIP rooms."
  ],
  "hours": null,
  "hoursText": "21:00 - 06:00",
  "price": "Saturday entry MOP 250 with 2 drinks; ladies' free-flow nights Wednesday and Friday",
  "phone": "+853 6333 6300",
  "site": "https://www.cityofdreamsmacau.com/en/attractions/para-club",
  "sources": [
   {
    "url": "https://www.cityofdreamsmacau.com/en/attractions/para-club",
    "official": true
   },
   {
    "url": "https://www.hkclubbing.com/directory/nightclubs/para-club-macau.html",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "club-mop",
  "cats": [
   "club"
  ],
  "kind": "club",
  "name": "Club MOP",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "Shop 3100, Level 3, Studio City, Cotai"
  ],
  "lat": 22.14497,
  "lng": 113.56373,
  "near": true,
  "about": [
   "Hộp đêm ở tầng 3 của Studio City.",
   "新濠影汇3楼的夜店。",
   "Nightclub on Level 3 of Studio City."
  ],
  "hours": null,
  "hoursText": "18:00 – 04:00",
  "price": "",
  "phone": "+853 6333 7557",
  "site": "https://www.studiocity-macau.com/en/attractions/club-mop",
  "sources": [
   {
    "url": "https://www.studiocity-macau.com/en/attractions/club-mop",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "sky-21",
  "cats": [
   "bar"
  ],
  "kind": "lounge",
  "name": "SKY 21",
  "zh": "",
  "area": "peninsula",
  "address": [
   "澳門商業大馬路251A–301號友邦廣場21樓",
   "21/F, AIA Tower, 251A-301 Avenida Comercial de Macau"
  ],
  "lat": 22.19003,
  "lng": 113.54047,
  "near": false,
  "about": [
   "Bar và nhà hàng trên tầng 21 của tòa AIA trên bán đảo Macao.",
   "澳门半岛友邦广场21楼的酒吧餐厅。",
   "Bar and restaurant on the 21st floor of AIA Tower on the Macau peninsula."
  ],
  "hours": [
   [
    [
     "14:30",
     "02:30"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ],
   [
    [
     "11:45",
     "03:00"
    ]
   ]
  ],
  "hoursText": "Mon – Sat 11:45 – 03:00; Sun & Public Holiday 14:30 – 02:30",
  "price": "",
  "phone": "+853 2822 2122",
  "site": "https://skyconceptmacau.com/en/sky21/",
  "sources": [
   {
    "url": "https://skyconceptmacau.com/en/sky21/",
    "official": true
   },
   {
    "url": "https://hk.trip.com/blog/macau-clubbing/",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "prem1er-bar",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "PREM1ER Bar & Tasting Room",
  "zh": "",
  "area": "taipa",
  "address": [
   "",
   "86 Rua Direita Carlos Eugénio, Old Taipa"
  ],
  "lat": 22.15347,
  "lng": 113.55799,
  "near": false,
  "about": [
   "Quầy bar độc lập ở khu phố cổ Taipa, có nhạc sống.",
   "氹仔旧城区的独立酒吧，设有现场音乐。",
   "Independent bar in Old Taipa with live music."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "+853 2882 7109",
  "site": "https://www.prem1er.com/contact_us",
  "sources": [
   {
    "url": "https://www.prem1er.com/contact_us",
    "official": true
   },
   {
    "url": "https://www.openrice.com/en/macau/r-prem1er-bar-tasting-room-vila-de-taipa-international-r504956",
    "official": false
   },
   {
    "url": "https://wanderlog.com/list/geoCategory/817307/best-bars-with-live-music-in-macau",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "goa-nights",
  "cats": [
   "bar"
  ],
  "kind": "bar",
  "name": "Goa Nights",
  "zh": "",
  "area": "cotai",
  "address": [
   "",
   "Shops E-G020-G021, Broadway Food Street, Broadway Macau, Cotai"
  ],
  "lat": 22.14751,
  "lng": 113.55173,
  "near": false,
  "about": [
   "Quầy bar mang phong cách Ấn Độ, đã chuyển từ Taipa Village sang Broadway Food Street năm 2024.",
   "印度风格酒吧，2024年由氹仔旧城区迁至百老汇美食街。",
   "Indian-themed bar that moved from Taipa Village to Broadway Food Street in 2024."
  ],
  "hours": [
   [
    [
     "12:00",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "23:00"
    ]
   ],
   [
    [
     "12:00",
     "24:00"
    ]
   ],
   [
    [
     "12:00",
     "24:00"
    ]
   ]
  ],
  "hoursText": "12:00–23:00 Sunday to Thursday; 12:00–00:00 Friday and Saturday",
  "price": "",
  "phone": "+853 2856 7819",
  "site": "https://www.galaxymacau.com/dining/restaurants/goa-nights/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/dining/restaurants/goa-nights/",
    "official": true
   },
   {
    "url": "https://barmagazine.com/bars/goa-nights-macau",
    "official": false
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "house-of-dancing-water",
  "cats": [
   "vui",
   "gia-dinh"
  ],
  "kind": "show",
  "name": "House of Dancing Water",
  "zh": "水舞間",
  "area": "cotai",
  "address": [
   "",
   "Estrada do Istmo, Cotai, Macau"
  ],
  "lat": 22.14997,
  "lng": 113.56779,
  "near": false,
  "about": [
   "Vở diễn trên nước thường trú tại City of Dreams, phiên bản mới ra mắt tháng 5/2025.",
   "新濠天地的驻场水上汇演，全新版本于2025年5月首演。",
   "Resident water-stage show at City of Dreams; a reimagined version premiered in May 2025."
  ],
  "hours": null,
  "hoursText": "",
  "price": "Gallery MOP 698, Signature MOP 898, Grand MOP 1,098, Premium MOP 1,298, Golden Circle MOP 1,598, VVIP Box MOP 28,000 / 38,000",
  "phone": "",
  "site": "https://www.cityofdreamsmacau.com/en/house-of-dancing-water",
  "sources": [
   {
    "url": "https://www.cityofdreamsmacau.com/en/house-of-dancing-water",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/events/whatson/14318",
    "official": true
   },
   {
    "url": "https://www.cityofdreamsmacau.com/en/contact-us",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "macau-2049",
  "cats": [
   "vui"
  ],
  "kind": "show",
  "name": "Macau 2049",
  "zh": "澳門2049",
  "area": "cotai",
  "address": [
   "路氹城，鄰近體育館大馬路",
   "Avenida da Nave Desportiva, Cotai, Macau"
  ],
  "lat": 22.14554,
  "lng": 113.56807,
  "near": true,
  "about": [
   "Vở diễn thường trú của đạo diễn Trương Nghệ Mưu tại nhà hát MGM ở MGM Cotai, dài khoảng 80 phút.",
   "张艺谋执导的驻场演出，在美狮美高梅的美高梅剧院上演，约80分钟。",
   "Zhang Yimou residency show at MGM Theater, MGM Cotai; about 80 minutes."
  ],
  "hours": null,
  "hoursText": "3:00 P.M. (schedule adjusted from August 1)",
  "price": "MOP 288 · MOP 488 · MOP 688 · MOP 888",
  "phone": "(853) 8802 3833",
  "site": "https://macau2049.mgm.mo/",
  "sources": [
   {
    "url": "https://macau2049.mgm.mo/",
    "official": true
   },
   {
    "url": "https://www.mgm.mo/en/entertainment/story/mgm-day-trip",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/events/whatson/11146?month=202501",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "wynn-palace-skycab",
  "cats": [
   "vui"
  ],
  "kind": "attraction",
  "name": "SkyCab at Wynn Palace",
  "zh": "觀光纜車",
  "area": "cotai",
  "address": [
   "路氹填海區，鄰近體育館大馬路",
   "Avenida da Nave Desportiva, Cotai, Macau"
  ],
  "lat": 22.147784,
  "lng": 113.569798,
  "near": true,
  "about": [
   "Cáp treo hình rồng, cabin 6 người, bay qua hồ biểu diễn. Các ngày 24, 25, 30/12/2026 chạy đến nửa đêm.",
   "龙形主题六人缆车，飞越表演湖；2026年12月24、25及30日运营至午夜。",
   "Dragon-themed six-seat cable car over the Performance Lake; runs to midnight on 24, 25 and 30 Dec 2026."
  ],
  "hours": [
   [
    [
     "16:00",
     "22:00"
    ]
   ],
   [
    [
     "16:00",
     "22:00"
    ]
   ],
   [
    [
     "16:00",
     "22:00"
    ]
   ],
   [
    [
     "16:00",
     "22:00"
    ]
   ],
   [
    [
     "16:00",
     "22:00"
    ]
   ],
   [
    [
     "16:00",
     "00:00"
    ]
   ],
   [
    [
     "16:00",
     "00:00"
    ]
   ]
  ],
  "hoursText": "Sunday to Thursday 4:00pm-10:00pm (last entry 9:40pm); Friday and Saturday 4:00pm-12:00am (last entry 11:40pm)",
  "price": "",
  "phone": "(853) 8889 8889",
  "site": "https://www.wynnresortsmacau.com/en/wynn-palace/experiences/entertainment/sky-cab",
  "sources": [
   {
    "url": "https://www.wynnresortsmacau.com/en/wynn-palace/experiences/entertainment/sky-cab",
    "official": true
   },
   {
    "url": "https://www.wynnresortsmacau.com/en/wynn-palace/contact-us",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/accommodation/wynn-palace/",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "wynn-macau-performance-lake",
  "cats": [
   "vui"
  ],
  "kind": "show",
  "name": "Performance Lake at Wynn Macau",
  "zh": "表演湖",
  "area": "peninsula",
  "address": [
   "澳門外港填海區仙德麗街",
   "Rua Cidade de Sintra, NAPE, Macau"
  ],
  "lat": 22.18786,
  "lng": 113.54713,
  "near": true,
  "about": [
   "Màn nhạc nước ngoài trời trước khách sạn Wynn trên bán đảo Macao.",
   "澳门半岛永利酒店门前的户外音乐喷泉表演。",
   "Outdoor fountain show in front of Wynn Macau on the peninsula."
  ],
  "hours": [
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ]
  ],
  "hoursText": "Monday to Wednesday 12:00pm-10:00pm every 30 minutes; Thursday to Sunday 12:00pm-7:00pm every 30 minutes, 7:00pm-10:00pm every 20 minutes",
  "price": "免費看",
  "phone": "",
  "site": "https://www.wynnresortsmacau.com/en/wynn-macau/experiences/entertainment/performance-lake-wm",
  "sources": [
   {
    "url": "https://www.wynnresortsmacau.com/en/wynn-macau/experiences/entertainment/performance-lake-wm",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/shows-and-entertainment/shows/performance-lake",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/shows-and-entertainment/shows/tree-of-prosperity",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "galaxy-diamond-show",
  "cats": [
   "vui"
  ],
  "kind": "show",
  "name": "Galaxy Macau Diamond Show",
  "zh": "運財銀鑽",
  "area": "cotai",
  "address": [
   "路氹填海區，蓮花海濱大馬路東面及望德聖母灣大馬路南面",
   ""
  ],
  "lat": null,
  "lng": null,
  "near": false,
  "about": [
   "Viên kim cương khổng lồ xoay giữa màn nước tại sảnh Diamond Lobby của Galaxy Macau.",
   "澳门银河钻石大堂内的巨型旋转钻石水幕表演。",
   "A giant diamond rotates amid fountains in the Diamond Lobby of Galaxy Macau."
  ],
  "hours": [
   [
    [
     "10:00",
     "00:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "12:00",
     "22:00"
    ]
   ],
   [
    [
     "10:00",
     "00:00"
    ]
   ],
   [
    [
     "10:00",
     "00:00"
    ]
   ]
  ],
  "hoursText": "12:00 – 22:00, every 30 minutes (Mon - Thur); 10:00 – 00:00, every 30 minutes (Fri, Sat, Sun & Public Holidays)",
  "price": "",
  "phone": "",
  "site": "https://www.galaxymacau.com/entertainment/galaxy-resort-diamond-show/",
  "sources": [
   {
    "url": "https://www.galaxymacau.com/entertainment/galaxy-resort-diamond-show/",
    "official": true
   },
   {
    "url": "https://www.galaxymacau.com/entertainment/galaxy-macau-diamond-show/",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/accommodation/galaxy",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "londoner-changing-of-the-guard",
  "cats": [
   "vui"
  ],
  "kind": "show",
  "name": "Changing of the Guard at The Londoner Macao",
  "zh": "皇家衛兵換崗",
  "area": "cotai",
  "address": [
   "",
   ""
  ],
  "lat": 22.14684,
  "lng": 113.56473,
  "near": true,
  "about": [
   "Màn đổi gác phong cách Anh với nghệ sĩ, hiệu ứng và nhạc riêng tại sảnh Crystal Palace.",
   "澳门伦敦人水晶金殿大堂上演的英式卫兵换岗表演。",
   "British-style guard-change performance with artists, effects and music in the Crystal Palace atrium."
  ],
  "hours": null,
  "hoursText": "",
  "price": "",
  "phone": "",
  "site": "https://www.londonermacao.com/macau-attractions.html",
  "sources": [
   {
    "url": "https://www.londonermacao.com/macau-attractions.html",
    "official": true
   },
   {
    "url": "https://en.sandsresortsmacao.com/sands-lifestyle/press-release/2023-05-18/the-londoner-macao-to-launch-changing-of-the-guard.html",
    "official": true
   },
   {
    "url": "https://www.londonermacao.com/offers/londoner-cny-campaign-2026.html",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": true,
  "checked": "2026-12-25"
 },
 {
  "id": "mgm-spectacle",
  "cats": [
   "vui",
   "gia-dinh"
  ],
  "kind": "attraction",
  "name": "The Spectacle at MGM Cotai",
  "zh": "視博廣場",
  "area": "cotai",
  "address": [
   "路氹城，鄰近體育館大馬路",
   "Avenida da Nave Desportiva, Cotai, Macau"
  ],
  "lat": 22.14554,
  "lng": 113.56807,
  "near": true,
  "about": [
   "Quảng trường trong nhà của MGM Cotai với các suất diễn theo mùa; hiện là chương trình mùa đông La La Lights.",
   "美狮美高梅的室内广场，按季节推出表演，现为冬季节目 La La Lights。",
   "Indoor atrium at MGM Cotai with seasonal performances; currently the La La Lights winter programme."
  ],
  "hours": null,
  "hoursText": "Daily at 1:00 PM, 3:00 PM, 4:30 PM, and 6:00 PM (La La Lights winter performance)",
  "price": "",
  "phone": "(853) 8806 8888",
  "site": "https://www.mgm.mo/en/entertainment/happening/spectacle-winter-performance-la-la-lights",
  "sources": [
   {
    "url": "https://www.mgm.mo/en/entertainment/happening/spectacle-winter-performance-la-la-lights",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/whatson",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/accommodation/mgm-cotai/",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "teamlab-supernature-macao",
  "cats": [
   "vui",
   "gia-dinh"
  ],
  "kind": "attraction",
  "name": "teamLab SuperNature Macao",
  "zh": "teamLab超自然空間",
  "area": "cotai",
  "address": [
   "澳門氹仔望德聖母灣大馬路",
   ""
  ],
  "lat": 22.1443,
  "lng": 113.55869,
  "near": false,
  "about": [
   "Không gian nghệ thuật số tương tác trong khu triển lãm Cotai Expo của The Venetian Macao.",
   "澳门威尼斯人金光会展内的互动数字艺术空间。",
   "Interactive digital art space in the Cotai Expo area of The Venetian Macao."
  ],
  "hours": null,
  "hoursText": "11:00am – 7:00pm daily with last entry at 6:15pm",
  "price": "基礎門票全日 $288；兒童（3-12歲）$208",
  "phone": "",
  "site": "https://www.venetianmacao.com/entertainment/teamlab.html",
  "sources": [
   {
    "url": "https://www.venetianmacao.com/entertainment/teamlab.html",
    "official": true
   },
   {
    "url": "https://www.teamlab.art/e/macao/",
    "official": true
   },
   {
    "url": "https://hk.cotaiticketing.com/shows/teamlab.html",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "kids-city",
  "cats": [
   "gia-dinh",
   "vui"
  ],
  "kind": "family",
  "name": "Kids' City",
  "zh": "童夢天地",
  "area": "cotai",
  "address": [
   "",
   "Level 3, City of Dreams, Estrada do Istmo, Cotai, Macau"
  ],
  "lat": 22.14836,
  "lng": 113.56751,
  "near": false,
  "about": [
   "Khu vui chơi trong nhà cho trẻ em ở tầng 3 City of Dreams.",
   "新濠天地三楼的室内儿童乐园。",
   "Indoor children's play area on Level 3 of City of Dreams."
  ],
  "hours": [
   [
    [
     "10:30",
     "19:00"
    ]
   ],
   [
    [
     "10:30",
     "19:00"
    ]
   ],
   [
    [
     "10:30",
     "19:00"
    ]
   ],
   [],
   [],
   [
    [
     "10:30",
     "19:00"
    ]
   ],
   [
    [
     "10:30",
     "19:00"
    ]
   ]
  ],
  "hoursText": "10:30 to 19:00, last admission 18:00; closed Wednesday and Thursday except certain school holidays",
  "price": "Kids 1-17: MOP 150 (Mon, Tue, Fri), MOP 180 (weekends, public and school holidays); adults MOP 20; under 1 free",
  "phone": "",
  "site": "https://www.cityofdreamsmacau.com/en/attractions/kids-city",
  "sources": [
   {
    "url": "https://www.cityofdreamsmacau.com/en/attractions/kids-city",
    "official": true
   },
   {
    "url": "https://www.cityofdreamsmacau.com/en/contact-us",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "super-fun-zone",
  "cats": [
   "gia-dinh",
   "vui"
  ],
  "kind": "family",
  "name": "Super Fun Zone",
  "zh": "滿紛樂園",
  "area": "cotai",
  "address": [
   "路氹連貫公路981，1011，1041及1071號",
   ""
  ],
  "lat": null,
  "lng": null,
  "near": false,
  "about": [
   "Khu vui chơi trong nhà nhiều tầng với năm khu chủ đề tại Studio City.",
   "新濠影汇内设五大主题区的多层室内游乐场。",
   "Multi-level indoor playground with five themed zones at Studio City."
  ],
  "hours": [
   [
    [
     "10:30",
     "19:00"
    ]
   ],
   [
    [
     "11:00",
     "19:00"
    ]
   ],
   [
    [
     "11:00",
     "19:00"
    ]
   ],
   [
    [
     "11:00",
     "19:00"
    ]
   ],
   [
    [
     "11:00",
     "19:00"
    ]
   ],
   [
    [
     "11:00",
     "19:00"
    ]
   ],
   [
    [
     "10:30",
     "19:00"
    ]
   ]
  ],
  "hoursText": "Weekdays 11:00 to 19:00; weekends and holidays 10:30 to 19:00",
  "price": "Adult MOP 100 (weekday) / MOP 120 (weekend, holiday); child MOP 180 / MOP 230",
  "phone": "(853) 8865 6767",
  "site": "https://www.studiocity-macau.com/en/attractions/super-fun-zone",
  "sources": [
   {
    "url": "https://www.studiocity-macau.com/en/attractions/super-fun-zone",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/en/events/whatson/13047",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/accommodation/studio-city-hotel",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 },
 {
  "id": "studio-city-cinema",
  "cats": [
   "vui",
   "gia-dinh"
  ],
  "kind": "attraction",
  "name": "Studio City Cinema",
  "zh": "",
  "area": "cotai",
  "address": [
   "路氹連貫公路981，1011，1041及1071號",
   "Level 2, Studio City"
  ],
  "lat": 22.14497,
  "lng": 113.56373,
  "near": true,
  "about": [
   "Rạp chiếu phim ở tầng 2 Studio City.",
   "新濠影汇二楼的电影院。",
   "Cinema on Level 2 of Studio City."
  ],
  "hours": [
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ],
   [
    [
     "11:30",
     "22:30"
    ]
   ]
  ],
  "hoursText": "Box office 11:30 to 22:30 (10:30 to 22:30 on public holidays)",
  "price": "2D: from MOP 75 / single seat; from MOP 150 / double seat",
  "phone": "",
  "site": "https://www.studiocity-macau.com/en/attractions/cinema-booking",
  "sources": [
   {
    "url": "https://www.studiocity-macau.com/en/attractions/cinema-booking",
    "official": true
   },
   {
    "url": "https://www.macaotourism.gov.mo/zh-hant/accommodation/studio-city-hotel",
    "official": true
   }
  ],
  "late": false,
  "age": "",
  "conflict": false,
  "checked": "2026-12-30",
  "verified": "2026-12-30"
 }
];
// Đã có ở js/data/places.js: chỉ xếp thêm vào nhóm của mục này, không chép dữ liệu.
export const SHARED = { 'wynn-palace': ['vui'], 'thap-eiffel-macao': ['vui', 'du-lich'], 'thap-macao': ['vui', 'du-lich'] };
/** Thông báo tạm đóng đã biết: [từ, đến]. */
export const CLOSURES = { 'thap-eiffel-macao': ['2026-12-26', '2027-01-01'], 'vida-rica-bar': ['2026-12-31', '2026-12-31'] }; // Vida Rica Bar: trang khách sạn ghi đóng 31/12 vì tiệc riêng (đọc ngày 30/12/2026)
