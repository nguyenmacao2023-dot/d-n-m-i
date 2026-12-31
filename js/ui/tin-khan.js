// Băng báo khẩn dưới ô tìm kiếm của trang Chợ. Chỉ vẽ khi có dữ liệu: không có tin khẩn thì không chiếm chỗ.
// Nguồn đang có: cảnh báo bão của trang Thời tiết (api/weather.mjs). Treo bão số 8 trở lên thì dẫn tới bài "Bão số 8: có phải đi làm không" trong mục Pháp luật.
// Sau cờ baoBao; chế độ Xem thử không tự hiện, kẻo người xem tưởng đang có bão thật.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { getWeather } from '../services/weather.js';
import { icon } from './icons.js';

/** data: { title, text, href } hoặc null. */
export const tinKhan = (data) => (data ? html`<a class="tin-khan" href="${data.href}" data-urgent>${icon('m-storm')}<span><b>${data.title}</b> ${data.text}</span>${icon('chevron-right')}</a>` : '');

/** Tin khẩn lấy từ cảnh báo bão đang có hiệu lực. Số đo đã cũ thì thôi: băng đỏ mà sai giờ còn tệ hơn không có. */
export function stormNow({ alerts } = getWeather()) {
  if (isDemo || !hasFeature('baoBao') || !alerts || alerts.old) return null;
  const n = Math.max(0, ...alerts.warnings.filter((w) => w.kind === 'typhoon').map((w) => Number(/^\d+/.exec(w.code ?? '')?.[0] ?? 0)));
  return n >= 8 ? { title: t('khan.storm', { n }), text: t('khan.stormText'), href: '#/phap-luat/bao-so-8-di-lam' } : null;
}
