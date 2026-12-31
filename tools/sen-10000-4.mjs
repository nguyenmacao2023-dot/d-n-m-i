#!/usr/bin/env node
// Lượt 4: hơn 10.000 câu về những chuyện ba lượt trước chưa có: visa đi Hồng Kông và Trung Quốc, đồ mang qua hải quan, gửi đồ về nước, SIM, phạt giao thông, chuyện phải báo công an, mua bán, thú nuôi, kết hôn, viện phí.
//   node tools/sen-10000-4.mjs                      chấm hết, in bảng
//   node tools/sen-10000-4.mjs --xem ma-tuy sai 20     xem câu trượt (cách dùng như tools/sen-10000-3.mjs)
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spread, cham } from './sen-10000-3.mjs';

const FILE = fileURLToPath(import.meta.url);

/** Mã ý → câu hỏi gốc, cách nhau bằng "|". Mã "a/b": đáp bằng ý nào trong hai cũng đúng. */
export const ASKS = {
  'visa-hong-kong/visa-hk-nop': 'cầm thẻ xanh macao qua hồng kông có cần visa không|hộ chiếu việt nam vào hồng kông được không|muốn đi hồng kông chơi hai ngày cần giấy tờ gì|đi hong kong bằng thẻ xanh macao được không|visa hồng kông cho người việt|em muốn qua hồng kông thăm bạn thì xin giấy gì',
  'visa-hk-nop': 'xin visa hồng kông tại macao ở chỗ nào|làm visa hồng kông mất bao lâu|lệ phí visa hồng kông bao nhiêu|nộp visa hồng kông ở đâu',
  'visa-trung-quoc/visa-tq-nop': 'qua châu hải chơi một ngày có cần visa không|cầm thẻ xanh qua trung quốc được không|người việt ở macao qua chu hải cần gì|đi quảng châu chơi có được miễn visa không|hộ chiếu việt nam qua thâm quyến được không|em muốn qua châu hải ăn uống thì cần giấy gì',
  'visa-tq-nop': 'làm visa trung quốc ở macao chỗ nào|xin visa trung quốc mất bao nhiêu tiền|visa trung quốc nhiều lần giá bao nhiêu|xin visa đi trung quốc cần những giấy tờ gì|thẻ xanh xin visa trung quốc được mấy tháng',
  'xe-cau-hong-kong': 'xe buýt đi hồng kông qua cầu giá bao nhiêu|xe vàng qua hồng kông mấy đồng|đi xe buýt qua hồng kông hết bao nhiêu|xe qua cầu hồng kông có chạy đêm không|xe bus sang hồng kông mấy giờ có chuyến',
  'thuoc-la-hai-quan': 'qua cửa khẩu macao được mang mấy điếu thuốc|mang một cây thuốc lá vào macao có bị phạt không|xách rượu vào macao được mấy lít|cầm hai gói thuốc lá qua hải quan macao có sao không|mang thuốc lá qua macao bao nhiêu thì phải đóng thuế',
  'thit-trung': 'mang giò chả từ việt nam sang macao được không|đem thịt heo từ châu hải về macao có bị phạt không|mang khô bò vô macao được không|xách trứng gà qua cửa khẩu có sao không|mang tôm khô vào macao có bị tịch thu không|đem nem chua qua macao được không|mang rau tươi vào macao có bị phạt không',
  'thuc-pham-hai-quan': 'mang mấy hộp sữa bột vào macao thì được|mang thuốc cảm từ việt nam sang macao được không|đem sầu riêng vào macao được mấy ký|mang bánh kẹo vào macao có bị phạt không|mang thuốc bắc qua macao được không|vào macao được mang những gì',
  'mang-do-ve-vn': 'mang mấy chai rượu về việt nam thì không bị đóng thuế|đem mấy cây thuốc lá về việt nam được|mang điện thoại mới về việt nam có phải đóng thuế không|xách mỹ phẩm về việt nam bao nhiêu thì bị thuế|mang quà về quê bao nhiêu tiền thì phải khai hải quan',
  'mang-tien-ve-vn': 'cầm bao nhiêu tiền mặt về việt nam thì phải khai báo|mang 10 ngàn đô về việt nam có sao không|đem vàng về việt nam được mấy cây|mang tiền về việt nam quá quy định bị phạt bao nhiêu|mang vàng qua việt nam có bị giữ không',
  'gui-do-ve-vn': 'gửi 10 ký đồ về việt nam hết bao nhiêu|gửi hàng từ macao về việt nam bằng đường nào rẻ|ra bưu điện gửi thùng đồ về quê bao nhiêu tiền|gửi quần áo về việt nam giá sao|gửi đồ về việt nam ở đâu|gửi sữa về việt nam cho con được không',
  'qua-bieu-thue': 'gửi quà về việt nam trị giá bao nhiêu thì không bị thuế|người nhà nhận hàng gửi về việt nam có phải đóng thuế không|gửi đồ về quê có bị hải quan đánh thuế không',
  'sim': 'mua sim macao ở đâu|người việt mua sim cần giấy tờ gì|thẻ xanh mua được mấy cái sim|đăng ký sim chính chủ ở macao sao|rớt điện thoại mất sim có làm lại sim được không|mới qua macao muốn mua sim|đứng tên sim giùm người khác có sao không',
  'sang-duong': 'băng qua đường lúc đèn đỏ bị phạt nhiêu|qua đường không đi vạch kẻ có bị phạt không|đi bộ vượt đèn đỏ ở macao phạt bao nhiêu tiền|sang đường ẩu có bị công an phạt không',
  'xe-dien': 'xe scooter điện chạy ngoài đường macao được không|đi xe đạp điện ở macao có cần bằng lái không|xe điện đứng có bị cấm ở macao không|chạy xe trượt điện đi làm có bị phạt không|dùng ván trượt ngoài đường có bị phạt không',
  'ruou-lai-xe': 'uống bia xong lái xe có bị phạt không|say rượu lái xe bị tù mấy năm|nhậu xong chạy xe máy về có sao không|thổi nồng độ cồn vượt mức bị xử sao|uống mấy lon bia thì không được lái xe',
  'khong-bang-lai': 'chưa có bằng lái mà chạy xe máy bị phạt sao|lái xe không bằng ở macao phạt bao nhiêu|không bằng lái mà chạy xe có bị đi tù không',
  'dien-thoai-lai-xe': 'đang lái xe mà nghe điện thoại có bị phạt không|ngồi xe không thắt dây an toàn phạt bao nhiêu|chở người bằng xe đạp có bị phạt không|chạy xe máy lên vỉa hè phạt sao',
  'nhat-duoc': 'nhặt được ví thì nộp ở đâu|lượm được điện thoại phải làm sao|nhặt được của rơi không trả có bị tội không|em nhặt được thẻ ngân hàng của người khác|nhặt tiền rơi trong casino có sao không',
  'trom-cap': 'ăn cắp vặt ở macao bị xử sao|lấy đồ trong siêu thị không trả tiền có bị tù không|ăn trộm đồ của chủ bị tội gì|lừa đảo tiền người khác bị tù mấy năm',
  'danh-nhau': 'hai người đánh nhau thì bị phạt gì|đánh người ta chảy máu có bị tù không|đánh nhau trong ký túc xá có bị công an bắt không|đồng nghiệp đánh em em kiện được không|tát người khác có bị tội không',
  'de-doa': 'bị đe dọa giết thì báo ai|người ta dọa đánh em thì sao|bị nhắn tin hăm dọa hoài phải làm gì|dọa người khác có bị đi tù không',
  'quay-roi': 'ông chủ hay sờ mó em|bị sàm sỡ ở macao thì báo ai|bị quấy rối chỗ làm phải làm sao|khách sờ soạng em trong lúc làm|đụng chạm người khác trên xe bị tội gì',
  'dang-hinh': 'người ta đăng hình em lên facebook bôi xấu|tự ý chụp hình người khác có phạm luật không|bị bạn cũ tung ảnh riêng tư|quay phim chủ chửi mình có được không|bị bóc phốt trên mạng có kiện được không|chụp lén người ta bị tội gì|ghi âm lại lời chủ nói có được không',
  'noi-xau': 'bị người ta nói xấu trên nhóm facebook|vu khống người khác bị tội gì|chửi nhau trên mạng có bị phạt không|bị xúc phạm danh dự thì kiện ở đâu|bị đặt chuyện nói xấu ở chỗ làm',
  'bao-luc-gia-dinh': 'chồng em hay đánh em thì làm sao|bị vợ đánh có báo công an được không|bạo lực gia đình ở macao gọi số nào|bạn trai đánh em có kiện được không',
  'vay-nang-lai': 'vay tiền xã hội đen không trả nổi thì sao|bị đòi nợ kiểu giang hồ thì làm gì|cho vay lấy lãi cao ở macao có bị bắt không|vay nóng trong casino có sao không|chủ nợ giữ hộ chiếu của em|mượn tiền lãi cắt cổ có phải trả không',
  'choi-de': 'đánh đề ở macao có phạm luật không|bán vé số lậu bị tội gì|người việt ghi số đề có bị bắt không|mua số đề của người quen có sao không|đánh lô đề bị phạt sao',
  'danh-bac': 'đánh bài ăn tiền ở nhà có bị phạt không|chơi tiến lên ăn tiền có bị bắt không|cá độ bóng đá có bị đi tù không|chơi casino online có phạm luật không|chơi mạt chược ở phòng trọ có sao không|web cá cược có hợp pháp ở macao không',
  'ma-tuy': 'sử dụng ma túy ở macao bị phạt gì|có người rủ hút cần sa|giữ ma túy giùm bạn có bị tù không|bán ma túy ở macao tù mấy năm|dùng ke ở bar có bị bắt không|xách vali giùm người lạ qua cửa khẩu có sao không',
  'ban-do-an': 'nấu cơm bán cho bà con trên facebook có cần xin phép không|làm bánh bán online ở macao có bị phạt không|bán trà sữa mang đi cần giấy phép gì|muốn mở quán phở thì đăng ký ở đâu|nấu ăn tại nhà bán có đúng luật không',
  'doi-tra-hang': 'mua quần áo online không vừa trả lại được không|mua hàng qua mạng đổi ý có được hoàn tiền không|tiệm không cho đổi trả hàng|mua điện thoại bị lỗi trả lại được không|trả hàng online trong mấy ngày',
  'sinh-con-giay-to': 'sinh bé ở macao thì phải khai giấy tờ trong bao lâu|em bé sinh ở macao làm giấy tờ sao|đẻ con ở macao quên khai với công an thì sao',
  'vien-phi': 'thẻ xanh đi khám bệnh hết bao nhiêu tiền|người có thẻ xanh vào bệnh viện có được giảm không|đi khám ở bệnh viện công mất bao nhiêu|nằm viện ở macao tốn bao nhiêu|viện phí ở macao cho người nước ngoài|khám bệnh ở macao có miễn phí không',
  'phat-tien': 'người có thẻ xanh có nhận được tiền của chính phủ không|chính phủ phát tiền hằng năm thẻ xanh có không|tiền chính phủ macao phát ai được nhận|macao phát tiền cho người nước ngoài không',
  'doi-chu': 'chuyển sang chủ khác có phải xuất cảnh không|đổi chủ có được ở lại macao không|nghỉ chủ cũ xin chủ mới có phải về việt nam không|đang ở macao kiếm chủ mới rồi làm luôn được không',
  'ket-hon': 'cưới người macao thì làm giấy tờ gì|hai vợ chồng việt muốn đăng ký kết hôn ở macao|đăng ký kết hôn ở macao tốn bao nhiêu|lấy chồng macao thủ tục sao|kết hôn ở macao có cần người làm chứng không',
  'phat-cong-cong': 'đi tiểu ngoài đường bị phạt nhiêu|ném rác từ trên lầu xuống có bị phạt không|phơi quần áo ngoài đường bị phạt sao|máy lạnh nhà em nhỏ nước xuống đường có bị phạt không|chó ị ngoài đường không dọn bị phạt bao nhiêu|đốt vàng mã ngoài đường có bị phạt không',
  'nuoi-cho': 'nuôi chó trong phòng trọ được không|xin giấy phép nuôi chó ở đâu|dẫn chó đi dạo có cần dây dắt không|nuôi mèo có phải đăng ký không|bỏ rơi chó mèo bị phạt bao nhiêu',
  'tuoi-lam-viec': 'mấy tuổi thì được đi làm|con em 17 tuổi có đi làm ở macao được không|đủ bao nhiêu tuổi mới xin việc được ở macao',
};
/** Viết sau khi dạy xong, không sửa mẫu theo từng câu một: để biết Sen hiểu ý hay chỉ thuộc lòng. */
export const FRESH = {
  'visa-hong-kong/visa-hk-nop': 'em có thẻ xanh cuối tuần tính sang hồng kông chơi thì có phải làm visa không|người việt mình vô hồng kông có được miễn visa không|đi disneyland hồng kông cần giấy tờ gì',
  'visa-trung-quoc/visa-tq-nop': 'chủ nhật muốn qua châu hải mua đồ thì cần làm giấy gì|passport việt nam qua chu hải được không|đi trung quốc có phải xin visa không',
  'xe-cau-hong-kong': 'ngồi xe buýt qua cầu sang hồng kông tốn nhiêu tiền|khuya còn xe qua cầu hồng kông không',
  'thuoc-la-hai-quan': 'cầm một cây thuốc lá vô macao có bị phạt không|được cầm bao nhiêu gói thuốc qua cửa khẩu macao|mẹ em mang chai rượu qua macao được không',
  'thit-trung': 'mẹ qua thăm mang chả giò với nem được không|em xách hộp trứng vịt muối vô macao có sao không|mang cá khô với mực khô qua macao có bị phạt không|đem hải sản đông lạnh vào macao được không',
  'thuc-pham-hai-quan': 'đem sữa bột cho em bé vô macao được mấy hộp|mang thuốc uống đau đầu qua macao có bị giữ không|xách xoài với sầu riêng vô macao được không',
  'mang-do-ve-vn': 'về tết mang mấy chai rượu thì khỏi đóng thuế|đem ba cây thuốc lá về việt nam có sao không|mua điện thoại macao mang về việt nam có bị thuế không',
  'mang-tien-ve-vn': 'đem 6000 đô về việt nam có phải khai không|mang nhẫn vàng dây chuyền về việt nam có phải khai không|về việt nam được cầm tối đa bao nhiêu tiền mặt',
  'gui-do-ve-vn': 'gửi 5 ký bánh kẹo về việt nam tốn nhiêu tiền|bưu điện macao có gửi hàng về việt nam không|gửi thùng quà tết về quê hết bao nhiêu',
  'qua-bieu-thue': 'gửi quà về cho mẹ ở việt nam có bị đóng thuế không|hàng gửi về việt nam mấy triệu thì phải chịu thuế',
  'sim': 'em mới qua muốn làm sim điện thoại macao|làm sim macao có cần thẻ xanh không|bị mất sim macao thì làm lại ở đâu|một người đứng tên được mấy sim',
  'sang-duong': 'băng qua đường chỗ không có vạch bị phạt bao nhiêu|đèn đỏ mà đi bộ qua có bị phạt không',
  'xe-dien': 'mua xe đạp điện đi làm ở macao có được không|xe trượt điện chạy trên vỉa hè có bị phạt không',
  'ruou-lai-xe': 'uống hai lon bia chạy xe máy về có bị bắt không|lái xe lúc say bị phạt thế nào',
  'khong-bang-lai': 'chạy xe máy mà chưa có bằng thì bị sao|mượn xe bạn chạy không có bằng lái có bị phạt không',
  'dien-thoai-lai-xe': 'chạy xe mà cầm điện thoại nhắn tin phạt bao nhiêu|ngồi sau xe hơi không cài dây an toàn có bị phạt không',
  'nhat-duoc': 'em lượm được cái bóp ngoài đường giờ làm sao|nhặt được điện thoại trên xe buýt đưa cho ai|nhặt được thẻ xanh của người khác thì làm gì',
  'trom-cap': 'lấy trộm đồ trong siêu thị bị xử thế nào|ăn cắp tiền của chủ bị tù bao lâu|lừa đảo người khác ở macao tù mấy năm',
  'danh-nhau': 'hai đứa cùng phòng đánh nhau có bị đuổi về nước không|đánh người khác bị thương thì bị tội gì|bị người lạ đánh có kiện được không',
  'de-doa': 'có người dọa sẽ đánh em ở ngoài đường|bị hăm dọa qua tin nhắn có báo cảnh sát được không',
  'quay-roi': 'ông chủ nhà cứ sờ vào người em|bị đồng nghiệp đụng chạm hoài phải làm gì|sàm sỡ người khác ở macao bị tội gì',
  'dang-hinh': 'có người lấy hình em đăng lên facebook nói xấu|em quay phim lại lúc chủ la mắng có được không|chụp hình trộm người khác có bị bắt không|người yêu cũ tung clip riêng tư của em',
  'noi-xau': 'có người bịa chuyện nói xấu em trên mạng|chửi tục người khác có phạm luật không|bị vu oan ăn cắp phải làm sao',
  'bao-luc-gia-dinh': 'chồng say là đánh vợ con phải làm sao|bạo hành gia đình ở macao bị tội gì|vợ chồng đánh nhau thì báo ai',
  'vay-nang-lai': 'lỡ vay tiền giang hồ giờ bị đòi hoài|mượn tiền lãi cao ngoài casino có sao không|cho người ta vay ăn lãi có phạm luật không',
  'choi-de': 'chơi đề ở macao có hợp pháp không|mua vé số lậu có bị phạt không|ghi đề cho người việt có bị bắt không',
  'danh-bac': 'mấy anh em đánh bài ăn tiền trong phòng có bị công an bắt không|chơi bài online ăn tiền có phạm pháp không|cá độ đá banh ở macao có bị bắt không',
  'ma-tuy': 'lỡ hút cần sa một lần có bị tù không|bạn nhờ cầm giùm gói hàng không biết bên trong là gì|xài thuốc lắc ở bar bị bắt thì sao',
  'ban-do-an': 'em muốn nấu bún bán online có phải xin giấy phép không|bán cơm hộp tại nhà ở macao có bị phạt không|mở tiệm trà sữa ở macao cần giấy phép gì',
  'doi-tra-hang': 'mua đồ trên mạng nhận hàng rồi không ưng trả được không|đặt hàng online được trả lại trong mấy ngày|cửa hàng không chịu hoàn tiền thì làm sao',
  'sinh-con-giay-to': 'sinh em bé ở macao xong bao lâu phải làm giấy tờ|con mới sinh ở macao chưa khai giấy tờ có sao không',
  'vien-phi': 'khám bệnh viện công có thẻ xanh có được miễn phí không|viện phí mổ ở macao có đắt không',
  'phat-tien': 'người lao động việt nam có được nhận tiền chính phủ macao phát không|nghe nói macao phát 10000 thẻ xanh có được không',
  'doi-chu': 'kiếm được chủ mới rồi có phải ra khỏi macao không|chuyển chủ có cần về việt nam rồi qua lại không',
  'ket-hon': 'em muốn cưới người macao cần chuẩn bị giấy tờ gì|hai người việt đăng ký kết hôn ở macao được không|làm giấy kết hôn ở macao ở đâu',
  'phat-cong-cong': 'vứt tàn thuốc qua cửa sổ bị phạt bao nhiêu|tiểu bậy ngoài đường ở macao có bị phạt không|phơi đồ trước cửa nhà ngoài đường có bị phạt không|dắt chó đi ị ngoài đường phải dọn không',
  'nuoi-cho': 'ở phòng thuê có nuôi mèo được không|muốn nuôi chó thì phải đăng ký ở đâu|chó không đeo rọ mõm có bị phạt không',
  'tuoi-lam-viec': 'con trai em 15 tuổi có được đi làm không|bao nhiêu tuổi mới được đi làm ở macao',
};
/** Chữ giống mà hỏi chuyện khác: đáp bằng một ý soạn sẵn là sai. */
export const TRAPS = `xe buýt nào ra cầu hồng kông
cửa khẩu hoành cầm ở đâu
gia hạn hộ chiếu ở hồng kông
gửi tiền về việt nam chỗ nào rẻ
đổi tiền việt nam ở đâu
tìm quán thịt nướng
mua trứng vịt lộn ở đâu
nước mắm bán ở đâu
bán iphone 13 cũ
bán xe đạp điện cũ
mua xe máy cũ
nhắn tin cho người bán sao
gửi hình trong tin nhắn được không
tìm việc phụ bếp
tìm việc nấu ăn
tìm phòng gần cửa khẩu
phòng trọ cho nuôi mèo
tìm nhà cho hai vợ chồng
nhà hàng việt nam gần đây
quán nhậu nào ngon
quán bún chả gần đây
chợ nào bán cá tươi
siêu thị gần nhất
đi xe buýt nào ra hồng kông
bệnh viện gần đây
bệnh viện kiến hồ ở đâu
trạm y tế taipa mấy giờ mở
hôm nay có mưa không
bão số mấy rồi
casino nào to nhất
casino grand lisboa ở đâu
chụp hình ở đâu đẹp
dịch câu đừng đánh tôi
tiếng quảng câu tôi bị mất ví nói sao
1000 mop đổi ra tiền việt
lễ hội pháo hoa ngày nào
bán thịt heo quay
tuyển người bán đồ ăn
đăng bán đồ cũ sao
app có xem lịch âm không
kể chuyện cười đi
sen mấy tuổi
em buồn quá
chúc ngủ ngon`.split('\n');

export const make4 = async () => spread({ asks: ASKS, fresh: FRESH, traps: TRAPS, seed: 404 });
if (process.argv[1] === FILE) await cham(FILE, `${tmpdir()}/sen-10000-4.json`, make4);
