// Khám phá Macao (#/kham-pha-macao): hai mục lớn, bốn mục nhỏ và nguồn của từng mục.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';
import { bigCards, sectionCards, mountDiscover, newsBox, mountNews, sources } from '../ui/discover.js';
import { OFFICIAL } from '../services/bus.js';
import { civicPhoto } from '../data/civic-photos.js';

/* Tác giả và giấy phép của ảnh trên các thẻ, đúng thứ tự thẻ. */
const CARD_PHOTOS = [
  ...['bv-nhan-ba-tuoc', 'dd-trung-tam-van-hoa'].map(civicPhoto).map((photo) => [photo.by, photo.license, photo.page]),
  ['Kamfutiam Georgez', 'CC0', 'https://commons.wikimedia.org/wiki/File:MC_Macau_Peninsula_1327pm_old_zone_%E8%AD%B0%E4%BA%8B%E5%89%8D%E5%9C%B0_Largo_do_Senado_November_2023_R12S_05.jpg'],
  ['Bahnfrend', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Cathedral_of_Saint_Paul_in_Macau,_2023_(04).jpg'],
  ['Jimmy Yao (Flickr)', 'CC BY-SA 2.0', 'https://commons.wikimedia.org/wiki/File:Venetian_Macau.jpg'],
  ['LN9267', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Border_Gate_30-01-2023(4).jpg'],
];

export async function discoverPage() {
  return {
    title: t('home.explore'), nav: 'home',
    body: html`${topBar({ title: t('home.explore') })}<div class="dp is-wide"><p class="dc-lead">${t('dc.intro')}</p><section class="dc is-page">${bigCards()}<a class="all-link" href="#/ban-do-macao"><span class="all-icon">${icon('map-pin')}</span><span><b>${t('mm.title')}</b><small>${t('mm.toMacao')}</small></span>${icon('chevron-right')}</a><h2 class="bus-h dc-more">${t('dc.more')}</h2>${sectionCards()}</section>
      ${newsBox('law', { limit: 2, title: t('law.news'), none: t('law.noNews') })}
      ${sources([[t('dc.offices.title'), 'https://www.gov.mo/', t('dc.src.offices')], [t('dc.events.title'), 'https://www.macaotourism.gov.mo/zh-hant/events/', t('dc.src.events')], [t('dc.bus.title'), OFFICIAL, t('dc.src.bus')], [t('dc.places.title'), 'https://www.openstreetmap.org/copyright', t('dc.src.places')], [t('dc.photos.title'), '', t('dc.src.photos')], [t('dc.law.title'), 'https://www.gov.mo/', t('dc.src.law')]])}
      <p class="photo-by">${t('dc.photoBy')} ${CARD_PHOTOS.map(([by, license, page], i) => html`${i ? ' · ' : ''}${by}, <a href="${page}" target="_blank" rel="noopener">${license}</a>`)}</p></div>`,
    mount(root) { mountDiscover(root); mountNews(root); },
  };
}
