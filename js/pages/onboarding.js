import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG } from '../core/config.js';
import { writeStore } from '../core/storage.js';
import { logo, wordmark } from '../ui/components.js';

const BENEFITS = [['search', 'Tìm kiếm dễ dàng'], ['file-text', 'Thông tin đầy đủ'], ['zap', 'Kết nối nhanh chóng'], ['users', 'Cộng đồng văn minh']];

export async function onboardingPage() {
  return {
    title: 'Giới thiệu', nav: null, bare: true,
    body: html`<section class="intro"><img class="intro-skyline" src="assets/brand/skyline-macao.jpg" alt="">
      <div class="intro-top">${logo()}<h1>${wordmark()}</h1><p>${CONFIG.tagline}</p></div>
      <ul>${BENEFITS.map(([i, t]) => html`<li>${icon(i)}<span>${t}</span></li>`)}</ul>
      <a class="btn btn-primary btn-block" href="#/">Bắt đầu${icon('arrow-right')}</a></section>`,
    // Đánh dấu đã xem ngay khi hiện, để lần mở sau vào thẳng trang chủ.
    mount: () => writeStore('introSeen', true),
  };
}
