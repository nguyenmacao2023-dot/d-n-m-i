// Pháp luật & chính sách (#/phap-luat, #/phap-luat/:id), tách riêng Macao và Việt Nam.
// Macao: tin mới đọc từ gov.mo và bài tóm tắt. Việt Nam: chỉ có bài tóm tắt viết từ trang chính thức, chưa có nguồn đọc tự động.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate } from '../core/format.js';
import { topBar, notFound } from '../ui/components.js';
import { buildHash, parseHash } from '../core/router.js';
import { todayInMacao, isoOf } from '../core/lunar.js';
import { listArticles, getArticle, articleOfNews } from '../data/law.js';
import { agencyName, newsBox, mountNews, sources } from '../ui/discover.js';

const PATH = '/phap-luat';
const COUNTRIES = { mo: '', vn: 'vn', all: 'tat-ca' }; // giá trị trên đường dẫn; Macao là mặc định
const TOPICS = { mo: ['work', 'entry', 'papers', 'tax', 'traffic', 'scam'], vn: ['papers', 'entry', 'work', 'tax', 'scam'] };
TOPICS.all = TOPICS.mo;
const FEED = ['work', 'entry', 'papers', 'scam']; // chủ đề mà /api/news?topic=law có gắn nhãn
const VN_SITES = [['policy', 'https://xaydungchinhsach.chinhphu.vn/'], ['text', 'https://vanban.chinhphu.vn/'], ['bca', 'https://bocongan.gov.vn/'], ['dvc', 'https://dichvucong.gov.vn/']];
const today = () => isoOf(todayInMacao());
const place = (country) => html`<span class="nw-tag law-in is-${country}">${t(`law.in.${country}`)}</span>`;
const status = (a) => html`<span class="law-status is-${a.status}">${t(`law.status.${a.status}`)}</span>`;
const nextDate = (a) => a.from.find(([day]) => day > today()) ?? a.from.at(-1);
const dates = (a) => { const at = nextDate(a); return [agencyName(a.agency), a.issued && t('law.issuedShort', { date: formatDate(a.issued) }), !a.issued && a.updated && t('law.updatedShort', { date: formatDate(a.updated) }), at && t('law.fromShort', { date: formatDate(at[0]) })].filter(Boolean).join(' · '); };
const line = (label, text) => html`<span class="law-line"><em>${label}</em> ${text}</span>`;
const card = (a) => html`<a class="card law-card" data-country="${a.country}" href="#${PATH}/${a.id}"><span class="law-top">${place(a.country)}<span class="nw-tag is-${a.topic}">${t(`news.tag.${a.topic}`)}</span>${status(a)}${a.fresh && html`<span class="nw-tag law-new">${t('law.new')}</span>`}</span><b>${a.title}</b>
  <small>${dates(a)}</small>${line(t('law.whoShort'), a.who)}${line(t('law.changeShort'), a.change)}${line(t('law.todoShort'), a.todo[0])}</a>`;
const lawSources = (country) => sources([
  ...(country === 'vn' ? [] : [['CPSP', 'https://www.gov.mo/zh-hant/entity-page/entity-424/', agencyName('CPSP')], ['DSAL', 'https://www.dsal.gov.mo/', agencyName('DSAL')], ['DSF', 'https://www.dsf.gov.mo/', agencyName('DSF')], ['gov.mo', 'https://www.gov.mo/', t('law.src.gov')]]),
  ...(country === 'mo' ? [] : [['chinhphu.vn', 'https://xaydungchinhsach.chinhphu.vn/', t('law.src.vn')], ['bocongan.gov.vn', 'https://bocongan.gov.vn/', t('law.src.vn')]]),
]);
const disclaimer = () => html`<p class="notice">${icon('info')}<span>${t('law.disclaimer')}</span></p>`;
/** Nói thẳng là phần Việt Nam không tự cập nhật, kèm trang gốc để người đọc tự xem tin sau ngày kiểm tra. */
const vnFeed = (list) => list.length > 0 && html`<section class="card law-feed"><p>${place('vn')} ${t('law.vnFeed', { date: formatDate(list.map((a) => a.checked).sort()[0]) })}</p><p class="law-sites">${VN_SITES.map(([k, url]) => html`<a href="${url}" target="_blank" rel="noopener">${t(`law.site.${k}`)}${icon('external-link')}</a>`)}</p></section>`;
const feed = (topic) => (topic === 'traffic' ? newsBox('bus', { limit: 4, title: t('law.trafficNews'), none: t('law.noNews') })
  : topic && !FEED.includes(topic) ? html`<p class="bus-hint">${t('law.noFeedTopic')}</p>`
  : newsBox('law', { limit: 4, title: t('law.news'), none: t('law.noNews') }));

export async function lawPage() {
  const { nuoc, loai, xep } = parseHash().query;
  const country = Object.keys(COUNTRIES).find((k) => COUNTRIES[k] && COUNTRIES[k] === nuoc) ?? 'mo';
  const topic = TOPICS[country].includes(loai) ? loai : '';
  const newest = xep === 'moi';
  const mine = listArticles(today(), { country: country === 'all' ? '' : country, newest });
  const list = mine.filter((a) => !topic || a.topic === topic);
  const link = (next) => buildHash(PATH, { nuoc: COUNTRIES[country], loai: topic, xep: newest ? 'moi' : '', ...next });
  const on = (yes) => (yes ? raw('aria-current="true"') : '');
  const tab = (k) => html`<a class="law-tab is-${k}" data-replace href="${link({ nuoc: COUNTRIES[k], loai: TOPICS[k].includes(topic) ? topic : '' })}" ${on(k === country)}>${k === 'all' ? t('filter.all') : t(`law.tab.${k}`)}</a>`;
  return {
    title: t('dc.law.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.law.title'), back: '#/kham-pha-macao' })}<div class="dp">
      <nav class="law-tabs" aria-label="${t('law.tabs')}">${['mo', 'vn', 'all'].map(tab)}</nav>
      ${disclaimer()}
      <nav class="chips" aria-label="${t('law.topics')}">${['', ...TOPICS[country]].map((k) => html`<a class="chip" data-replace href="${link({ loai: k })}" ${on(k === topic)}>${k ? t(`news.tag.${k}`) : t('filter.all')}</a>`)}</nav>
      ${country !== 'vn' && feed(topic)}${country !== 'mo' && vnFeed(mine.filter((a) => a.country === 'vn'))}
      <section class="law-list"><div class="block-head"><h2>${t('law.guides')}</h2></div><p class="bus-hint">${t('law.guidesHint')}</p>
        <nav class="chips chips-fit" aria-label="${t('law.order')}"><a class="chip" data-replace href="${link({ xep: '' })}" ${on(!newest)}>${t('law.orderKey')}</a><a class="chip" data-replace href="${link({ xep: 'moi' })}" ${on(newest)}>${t('law.orderNew')}</a></nav>
        ${list.length ? list.map(card) : html`<p class="muted nw-none">${t('law.noArticle')}</p>`}</section>
      ${lawSources(country)}</div>`,
    mount(root) { mountNews(root, { place: place('mo'), pick: (n) => !topic || topic === 'traffic' || n.tag === topic, extra: (n) => { const a = articleOfNews(n.id, today()); return a && html`<a class="nw-sum" href="#${PATH}/${a.id}">${icon('file-text')}${t('law.readSummary')}</a>`; } }); },
  };
}

const sourceLang = (url) => (/\/\/([\w-]+\.)*(chinhphu|gov)\.vn\/|baochinhphu\.vn/.test(url) ? 'law.inVietnamese' : /\/zh[-_]/.test(url) ? 'law.inChinese' : 'law.inEnglish');
const shortUrl = (url) => { const text = url.replace('https://', ''); return text.length > 70 ? `${text.slice(0, 67)}…` : text; };
export async function lawArticlePage({ id }) {
  const a = getArticle(id, today());
  if (!a) return { title: t('dc.law.title'), nav: 'home', body: html`${topBar({ title: t('dc.law.title'), back: `#${PATH}` })}${notFound(t('law.none'), t('law.noneText'))}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const part = (title, content) => html`<section><h3>${title}</h3>${content}</section>`;
  return {
    title: a.title, nav: 'home',
    body: html`${topBar({ title: t(`news.tag.${a.topic}`), back: buildHash(PATH, { nuoc: COUNTRIES[a.country] }), actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<article class="dp law-page">
      <p class="law-top">${place(a.country)}${status(a)}</p><h2 class="law-title">${a.title}</h2>
      <div class="card law-body">${part(t('law.change'), html`<p>${a.change}</p>`)}${part(t('law.who'), html`<p>${a.who}</p>`)}${part(t('law.todo'), html`<ul>${a.todo.map((x) => html`<li>${x}</li>`)}</ul>`)}</div>
      <dl class="facts card law-facts">${fact(t('law.place'), t(`law.in.${a.country}`))}${fact(t('law.agency'), agencyName(a.agency))}${fact(t('law.number'), a.law)}${fact(t('law.issued'), a.issued ? formatDate(a.issued) : t('law.noIssued'))}${fact(t('law.updated'), a.updated && formatDate(a.updated))}
        ${a.from.map(([day, note]) => fact(t('law.from', { date: formatDate(day) }), note))}${fact(t('law.checked'), formatDate(a.checked))}</dl>
      <div class="law-src"><h3>${t('law.original')}</h3>${a.sources.map((url) => html`<a href="${url}" target="_blank" rel="noopener">${shortUrl(url)} <small>(${t(sourceLang(url))})</small>${icon('external-link')}</a>`)}</div>
      <p class="notice">${icon('info')}<span>${t('law.translated')} ${t('law.disclaimer')}</span></p></article>`,
  };
}
