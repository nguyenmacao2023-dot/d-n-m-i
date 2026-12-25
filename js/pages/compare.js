// So sánh 2–3 tin cùng danh mục (#/so-sanh?tin=a,b,c). Chưa chọn đủ thì hiện tin đã lưu và vừa xem để đánh dấu; ?chon=a mở từ một tin thì chỉ hiện danh mục của tin đó.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { areaName } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { buildHash, navigate } from '../core/router.js';
import { seenIds } from '../core/mine.js';
import { getCategory, isAsked, unitOf, isWanted } from '../data/categories.js';
import { listListings, listFavorites } from '../services/marketplace.js';
import { best } from '../services/ranking.js';
import { getUser } from '../services/session.js';
import { icon } from '../ui/icons.js';
import { noteBox } from '../ui/mine.js';
import { topBar, emptyState, photo, priceText, statusLine, storeName } from '../ui/components.js';
import { rowValue } from './listing.js';

export const MAX_COMPARE = 3;
const idsOf = (text) => [...new Set(String(text ?? '').split(',').filter(Boolean))];

/** Các dòng để so: [nhãn, từng ô, có khác nhau không]. Thuộc tính không tin nào ghi thì bỏ; chỉ vài tin ghi thì ô kia nói rõ là không ghi. */
function rowsOf(items, category) {
  const row = (label, cells, keys) => ({ label, cells, differs: new Set(keys.map((k) => JSON.stringify(k ?? null))).size > 1 });
  const place = (l) => [l.place?.name, areaName(l.area)].filter(Boolean).join(' · ');
  const has = (f, l) => isAsked(f, l.attributes) && ![undefined, '', null].includes(l.attributes[f.key]) && !(Array.isArray(l.attributes[f.key]) && !l.attributes[f.key].length);
  const none = html`<span class="muted">${t('compare.none')}</span>`;
  return [
    ...category.fields.filter((f) => !f.isUnit && !f.isNote && items.some((l) => has(f, l))).map((f) => row(f.label, items.map((l) => (!has(f, l) ? none : f.list ? l.attributes[f.key].map(term).join(', ') : rowValue(f, l.attributes))), items.map((l) => (has(f, l) ? l.attributes[f.key] : null)))),
    row(t('field.area'), items.map(place), items.map(place)),
    row(t('listing.poster'), items.map((l) => (l.store ? html`<a href="#/cua-hang/${l.store.id}">${storeName(l.store)}</a>` : l.sellerName)), items.map((l) => l.store?.id ?? l.ownerId)),
    row(t('listing.posted'), items.map((l) => timeAgo(l.publishedAt)), items.map((l) => l.id)),
  ];
}
const table = (items, rows, label) => rows.length > 0 && html`<h2 class="sub-title">${label}</h2><div class="cmp card" role="table" aria-label="${label}" style="--n:${items.length}">${rows.map((r) => html`<div role="row"><b role="rowheader">${r.label}</b>${r.cells.map((c) => html`<div role="cell">${c}</div>`)}</div>`)}</div>`;

async function picker(chosen) {
  const [saved, seen] = await Promise.all([getUser() ? listFavorites().then((r) => r.items) : [], listListings([...(chosen ? [chosen] : []), ...seenIds()])]);
  const all = [...new Map([...saved, ...seen].map((l) => [l.id, l])).values()].filter((l) => l.ownerId !== getUser()?.id || l.id === chosen);
  const only = chosen && all.find((l) => l.id === chosen)?.category;
  const groups = [...all.reduce((m, l) => m.set(l.category, [...(m.get(l.category) ?? []), l]), new Map())]
    .filter(([slug, items]) => items.length > 1 && (!only || slug === only));
  return {
    body: groups.length ? html`<p class="muted">${t('compare.how', { n: MAX_COMPARE })}</p>${groups.map(([slug, items]) => html`<form class="card cmp-pick" data-compare><h2>${getCategory(slug).name}</h2>
        ${[...items].sort((a, b) => (b.id === chosen) - (a.id === chosen)).map((l) => html`<label><input type="checkbox" name="tin" value="${l.id}" ${l.id === chosen ? html`checked` : ''}><span class="cmp-thumb">${photo(l.images[0], '', { emoji: getCategory(slug).icon })}</span><span><b>${l.title}</b>${priceText(l)}</span></label>`)}
        <button class="btn btn-primary btn-block" disabled>${t('compare.go')}</button></form>`)}`
      : emptyState({ iconName: 'arrow-left-right', title: t('compare.empty'), text: t(only ? 'compare.emptyKind' : 'compare.emptyText', { name: only ? getCategory(only).name : '' }), action: html`<a class="btn btn-primary" href="${only ? `#/danh-muc/${only}` : '#/kham-pha?tab=mua-ban'}">${t('account.exploreListings')}</a>` }),
    mount(root) {
      root.querySelectorAll('[data-compare]').forEach((form) => {
        const boxes = [...form.querySelectorAll('input')];
        const check = () => {
          const n = boxes.filter((b) => b.checked).length;
          boxes.forEach((b) => { b.disabled = !b.checked && n >= MAX_COMPARE; });
          form.querySelector('.btn').disabled = n < 2;
          form.querySelector('.btn').textContent = n < 2 ? t('compare.go') : t('compare.goN', { n });
        };
        form.addEventListener('change', check);
        form.addEventListener('submit', (e) => { e.preventDefault(); navigate(`#/so-sanh?tin=${boxes.filter((b) => b.checked).map((b) => b.value).join(',')}`); });
        check(); // Quay lại từ bảng so: trình duyệt có thể giữ dấu đã chọn
      });
    },
  };
}

export async function comparePage(_, { tin, chon } = {}) {
  const bar = topBar({ title: t('compare.title'), back: '#/tai-khoan/da-luu' });
  const page = (body, more = {}) => ({ title: t('compare.title'), nav: 'explore', body: html`${bar}${body}`, ...more });
  const ids = idsOf(tin).slice(0, MAX_COMPARE);
  if (ids.length < 2) { const { body, mount } = await picker(ids[0] ?? chon); return page(body, { mount }); }
  const found = await listListings(ids);
  const items = found.filter((l) => l.category === found[0].category);
  if (items.length < 2) return page(emptyState({ iconName: 'arrow-left-right', title: t('compare.gone'), text: t('compare.goneText'), action: html`<a class="btn btn-primary" href="${buildHash('/so-sanh', { chon: items[0]?.id })}">${t('compare.again')}</a>` }));
  const category = getCategory(items[0].category);
  const rows = rowsOf(items, category);
  const top = best(items.map((l) => ({ price: l.price, currency: l.currency, unit: unitOf(l), skip: isWanted(l) || !l.available })), category.slug === 'viec-lam');
  return page(html`${items.length < ids.length && html`<p class="notice">${icon('info')}<span>${t('compare.some')}</span></p>`}
    <div class="cmp-head" style="--n:${items.length}">${items.map((l, i) => html`<article class="card"><div class="cmp-photo">${photo(l.images[0], '', { emoji: category.icon })}</div><h2><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h2>${priceText(l)}${i === top && html`<em class="cmp-best">${t(category.slug === 'viec-lam' ? 'compare.highest' : 'compare.lowest')}</em>`}${statusLine(l)}</article>`)}</div>
    ${table(items, rows.filter((r) => r.differs), t('compare.differs'))}${table(items, rows.filter((r) => !r.differs), t('compare.same'))}
    <h2 class="sub-title">${t('note.title')}</h2>${items.map((l) => html`<div class="cmp-note"><b>${l.title}</b>${noteBox(l.id)}</div>`)}
    <a class="btn btn-quiet btn-block" href="${buildHash('/so-sanh', { chon: items[0].id })}">${t('compare.again')}</a>`);
}
