// Chữ dùng cho phần xe buýt. Dữ liệu tuyến và trạm nằm ở assets/data/bus.json (xem docs/KHAM-PHA-MACAO.md).
/** Nơi hay đi: bấm để tìm nhanh. Giá trị là chữ có trên biển trạm. */
export const PLACES = ['關閘', '新馬路', '外港碼頭', '澳門機場', '威尼斯人', '官也街', '媽閣', '紅街市', '勞工事務局', '黑沙海灘'];

/* Chữ giản thể của các chữ có trong tên trạm, để người dùng gõ giản thể vẫn tìm được. */
const PAIRS = '亚亞乐樂书書买買云雲产產亲親仅僅从從仓倉伟偉众眾会會伦倫体體侨僑俪儷兰蘭关關兴興养養冈岡军軍农農冯馮冲沖决決况況冻凍凤鳳凯凱击擊划劃则則刚剛创創剧劇办辦务務动動劳勞势勢区區医醫华華协協单單卖賣卢盧卫衛厂廠厅廳历歷压壓县縣参參双雙发發变變叶葉号號吴吳员員启啟响響团團园園围圍国國图圖圆圓场場坏壞块塊坚堅坛壇坝壩垒壘墙牆壮壯声聲处處备備复復头頭夹夾奥奧妇婦妈媽孙孫学學宁寧宝寶实實审審宽寬宾賓对對导導寿壽将將尔爾尘塵层層属屬岁歲岗崗岛島岭嶺币幣师師带帶帮幫干幹广廣庄莊庆慶库庫应應庙廟废廢开開张張弯彎归歸当當录錄忆憶态態总總恋戀悦悅惊驚惩懲愿願戏戲战戰户戶扑撲执執扩擴扫掃扬揚护護报報担擔拥擁择擇挂掛挡擋挤擠挥揮损損换換据據敌敵数數断斷无無时時显顯晋晉晓曉暂暫术術机機杂雜权權条條来來杨楊极極构構枢樞枪槍柜櫃标標栈棧树樹样樣桥橋档檔梦夢检檢楼樓欢歡欧歐残殘毕畢气氣汇匯汉漢汤湯沟溝泽澤洁潔济濟浓濃涛濤润潤涧澗涨漲渊淵渔漁温溫湾灣滩灘湿濕满滿滨濱潜潛灭滅灯燈灵靈炉爐点點烧燒热熱爱愛爷爺牵牽状狀独獨狮獅猎獵环環现現玛瑪琼瓊电電画畫畅暢疗療盐鹽监監盖蓋盘盤码碼矿礦础礎确確礼禮祸禍种種积積称稱稳穩穷窮窃竊竞競笔筆筑築签簽简簡类類粤粵粮糧紧緊纪紀约約红紅纳納纽紐线線练練组組细細终終经經结結绕繞给給络絡统統继繼绩績续續绿綠缆纜编編网網罗羅美美联聯肤膚肠腸胜勝脉脈脑腦脚腳舰艦艺藝节節芦蘆苏蘇苹蘋范範茎莖荣榮药藥莲蓮营營萧蕭萨薩葱葱蓝藍虑慮虽雖虾蝦蚁蟻补補袭襲装裝见見观觀规規视視览覽觉覺角角计計订訂认認讨討让讓训訓议議记記讲講许許论論设設访訪证證评評诊診词詞译譯试試诚誠话話该該详詳语語误誤说說请請诸諸读讀谁誰调調谈談谊誼谐諧谢謝谱譜谷谷贝貝负負贡貢财財责責贤賢败敗货貨质質贩販贫貧购購贯貫贵貴贸貿费費贺賀资資赏賞赛賽赵趙赶趕跃躍车車轨軌转轉轮輪软軟轻輕载載较較辅輔辆輛输輸达達迁遷过過运運还還进進远遠连連迟遲适適选選遗遺邮郵邻鄰郑鄭酱醬里里重重释釋针針钓釣钟鐘钢鋼钱錢铁鐵铜銅银銀铺鋪锁鎖锦錦镇鎮镜鏡长長门門闪閃闭閉问問闲閒间間闸閘闻聞阁閣队隊阳陽阴陰际際陆陸陈陳险險随隨隐隱难難雏雛雾霧静靜页頁顶頂项項顺順须須顾顧顿頓预預领領频頻题題颜顏风風飞飛饭飯饮飲饼餅馆館马馬驶駛驾駕验驗骑騎骚騷鱼魚鲁魯鲍鮑鲜鮮鸟鳥鸡雞鸣鳴鸦鴉鸭鴨鸽鴿鸿鴻鹅鵝鹭鷺麦麥黄黃齐齊龄齡龙龍龟龜丽麗东東业業个個为為义義乡鄉万萬与與专專丰豐临臨';
const TRAD = new Map(Array.from({ length: PAIRS.length / 2 }, (_, i) => [PAIRS[i * 2], PAIRS[i * 2 + 1]]));
export const toTraditional = (text) => [...text].map((c) => TRAD.get(c) ?? c).join('');

/** Kỳ chạy xe: chữ của nguồn → [Việt, Trung giản thể, Anh]. */
export const PERIODS = {
  每日: ['Mỗi ngày', '每日', 'Every day'],
  '星期一至六（公眾假期除外）': ['Thứ Hai – thứ Bảy, trừ ngày lễ', '星期一至六（公众假期除外）', 'Mon – Sat, except public holidays'],
  星期日及公眾假期: ['Chủ nhật và ngày lễ', '星期日及公众假期', 'Sundays and public holidays'],
  '星期一至五（公眾假期除外）': ['Thứ Hai – thứ Sáu, trừ ngày lễ', '星期一至五（公众假期除外）', 'Mon – Fri, except public holidays'],
  '星期六、日及公眾假期': ['Thứ Bảy, Chủ nhật và ngày lễ', '星期六、日及公众假期', 'Weekends and public holidays'],
  '星期一至六（強制性假日除外）': ['Thứ Hai – thứ Bảy, trừ ngày nghỉ bắt buộc', '星期一至六（强制性假日除外）', 'Mon – Sat, except mandatory holidays'],
  星期日及強制性假日: ['Chủ nhật và ngày nghỉ bắt buộc', '星期日及强制性假日', 'Sundays and mandatory holidays'],
  '星期六（公眾假期除外）': ['Thứ Bảy, trừ ngày lễ', '星期六（公众假期除外）', 'Saturdays, except public holidays'],
  星期一至五: ['Thứ Hai – thứ Sáu', '星期一至五', 'Mon – Fri'],
  '星期一至五（公眾假期及澳門大學休假日除外）': ['Thứ Hai – thứ Sáu, trừ ngày lễ và ngày nghỉ của Đại học Macao', '星期一至五（公众假期及澳门大学休假日除外）', 'Mon – Fri, except public and University of Macau holidays'],
  '星期六、日、公眾假期及澳門大學休假日': ['Thứ Bảy, Chủ nhật, ngày lễ và ngày nghỉ của Đại học Macao', '星期六、日、公众假期及澳门大学休假日', 'Weekends, public and University of Macau holidays'],
  '星期一至五（強制性假日除外）': ['Thứ Hai – thứ Sáu, trừ ngày nghỉ bắt buộc', '星期一至五（强制性假日除外）', 'Mon – Fri, except mandatory holidays'],
  '星期六、日及強制性假日': ['Thứ Bảy, Chủ nhật và ngày nghỉ bắt buộc', '星期六、日及强制性假日', 'Weekends and mandatory holidays'],
};

/* Thay đổi do DSAT công bố mà bộ dữ liệu chưa có hoặc chỉ áp dụng tạm. from/until: ngày áp dụng ở Macao; hết hạn thì tự ẩn. */
export const CHANGES = [
  { routes: ['60', '61'], from: '2026-12-12', until: null, source: 'https://www.gov.mo/zh-hant/news/1287918/', issued: '2026-12-09',
    text: ['Từ 12/12/2026 tuyến này kéo dài tới Khu A đô thị mới (trạm cuối 東城第三街) và đổi một số trạm. Danh sách trạm dưới đây có thể chưa kịp cập nhật, hãy xem thông báo gốc.', '自2026年12月12日起，本路线延伸至新城A区（总站：东城第三街），并调整部分站点。以下站点列表可能尚未更新，请以官方公告为准。', 'Since 12 December 2026 this route extends to New Urban Zone A (terminus 東城第三街) and some stops changed. The stop list below may not be up to date; see the official notice.'] },
  { routes: ['3', '21A', '22', '23', '26A', '32', '33', 'MT4'], from: '2026-12-23', until: '2026-12-24', source: 'https://www.gov.mo/zh-hant/news/1291006/', issued: '2026-12-23',
    text: ['Đêm 24/12, chuyến cuối kéo dài tới 1 giờ sáng.', '12月24日尾班车延长至凌晨1时。', 'On 24 December the last bus is extended to 1 a.m.'] },
  { routes: ['101X'], from: '2026-12-23', until: '2026-12-27', source: 'https://www.gov.mo/zh-hant/news/1291006/', issued: '2026-12-23',
    text: ['Từ 25 đến 27/12 có thêm tuyến tăng cường 101XS, 9–20 giờ, 10–20 phút một chuyến.', '12月25日至27日增开101XS特别班次，9时至20时，每10至20分钟一班。', 'Extra 101XS buses run on 25–27 December, 9 a.m. to 8 p.m., every 10–20 minutes.'] },
];
