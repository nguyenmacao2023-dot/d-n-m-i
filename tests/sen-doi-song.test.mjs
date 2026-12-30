// Chuyện bà con ở Macao hay hỏi: lương, tăng ca, ngày lễ, nghỉ việc, thuê nhà, xe buýt... Sen đáp ngay bằng ý đã đọc ở trang chính thức (js/data/hoi-dap.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/sen-10000.mjs';

boot();
const { FACTS } = await import('../js/data/hoi-dap.js');
const { ALL } = await import('../js/data/law.js');
const { factAsked } = await import('../js/core/sen-doi-song.js');
const { dataAnswer, forgetPlace, hear } = await import('../js/services/sen-du-lieu.js');
const { documents } = await import('../js/services/sen-tra.js');
const ask = async (q) => { forgetPlace(); const a = await dataAnswer(await hear(q)); return { text: a?.content ?? '', to: (a?.cards ?? []).map((c) => c.href).join(' ') }; };

test('mỗi ý có nguồn chính thức, ngày đọc, và bài mở được', () => {
  assert.ok(FACTS.length >= 50);
  assert.equal(new Set(FACTS.map((f) => f.id)).size, FACTS.length);
  for (const f of FACTS) {
    assert.match(f.checked, /^\d{4}-\d{2}-\d{2}$/, f.id);
    assert.match(f.src, /^https:\/\/([a-z]+\.)*(gov\.(mo|hk|cn)|chinhphu\.vn|mlm\.com\.mo|macaupass\.com|ctm\.net|hzmbus\.com)\//, f.id);
    if (f.law) assert.ok(ALL.some((a) => a.id === f.law), `${f.id}: không có bài ${f.law}`); else assert.match(f.href, /^(#\/|https:\/\/)/, f.id);
    assert.ok(f.a.length > 20 && f.a.length < 420, `${f.id}: ${f.a.length} chữ`);
    assert.doesNotMatch(f.a, /[—–\p{Script=Han}]/u, f.id);
  }
});

const ASKED = {
  'bao-so-8-xe-buyt': ['bão số 8 có xe buýt không', 'treo bão số 8 thì xe buýt nghỉ hả', 'bão số 8 tàu điện có chạy không', 'treo gió số 8 xe bus chạy tới mấy giờ'],
  'gio-lam': ['một ngày làm mấy tiếng là đúng luật', 'luật macao làm bao nhiêu giờ một tuần', 'làm 12 tiếng một ngày có đúng luật không', 'ngày làm 10 tiếng có sai luật ko'],
  'nghi-giua-ca': ['giữa ca được nghỉ bao lâu', 'làm liên tục mấy tiếng thì được nghỉ', 'nghỉ trưa được bao nhiêu phút theo luật'],
  'tang-ca': ['tăng ca tính tiền sao', 'làm thêm giờ được trả bao nhiêu', 'tăng ca nhân mấy', 'chủ không trả tiền tăng ca', 'tiền làm thêm giờ tính thế nào'],
  'lam-dem': ['làm ca đêm có thêm tiền không', 'phụ cấp làm đêm bao nhiêu', 'làm đêm được cộng bao nhiêu phần trăm'],
  'ngay-le': ['một năm được nghỉ mấy ngày lễ', '10 ngày lễ bắt buộc là những ngày nào', 'lễ nào được nghỉ có lương'],
  'lam-ngay-le': ['đi làm ngày lễ được trả bao nhiêu', 'làm lễ tính lương sao', 'làm ngày lễ được nhân mấy', 'làm mùng 1 tết có được thêm tiền không'],
  'nghi-tuan': ['một tuần được nghỉ mấy ngày', 'chủ không cho nghỉ ngày nào trong tuần', 'cả tháng không được nghỉ ngày nào có đúng luật không'],
  'lam-ngay-nghi': ['làm ngày nghỉ được trả thêm bao nhiêu', 'đi làm vào ngày off tính tiền sao', 'làm ngày nghỉ hàng tuần có được nghỉ bù không'],
  'le-trung-nghi': ['lễ trùng ngày nghỉ thì sao', 'ngày lễ rơi vào ngày nghỉ có được nghỉ bù không'],
  'phep-nam': ['một năm được mấy ngày phép', 'phép năm bao nhiêu ngày'],
  'phep-doi-tien': ['không nghỉ phép có được trả tiền không', 'phép năm đổi ra tiền được không', 'nghỉ việc còn phép năm thì sao'],
  'thai-san': ['nghỉ sinh được mấy tháng', 'thai sản được nghỉ bao nhiêu ngày'],
  'bau-bi-duoi': ['có bầu chủ đuổi được không', 'đang mang thai bị cho nghỉ việc'],
  'vo-sinh': ['vợ sinh chồng được nghỉ mấy ngày'],
  'nghi-om': ['nghỉ ốm có lương không', 'một năm được nghỉ bệnh mấy ngày', 'nghỉ bệnh có bị trừ lương không'],
  'nghi-khong-phep': ['nghỉ không xin phép có bị đuổi không', 'nghỉ ngang mấy ngày thì bị đuổi', 'nghỉ làm không phép 3 ngày có sao không'],
  'thu-viec': ['thử việc bao lâu', 'đang thử việc nghỉ có phải báo trước không', 'thử việc mấy tháng'],
  'bao-truoc': ['nghỉ việc phải báo trước mấy ngày', 'muốn nghỉ làm báo chủ trước bao lâu', 'chủ cho nghỉ phải báo trước bao nhiêu ngày'],
  'den-bu': ['bị đuổi việc được đền bao nhiêu', 'chủ đuổi trước hạn hợp đồng bồi thường sao', 'chủ cho nghỉ ngang được đền mấy ngày lương'],
  've-ve-nuoc': ['nghỉ việc ai trả vé máy bay về', 'hết hợp đồng chủ có mua vé về nước không'],
  'han-tra-luong': ['lương phải trả trong mấy ngày', 'chủ trả lương trễ bao lâu là sai luật', 'trả lương chậm mấy ngày thì vi phạm'],
  'luong-tien-mat': ['chủ trả lương tiền mặt có được không', 'lương phải chuyển khoản à'],
  'tru-luong': ['chủ có được trừ lương không', 'làm bể đồ bị trừ lương có đúng không', 'chủ trừ lương vô lý'],
  'giu-ho-chieu': ['chủ giữ hộ chiếu có đúng không', 'chủ đòi giữ passport của em', 'môi giới giữ hộ chiếu có được không'],
  'cho-o': ['chủ có phải lo chỗ ở không', 'tiền nhà chủ phải trả bao nhiêu', 'phụ cấp nhà ở 500 là sao'],
  'hop-dong-giay': ['hợp đồng lao động có phải bằng giấy không', 'chủ không đưa hợp đồng cho em'],
  'giup-viec-luong': ['giúp việc có được lương tối thiểu không', 'lương tối thiểu của osin'],
  'giup-viec-nghi': ['giúp việc được nghỉ mấy ngày một tháng', 'osin có được nghỉ chủ nhật không', 'giúp việc nhà làm mấy tiếng một ngày'],
  'giup-viec-nha-khac': ['chủ bắt qua nhà mẹ chủ dọn dẹp có được không', 'giúp việc làm thêm nhà khác được không'],
  'lam-them-ngoai': ['thẻ xanh đi làm thêm chỗ khác được không', 'thẻ xanh bán hàng online được không', 'cầm thẻ xanh mở tiệm được không', 'xách hàng thuê có bị phạt không'],
  'mang-the': ['ra đường có phải mang thẻ xanh không', 'quên mang thẻ xanh có sao không'],
  'tai-nan-lao-dong': ['bị tai nạn lúc làm việc thì sao', 'đứt tay khi đang làm chủ có trả tiền thuốc không', 'tai nạn lao động được bồi thường gì'],
  'bao-di-lam': ['bão số 8 có phải đi làm không', 'nghỉ bão có được trả lương không'],
  'moi-gioi-phi': ['môi giới macao được thu bao nhiêu', 'phí môi giới tối đa bao nhiêu', 'gia hạn thẻ có phải trả tiền môi giới không'],
  'mua-the-xanh': ['mua thẻ xanh được không', 'làm hợp đồng giả để có thẻ xanh', 'có ai bán thẻ xanh không'],
  'coc-nha': ['thuê nhà cọc mấy tháng', 'chủ nhà đòi cọc 3 tháng đúng không', 'tiền cọc phòng tối đa bao nhiêu'],
  'hop-dong-nha': ['hợp đồng thuê nhà có cần công chứng không', 'thuê nhà có phải ký hợp đồng không'],
  'lay-lai-nha': ['chủ nhà đòi lại nhà thì sao', 'chủ nhà đuổi có phải đi không', 'hết hợp đồng chủ nhà không cho thuê nữa'],
  'tra-nha-som': ['muốn trả nhà sớm có mất cọc không', 'chuyển nhà báo chủ nhà trước bao lâu'],
  'on-ao': ['mấy giờ không được làm ồn', 'hát karaoke khuya có bị phạt không', 'hàng xóm ồn ào ban đêm phạt bao nhiêu'],
  'sua-nha': ['khoan đục sửa nhà được làm mấy giờ', 'chủ nhật có được khoan tường không'],
  'hut-thuoc': ['hút thuốc bị phạt bao nhiêu', 'hút thuốc ở trạm xe buýt có bị phạt không', 'chỗ nào cấm hút thuốc'],
  'thuoc-dien-tu': ['mang thuốc lá điện tử vào macao được không', 'hút vape ở macao có bị phạt không', 'pod có được mang qua không'],
  'xa-rac': ['vứt rác bậy phạt bao nhiêu', 'xả rác ngoài đường có bị phạt không'],
  'tien-mat': ['mang bao nhiêu tiền mặt qua hải quan', 'cầm nhiều tiền mặt vào macao có phải khai không'],
  'casino-tuoi': ['bao nhiêu tuổi được vào casino', '18 tuổi vào sòng bài được không'],
  'casino-nhan-vien': ['làm casino có được vào chơi không', 'nhân viên casino hết ca vào đánh bài được không'],
  'gia-xe-buyt': ['đi xe buýt bao nhiêu tiền', 'giá vé xe buýt', 'xe buýt macao mấy đồng một lượt', 'đi bus trả tiền mặt hết bao nhiêu'],
  'chuyen-xe': ['chuyển xe buýt có mất tiền không', 'đổi xe buýt có được miễn phí không', 'đi 2 chuyến xe buýt liền có phải trả thêm tiền không'],
  'thoi-tien-xe': ['đi xe buýt có được thối tiền không', 'tài xế xe buýt có thối tiền không'],
  'vay-xe-buyt': ['làm sao để xe buýt dừng lại đón mình', 'xe buýt không dừng thì làm sao', 'có phải vẫy tay xe buýt mới dừng không', 'đứng ở trạm mà xe buýt chạy qua luôn', 'bat xe buyt co can vay tay khong'],
  'vali-xe-buyt': ['đi xe buýt có được mang vali to không', 'vali có lên xe buýt được không', 'xe buýt cho mang hành lý bao nhiêu', 'mang xe đẩy em bé lên xe buýt được không', 'thùng hàng lớn có đem lên xe buýt được không'],
  'xe-dap-xe-buyt': ['mang xe đạp lên xe buýt được không', 'xe đạp gấp có lên xe buýt được không', 'đem xe điện lên xe buýt được không', 'xe trượt điện mang lên bus được không'],
  'an-uong-xe-buyt': ['có được ăn trên xe buýt không', 'uống trà sữa trên xe buýt được không', 'trên xe buýt có được hút thuốc không', 'lên xe buýt có được ăn uống không'],
  'tre-em-xe-buyt': ['trẻ em đi xe buýt có mất tiền không', 'con nít đi bus có phải trả tiền không'],
  'mua-macau-pass': ['mua thẻ macau pass ở đâu', 'thẻ macau pass bao nhiêu tiền', 'làm thẻ xe buýt ở đâu'],
  'nap-macau-pass': ['nạp tiền thẻ macau pass ở đâu', 'nạp thẻ xe buýt ở đâu'],
  'mat-macau-pass': ['mất thẻ macau pass gọi số nào', 'rớt thẻ xe buýt rồi làm sao'],
  'gia-tau-dien': ['vé tàu điện bao nhiêu', 'đi tàu điện hết bao nhiêu tiền', 'giá vé lrt'],
  'gio-tau-dien': ['tàu điện chạy tới mấy giờ', 'mấy giờ hết tàu điện', 'tàu lrt mấy giờ bắt đầu chạy'],
  'gia-taxi': ['taxi mở cửa bao nhiêu tiền', 'giá taxi macao', 'đi taxi từ sân bay có phụ thu không'],
  'goi-taxi': ['số điện thoại gọi taxi', 'gọi taxi số mấy'],
  'wifi': ['macao có wifi miễn phí không', 'chỗ nào có wifi free'],
  'o-dien': ['điện macao bao nhiêu vôn', 'ổ cắm điện macao loại gì'],
  'mop-hkd': ['1 hkd bằng mấy mop cố định', 'tiền hồng kông xài ở macao được không'],
  'doi-tien-lau': ['đổi tiền lậu trong casino có bị bắt không', 'đổi tiền chui có sao không'],
  // Lượt 4: đi Hồng Kông, Châu Hải, gửi và mang đồ, phạt, chuyện công an, ăn uống, thú nuôi, giấy tờ.
  'visa-hong-kong': ['đi hồng kông có cần visa không', 'thẻ xanh đi hong kong được không', 'người việt qua hồng kông chơi cần giấy tờ gì'],
  'visa-hk-nop': ['xin visa hồng kông ở đâu', 'visa hồng kông bao nhiêu tiền', 'làm visa hong kong mất mấy ngày'],
  'visa-trung-quoc': ['đi châu hải có cần visa không', 'thẻ xanh qua châu hải được không', 'người việt đi trung quốc có được miễn visa không', 'qua thâm quyến chơi cần gì'],
  'visa-tq-nop': ['xin visa trung quốc ở đâu', 'làm visa đi châu hải bao nhiêu tiền', 'visa trung quốc cần giấy tờ gì'],
  'xe-cau-hong-kong': ['vé xe buýt qua cầu hồng kông bao nhiêu', 'xe bus đi hồng kông giá bao nhiêu', 'xe qua cầu hong kong chạy tới mấy giờ', 'đi hồng kông bằng xe buýt hết bao nhiêu tiền'],
  'thuoc-la-hai-quan': ['mang bao nhiêu gói thuốc lá vào macao', 'được mang mấy điếu thuốc qua hải quan macao', 'mang rượu vào macao được mấy chai'],
  'thit-trung': ['mang thịt qua macao được không', 'mang trứng vịt lộn vô macao có bị phạt không', 'đem chả lụa từ việt nam qua có sao không', 'mang khô mực vào macao được không'],
  'thuc-pham-hai-quan': ['được mang bao nhiêu sữa bột vào macao', 'mang thuốc tây qua macao được không', 'mang trái cây vào macao được mấy ký'],
  'mang-do-ve-vn': ['mang rượu về việt nam mấy chai', 'mang thuốc lá về việt nam được mấy cây', 'mang iphone về việt nam có bị đánh thuế không'],
  'mang-tien-ve-vn': ['mang bao nhiêu tiền về việt nam', 'mang vàng về việt nam có phải khai không', 'cầm đô về việt nam bao nhiêu thì phải khai'],
  'gui-do-ve-vn': ['từ macao gửi đồ về việt nam bao nhiêu tiền', 'gửi thùng hàng về việt nam ở đâu', 'gửi quà về việt nam qua bưu điện'],
  'qua-bieu-thue': ['gửi quà về việt nam có bị đánh thuế không', 'gửi hàng về việt nam bao nhiêu thì phải đóng thuế'],
  'sim': ['mua sim điện thoại ở đâu', 'thẻ xanh đăng ký được mấy sim', 'mua sim macao cần giấy tờ gì', 'mất sim điện thoại có làm lại được không'],
  'sang-duong': ['đi bộ sang đường sai bị phạt bao nhiêu', 'vượt đèn đỏ đi bộ có bị phạt không', 'băng qua đường không đúng vạch phạt nhiêu'],
  'xe-dien': ['chạy xe điện ở macao được không', 'đi xe trượt điện có bị phạt không', 'xe đạp điện ở macao có hợp pháp không'],
  'ruou-lai-xe': ['uống rượu lái xe phạt sao', 'nhậu rồi chạy xe bị phạt bao nhiêu', 'nồng độ cồn bao nhiêu thì bị phạt'],
  'khong-bang-lai': ['chạy xe không bằng lái phạt bao nhiêu', 'không có bằng mà lái xe máy có bị bắt không'],
  'dien-thoai-lai-xe': ['vừa lái xe vừa nghe điện thoại phạt bao nhiêu', 'không thắt dây an toàn bị phạt không'],
  'nhat-duoc': ['nhặt được điện thoại không trả có sao không', 'lượm được ví tiền thì làm gì', 'nhặt được tiền ngoài đường xài luôn có bị bắt không'],
  'trom-cap': ['ăn cắp đồ siêu thị bị phạt sao', 'ăn trộm bị tù mấy năm', 'lấy đồ của chủ có bị đi tù không'],
  'danh-nhau': ['đánh nhau ở macao bị xử sao', 'đánh người có bị ở tù không', 'bạn cùng phòng đánh em thì kiện được không'],
  'de-doa': ['bị người ta nhắn tin đe dọa thì sao', 'hăm dọa đánh người có tội không'],
  'quay-roi': ['bị chủ sờ mó thì làm sao', 'bị quấy rối tình dục ở chỗ làm', 'bị người ta sàm sỡ trên xe buýt'],
  'dang-hinh': ['bị đăng hình bêu xấu trên facebook', 'chụp hình người ta đăng lên mạng có sao không', 'quay lén người khác bị phạt sao', 'ghi âm chủ có phạm luật không'],
  'noi-xau': ['bị vu khống trên mạng thì làm sao', 'chửi người ta trên facebook có bị phạt không', 'bị nói xấu bịa chuyện kiện được không'],
  'bao-luc-gia-dinh': ['chồng đánh thì báo ai', 'bị chồng bạo hành', 'đánh vợ ở macao bị xử sao'],
  'vay-nang-lai': ['mượn tiền xã hội đen lãi cao có sao không', 'cho vay nặng lãi bị tội gì', 'vay nóng giữ hộ chiếu có đúng luật không'],
  'choi-de': ['chơi đề ở macao có bị bắt không', 'bán số đề bị tội gì', 'ghi đề cho người ta có bị bắt không'],
  'danh-bac': ['đánh bài ăn tiền trong phòng trọ có bị bắt không', 'cá độ bóng đá trên mạng có bị bắt không', 'đánh bạc online ở macao có hợp pháp không'],
  'ma-tuy': ['hút cần sa ở macao bị sao', 'dùng ma túy bị tù mấy năm', 'mang ma túy giùm người ta bị tội gì'],
  'ban-do-an': ['nấu đồ ăn bán online có cần giấy phép không', 'bán đồ ăn ở nhà có bị phạt không', 'mở quán ăn mang đi cần giấy gì'],
  'doi-tra-hang': ['mua đồ online trả lại được không', 'mua hàng trên mạng mấy ngày được trả', 'mua hàng rồi đổi ý có được hoàn tiền không'],
  'sinh-con-giay-to': ['con sinh ở macao làm giấy tờ trong mấy ngày', 'sinh con ở macao mà không khai cho bé thì sao'],
  'vien-phi': ['khám bệnh cho người thẻ xanh có mất tiền không', 'thẻ xanh đi bệnh viện tốn bao nhiêu', 'thẻ xanh có được khám bệnh miễn phí không'],
  'phat-tien': ['thẻ xanh có được phát tiền chính phủ không', 'chính phủ macao phát 10000 thẻ xanh có không'],
  'doi-chu': ['đổi chủ có phải về nước không', 'chuyển chủ mới có cần ra khỏi macao không', 'đang ở macao xin chủ khác có được làm luôn không'],
  'ket-hon': ['kết hôn với người macao cần giấy tờ gì', 'đăng ký kết hôn ở macao ở đâu', 'hai người việt cưới nhau ở macao được không'],
  'phat-cong-cong': ['tiểu bậy ở macao bị phạt bao nhiêu', 'quăng đồ từ cửa sổ xuống bị phạt sao', 'phơi đồ ngoài đường có bị phạt không', 'máy lạnh nhỏ nước bị phạt bao nhiêu'],
  'nuoi-cho': ['nuôi chó ở macao cần giấy gì', 'dắt chó đi dạo không dây có bị phạt không', 'làm giấy phép nuôi chó bao nhiêu tiền'],
  'tuoi-lam-viec': ['bao nhiêu tuổi được đi làm ở macao', '15 tuổi có được đi làm không'],
  'bi-trom': ['bị trộm đồ thì gọi ai', 'em bị móc túi trên xe buýt phải làm sao', 'phòng bị trộm vô lấy đồ thì báo ở đâu'],
  'dau-xe': ['đậu xe sai chỗ phạt bao nhiêu', 'đậu xe máy trên lề đường có bị phạt không', 'xe bị khóa bánh vì đậu bậy'],
  'quay-phim-casino': ['quay phim trong casino được không', 'chụp hình trong sòng bài có sao không', 'vô casino có được dùng điện thoại không'],
  'muon-tai-khoan': ['cho mượn tài khoản ngân hàng có sao không', 'người ta thuê em đứng tên tài khoản ngân hàng', 'nhận tiền giùm rồi chuyển lại cho người ta có bị bắt không'],
  'gio-cua-khau': ['cửa khẩu nào mở 24 giờ', 'cửa khẩu mấy giờ đóng cửa', 'khuya muốn qua châu hải thì đi cửa khẩu nào'],
  'bau-nang': ['có bầu có được làm việc nặng không', 'mang thai mà chủ bắt khiêng đồ nặng'],
};
const NEW = new Set(Object.keys(ASKED).slice(Object.keys(ASKED).indexOf('visa-hong-kong')));
test('câu bà con hay hỏi: đáp đúng ý, kèm nút mở bài hay trang chính thức', async () => {
  const wrong = [];
  for (const [id, qs] of Object.entries(ASKED)) {
    const fact = FACTS.find((f) => f.id === id);
    for (const q of qs) { const r = await ask(q); if (!fact || !r.text.includes(fact.a) || !r.to) wrong.push(`${q} → ${id} ? ${r.text.slice(0, 80).replaceAll('\n', ' / ') || '(AI)'}`); }
  }
  assert.deepEqual(wrong, []);
});

test('câu na ná mà hỏi chuyện khác thì không giành', () => {
  for (const q of ['người Việt đi làm theo hợp đồng đã hết hạn mà vẫn ở lại không có giấy phép', 'người không cư trú còn ở Macao sau ngày được phép', 'nói khi nào trả lương với người bản xứ sao', 'hỏi về hợp đồng cần giấy tờ gì', 'giữ hợp đồng, giấy chuyển tiền cọc', 'xe 25 đi đâu', 'tìm việc làm thêm buổi tối', 'phòng 3000 cọc 1 tháng ở cầm lùng', 'tìm phòng có wifi', 'hôm nay có bão không', 'tết được nghỉ mấy ngày', 'chủ nợ lương 2 tháng', 'casino nào to nhất', 'taxi tiếng quảng nói sao',
    'mất thẻ xanh thì làm gì', 'gia hạn thẻ xanh bao nhiêu tiền', 'thẻ thư viện làm ở đâu', 'nay có lễ gì không', 'tìm việc rửa bát', 'có ai bán xe đạp không', 'mua điện thoại cũ', '1 triệu đổi ra mop', 'hôm nay hkd bao nhiêu', 'tăng ca tiếng quảng nói sao',
    'đăng tin cho thuê nhà sao', 'app có thu phí không', 'xe buýt nào ra sân bay', 'ga tàu điện gần nhất', 'casino londoner ở đâu', 'nghỉ việc có bị cấm 6 tháng không', 'luật cho vợ qua ở cùng', 'mua xe máy cũ', 'tìm nhà trọ ở taipa', 'việc giúp việc nhà lương 8000', 'dịch giúp mình câu tôi muốn nghỉ việc']) assert.equal(factAsked(q), null, `${q} → ${factAsked(q)?.id}`);
});

test('lượt 4: câu có chữ giống mà hỏi chuyện khác thì không giành', () => {
  for (const q of ['xe buýt nào ra cầu hồng kông', 'cửa khẩu hoành cầm ở đâu', 'gia hạn hộ chiếu ở hồng kông', 'gửi tiền về việt nam', 'tìm quán thịt nướng', 'mua trứng ở đâu', 'bán iphone 13 cũ', 'đăng hình lên app sao', 'nhắn tin cho người bán sao', 'mất điện thoại rồi làm sao',
    'việc phụ bếp quán chó', 'thuốc lá tiếng quảng nói sao', 'bệnh viện gần đây', 'cưới xong đưa vợ qua ở cùng', 'tìm phòng ở gần cửa khẩu', 'casino nào to nhất', 'nhà hàng việt nam gần đây', 'chợ bán đồ ăn việt nam', 'tin nhắn của em đâu', 'mua xe điện cũ', 'bán xe đạp điện', 'chụp hình ở đâu đẹp', 'bao nhiêu tuổi được dùng app',
    'dịch câu tôi bị trộm', 'đi hồng kông chơi chỗ nào', 'taxi ra cửa khẩu bao nhiêu', 'đổi tiền việt nam ở đâu', 'tìm chỗ đậu xe', 'bãi đậu xe gần đây', 'cho mượn xe', 'tài khoản của em bị khóa', 'xóa tài khoản sao', 'trong app có mượn tài khoản được không', 'việc khiêng đồ nặng lương cao',
    // Lượt 1 chấm lại lòi ra: "cầm ... giờ", "bao lâu", "muốn", "tiểu đường", "chỗ gửi hàng" từng bị giành nhầm.
    'cua khau hoanh cam may gio dong cua', 'xin phieu ly lich do macao cap mat bao lau', 'muon tu cam minh vao song bai', 'bệnh tiểu đường khám ở đâu', 'chỗ gửi hàng về việt nam gần cửa khẩu', 'giay to cho con di hoc', 'cua hang nao cho xin giay phep', 'mang qua muc cho phep',
    'moi nguoi di duong o macao', 'mang ghe vao phong', 'em với bạn cãi nhau ở Lai Chi Vun', 'vo chong cai nhau roi lam lai', 'kiếm chỗ gửi hàng về viet nam ở Chinh Châu', 'nuoc chay ra san']) assert.ok(!NEW.has(factAsked(q)?.id), `${q} → ${factAsked(q)?.id}`);
});

test('"bị đánh thuế", "bị đánh giá" không phải bị đánh: đừng báo gọi 999', async () => {
  const { isEmergency } = await import('../js/core/sen-nhanh.js');
  for (const q of ['mang đồ về có bị đánh thuế không', 'gửi hàng bi danh thue bao nhieu', 'tin bị đánh giá thấp']) assert.equal(isEmergency(q), false, q);
  // Hỏi kiện được không, báo công an được không: đáp ý luật (câu đầu vẫn là gọi 999), không chỉ đọc số khẩn cấp.
  for (const q of ['bạn trai đánh em có kiện được không', 'bị vợ đánh có báo công an được không', 'đồng nghiệp đánh tôi có kiện được không']) assert.equal(isEmergency(q), false, q);
  for (const q of ['em bị đánh', 'bị đánh chảy máu', 'cấp cứu với']) assert.equal(isEmergency(q), true, q);
});

test('hỏi AI thì ý đó cũng nằm trong tài liệu gửi kèm', async () => {
  for (const [q, part] of [['em làm nhà hàng tháng nào cũng tăng ca mà lương y vậy thì sao', /20%/], ['anh em em thuê nhà bị đòi đặt cọc bốn tháng', /hai tháng|2 tháng/], ['xe buýt trả tiền mặt với quẹt thẻ khác nhau chỗ nào', /3 MOP/]]) assert.match((await documents(q)).facts, part, q);
});

test('gọi "ê sen" rồi hỏi thật: không bị coi là tán gẫu', async () => {
  const { smallTalk } = await import('../js/services/sen-du-lieu.js');
  for (const q of ['ê sen mấy tuổi thì được vào casino chơi', 'sen ơi bao nhiêu tuổi được vào sòng bài']) { const heard = await hear(q); assert.equal(smallTalk(q, heard), false, q); assert.equal(factAsked(heard)?.id, 'casino-tuoi', q); }
  for (const q of ['sen mấy tuổi rồi', 'kể chuyện cười đi', 'sen dễ thương quá']) assert.equal(smallTalk(q, await hear(q)), true, q);
});

test('một phần câu của lượt 4 (tools/sen-10000-4.mjs): visa, hải quan, phạt đường phố, chuyện báo công an; câu nhờ AI thì phần lớn vẫn kèm đúng bài', async () => {
  const [{ grade3 }, { make4 }, { searchDocs }] = [await import('../tools/sen-10000-3.mjs'), await import('../tools/sen-10000-4.mjs'), await import('../js/services/sen-tra.js')];
  const rows = await grade3(await make4(), (k) => k % 25 === 3);
  const part = (kq) => rows.filter((r) => r.kq === kq);
  assert.ok(rows.length > 300);
  assert.ok(part('đúng').length / rows.length > 0.93, `đúng ${part('đúng').length}/${rows.length}`);
  assert.ok(part('sai').length / rows.length < 0.01, part('sai').map((r) => r.q).join(' | '));
  assert.deepEqual(rows.filter((r) => r.group === 'bẫy' && r.kq === 'sai').map((r) => r.q), []);
  const docOf = (id) => { const f = FACTS.find((x) => x.id === id); return f.law ?? `y:${id}`; };
  const helped = part('AI').filter((r) => { const got = searchDocs(r.heard).map((d) => d.id); return r.y.split(':').pop().split('/').some((id) => got.includes(docOf(id))); });
  assert.ok(helped.length >= part('AI').length / 2, `${helped.length}/${part('AI').length} câu nhờ AI có đúng bài`);
});

test('một phần câu của lượt 3 (tools/sen-10000-3.mjs): hầu hết đáp đúng ngay, câu bẫy không nhầm câu nào', async () => {
  const { make3, grade3 } = await import('../tools/sen-10000-3.mjs');
  const rows = await grade3(await make3(), (k) => k % 40 === 7);
  const share = (g, kq) => { const mine = rows.filter((r) => r.group === g); return mine.filter((r) => r.kq === kq).length / mine.length; };
  assert.ok(rows.length > 300);
  assert.ok(share('ý', 'đúng') > 0.93, `đời sống ${share('ý', 'đúng')}`);
  assert.ok(share('app', 'đúng') > 0.88, `ứng dụng ${share('app', 'đúng')}`);
  assert.ok(rows.filter((r) => r.kq === 'sai').length / rows.length < 0.01, rows.filter((r) => r.kq === 'sai').map((r) => r.q).join(' | '));
  assert.equal(share('bẫy', 'sai'), 0);
});

// Sáu mươi câu mới tinh hỏi một lần rồi mới dạy: đây là những câu lúc đó Sen để AI hoặc đáp nhầm.
test('nói tự nhiên, không theo mẫu nào: vẫn đúng ý', async () => {
  const { aboutApp } = await import('../js/services/sen-du-lieu.js');
  const facts = { 'lam-ngay-nghi': 'chủ bắt làm luôn chủ nhật mà không trả thêm đồng nào', 'lam-dem': 'quán em ngày nào cũng làm tới 1 giờ sáng có thêm tiền không', 'phep-nam': 'em làm 10 năm rồi được nghỉ phép bao nhiêu', 'ngay-le': 'tết ta được nghỉ mấy bữa có lương', 'vo-sinh': 'vợ em sinh em xin nghỉ được mấy ngày', 'tru-luong': 'bể cái ly mà trừ 500 đồng lương', 'bao-truoc': 'chủ cho nghỉ có 3 ngày trước thôi', 'giup-viec-nha-khac': 'đi làm giúp việc mà bắt ra tiệm rửa chén', 'lam-them-ngoai': 'em làm nhà hàng tối đi rửa chén chỗ khác được không', 'mang-the': 'công an hỏi mà em để quên thẻ ở nhà', 'tai-nan-lao-dong': 'phỏng dầu ở bếp chủ kêu tự đi bệnh viện', 'moi-gioi-phi': 'cò việc làm lấy 15 ngàn có mắc không', 'mua-the-xanh': 'có người nói lo thẻ xanh 60 ngàn có tin được không', 'tra-nha-som': 'chủ nhà không chịu trả cọc', 'lay-lai-nha': 'đang ở mà đòi lại phòng', 'on-ao': 'phòng kế bên nhậu ồn tới 2 giờ sáng', 'mat-macau-pass': 'rớt mất cái thẻ macau pass', 'gio-tau-dien': 'tàu nhẹ chạy từ mấy giờ sáng' };
  assert.deepEqual(await Promise.all(Object.entries(facts).map(async ([id, q]) => `${q} → ${factAsked(await hear(q))?.id ?? 'AI'}`)), Object.entries(facts).map(([id, q]) => `${q} → ${id}`));
  const apps = { 'xoa-tin': 'muốn gỡ bài vì cho thuê rồi', 'cai-app': 'app có bản cho iphone không', 'chu-to': 'chữ trong app bé tí', 'dang-nhap-nhanh': 'cho mẹ em xài chung tài khoản được không', 'len-ban-do': 'quán em muốn lên bản đồ app', 'goi-thoai': 'nhìn không thấy nút gọi điện đâu', 'gui-anh-chat': 'gửi hình cho người bán coi' };
  assert.deepEqual(Object.values(apps).map((q) => `${q} → ${aboutApp(q)?.id ?? 'AI'}`), Object.entries(apps).map(([id, q]) => `${q} → ${id}`));
});

test('kể dài, có số liệu riêng: để AI đọc luật rồi tính cho đúng người đó; AI bận thì mới đưa ý soạn sẵn', async () => {
  for (const [q, id] of [
    ['em làm được 2 năm rưỡi, chủ cho nghỉ khi hợp đồng còn 5 tháng, lương 9000 thì được đền bao nhiêu', 'den-bu'],
    ['mùng 2 tết em đi làm, lương tháng 10000 thì được thêm bao nhiêu', 'lam-ngay-le'],
    ['hợp đồng hai năm em mới làm được có một năm mà bị cho nghỉ thì được đền bao nhiêu', 'den-bu'],
    ['em làm nhà hàng tháng nào cũng tăng ca mà lương y vậy, chủ nói bao trọn gói rồi thì sao', 'tang-ca'],
  ]) {
    const heard = await hear(q); forgetPlace();
    assert.equal(factAsked(heard), null, q);
    assert.equal(await dataAnswer(heard), null, q);
    assert.equal((await dataAnswer(heard, { loose: true }))?.fact, id, q);
    assert.ok((await documents(heard)).sources.some((s) => s.href === `#/phap-luat/${FACTS.find((f) => f.id === id).law}`), q);
  }
  assert.match((await documents('chủ cho nghỉ khi hợp đồng còn 5 tháng lương 9000 được đền bao nhiêu')).facts, /lương tháng chia 30/, 'có cách tính thì AI mới ra được số tiền');
  assert.equal(factAsked(await hear('người ta giữ cọc của em nói nhà dơ không trả'))?.id, 'tra-nha-som');
  for (const [q, id] of [['sen ơi hợp đồng 2 năm mới làm 1 năm bị cho nghỉ được đền bao nhiêu', 'den-bu'], ['mọi người cho em hỏi cuối tháng rồi mà sếp chưa trả lương thì bao lâu là trễ', 'han-tra-luong']]) assert.equal(factAsked(await hear(q))?.id, id, q); // lời chào không tính là kể dài
  assert.equal(factAsked(await hear('lương 12000 tăng ca một giờ bao nhiêu'))?.id, 'tang-ca'); // hỏi gọn thì vẫn đáp ngay
});

test('luật đi xe buýt không giành câu hỏi đường, hỏi tuyến, hỏi việc', () => {
  for (const q of ['quán ăn gần trạm xe buýt', 'xe 25 có dừng ở venetian không', 'đi xe buýt tới chỗ ăn ở taipa', 'mua xe đạp ở đâu', 'xe đạp điện có được đi không', 'mua vali ở đâu', 'gửi vali ở sân bay', 'xe buýt nào ra chỗ uống trà sữa', 'hút thuốc ở trạm xe buýt bị phạt bao nhiêu', 'xe 3 dừng ở trạm nào', 'bán xe đẩy em bé', 'mang bao nhiêu hành lý lên máy bay', 'từ taipa đi ăn phở bắt xe nào']) assert.ok(!['vay-xe-buyt', 'vali-xe-buyt', 'xe-dap-xe-buyt', 'an-uong-xe-buyt'].includes(factAsked(q)?.id), `${q} → ${factAsked(q)?.id}`);
});
