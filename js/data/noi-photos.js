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
};

export function noiPhoto(id) {
  const x = NOI_PHOTOS[id];
  if (!x) return null;
  if (typeof x === 'string') return x.startsWith('p:') ? photosOf(x.slice(2))[0] : civicPhoto(x);
  const [by, license, page] = x;
  return { src: `assets/photos/noi/${id}.webp`, small: `assets/photos/noi/${id}-nho.webp`, by, license, page: `https://commons.wikimedia.org/wiki/${page}` };
}
