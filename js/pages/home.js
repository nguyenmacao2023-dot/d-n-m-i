import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, areaName } from '../core/config.js';
import { searchListings, listCategories } from '../services/marketplace.js';
import { getArea } from '../ui/actions.js';
import { logo, wordmark, menuButton, searchBar, featuredCard, listingRow, photo, emptyState, sampleNotice } from '../ui/components.js';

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
          <button class="icon-btn ${area ? 'is-active' : ''}" data-action="area" aria-label="Khu vực: ${area ? areaName(area) : 'Toàn Macao'}">${icon('map-pin')}</button>${menuButton()}
        </div>
      </header>
      <h1 class="sr-only">Chợ Tốt Macao</h1>
      <div class="hero">${photo('assets/brand/hero-macao.jpg', 'Cùng nhau xây dựng cộng đồng Việt tại Macao', { eager: true })}</div>
      ${searchBar()}
      <nav class="chips chips-fit" aria-label="Lọc nhanh">
        <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}Đang mở cửa</a>
        <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}Còn món</a>
        <a class="chip" href="#/kham-pha?tab=mua-ban&map=1">${icon('map-pin')}Có bản đồ</a>
      </nav>
      <nav class="category-grid" aria-label="Danh mục">
        ${categories.map((c) => html`<a class="category-tile" href="#/danh-muc/${c.slug}"><span aria-hidden="true">${c.icon}</span><b>${c.name}</b></a>`)}
      </nav>
      <section class="block">
        <div class="block-head"><h2>Tin nổi bật</h2><a href="#/kham-pha?tab=mua-ban&sort=yeu_thich">Xem tất cả${icon('chevron-right')}</a></div>
        ${featured.items.length ? html`<div class="feature-strip">${featured.items.map(featuredCard)}</div>`
          : html`<p class="muted">Chưa có tin nổi bật ở ${areaName(area)}.</p>`}
      </section>
      <section class="block">
        <div class="block-head"><h2>Tin mới đăng</h2><a href="#/kham-pha?tab=mua-ban">Xem tất cả${icon('chevron-right')}</a></div>
        ${latest.items.length ? html`<div class="row-list">${latest.items.map(listingRow)}</div>`
          : emptyState({ title: 'Chưa có tin ở khu vực này', text: 'Hãy chọn khu vực khác hoặc đăng tin đầu tiên.', action: html`<button class="btn btn-primary" data-action="area">Đổi khu vực</button>` })}
      </section>
      ${sampleNotice()}`,
  };
}
