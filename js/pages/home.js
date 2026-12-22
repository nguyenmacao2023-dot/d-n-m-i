import { t, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, areaName, isDemo } from '../core/config.js';
import { searchListings, listCategories } from '../services/marketplace.js';
import { getArea } from '../ui/actions.js';
import { ratesCard, mountRates } from '../ui/rates.js';
import { logo, wordmark, menuButton, searchBar, featuredCard, listingRow, photo, emptyState, sampleNotice, firstListing } from '../ui/components.js';

// Ảnh bìa gốc có sẵn chữ tiếng Việt trong ảnh. Ngôn ngữ khác dùng ảnh không chữ và chữ thật đã dịch.
const hero = () => (lang === 'vi'
  ? html`<div class="hero">${photo('assets/brand/hero-macao.jpg', t('home.hero'), { eager: true })}</div>`
  : html`<div class="hero hero-text">${photo('assets/brand/skyline-macao.jpg', '', { eager: true })}<p>${t('home.hero')}</p></div>`);

export async function homePage() {
  const area = getArea();
  const [categories, featured, latest] = await Promise.all([
    listCategories(), searchListings({ featured: true, area, pageSize: 6 }), searchListings({ area, pageSize: 5 }),
  ]);
  return {
    title: CONFIG.appName, nav: 'home',
    body: html`
      <header class="topbar home-bar">
        <a class="brand" href="#/">${logo()}<span><b>${wordmark()}</b><small>${CONFIG.tagline}</small></span></a>
        <div class="topbar-actions">
          <button class="icon-btn lang-btn" data-action="lang" aria-label="${LANGS.find((l) => l.id === lang).short}: ${t('lang.current', { name: LANGS.find((l) => l.id === lang).name })}">${LANGS.find((l) => l.id === lang).short}</button>
          <button class="icon-btn ${area ? 'is-active' : ''}" data-action="area" aria-label="${t('area.current', { area: area ? areaName(area) : t('area.all') })}">${icon('map-pin')}</button>${menuButton()}
        </div>
      </header>
      <h1 class="sr-only">Chợ Tốt Macao</h1>
      ${hero()}
      ${searchBar()}
      ${ratesCard()}
      <nav class="chips chips-fit" aria-label="${t('filter.quick')}">
        <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}${t('filter.open')}</a>
        <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}${t('home.dishes')}</a>
        <a class="chip" href="#/kham-pha?tab=mua-ban&map=1">${icon('map-pin')}${t('filter.map')}</a>
      </nav>
      <nav class="category-grid" aria-label="${t('category.label')}">
        ${categories.map((c) => html`<a class="category-tile" href="#/danh-muc/${c.slug}"><span aria-hidden="true">${c.icon}</span><b>${c.name}</b></a>`)}
      </nav>
      ${(isDemo || featured.items.length > 0) && html`<section class="block">
        <div class="block-head"><h2>${t('home.featured')}</h2><a href="#/kham-pha?tab=mua-ban&sort=yeu_thich">${t('list.viewAll')}${icon('chevron-right')}</a></div>
        ${featured.items.length ? html`<div class="feature-strip">${featured.items.map(featuredCard)}</div>`
          : html`<p class="muted">${t('home.noFeatured', { area: areaName(area) })}</p>`}
      </section>`}
      <section class="block">
        <div class="block-head"><h2>${t('home.latest')}</h2><a href="#/kham-pha?tab=mua-ban">${t('list.viewAll')}${icon('chevron-right')}</a></div>
        ${latest.items.length ? html`<div class="row-list">${latest.items.map(listingRow)}</div>`
          : !area ? firstListing() : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` })}
      </section>
      ${sampleNotice()}`,
    mount: mountRates,
  };
}
