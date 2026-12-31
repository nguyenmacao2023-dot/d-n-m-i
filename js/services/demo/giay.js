// Chế độ xem thử của "Chụp là hiểu" và "Viết giúp thư": MỘT kết quả mẫu cố định để xem giao diện. Không gọi AI, không gửi ảnh hay chữ đi đâu.
// Giao diện ghi rõ đây là mẫu (isSample). Nội dung không đọc từ ảnh người dùng chọn.

const PAPER = {
  vi: {
    la_gi: 'Thư mẫu: cơ quan xuất nhập cảnh (治安警察局 居留及逗留事務廳) báo thẻ lao động nước ngoài (thẻ xanh) của bạn sắp hết hạn.',
    can_lam: ['Nhắc chủ của bạn nộp hồ sơ gia hạn. Việc này chủ làm, bạn không tự làm được.', 'Chuẩn bị hộ chiếu còn hạn và thẻ đang dùng để đưa cho chủ khi họ cần.'],
    han: [{ ngay: '2027-01-15', viec: 'Giấy ghi nên nộp hồ sơ gia hạn trước ngày 15/01/2027. Thẻ hết hạn ngày 14/02/2027.' }],
    can_than: ['Giấy ghi: quá hạn mà chưa gia hạn thì giấy phép ở lại bị hủy.'],
    khong_ro: ['Dòng mã số thông báo ở góc trên bị mờ, Sen không đọc được.'],
  },
  'zh-CN': {
    la_gi: '示例信件：出入境部门（治安警察局 居留及逗留事務廳）通知你的外地雇员身份认别证（蓝卡）即将到期。',
    can_lam: ['提醒雇主递交续期申请。这件事由雇主办理，你自己办不了。', '准备好有效护照和现有的蓝卡，雇主需要时交给他。'],
    han: [{ ngay: '2027-01-15', viec: '信上写明应在 2027 年 1 月 15 日前递交续期申请。蓝卡于 2027 年 2 月 14 日到期。' }],
    can_than: ['信上写明：逾期未续期，逗留许可将被取消。'],
    khong_ro: ['右上角的通知编号模糊，Sen 看不清。'],
  },
  en: {
    la_gi: 'Sample letter: the immigration office (治安警察局 居留及逗留事務廳) says your non-resident worker card (blue card) is about to expire.',
    can_lam: ['Remind your employer to file the renewal. The employer does this; you cannot do it yourself.', 'Have your valid passport and your current card ready for when your employer asks.'],
    han: [{ ngay: '2027-01-15', viec: 'The letter says the renewal should be filed before 15 January 2027. The card expires on 14 February 2027.' }],
    can_than: ['The letter says: if the card is not renewed in time, your permission to stay is cancelled.'],
    khong_ro: ['The notice number in the top corner is blurred. Sen could not read it.'],
  },
};

/** Mã cơ quan và mã bài phải có thật trong js/data (tests/chup-la-hieu.test.mjs canh việc này). */
export const SAMPLE_OFFICES = ['xuat-nhap-canh'];
export const SAMPLE_LAWS = ['gia-han-the-lao-dong'];
const pause = (signal) => new Promise((done, stop) => { const timer = setTimeout(done, 700); signal?.addEventListener('abort', () => { clearTimeout(timer); stop(new DOMException('Đã dừng', 'AbortError')); }, { once: true }); });

export async function readPaper(_photos, lang, signal) {
  await pause(signal); // để thấy được trạng thái "Sen đang đọc"
  return { answer: { doc_duoc: true, loai: 'thu-co-quan', ...(PAPER[lang] ?? PAPER.vi), co_quan: SAMPLE_OFFICES, bai_luat: SAMPLE_LAWS }, offices: SAMPLE_OFFICES, laws: SAMPLE_LAWS, isSample: true };
}

const LETTER = {
  hant: '陳經理：\n\n您好！我是【姓名】。因家中有事，想申請於 1 月 20 日至 1 月 22 日休假三天，1 月 23 日照常上班。\n\n休假前我會把手上的工作交代清楚。如需調整日期，請告訴我。\n\n謝謝您！\n\n【姓名】\n2026 年 12 月 30 日',
  hans: '陈经理：\n\n您好！我是【姓名】。因家中有事，想申请于 1 月 20 日至 1 月 22 日休假三天，1 月 23 日照常上班。\n\n休假前我会把手上的工作交代清楚。如需调整日期，请告诉我。\n\n谢谢您！\n\n【姓名】\n2026 年 12 月 30 日',
};
const BACK = {
  vi: { dich_lai: 'Quản lý Trần:\n\nChào anh/chị! Tôi là 【họ tên】. Vì nhà có việc, tôi xin nghỉ phép ba ngày, từ 20/1 đến 22/1, ngày 23/1 đi làm lại bình thường.\n\nTrước khi nghỉ tôi sẽ bàn giao rõ công việc đang làm. Nếu cần đổi ngày, xin báo cho tôi.\n\nCảm ơn anh/chị!\n\n【họ tên】\nNgày 30/12/2026', luu_y: ['Điền họ tên của bạn vào hai chỗ 【姓名】.', 'Xem lại tên người nhận và ngày nghỉ cho đúng.'] },
  'zh-CN': { dich_lai: '陈经理：\n\n您好！我是【姓名】。因家中有事，想申请 1 月 20 日至 22 日休假三天，1 月 23 日照常上班。\n\n休假前我会交代好手上的工作。如需调整日期，请告诉我。\n\n谢谢您！\n\n【姓名】\n2026 年 12 月 30 日', luu_y: ['在两处【姓名】填上你的名字。', '核对收信人姓名和休假日期。'] },
  en: { dich_lai: 'Manager Chan,\n\nHello! I am 【name】. Because of a family matter, I would like to take three days of leave from 20 to 22 January and return to work as usual on 23 January.\n\nBefore my leave I will hand over the work I have in hand. If the dates need to change, please tell me.\n\nThank you!\n\n【name】\n30 December 2026', luu_y: ['Put your name in the two 【姓名】 blanks.', 'Check the name of the person you are writing to and the leave dates.'] },
};

export async function writeLetter({ script, to }) {
  await pause();
  return { answer: { tu_choi: '', thu: LETTER[script] ?? LETTER.hant, ...(BACK[to] ?? BACK.vi), thieu_so: [] }, isSample: true };
}
