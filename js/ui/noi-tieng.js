// Ô tick "Ở đây nói được tiếng gì?" dùng chung cho biểu mẫu cửa hàng và biểu mẫu mách nơi. Chỉ hiện khi cờ noiTieng bật (supabase/proposals/noi_tieng.sql).
// Ô không có thuộc tính name, để không lọt vào dữ liệu của biểu mẫu sẵn có; đọc bằng readTicks.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { TONGUES, cleanTongues } from '../core/noi-tieng.js';
import { hasSaid } from '../services/noi-tieng.js';

/** Tên mỗi tiếng viết bằng chính tiếng đó, để người chưa đọc được giao diện vẫn nhận ra. */
export const TONGUE_NAMES = { vi: 'Tiếng Việt', id: 'Bahasa Indonesia', tl: 'Filipino (Tagalog)', en: 'English', zh: '普通话' };
export const TONGUE_TAGS = { vi: 'vi', id: 'id', tl: 'fil', en: 'en', zh: 'zh-Hans' };
export const tongueTicks = (checked = [], hint = t('ntb.form.hint')) => hasSaid() && html`<fieldset class="form-group ntb-form" data-tongues><legend>${t('ntb.form.title')}</legend><p class="muted small">${hint}</p>
  <div class="ntb-ticks">${TONGUES.map((id) => html`<label><input type="checkbox" data-tongue="${id}" ${checked.includes(id) ? 'checked' : ''}><span lang="${TONGUE_TAGS[id]}">${TONGUE_NAMES[id]}</span></label>`)}</div></fieldset>`;
export const readTicks = (form) => cleanTongues([...form.querySelectorAll('input[data-tongue]:checked')].map((i) => i.dataset.tongue));
