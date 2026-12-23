// Ảnh địa điểm tổ chức và khu vực. Nguồn sự kiện không cho dùng ảnh của họ, nên ứng dụng chỉ hiện ảnh nơi tổ chức và luôn ghi rõ điều đó.
import { civicPhoto } from './civic-photos.js';
import { getPlace } from './places.js';

/* Khớp theo tên nơi tổ chức mà nguồn ghi. 'p:' là ảnh có sẵn của trang Địa điểm du lịch. Không khớp thì không có ảnh, không lấy ảnh nơi khác thế vào. */
const VENUES = [
  [/澳門倫敦人/, 'dd-londoner'], [/「?澳門銀河/, 'dd-galaxy'], [/百老匯/, 'dd-broadway'], [/新濠影[滙匯]/, 'dd-studio-city'], [/新濠天地/, 'dd-city-of-dreams'], [/^澳門美高梅/, 'dd-mgm'], [/上葡京/, 'dd-grand-lisboa-palace'], [/澳門葡京人/, 'dd-lisboeta'],
  [/^澳門永利|^永利澳門/, 'dd-wynn'], [/永利皇宮/, 'p:wynn-palace'], [/澳門大學/, 'dd-um'], [/西灣湖廣場/, 'dd-hop-sai-van'], [/澳門文化中心|Macao Cultural Centre/, 'dd-trung-tam-van-hoa'], [/塔石廣場/, 'dd-tap-seac'], [/牛房/, 'dd-chuong-bo'], [/威尼斯人/, 'p:venetian'], [/巴黎人/, 'p:thap-eiffel-macao'],
  [/旅遊塔/, 'p:thap-macao'], [/科學館/, 'p:trung-tam-khoa-hoc'], [/^澳門博物館/, 'p:bao-tang-macao'], [/大賽車博物館/, 'p:bao-tang-dua-xe'], [/大三巴牌坊/, 'p:tan-tich-thanh-phaolo'], [/龍環葡韻/, 'p:nha-taipa'], [/荔枝碗/, 'p:xuong-dong-tau-lai-chi-vun'], [/盧廉若/, 'p:vuon-lou-lim-ieoc'], [/鄭家大屋/, 'p:nha-trinh-gia'],
  [/官也街/, 'p:pho-cunha'], [/福隆新街/, 'p:pho-phuc-long'], [/崗頂劇院/, 'p:nha-hat-dom-pedro-v'], [/東方基金會/, 'p:casa-garden'], [/媽閣廟/, 'p:mieu-a-ma'], [/聖方濟各/, 'p:lang-coloane'], [/黑沙海灘/, 'p:bien-hac-sa'], [/觀音像/, 'p:quan-am-lien-hoa'], [/戀愛・電影館/, 'p:hem-tinh-yeu'], [/市政署畫廊/, 'p:toa-nha-leal-senado'], [/漁人碼頭/, 'p:ben-ngu-phu'],
  [/議事亭前地$/, 'p:quang-truong-senado'], [/何賢公園/, 'cv-ha-hien'], [/黑沙水庫/, 'cv-ho-hac-sa'], [/石排灣郊野公園/, 'cv-seac-pai-van'], [/輕軌媽閣站/, 'gt-barra'],
];
/** @returns {{src, small, by, license, page, at: string}|null} at: tên nơi trong ảnh */
export function venuePhoto(places) {
  for (const l of places) {
    const id = VENUES.find(([re]) => re.test(l.zh))?.[1];
    const p = id && (id.startsWith('p:') ? getPlace(id.slice(2))?.photo : civicPhoto(id));
    if (p) return { ...p, place: l };
  }
  return null;
}
/** Khu vực suy từ tọa độ của nguồn: 'other' là khu Đại học Macao (phía Hoành Cầm) và đảo cửa khẩu cầu HZMB; '' khi nguồn không cho tọa độ. */
export function areaAt({ lat, lng } = {}) {
  if (!lat) return '';
  if ((lng < 113.552 && lat > 22.12 && lat < 22.145) || (lng > 113.57 && lat > 22.19)) return 'other';
  if (lat >= 22.175) return 'peninsula';
  if (lat < 22.131 || (lat < 22.138 && lng > 113.578)) return 'coloane';
  return lat < 22.1505 ? 'cotai' : 'taipa';
}
