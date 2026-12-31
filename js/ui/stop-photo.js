// Ảnh trạm xe buýt của Cục Giao thông Macao (DSAT), hiện thẳng từ máy chủ của họ: không chép về, không sửa.
// Điều khoản của họ cho dẫn lại phi thương mại, phải ghi rõ là dẫn tới trang của Cục.
// Tệp của họ đặt theo mã trạm viết thường: "m104_1.jpg", mã có gạch chéo thì đổi thành gạch dưới. Trạm chưa có ảnh thì ảnh bị gỡ, khung tự ẩn.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';

const fileOf = (id) => { const code = String(id).toLowerCase(); return code.includes('/') ? code.replaceAll('/', '_') : `${code}_1`; };

export const stopPhoto = (id, name) => html`<figure class="stop-photo"><img src="https://www.dsat.gov.mo/bres/bus_stop_img/${fileOf(id)}.jpg" alt="${t('bus.photoAlt', { name })}" width="640" height="480" decoding="async"><figcaption><a href="https://www.dsat.gov.mo" target="_blank" rel="noopener">${t('bus.photoBy')}</a></figcaption></figure>`;
