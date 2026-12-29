// Chỗ chưa có ảnh (#/gop-anh): những nơi đang ẩn vì thiếu ảnh, để bà con đi ngang thì chụp giúp.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { AREAS, areaName } from '../core/config.js';
import { fold } from '../core/format.js';
import { topBar, emptyState } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { canShoot } from '../ui/shot.js';
import { kindIcon } from '../services/vn-map.js';
import { loadDirectory, kindOf, otherName } from '../services/noi.js';

const PAGE = 30;
const row = (p) => html`<a class="all-link" href="#/dia-diem/${p.id}" data-help-row><span class="all-icon">${icon(kindIcon(p.cats[0]))}</span><span><b>${p.name}</b><small>${[otherName(p), kindOf(p), p.area && areaName(p.area), p.address].filter(Boolean).join(' · ')}</small></span>${icon('chevron-right')}</a>`;

export async function shotHelpPage(_, query = {}) {
  const title = t('shot.helpTitle');
  const page = (content, mount) => ({ title, nav: 'living', body: html`${topBar({ title, back: '#/ban-do' })}${content}`, mount });
  if (!canShoot) return page(emptyState({ iconName: 'image-plus', title: t('sug.off'), text: t('sug.offText') }));
  // Quán Việt rồi quán ăn đứng trước: đây là chỗ bà con hay đi ngang và thiếu ảnh nhiều nhất.
  const rank = (p) => (p.groups.includes('viet') ? 0 : p.groups.includes('an-uong') ? 1 : 2);
  const all = (await loadDirectory()).filter((p) => !p.photo && p.status !== 'dong').sort((a, b) => rank(a) - rank(b));
  return page(html`<p class="sheet-text">${t('shot.helpLead', { n: all.length })}</p>
    <div class="form"><label class="field"><span class="sr-only">${t('shot.search')}</span><input type="search" data-help-search placeholder="${t('shot.search')}" value="${query.q ?? ''}" maxlength="60"></label>
      <label class="field"><span class="sr-only">${t('field.area')}</span><select data-help-area>${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`<option value="${a.id}">${a.name}</option>`)}</select></label></div>
    <div data-help-list></div><button class="btn btn-quiet btn-block" data-help-more hidden>${t('list.more')}</button>`, (root) => {
    const input = root.querySelector('[data-help-search]');
    const area = root.querySelector('[data-help-area]');
    const more = root.querySelector('[data-help-more]');
    let shown = PAGE;
    const paint = () => {
      const q = fold(input.value.trim());
      const list = all.filter((p) => (!area.value || p.area === area.value) && (!q || fold(`${p.en} ${p.zh} ${p.pt} ${p.address} ${kindOf(p)}`).includes(q)));
      root.querySelector('[data-help-list]').innerHTML = String(list.length ? html`${list.slice(0, shown).map(row)}` : html`<p class="muted">${t('shot.helpNone')}</p>`);
      more.hidden = list.length <= shown;
    };
    const again = () => { shown = PAGE; paint(); };
    input.addEventListener('input', again);
    area.addEventListener('change', again);
    more.addEventListener('click', () => { shown += PAGE; paint(); });
    paint();
  });
}
