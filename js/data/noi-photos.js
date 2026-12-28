// Ảnh của nơi trong danh mục (js/data/dia-diem.js). Chỉ nhận ảnh chụp đúng nơi đó, giấy phép dùng tự do; không lấy ảnh toà nhà khác thế vào.
// 'mã nơi': mã ảnh đã có sẵn ('p:' là ảnh của điểm tham quan, còn lại là civic-photos.js),
// hoặc [tác giả, giấy phép, tên trang trên Wikimedia Commons] với tệp assets/photos/noi/<mã nơi>.webp và <mã nơi>-nho.webp. Ghi thêm ở assets/photos/CREDITS.md.
import { civicPhoto } from './civic-photos.js';
import { photosOf } from './place-photos.js';

export const NOI_PHOTOS = {
  'mgm-macau': 'dd-mgm', 'wynn-macau': 'dd-wynn', 'broadway-hotel-broadway-macau': 'dd-broadway', 'city-of-dreams-macau': 'dd-city-of-dreams',
  'galaxy-macau': 'dd-galaxy', 'grand-lisboa-palace-resort-macau': 'dd-grand-lisboa-palace', 'lisboeta-macau': 'dd-lisboeta', 'studio-city-macau': 'dd-studio-city',
  'the-londoner-macao': 'dd-londoner', 'the-parisian-macao': 'p:thap-eiffel-macao', 'wynn-palace-cotai': 'p:wynn-palace',
  'macao-cultural-centre': 'dd-trung-tam-van-hoa', 'macau-tower-convention-entertainment-centre': 'p:thap-macao', 'tap-seac-square': 'dd-tap-seac',
  'hac-sa-reservoir-natural-park': 'cv-ho-hac-sa',
  'lotus-square-golden-lotus': ['LN9267', 'CC BY-SA 4.0', 'File:Golden_Lotus_Square_05-09-2023.jpg'],
  'moorish-barracks': ['LN9267', 'CC BY-SA 4.0', 'File:Headquarters_Building_of_the_Marine_and_Water_Bureau_25-10-2024.jpg'],
  'our-lady-of-fatima-church': ['FatimaChurchMac', 'CC BY-SA 4.0', 'File:FatimaChurchMacau2.jpg'],
  'our-lady-of-sorrows-church-ka-ho': ['rheins', 'CC BY 3.0', 'File:%E4%B8%83%E8%8B%A6%E5%9C%A3%E6%AF%8D%E5%B0%8F%E5%A0%82_-_Chapel_of_Our_Lady_of_Pain_-_2016.06_-_panoramio.jpg'],
  'pak-tai-temple-taipa': ['Underwaterbuffalo', 'CC BY-SA 4.0', 'File:Pak_Tei_Temple,_Macau_01.jpg'],
  'portas-do-entendimento': ['LN9267', 'CC BY-SA 4.0', 'File:Portas_do_Entendimento(Gate_of_Understanding)_29-11-2023(2).jpg'],
  'sam-kai-vui-kun-kuan-tai-temple': ['LN9267', 'CC BY-SA 4.0', 'File:Sam_Kai_Vui_Kun_(Kuan_Tai_Temple)_05-07-2024(2).jpg'],
  'st-anthonys-church': ['LN9267', 'CC BY-SA 4.0', 'File:Igreja_de_Santo_Ant%C3%B3nio_27-10-2024(2).jpg'],
  'st-augustines-square': ['Diego Delso', 'CC BY-SA 3.0', 'File:Calles_de_Macao,_2013-08-08,_DD_05.jpg'],
  'st-michael-archangel-cemetery': ['LN9267', 'CC BY-SA 4.0', 'File:Cemit%C3%A9rio_de_S%C3%A3o_Miguel_Arcanjo_07-02-2024.jpg'],
  'taipa-central-park': ['LN9267', 'CC BY-SA 4.0', 'File:Taipa_Central_Park_30-11-2025(1).jpg'],
  'triangular-da-areia-preta-garden': ['LN9267', 'CC BY-SA 4.0', 'File:Jardim_Triangular_17-04-2024(2).jpg'],
  'xian-xinghai-memorial-museum': ['Yumeto', 'CC BY-SA 4.0', 'File:20260728_Museu_Memorial_de_Xian_Xinghai.jpg'],
  'communications-museum': ['LN9267', 'CC BY-SA 4.0', 'File:Macau_Communications_Museum_30-09-2025(1).jpg'],
  'barra-square': ['LN9267', 'CC BY-SA 4.0', 'File:Largo_do_Pagode_da_Barra_shops_23-02-2026(1).jpg'],
  'guia-hill-municipal-park': ['LN9267', 'CC BY-SA 4.0', 'File:Guia_Hill_Municipal_Park_and_Flora_Garden_28-01-2023(2).jpg'],
  'hong-kung-temple': ['Yumeto', 'CC BY-SA 4.0', 'File:20260713_Templo_de_Hong_Chan_Kuan.jpg'],
  'lin-kai-temple': ['Yumeto', 'CC BY-SA 4.0', 'File:20260314_Templo_de_Lin_Kai.jpg'],
  'rua-de-s-paulo': ['LN9267', 'CC BY-SA 4.0', 'File:Rua_de_S%C3%A3o_Paulo_15-02-2025.jpg'],
  'rua-dos-ervanarios': ['LN9267', 'CC BY-SA 4.0', 'File:Rua_dos_Ervan%C3%A1rios_26-10-2023(2).jpg'],
  'taipa-grande-natural-park': ['LN9267', 'CC BY-SA 4.0', 'File:Taipa_Grande_Natrual_Park_barbecue_site_28-01-2023(2).jpg'],
  'tap-seac-gallery': ['Yumeto', 'CC BY-SA 4.0', 'File:20260614_Galeria_Tap_Seac.jpg'],
  'holiday-inn-macau': ['Wei-Te Wong from Taipei City, Taiwan, Republic of China', 'CC BY-SA 2.0', 'File:Wongwt_%E9%87%91%E6%B2%99%E5%9F%8E%E4%B8%AD%E5%BF%83%E9%85%92%E5%BA%97_(17098958248).jpg'],
};

export function noiPhoto(id) {
  const x = NOI_PHOTOS[id];
  if (!x) return null;
  if (typeof x === 'string') return x.startsWith('p:') ? photosOf(x.slice(2))[0] : civicPhoto(x);
  const [by, license, page] = x;
  return { src: `assets/photos/noi/${id}.webp`, small: `assets/photos/noi/${id}-nho.webp`, by, license, page: `https://commons.wikimedia.org/wiki/${page}` };
}
