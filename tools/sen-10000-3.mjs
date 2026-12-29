#!/usr/bin/env node
// Lượt 3: hơn 10.000 câu về chuyện bà con ở Macao quan tâm (lương, tăng ca, ngày lễ, nghỉ việc, môi giới, thuê nhà, tiền xe, thuốc lá điện tử...), hỏi theo đủ kiểu nói.
// Chủ đề lấy từ câu hỏi công khai trên báo, trang hỏi đáp và bộ hỏi đáp của Cục Lao động; không chép lời hay tên của ai.
//   node tools/sen-10000-3.mjs                    chấm hết, in bảng
//   node tools/sen-10000-3.mjs --xem tang-ca sai 20   in 20 câu của ý "tang-ca" bị đáp sai ("*" là mọi ý; "app", "mới", "bẫy" là cả nhóm)
// đúng: đáp đúng ý · AI: để AI trả lời (có tài liệu kèm) · sai: đáp sang chuyện khác. Câu bẫy: đáp bằng một ý soạn sẵn là sai.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { boot } from './sen-10000.mjs';

const FILE = fileURLToPath(import.meta.url);
const KEEP = `${tmpdir()}/sen-10000-3.json`;

/** Mã ý → câu hỏi gốc, cách nhau bằng "|". Mã "a/b": đáp bằng ý nào trong hai cũng đúng. */
export const ASKS = {
  'gio-lam': 'chủ bắt làm 13 tiếng một ngày có sai không|theo luật thì một ngày làm tối đa mấy giờ|một tuần làm 6 ngày mỗi ngày 10 tiếng có đúng luật không|quy định giờ làm việc ở macao là bao nhiêu tiếng|luật macao quy định làm mấy tiếng một ngày|mỗi ngày phải làm mấy tiếng|một tuần làm bao nhiêu tiếng là đủ|làm 11 tiếng có quá luật không',
  'nghi-giua-ca': 'giờ nghỉ trưa có tính lương không|làm liền 6 tiếng không được nghỉ có đúng không|giữa ca làm có được nghỉ ăn cơm không|nghỉ giữa giờ được bao lâu|chủ không cho nghỉ giữa ca|nghỉ trưa có được tính vào giờ làm không|làm mấy tiếng thì phải được nghỉ',
  'tang-ca': 'chủ bắt tăng ca mà không trả thêm đồng nào|làm quá giờ có được tính tiền không|tiền tăng ca một giờ là bao nhiêu|lương 9000 tăng ca một tiếng được bao nhiêu|ngày nào cũng làm quá giờ mà không có tiền|làm thêm giờ được cộng bao nhiêu phần trăm|cách tính lương tăng ca|tăng ca có được nhân 1 rưỡi không|tăng ca được bao nhiêu một tiếng|tiền ot tính sao|chủ kêu ở lại làm thêm giờ có được trả tiền không',
  'lam-dem': 'làm ca khuya có phụ cấp không|làm từ 12 giờ đêm tới sáng được thêm bao nhiêu|trực đêm có thêm lương không|làm đêm lương có cao hơn không|ca đêm được cộng thêm bao nhiêu tiền|tiền phụ cấp ca đêm tính thế nào',
  'ngay-le': 'macao một năm có bao nhiêu ngày lễ được nghỉ có lương|những ngày lễ nào chủ phải cho nghỉ|ngày lễ bắt buộc ở macao gồm những ngày nào|quốc khánh có phải ngày lễ bắt buộc không|người lao động được nghỉ mấy ngày lễ một năm|lễ nào chủ phải cho nghỉ có lương',
  'lam-ngay-le': 'mùng 2 tết đi làm có được trả gấp đôi không|1 tháng 5 đi làm được tính lương sao|đi làm ngày lễ có được nghỉ bù không|làm việc ngày lễ được cộng thêm mấy ngày lương|chủ bắt làm ngày lễ mà không trả thêm|lễ mà vẫn đi làm thì lương tính thế nào|tết đi làm được trả thêm bao nhiêu|đi làm ngày lễ được nhân ba không',
  'nghi-tuan': 'chủ bắt làm cả tuần không cho nghỉ|em làm nguyên tháng không được ngày nghỉ nào|một tháng được nghỉ bao nhiêu ngày|mỗi tuần được off mấy ngày|làm 7 ngày một tuần có đúng luật không|ngày nghỉ hàng tuần có lương không|một tháng nghỉ 2 ngày có đúng luật không',
  'lam-ngay-nghi': 'ngày nghỉ mà chủ gọi đi làm thì tính lương sao|đi làm ngày off có được nghỉ bù không|chủ nhật đi làm có được thêm tiền không|làm vào ngày nghỉ được mấy ngày lương|chủ bắt đi làm ngày nghỉ có được trả thêm không',
  'le-trung-nghi': 'lễ trúng ngay ngày nghỉ có được bù không|ngày off trùng ngày lễ thì sao|lễ rơi vào chủ nhật có được nghỉ bù không|ngày nghỉ trùng lễ có được nghỉ thêm không',
  'phep-nam': 'làm một năm được mấy ngày phép có lương|làm 3 năm được bao nhiêu ngày phép|một năm có bao nhiêu ngày phép năm|người lao động có mấy ngày phép|phép năm được mấy ngày',
  'phep-doi-tien': 'phép năm chưa nghỉ hết thì sao|chủ muốn trả tiền thay cho ngày phép|còn dư 4 ngày phép có đổi được tiền không|nghỉ việc mà còn phép có được trả tiền không|không nghỉ hết phép năm có mất không|bán ngày phép lại cho chủ được không',
  'thai-san': 'sinh con ở macao được nghỉ bao nhiêu ngày|nghỉ thai sản có lương không|đẻ con được nghỉ mấy tháng|thai sản mới là bao nhiêu ngày|nghỉ đẻ được bao lâu',
  'bau-bi-duoi': 'em có bầu 4 tháng chủ cho nghỉ việc có đúng không|báo có thai xong bị đuổi|chủ biết có bầu rồi sa thải|đang bầu mà công ty cho nghỉ|mang bầu có bị đuổi việc không',
  'vo-sinh': 'vợ đẻ em được nghỉ bao nhiêu ngày|chồng có được nghỉ khi vợ sinh không|nam có được nghỉ thai sản không|vợ sinh thì được nghỉ mấy bữa có lương',
  'nghi-om': 'bị bệnh nghỉ một ngày có bị trừ tiền không|xin nghỉ ốm cần giấy gì|nghỉ bệnh phải có giấy bác sĩ không|đau quá nghỉ làm có được trả lương không|nghỉ ốm mấy ngày thì có lương|nghỉ bệnh lâu quá có bị đuổi không',
  'nghi-khong-phep/bao-truoc': 'tự ý nghỉ làm 4 ngày có bị đuổi không|nghỉ ngang có bị phạt không|nghỉ không báo chủ có sao không|bỏ làm mấy ngày thì bị đuổi|nghỉ làm không báo trước có bị gì không',
  'thu-viec': 'thời gian thử việc là mấy tháng|đang thử việc mà bị cho nghỉ có được đền không|thử việc 3 tháng có đúng luật không|thử việc có được trả lương không|thử việc xong muốn nghỉ có phải báo không|trong thời gian thử việc nghỉ được không',
  'bao-truoc': 'em muốn nghỉ làm phải nói trước bao lâu|xin nghỉ việc phải báo chủ mấy ngày|nghỉ việc không báo trước có phải đền không|báo trước 7 ngày rồi nghỉ việc được không|chủ cho nghỉ mà không báo trước|công ty đuổi phải báo trước mấy ngày|muốn thôi việc thì báo trước mấy ngày|nghỉ việc báo trước một tháng phải không',
  'den-bu': 'chủ cho nghỉ khi hợp đồng còn 5 tháng thì đền bao nhiêu|bị sa thải có được bồi thường không|đuổi việc trước hạn đền mấy ngày lương|công ty cho nghỉ có đền tiền không|bị cho thôi việc được trợ cấp gì không|chủ cắt hợp đồng sớm phải đền gì|hợp đồng 2 năm mới làm 1 năm bị đuổi được đền bao nhiêu',
  've-ve-nuoc': 'chủ có phải trả tiền vé máy bay khi nghỉ không|hết hạn hợp đồng ai trả tiền vé về việt nam|bị đuổi thì ai mua vé về nước|công ty có lo vé máy bay về nước không|tự xin nghỉ thì chủ có trả tiền vé về không',
  'han-tra-luong': 'cuối tháng rồi mà chủ chưa trả lương thì bao lâu là trễ|chủ hay trả lương trễ có sao không|lương trễ 10 ngày có vi phạm không|ngày nào là hạn cuối phải trả lương|trả lương muộn bao lâu thì được kiện|lương tháng này trễ 2 tuần rồi có sai luật không',
  'luong-tien-mat': 'chủ đưa lương tiền mặt không ký gì|lương trả bằng tiền hồng kông được không|bắt buộc trả lương qua ngân hàng hả|nhận lương tiền mặt có bị phạt không|chủ trả lương bằng nhân dân tệ|lãnh lương phải có tài khoản ngân hàng không',
  'tru-luong': 'đi trễ bị trừ lương có đúng không|làm vỡ ly bị chủ trừ tiền|chủ tự ý trừ 500 tiền lương|công ty trừ lương không nói lý do|bị phạt tiền trừ vào lương có hợp pháp không|chủ trừ lương vì khách không trả tiền|chủ cắt lương vô cớ',
  'giu-ho-chieu': 'bà chủ cất hộ chiếu của em không đưa|công ty thu hộ chiếu có hợp pháp không|chủ cầm thẻ xanh của em|đòi lại hộ chiếu mà chủ không trả|môi giới cầm passport của em|sếp giữ giấy tờ của nhân viên có được không|chủ có quyền giữ hộ chiếu không',
  'cho-o': 'công ty có phải cho chỗ ở không|không ở ký túc xá thì chủ trả bao nhiêu tiền nhà|tiền nhà 500 một tháng có phải luật không|chủ có phải trả tiền nhà không|tiền phụ cấp nhà ở là bao nhiêu',
  'hop-dong-giay': 'đi làm mà không có hợp đồng thì sao|chủ chỉ nói miệng không ký hợp đồng|chủ chưa đưa hợp đồng cho mình|hợp đồng lao động phải có mấy bản|chủ không ký hợp đồng với em',
  'giup-viec-luong': 'người giúp việc có áp dụng lương tối thiểu không|lương tối thiểu có tính cho giúp việc nhà không|luật có quy định lương thấp nhất cho giúp việc không',
  'giup-viec-nghi': 'làm giúp việc có được nghỉ lễ không|người giúp việc một tuần nghỉ mấy ngày|giúp việc ở nhà chủ làm mấy tiếng một ngày|osin có ngày phép không|giúp việc nhà có ngày nghỉ không|giúp việc làm 16 tiếng một ngày có đúng không',
  'giup-viec-nha-khac': 'bà chủ kêu qua quán của bà rửa chén|chủ bắt đi dọn nhà con gái chủ|giúp việc làm thêm cho nhà khác có bị phạt không|chủ sai qua nhà bạn nấu ăn|giúp việc có được làm ở tiệm của chủ không',
  'lam-them-ngoai': 'thẻ xanh có được làm hai chỗ không|đi làm thẻ xanh mà bán đồ ăn trên mạng có bị phạt không|giữ thẻ xanh bán hàng xách tay được không|làm khác công việc ghi trên thẻ có sao không|xách hàng qua cửa khẩu lấy tiền công có bị phạt không|thẻ lao động có được kinh doanh không|đi làm mà làm nail thêm ở nhà có phạm luật không',
  'mang-the': 'đi ra ngoài có cần đem thẻ xanh không|không mang thẻ xanh bị cảnh sát hỏi thì sao|ra đường quên đem giấy tờ có bị phạt không|lúc nào cũng phải mang thẻ xanh theo à',
  'tai-nan-lao-dong': 'té ở chỗ làm có được bồi thường không|bị phỏng khi đang làm bếp ai trả tiền thuốc|tai nạn lao động có được trả lương không|bị thương ở chỗ làm mà chủ không chịu trả tiền viện|bảo hiểm tai nạn lao động trả bao nhiêu|đang làm bị gãy tay thì được bồi thường gì',
  'bao-di-lam': 'bão lớn có được nghỉ làm không|gió số 8 mà chủ vẫn bắt đi làm|ngày bão nghỉ có bị trừ lương không|treo bão số 10 có phải đi làm không|bão mà đi làm có được thêm tiền không',
  'moi-gioi-phi': 'công ty môi giới ở macao lấy tiền bao nhiêu là đúng|môi giới lấy một tháng lương có đúng luật không|tiền môi giới bao nhiêu là hợp pháp|môi giới đòi tiền khi gia hạn thẻ|phí môi giới việc làm ở macao theo luật là bao nhiêu',
  'mua-the-xanh': 'bỏ tiền mua suất thẻ xanh có sao không|người ta rao bán thẻ xanh 50 ngàn|nhờ công ty đứng tên làm thẻ|thẻ xanh ảo là gì|có người bán hợp đồng lao động giả|thuê thẻ xanh có bị bắt không|mua thẻ xanh có bị bắt không',
  'coc-nha': 'thuê phòng phải đặt cọc bao nhiêu|chủ nhà bắt cọc 3 tháng tiền nhà|đặt cọc 2 tháng có đúng không|thuê nhà đóng trước mấy tháng cọc mấy tháng|tiền cọc thuê phòng thường là mấy tháng|cọc mấy tháng là đúng luật',
  'hop-dong-nha': 'thuê phòng không có hợp đồng có sao không|hợp đồng thuê nhà phải ký ở đâu mới có hiệu lực|có cần làm hợp đồng khi thuê phòng không|hợp đồng nhà phải công chứng à|thuê nhà mà không ký hợp đồng thì sao',
  'lay-lai-nha': 'chủ nhà bắt dọn đi trong tháng này có được không|đang ở mà chủ nhà đòi lấy lại phòng|chủ nhà đuổi mình ra khỏi nhà|bị đuổi khỏi phòng trọ|chủ nhà không cho thuê tiếp|chủ nhà tăng tiền nhà có đúng luật không',
  'tra-nha-som': 'dọn đi trước hạn có lấy lại được cọc không|chủ nhà không trả tiền cọc|trả phòng phải báo trước bao lâu|muốn chuyển phòng mà hợp đồng chưa hết|chủ nhà giữ cọc không trả|trả nhà mà chủ không trả lại tiền cọc',
  'on-ao': 'phòng bên hát karaoke tới 1 giờ sáng|nhà trên nhảy nhót ồn quá gọi ai|sau mấy giờ thì không được mở nhạc to|mở tiệc khuya bị hàng xóm báo có bị phạt không|làm ồn ban đêm bị phạt bao nhiêu tiền|hàng xóm mở nhạc ầm ầm ban đêm gọi ai',
  'sua-nha': 'nhà bên cạnh sửa nhà ồn quá|nhà bên khoan tường chủ nhật có được không|mấy giờ thì được khoan tường|sửa nhà ồn chủ nhật có bị phạt không|đóng đinh buổi tối có bị phạt không|nhà trên khoan đục cả ngày lễ',
  'hut-thuoc': 'hút thuốc lá ngoài đường có bị phạt không|hút thuốc trong quán ăn bị phạt bao nhiêu|phạt hút thuốc ở macao bao nhiêu|hút thuốc gần trạm xe buýt có sao không|được hút thuốc ở đâu',
  'thuoc-dien-tu': 'đem vape từ việt nam qua có bị phạt không|xài thuốc lá điện tử ở macao có bị phạt không|mang pod qua hải quan bị phạt bao nhiêu|macao cấm thuốc lá điện tử chưa|hút thuốc điện tử bị phạt sao',
  'xa-rac': 'vứt tàn thuốc ra đường phạt bao nhiêu|nhổ nước bọt ngoài đường có bị phạt không|bỏ rác không đúng chỗ có bị phạt không|phạt xả rác bao nhiêu tiền|khạc nhổ bậy bị phạt không',
  // Trước lượt 4 đáp bằng ý vào Macao; giờ có ý riêng cho lúc về Việt Nam.
  'mang-tien-ve-vn': 'cầm tiền mặt về việt nam qua sân bay có phải khai không',
  'tien-mat': 'đem 200 ngàn tiền mặt qua macao có sao không|qua cửa khẩu được mang bao nhiêu tiền|mang tiền mặt nhiều có phải khai báo hải quan không|mang bao nhiêu tiền thì phải khai hải quan',
  'casino-tuoi': 'mấy tuổi thì được vào casino chơi|20 tuổi có được vào sòng bài không|dẫn trẻ em vào casino được không|chưa đủ 21 tuổi vào casino bị phạt không|vào casino cần đủ mấy tuổi',
  'casino-nhan-vien': 'em làm phục vụ trong casino có được chơi bài không|người làm trong sòng bài có được đánh bạc không|nhân viên casino có được vào casino khác chơi không|làm vệ sinh ở casino có được vào đánh bài không',
  'doi-tien-lau': 'đổi tiền chợ đen có phạm luật không|có người rủ đổi tiền trong casino|làm đổi tiền ở sòng bài bị bắt không|đổi tiền chui ở macao bị phạt sao',
  'gia-xe-buyt': 'đi xe buýt mất bao nhiêu tiền một lượt|tiền xe buýt ở macao|lên xe buýt trả mấy đồng|giá xe bus macao bao nhiêu|xe buýt quẹt thẻ bao nhiêu tiền|vé xe buýt mấy đồng|đi xe buýt trả bằng gì|xe buýt có quẹt wechat được không',
  'chuyen-xe': 'đi hai chuyến xe buýt có được miễn phí chuyến sau không|đổi chuyến xe buýt trong bao lâu thì miễn phí|chuyển tuyến xe buýt có tính tiền lại không|đổi xe buýt có tính thêm tiền không|chuyển xe có phải quẹt thẻ trả tiền lại không',
  'thoi-tien-xe': 'lên xe buýt đưa tờ 20 có được thối không|xe buýt có trả lại tiền thừa không|đi xe buýt có cần tiền lẻ không|xe buýt có nhận tiền giấy không',
  'tre-em-xe-buyt': 'bé 3 tuổi đi xe buýt có tính tiền không|học sinh đi xe buýt có được giảm giá không|người già đi xe buýt có miễn phí không|vé xe buýt cho trẻ em bao nhiêu',
  'xe-dua-don-song': 'xe đưa đón casino ở đâu|xe miễn phí của sòng đón chỗ nào|có xe đưa đón của khách sạn không|xe của casino ai đi cũng được hả',
  'quen-do-xe-buyt': 'để quên túi trên xe buýt|rớt điện thoại trên xe bus rồi|muốn khiếu nại tài xế xe buýt|em bỏ quên đồ trên xe buýt giờ gọi ai',
  'cach-di-xe-buyt': 'lần đầu đi xe buýt ở macao|chỉ em cách đi xe buýt với|đi xe buýt như thế nào|lên xe buýt cửa nào',
  'xe-chu-x': 'xe buýt có chữ x là sao|xe 3x khác xe 3 chỗ nào|số xe có chữ x nghĩa là gì',
  'mua-macau-pass': 'thẻ đi xe buýt mua ở đâu|làm macau pass bao nhiêu tiền|macau pass là gì|seven eleven có bán macau pass không|muốn mua thẻ xe buýt|thẻ xe bus bao nhiêu tiền một cái',
  'nap-macau-pass': 'thẻ macau pass hết tiền nạp chỗ nào|nạp macau pass ít nhất bao nhiêu|nạp tiền vào thẻ xe buýt như thế nào|thẻ xe buýt hết tiền rồi nạp ở đâu',
  'mat-macau-pass': 'em làm rớt thẻ macau pass|mất thẻ xe buýt có lấy lại tiền được không|rơi mất macau pass thì báo ở đâu',
  'gia-tau-dien': 'đi tàu điện bao nhiêu tiền một lượt|tàu điện quẹt macau pass được không|giá đi tàu điện từ taipa ra sân bay|tàu điện nhẹ giá bao nhiêu|vé tàu điện mấy đồng',
  'gio-tau-dien': 'chuyến tàu điện cuối là mấy giờ|tàu điện mấy giờ mở|giờ hoạt động của tàu điện|tàu điện khuya chạy tới mấy giờ|bao lâu có một chuyến tàu điện|cuối tuần tàu điện chạy tới mấy giờ',
  'gia-taxi': 'đi taxi có mắc không|taxi tính tiền như thế nào|cước taxi ở macao bao nhiêu|taxi chở hành lý có tính thêm tiền không|taxi đi sân bay phụ thu bao nhiêu|tiền taxi ban đầu là bao nhiêu',
  'goi-taxi': 'muốn gọi taxi thì gọi số nào|đặt taxi bằng cách nào|cho xin số tổng đài taxi|số gọi xe taxi macao|bắt taxi ở đâu',
  wifi: 'ngoài đường macao có wifi không mất tiền không|chỗ nào ở macao có wifi miễn phí|wifi công cộng macao tên gì|ở đâu có wifi free vậy',
  'o-dien': 'ổ cắm ở macao mấy chân|đồ điện việt nam đem qua macao xài được không|điện ở macao là 110 hay 220 vôn|phích cắm việt nam cắm ở macao được không',
  'mop-hkd': 'tiền hồng kông có xài được ở macao không|xài đô la hồng kông ở macao được không|macao có nhận tiền hồng kông không|đi chợ trả bằng tiền hồng kông được không',
};

/** Câu có nhắc tới cùng chữ mà hỏi chuyện khác, hay chỉ kể: đáp bằng ý soạn sẵn là sai. */
export const TRAPS = `hôm nay tăng ca mệt quá
em vừa nghỉ việc nên buồn
chủ em trả lương đúng ngày nên vui
mai em được nghỉ rủ bạn đi chơi
tìm việc có bao ăn ở
tìm phòng không cần cọc
tìm phòng ở cầm lùng cọc một tháng
cho thuê phòng cọc hai tháng 3500
tìm việc làm ca đêm
tuyển người giúp việc nhà ở taipa
tìm việc giúp việc nhà nghỉ chủ nhật
taxi tiếng quảng nói sao
tăng ca tiếng quảng nói sao
dịch giùm câu chủ nợ lương em
tiền cọc tiếng trung là gì
mất thẻ xanh thì làm sao
gia hạn thẻ xanh cần giấy tờ gì
mất hộ chiếu phải làm sao
làm lại hộ chiếu ở đâu
trạm xe buýt gần nhất ở đâu
xe buýt nào đi taipa
xe 26a mấy giờ hết
ga tàu điện nào gần venetian
casino nào to nhất macao
casino wynn palace ở đâu
grand lisboa có gì
nay có bão không
bão tới đâu rồi
hôm nay hkd bao nhiêu
1000 mop đổi ra tiền việt
đổi 500 đô hồng kông ra mop
tính lương tháng này cho em
hôm nay có lễ gì ở macao
mấy ngày nữa tới tết
tết năm nay ngày mấy
cục lao động ở đâu
số điện thoại cục lao động
khiếu nại chủ quỵt lương ở đâu
chủ nợ em 2 tháng lương
có ai bán thẻ sim không
mua điện thoại cũ ở đâu
bán tủ lạnh cũ 300
ngân hàng nào gần đây
bệnh viện nào gần đây
đi khám thai ở đâu
đăng tin cho thuê phòng thế nào
đăng tin bị từ chối là sao
cách xóa tin đăng
sao tin của em bị ẩn
làm sao để bật thông báo tin mới
app có mất tiền không
đổi mật khẩu ở đâu
quên mật khẩu thì sao
cách nhắn tin cho người bán
thương gia là gì
lưu tin ở chỗ nào
em bé bị sốt đi khám ở đâu
con em học trường nào
em muốn học tiếng quảng
quán phở nào ngon
chợ nào bán rau việt nam
siêu thị nào rẻ
đi hồng kông bằng gì
phà đi hồng kông mấy giờ
em bị lừa tiền rồi
có người gọi điện nói là công an bắt chuyển tiền
em cần người dịch giúp
em nhớ nhà quá
chủ em khó tính quá
bạn cùng phòng của em hút thuốc hoài
em mới chuyển nhà mệt quá
hôm nay chạy xe buýt đông ghê
em thích đi tàu điện
em mới mua thẻ macau pass rồi
wifi nhà em yếu quá
em bị chủ la
đi casino xem biểu diễn miễn phí
nghỉ việc rồi có bị cấm 6 tháng không
muốn đổi chủ thì làm sao
bảo lãnh vợ qua macao
làm 7 năm có được định cư không
lương tối thiểu macao bao nhiêu
thuế lương tính sao
giúp việc nhà lương bao nhiêu
quá hạn visa bị phạt bao nhiêu
bằng lái việt nam có dùng được ở macao không
gửi tiền về việt nam ở đâu rẻ
lãnh sự quán việt nam ở đâu
hôm nay rảnh nên ngủ tới trưa
trời mưa có xe buýt không`.split('\n');

/** Hỏi cách dùng ứng dụng: mã mục trong js/data/cach-dung.js → câu hỏi gốc. */
export const APPS = {
  'tin-khong-thay': 'em đăng phòng rồi mà tìm hoài không thấy|sao bài đăng của mình chưa hiện lên|đăng tin xong không thấy đâu hết',
  'cho-duyet': 'tin của em chờ duyệt lâu quá|bao lâu thì tin được duyệt|sao tin vẫn đang chờ duyệt',
  'sua-tin': 'muốn đổi giá trong tin đã đăng|đăng sai số điện thoại thì sửa chỗ nào|thay ảnh trong tin đã đăng được không|sửa lại tin cho thuê phòng',
  'xoa-tin': 'phòng cho thuê được rồi giờ gỡ tin sao|bán được đồ rồi muốn ẩn tin|xóa bài đăng bán xe',
  'gia-han-tin': 'tin hết hạn thì đăng lại sao|tin đăng để được mấy ngày|muốn đẩy tin lên lại',
  'anh-tin': 'một tin đăng được mấy tấm hình|ảnh đăng lên bị mờ|không tải được ảnh lên tin',
  video: 'tin bán hàng có đăng video được không|đăng video phòng cho người ta xem',
  'dang-ho': 'nhờ sen viết giùm tin cho thuê phòng|chép bài từ facebook qua app được không|em không biết viết tin sen viết hộ',
  'tin-can': 'đăng tin tìm phòng trọ kiểu gì|muốn đăng là mình đang cần việc|đăng tin cần mua tủ lạnh cũ',
  'cho-tang': 'muốn cho lại đồ cũ không lấy tiền thì đăng ở đâu|đồ miễn phí xem ở đâu',
  'vi-tri-tin': 'không muốn hiện địa chỉ nhà trong tin|ghim vị trí phòng trọ trong tin',
  'an-danh': 'đăng bài mà giấu tên được không|đăng ẩn danh thế nào',
  'so-dien-thoai': 'ẩn số điện thoại của mình trong tin|có bắt buộc để số điện thoại không',
  'tim-tin': 'lọc phòng dưới 3000 trong app sao|đổi khu vực tìm kiếm ở đâu',
  'bao-tin-moi': 'có phòng mới thì báo cho em được không|lưu tìm kiếm để làm gì',
  'luu-tin': 'xem lại mấy tin đã lưu ở đâu|bấm trái tim để làm gì|so sánh hai phòng với nhau',
  'nhan-tin': 'muốn nhắn cho người đăng tin|liên hệ người bán trong app kiểu gì',
  'gui-anh-chat': 'gửi hình trong tin nhắn thế nào|gửi vị trí cho bạn trong chat|gửi tin nhắn thoại sao',
  'thu-hoi': 'lỡ gửi nhầm tin nhắn thu hồi được không|xóa tin nhắn đã gửi',
  'goi-thoai': 'gọi điện trong app được không|gọi thoại cho người bán trong app',
  'goi-video': 'gọi video cho bạn trong app sao|gọi nhóm nhiều người được không',
  'chan-nguoi': 'có người nhắn làm phiền muốn chặn|bỏ chặn một người ở đâu',
  'bao-cao': 'thấy tin lừa đảo thì báo ở đâu|báo cáo người xấu trong app',
  'viet-bai': 'đăng bài hỏi mọi người ở đâu|viết bài trong cộng đồng kiểu gì',
  'binh-luan': 'bình luận vào bài của người ta sao|xóa bình luận của mình',
  'theo-doi': 'theo dõi một người thế nào|ai đang theo dõi mình',
  'bao-meo': 'báo mèo là ai viết|bé phóng viên là ai',
  'chia-se': 'chia sẻ tin qua zalo sao|gửi tin này lên facebook',
  'dang-nhap': 'tạo tài khoản mới thế nào|đăng ký app bằng gì|đăng nhập vào app sao',
  'quen-mat-khau': 'em quên mật khẩu rồi vào lại sao|mất mã khôi phục thì làm gì',
  'dang-nhap-nhanh': 'đổi điện thoại mới thì đăng nhập lại sao|dùng một tài khoản trên hai máy được không',
  'doi-ten-anh': 'đổi ảnh đại diện ở đâu|đổi tên trong app',
  'xoa-tai-khoan': 'muốn xóa luôn tài khoản|xóa tài khoản vĩnh viễn',
  'dang-xuat': 'thoát tài khoản ra sao|đăng xuất ở đâu',
  'thong-bao': 'có tin nhắn mà điện thoại không báo|bật thông báo của app|tắt thông báo ở đâu',
  'cai-app': 'cài app vô điện thoại thế nào|đưa app ra màn hình chính|iphone cài app này sao',
  'nen-toi': 'app sáng quá chói mắt|bật chế độ tối',
  'ngon-ngu': 'đổi app sang tiếng trung|chuyển app về lại tiếng việt',
  'chu-to': 'chữ nhỏ quá đọc không được|chỉnh chữ to lên trong app',
  'app-loi': 'app cứ quay hoài không vô được|app bị trắng màn hình',
  'gap-quan-tri': 'liên hệ admin app ở đâu|góp ý cho app gửi chỗ nào',
  'mat-phi': 'đăng tin có mất tiền không|app này có thu phí gì không',
  'rieng-tu': 'có ai đọc được tin nhắn của em không|app có giữ thông tin của mình không',
  'lam-thuong-gia': 'em có quán muốn mở cửa hàng trên app|đăng ký thương gia thế nào|làm thương gia cần gì',
  'trang-cua-hang': 'cập nhật món hôm nay cho cửa hàng|sửa thực đơn của quán em',
  'len-ban-do': 'đưa quán em lên bản đồ|cửa hàng của em chưa có trên bản đồ',
  'cho-noi': 'cho cửa hàng nổi lên bản đồ sao|tắt nổi cửa hàng',
  'khach-xem': 'xem có bao nhiêu khách vô cửa hàng|in mã qr cho quán',
  'nha-tro-chu': 'chủ trọ có nhiều phòng thì đăng sao|quản lý nhiều nhà trọ trong app',
  'them-cho': 'thêm một quán chưa có trên bản đồ|đề xuất địa điểm mới',
  'chi-duong': 'chỉ đường trong app dùng sao|xem đường đi tới một quán trên bản đồ',
  'sai-dia-diem': 'quán này đóng cửa rồi mà bản đồ vẫn ghi mở|báo địa chỉ sai trên bản đồ',
  'quanh-day': 'chia sẻ vị trí cho bạn bè trong app|rủ bạn đi chơi trong quanh đây',
  'xe-buyt': 'xem giờ xe buýt tới trong app|trạm gần mình xem ở đâu trong app',
  'chia-tien': 'chia tiền điện nước với bạn cùng phòng bằng app|chia tiền phòng trong app',
  'tinh-luong': 'công cụ tính lương trong app ở đâu|tính lương ra tiền việt trong app',
  'so-gui-tien': 'so sánh chỗ gửi tiền về nhà trong app|xem chỗ nào gửi tiền về rẻ trong app',
  'han-giay-to': 'app nhắc hạn thẻ xanh kiểu gì|ghi ngày hết hạn hộ chiếu vào app',
  'dung-sen': 'nói chuyện với sen bằng giọng nói sao|tắt mèo sen đi|cho sen nghỉ không hiện nữa',
  'moi-ban': 'mời bạn bè dùng app|gửi app cho bạn cài',
};

/** Câu viết sau khi đã dạy xong. Lần hỏi đầu tiên (chưa dạy gì thêm): 59% đáp ngay, 37% để AI, 4% sai; sau đó mấy câu trượt cũng đem dạy, nên số chấm bây giờ không còn là đo người lạ. */
export const FRESH = {
  'gio-lam': 'nhà hàng bắt em đứng 12 tiếng mỗi ngày có đúng luật không|luật cho làm tối đa bao nhiêu tiếng một tuần',
  'nghi-giua-ca': 'em làm từ sáng tới chiều không có giờ nghỉ trưa có sai luật không|nghỉ giữa giờ có tính lương không',
  'tang-ca': 'em tăng ca hai tiếng mỗi ngày thì được thêm bao nhiêu|làm lố giờ có được tính thêm tiền không|bị ép tăng ca hoài có được từ chối không',
  'lam-dem': 'làm khuya có được thêm phụ cấp gì không',
  'ngay-le': 'giáng sinh có phải ngày lễ được nghỉ không|trung thu có được nghỉ làm không',
  'lam-ngay-le': 'mùng 3 tết vẫn đi làm có được bù gì không|quốc khánh đi làm lương có gấp đôi không',
  'nghi-tuan': 'chủ em chỉ cho nghỉ hai ngày một tháng|một tháng được mấy ngày off là đúng luật',
  'lam-ngay-nghi': 'chủ gọi vô làm ngày nghỉ của em thì trả sao',
  'phep-nam': 'em làm được 5 năm thì phép năm mấy ngày', 'phep-doi-tien': 'nghỉ việc còn 3 ngày phép chưa xài có được tính tiền không',
  'thai-san': 'em sắp sinh được nghỉ mấy tháng có lương', 'bau-bi-duoi': 'chủ đuổi em vì em có thai', 'vo-sinh': 'ba của bé có được nghỉ khi vợ sinh không',
  'nghi-om': 'em sốt xin nghỉ một bữa có mất lương không|xin giấy bác sĩ để nghỉ bệnh', 'thu-viec': 'mới vô thử việc được một tuần muốn nghỉ có sao không',
  'bao-truoc': 'em tính nghỉ làm thì nên báo chủ trước mấy tuần', 'den-bu': 'đang làm tự nhiên chủ cho nghỉ có được đền gì không|hợp đồng còn 8 tháng mà bị đuổi thì được bao nhiêu tiền',
  've-ve-nuoc': 'hết hợp đồng về nước tiền vé ai lo', 'han-tra-luong': 'chủ hay trả lương chậm hoài|chủ hẹn tuần sau mới trả lương có đúng không',
  'luong-tien-mat': 'chủ toàn đưa lương tiền mặt', 'tru-luong': 'em làm rớt vỡ chồng tô bị trừ lương|chủ trừ tiền lương vì em đi trễ 5 phút',
  'giu-ho-chieu': 'từ lúc qua tới giờ chủ giữ passport của em|công ty bắt nộp hộ chiếu cho họ giữ', 'cho-o': 'chủ không lo chỗ ở thì có trả thêm tiền không', 'hop-dong-giay': 'em làm 3 tháng rồi mà chưa thấy hợp đồng',
  'giup-viec-nghi': 'làm osin có được nghỉ ngày lễ không|giúp việc chủ không cho nghỉ ngày nào', 'giup-viec-nha-khac': 'chủ kêu em qua nhà em gái chủ trông con giùm',
  'lam-them-ngoai': 'cuối tuần em đi phụ quán khác kiếm thêm có bị phạt không|em có thẻ xanh muốn bán bánh online|xách mỹ phẩm qua châu hải lấy tiền công có sao không', 'mang-the': 'đi chợ có cần cầm thẻ xanh theo không',
  'tai-nan-lao-dong': 'em bị trượt té trong bếp của quán chủ có phải trả viện phí không|bị dao cắt vào tay lúc làm có được nghỉ có lương không', 'bao-di-lam': 'treo gió số 8 có được ở nhà không|bão mà chủ bắt đi làm',
  'moi-gioi-phi': 'môi giới ở đây đòi em hai tháng lương', 'mua-the-xanh': 'bạn em rủ mua thẻ xanh giá 45 ngàn tệ', 'coc-nha': 'thuê phòng mà chủ đòi cọc 4 tháng|cọc nhà bao nhiêu là đúng', 'hop-dong-nha': 'thuê nhà nói miệng không giấy tờ có sao không',
  'lay-lai-nha': 'đang thuê mà chủ nhà bảo bán nhà bắt mình đi|chủ nhà đòi tăng tiền phòng', 'tra-nha-som': 'em dọn đi rồi mà chủ nhà chưa trả cọc|ở được nửa năm muốn dọn đi thì mất gì',
  'on-ao': 'mấy đứa phòng trên nửa đêm còn hát hò|mở loa lúc 11 giờ đêm có bị phạt không', 'sua-nha': 'tầng trên khoan tường sáng chủ nhật', 'hut-thuoc': 'đứng ở bến xe buýt hút thuốc có bị phạt không', 'thuoc-dien-tu': 'có bạn đem pod qua cho em được không',
  'tien-mat': 'em cầm 150 ngàn tiền mặt qua cửa khẩu được không', 'casino-tuoi': 'em 19 tuổi vô casino được không', 'casino-nhan-vien': 'em rửa chén trong casino hết giờ vô chơi vài ván được không', 'gia-xe-buyt': 'một lượt xe buýt hết bao nhiêu|đi xe buýt quẹt thẻ thì mấy đồng',
  'chuyen-xe': 'xuống xe buýt này lên xe buýt khác có bị trừ tiền nữa không', 'mua-macau-pass': 'chỗ nào bán thẻ macau pass', 'nap-macau-pass': 'nạp tiền macau pass ở cửa hàng tiện lợi được không', 'gia-tau-dien': 'đi tàu điện từ macao qua taipa mấy đồng', 'gio-tau-dien': '11 giờ đêm còn tàu điện không',
  'gia-taxi': 'taxi từ sân bay về khoảng bao nhiêu', 'goi-taxi': 'giờ này muốn kêu taxi thì gọi ai', wifi: 'macao có mạng miễn phí ngoài đường không', 'o-dien': 'qua macao có cần mang cục chuyển ổ cắm không', 'mop-hkd': 'cầm tiền hồng kông đi chợ ở macao người ta có lấy không',
};

const word = (a) => new RegExp(`(?<![\\p{L}\\p{N}])${a}(?![\\p{L}\\p{N}])`, 'giu');
const SAME = [['bà chủ|ông chủ|chủ(?! (nhà|nhật))', ['sếp', 'bà chủ', 'ông chủ', 'cô chủ', 'chủ em', 'bên chủ']], ['chủ nhà', ['chủ trọ', 'chủ nhà em', 'bà chủ nhà', 'chủ phòng']], ['bao nhiêu', ['nhiêu', 'bao nhiu', 'bn', 'mấy']],
  ['được không', ['được hông', 'được hem', 'có được không', 'dc ko', 'được chăng']], ['không$', ['hông', 'ko', 'k', 'hong', 'hem', 'không vậy', 'không ta']], ['em', ['mình', 'tui', 'chị', 'con', 'tôi']], ['macao', ['ma cao', 'macau', 'bên này', 'ở đây']],
  ['thế nào|như thế nào', ['sao', 'ra sao', 'kiểu gì', 'ntn']], ['bị phạt', ['bị phạt tiền', 'có phạt', 'bị phạt gì']], ['mấy ngày', ['bao nhiêu ngày', 'mấy bữa', 'nhiêu ngày']], ['nghỉ việc', ['nghỉ làm', 'thôi việc', 'xin nghỉ việc']], ['xe buýt', ['xe bus', 'bus', 'xe buyt', 'buýt']],
  ['thẻ xanh', ['the xanh', 'thẻ lao động', 'blue card']], ['công ty', ['cty', 'hãng', 'chỗ làm']], ['đuổi', ['cho nghỉ', 'sa thải', 'đuổi']], ['tiền', ['tiền', 'xiền']], ['một', ['1', 'một']], ['casino', ['sòng bài', 'casino', 'sòng bạc']]].map(([a, to]) => [word(a), to]);
const TYPE = [['không', ['ko', 'k', 'hk', 'hok']], ['được', ['dc', 'đc']], ['bao nhiêu', ['bn', 'bnhiu']], ['gì', ['j']], ['vậy', ['z', 'v']], ['ngày', ['ngay']], ['tháng', ['th', 'thág']], ['người', ['ng']], ['muốn', ['mún']], ['biết', ['bít']], ['làm', ['lm', 'lam']], ['chủ', ['chu']], ['nghỉ', ['nghĩ']], ['trả', ['trã']], ['lương', ['luong', 'lươg']], ['thế nào', ['ntn']], ['mình', ['mk']], ['tiền', ['tièn', 'tìn']]].map(([a, to]) => [word(a), to]);
const BEFORE = ['sen ơi ', 'cho em hỏi ', 'cho mình hỏi chút ', 'mọi người cho em hỏi ', 'dạ cho con hỏi ', 'có ai biết ', 'ủa ', 'tư vấn giúp em ', 'em mới qua macao, cho em hỏi ', 'anh chị nào rành cho em hỏi ', 'bé sen, ', 'ê sen ', 'xin hỏi ', 'em muốn hỏi là ', 'help, ', 'ai rành luật cho hỏi '];
const AFTER = [' vậy', ' ạ', ' vậy sen', ' với ạ', ' nhỉ', ' ta', ' hả sen', ' giúp em với', ' em cảm ơn', ' ạ em đang lo quá', ' vậy mọi người', ' chỉ em với', ' ???', ' 😭', ' vậy ạ em cảm ơn nhiều'];
const MIX = { ở: 'owr', được: 'dduwowcj', không: 'khoong', ngày: 'ngafy', tiền: 'tieefn', làm: 'lafm', nghỉ: 'nghir', lương: 'luwowng', chủ: 'chur' };

/** Nhân mỗi câu gốc ra đủ kiểu nói. `seed` giữ cho lần nào cũng ra đúng bộ câu đó. */
export function spread({ asks, apps = {}, fresh = {}, traps = [], seed }) {
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }; const some = (list) => list[rnd(list.length)];
  const swap = (s, table, odds = 1) => table.reduce((x, [re, to]) => (rnd(odds) ? x : x.replace(re, () => some(to))), s);
  const bare = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  const typo = (s) => { const w = s.split(' '); const long = w.map((x, i) => [x, i]).filter(([x]) => x.length > 3 && !/\d/.test(x)); if (!long.length) return s; const [x, i] = some(long); const at = 1 + rnd(x.length - 1); return w.with(i, [x.slice(0, at) + x.slice(at + 1), x.slice(0, at) + x[at] + x.slice(at)][rnd(2)]).join(' '); };
  const stumble = (s) => { const w = s.split(' '); return [...w.slice(0, 2), some(['ờ', 'à', 'ừm', w[1]]), ...w.slice(2)].join(' '); };
  const out = []; const seen = new Set();
  const add = (y, kieu, q, goc) => { if (!seen.has(q)) { seen.add(q); out.push({ y, kieu, q, goc }); } };
  const ways = (y, q, k) => {
    add(y, 'hỏi thẳng', q, q); add(y, 'không dấu', bare(q), q); add(y, 'viết hoa', `${q.toUpperCase()}?`, q);
    for (let i = 0; i < 6 * k; i++) add(y, 'nói cách khác', swap(q, SAME, 2), q);
    for (let i = 0; i < 4 * k; i++) add(y, 'viết tắt', swap(q, TYPE, 2), q);
    for (let i = 0; i < 6 * k; i++) add(y, 'rào đón', `${some(BEFORE)}${swap(q, SAME, 4)}${some(AFTER)}`, q);
    for (let i = 0; i < 2 * k; i++) { add(y, 'gõ sai một chữ', typo(q), q); add(y, 'nói vấp', stumble(q), q); }
    add(y, 'quên bật bộ gõ', q.split(' ').map((w) => MIX[w] ?? w).join(' '), q);
    add(y, 'không dấu, có rào đón', bare(`${some(BEFORE)}${q}${some(AFTER.slice(0, 11))}`), q);
  };
  for (const [y, list] of Object.entries(asks)) for (const q of list.split('|')) ways(y, q, 2);
  for (const [y, list] of Object.entries(apps)) for (const q of list.split('|')) ways(`app:${y}`, q, 1);
  for (const [y, list] of Object.entries(fresh)) for (const q of list.split('|')) ways(`mới:${y}`, q, 1);
  for (const q of traps) ways('-', q, 1);
  return out;
}
export const make3 = async () => spread({ asks: ASKS, apps: APPS, fresh: FRESH, traps: TRAPS, seed: 77 });

export async function grade3(all, pick) {
  const { dataAnswer, hear, forgetPlace, smallTalk } = await import('../js/services/sen-du-lieu.js'); const { aboutApp } = await import('../js/core/sen-app.js'); const { FACTS } = await import('../js/data/hoi-dap.js');
  const res = [];
  for (const [k, x] of all.entries()) {
    if (!pick(k)) continue;
    forgetPlace(); const heard = await hear(x.q);
    const a = smallTalk(x.q, heard) ? { content: 'TÁN GẪU' } : await dataAnswer(heard).catch((e) => ({ content: `LỖI ${e.message}` }));
    // Hỏi vé giữa hai ga thì Sen tính đúng số tiền, thay cho câu chung về giá vé.
    const got = a && (FACTS.find((f) => a.content?.includes(f.a))?.id ?? (/^Dạ từ ga .* vé một lượt người lớn \d+ pataca/.test(a.content ?? '') ? 'gia-tau-dien' : undefined));
    const [group, want] = x.y.includes(':') ? x.y.split(':') : ['ý', x.y]; const how = aboutApp(heard)?.id;
    // Hỏi về ứng dụng: nhận đúng mục là được, đáp các bước ngay hay đưa mục đó cho AI đọc đều đúng.
    const kq = group === 'app' ? (how === want && !got ? 'đúng' : a || how ? 'sai' : 'AI') : x.y === '-' ? (got ? 'sai' : 'đúng') : got && want.split('/').includes(got) ? 'đúng' : a ? 'sai' : 'AI';
    res.push({ k, ...x, kq, heard, group: x.y === '-' ? 'bẫy' : group, a: group === 'app' && how ? `mục ${how}` : got ? `ý ${got}` : a ? (a.content ?? a.topic ?? '').replace(/\n/g, ' / ').slice(0, 110) : 'AI' });
  }
  return res;
}

/** Chạy từ dòng lệnh: chia bốn phần chấm cùng lúc, hoặc xem lại câu trượt. */
export async function cham(FILE, KEEP, make) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === '--phan') {
    boot(); console.warn = () => {};
    const [i, n] = rest[0].split('/').map(Number);
    writeFileSync(`${KEEP}.${i}`, JSON.stringify(await grade3(await make(), (k) => k % n === i)));
    process.exit(0);
  } else if (mode === '--xem') {
    const [y, kq = 'sai', n = 20] = rest;
    const rows = JSON.parse(readFileSync(KEEP)).filter((r) => (y === '*' || r.y === y || r.group === y) && r.kq === kq);
    console.log(`${y} · ${kq}: ${rows.length} câu`);
    // Gom theo câu gốc: một câu gốc trượt mười kiểu nói thì chỉ cần nhìn một dòng.
    const by = Map.groupBy(rows, (r) => `${r.y}|${r.goc}`);
    for (const [key, list] of [...by].sort((a, b) => b[1].length - a[1].length).slice(0, n)) console.log(`${String(list.length).padStart(3)} ${key} ¦ ${list[0].q} [${list[0].heard}] → ${list[0].a}`);
  } else {
    const n = Math.min(4, availableParallelism());
    await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => spawn(process.execPath, [FILE, '--phan', `${i}/${n}`], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(`phần ${i} hỏng`)) : done())))));
    const all = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(`${KEEP}.${i}`))).flat().sort((a, b) => a.k - b.k);
    writeFileSync(KEEP, JSON.stringify(all));
    const line = (name, rows) => console.log(name.padEnd(24), ...['đúng', 'AI', 'sai'].map((kq) => `${kq} ${rows.filter((r) => r.kq === kq).length}`.padEnd(12)));
    for (const [g, name] of [['ý', 'chuyện đời sống'], ['app', 'cách dùng ứng dụng'], ['mới', 'câu viết thêm sau'], ['bẫy', 'câu bẫy']]) line(name, all.filter((r) => r.group === g));
    for (const kieu of new Set(all.map((r) => r.kieu))) line(`  ${kieu}`, all.filter((r) => r.kieu === kieu && r.y !== '-'));
    line(`TỔNG ${all.length}`, all);
  }
}
if (process.argv[1] === FILE) await cham(FILE, KEEP, make3);
