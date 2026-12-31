// "Nói hộ" (#/phien-dich): các câu của js/data/phrases.js xếp lại theo tình huống, để giơ máy cho người đối diện đọc.
// KHÔNG có câu tiếng Trung nào viết mới ở đây: mỗi mục chỉ là chữ Hán của một câu đã có trong kho (tests/noi-ho.test.mjs canh điều đó).
// Muốn thêm câu: thêm vào js/data/phrases.js sau khi có người bản xứ duyệt, rồi mới ghi vào tình huống.
import { PHRASES } from './phrases.js';

/** Câu trả lời để người đối diện chỉ tay, cũng lấy từ kho. Kho hiện chỉ có số đếm, tiền và rẽ trái/phải. */
export const ANSWERS = {
  tien: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '二十', '一百', '一千'],
  lan: ['一', '二', '三', '四'],
  gio: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'],
  huong: ['轉左', '轉右'],
};
/** [mã, biểu tượng, [chữ Hán hoặc [chữ Hán, bộ câu trả lời]]]. Tình huống nào kho chưa có câu trả lời hợp thì không có phần chỉ tay. */
export const SITUATIONS = [
  ['kham', 'heart-pulse', ['我唔舒服', '我想睇醫生', '我發燒', '我頭痛', '我肚痛', '呢度痛', '我有咗', '我對呢隻藥敏感', ['一日食幾多次？', 'lan'], '食飯前定食飯後？', '我想搵翻譯', '唔該寫低俾我睇']],
  ['co-quan', 'landmark', ['你好', '我係越南人', '我唔識講廣東話', '我想搵翻譯', '唔該講慢啲', '唔該寫低俾我睇', '我唔見咗證件', '我睇唔明，我唔簽', '唔該幫幫我', ['廁所喺邊？', 'huong']]],
  ['chu', 'briefcase-business', [['人工幾多？', 'tien'], ['幾點返工？', 'gio'], ['幾點收工？', 'gio'], '幾時出糧？', '今日使唔使加班？', '我想請假', '我唔舒服，今日返唔到工', '呢個點做？', '唔該教我', '我做完喇', '我睇唔明，我唔簽', '你哋請唔請人？']],
  ['taxi', 'bus', ['唔該去呢個地址', '前面停車，唔該', ['幾多錢？', 'tien'], '要幾耐？', '轉左', '轉右', '唔該俾張單我', ['巴士站喺邊？', 'huong'], '呢架車去唔去關閘？', '喺邊度落車？', '我蕩失路']],
  ['canh-sat', 'alert', ['救命！', '唔該幫幫我', '我要報警', '唔該叫救護車', '火燭！', '我唔見咗證件', '我唔見咗電話', '我蕩失路', '我想搵翻譯', '我睇唔明，我唔簽', '唔好掂我']],
  ['phong', 'house', [['呢間房幾多錢一個月？', 'tien'], '包唔包水電？', ['按金幾多？', 'tien'], '可唔可以睇房？', '幾時可以搬入嚟？', '可唔可以煮飯？', '有冇冷氣？', '廁所漏水', '冇電', '我唔見咗鎖匙']],
].map(([id, icon, list]) => ({ id, icon, list: list.map((x) => (Array.isArray(x) ? { han: x[0], answers: x[1] } : { han: x, answers: '' })) }));

const BY_HAN = new Map(PHRASES.flatMap((g) => g.list).map((p) => [p[0], p]));
/** Câu trong kho theo chữ Hán: [chữ Hán, Việt bính, Việt, Trung giản thể, Anh…]; undefined nếu kho không có. */
export const phraseOf = (han) => BY_HAN.get(han);
