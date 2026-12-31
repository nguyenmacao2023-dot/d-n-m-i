// Pháp luật & chính sách (#/phap-luat, #/phap-luat/:id), tách riêng Macao và Việt Nam.
// Mỗi nơi có hai phần: tin tự đọc (Macao: gov.mo; Việt Nam: cổng Chính phủ, Bộ Công an) và bài tóm tắt viết tay từ trang chính thức.
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { formatDate } from '../core/format.js';
import { topBar, notFound } from '../ui/components.js';
import { buildHash, parseHash } from '../core/router.js';
import { todayInMacao, isoOf } from '../core/lunar.js';
import { listArticles, getArticle, articleOfNews, articleOfCode } from '../data/law.js';
import { agencyName, newsBox, mountNews, sources, translated } from '../ui/discover.js';

const PATH = '/phap-luat';
const COUNTRIES = { mo: '', vn: 'vn', all: 'tat-ca' }; // giá trị trên đường dẫn; Macao là mặc định
const TOPICS = { mo: ['work', 'life', 'entry', 'papers', 'tax', 'traffic', 'scam'], vn: ['papers', 'entry', 'work', 'policy', 'tax', 'scam'] };
TOPICS.all = ['work', 'entry', 'papers', 'policy', 'tax', 'traffic', 'scam'];
const NEW_DAYS = 7;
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
/* ---- Tin Việt Nam tự đọc ---- */
const isNew = (n) => Date.now() - Date.parse(n.at) <= NEW_DAYS * 86400000;
/** Trạng thái của văn bản chỉ dựa vào ngày hiệu lực ghi trên trang văn bản; tin và đề xuất được gọi đúng tên, không gọi là quy định. */
const kindOf = (n) => (n.kind === 'draft' ? ['notice', t('law.kind.draft')] : n.kind === 'news' ? ['notice', t('law.kind.news')] : !n.from ? ['notice', t('law.kind.noDate')] : n.from > today() ? ['soon', t('law.status.soon')] : ['active', t('law.kind.active')]);
const docType = { 'NĐ-CP': 'decree', 'QĐ-TTg': 'decision' };
const docName = (code) => { const tail = code.split('/')[2] ?? ''; const type = docType[tail] ?? (tail.startsWith('TT-') ? 'circular' : tail.startsWith('QH') ? 'act' : ''); return type ? t(`law.doc.${type}`, { code }) : code; };
function vnItem(n) {
  const [tone, label] = kindOf(n);
  const article = n.code && articleOfCode(n.code, today());
  const facts = [agencyName(n.agency), t(n.kind === 'law' ? 'law.madeOn' : 'law.issuedShort', { date: formatDate(n.at) }), n.from && t('law.fromShort', { date: formatDate(n.from) })].filter(Boolean).join(' · ');
  return html`<article class="nw nw-vn" data-id="${n.id}"><p class="nw-top">${place('vn')}<span class="nw-tag is-${n.tag}">${t(`news.tag.${n.tag}`)}</span><span class="law-status is-${tone}">${label}</span>${isNew(n) && html`<span class="nw-tag law-new">${t('law.new')}</span>`}</p>
    <h3 lang="vi">${n.kind === 'law' ? html`<b>${docName(n.code)}.</b> ` : ''}${n.title}</h3><p class="nw-facts">${facts}</p>${n.note && html`<p class="nw-note" lang="vi">${t('law.quote')} ${n.note}</p>`}
    <p class="nw-links">${article && html`<a href="#${PATH}/${article.id}">${icon('file-text')}${t('law.readSummary')}</a>`}<a href="${n.url}" target="_blank" rel="noopener">${t('law.openOfficial')}${icon('external-link')}</a>${lang !== 'vi' && html`<a href="${translated(n.url, 'vi')}" target="_blank" rel="noopener noreferrer">${t('news.translate')}${icon('languages')}</a>`}</p></article>`;
}
/** Không có tin nào trong 7 ngày thì nói rõ, kèm ngày của tin gần nhất. */
const vnLead = (list) => { const n = list.filter(isNew).length; return n ? t('law.vnNew', { n, days: NEW_DAYS }) : t('law.vnNoNew', { days: NEW_DAYS, date: formatDate(list.map((x) => x.at).sort((a, b) => Date.parse(b) - Date.parse(a))[0]) }); };
const vnFeed = (topic) => topic !== 'traffic' && html`${newsBox('vn', { limit: 4, title: t('law.vnNews'), none: t('law.noNews') })}<section class="card law-feed"><p>${t('law.vnSites')}</p><p class="law-sites">${VN_SITES.map(([k, url]) => html`<a href="${url}" target="_blank" rel="noopener">${t(`law.site.${k}`)}${icon('external-link')}</a>`)}</p></section>`;
const feed = (topic) => (topic === 'traffic' ? newsBox('bus', { limit: 4, title: t('law.trafficNews'), none: t('law.noNews') })
  : topic && !FEED.includes(topic) ? html`<p class="bus-hint">${t('law.noFeedTopic')}</p>`
  : newsBox('law', { limit: 4, title: t('law.news'), none: t('law.noNews') }));

export async function lawPage() {
  const { nuoc, loai, xep } = parseHash().query;
  const country = Object.keys(COUNTRIES).find((k) => COUNTRIES[k] && COUNTRIES[k] === nuoc) ?? 'mo';
  const topic = TOPICS[country].includes(loai) ? loai : '';
  const newest = xep === 'moi';
  const cards = () => { // gọi lại khi sang ngày mới: "sắp có hiệu lực" thành "đang áp dụng"
    const list = listArticles(today(), { country: country === 'all' ? '' : country, newest }).filter((a) => !topic || a.topic === topic);
    return html`${list.length ? list.map(card) : html`<p class="muted nw-none">${t('law.noArticle')}</p>`}`;
  };
  const link = (next) => buildHash(PATH, { nuoc: COUNTRIES[country], loai: topic, xep: newest ? 'moi' : '', ...next });
  const on = (yes) => (yes ? raw('aria-current="true"') : '');
  const tab = (k) => html`<a class="law-tab is-${k}" data-replace href="${link({ nuoc: COUNTRIES[k], loai: TOPICS[k].includes(topic) ? topic : '' })}" ${on(k === country)}>${k === 'all' ? t('filter.all') : t(`law.tab.${k}`)}</a>`;
  return {
    title: t('dc.law.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.law.title'), back: '#/kham-pha-macao' })}<div class="dp">
      <nav class="law-tabs" aria-label="${t('law.tabs')}">${['mo', 'vn', 'all'].map(tab)}</nav>
      ${disclaimer()}
      <nav class="chips" aria-label="${t('law.topics')}">${['', ...TOPICS[country]].map((k) => html`<a class="chip" data-replace href="${link({ loai: k })}" ${on(k === topic)}>${k ? t(`news.tag.${k}`) : t('filter.all')}</a>`)}</nav>
      ${country !== 'vn' && feed(topic)}${country !== 'mo' && vnFeed(topic)}
      <section class="law-list"><div class="block-head"><h2>${t('law.guides')}</h2></div><p class="bus-hint">${t('law.guidesHint')}</p>
        <nav class="chips chips-fit" aria-label="${t('law.order')}"><a class="chip" data-replace href="${link({ xep: '' })}" ${on(!newest)}>${t('law.orderKey')}</a><a class="chip" data-replace href="${link({ xep: 'moi' })}" ${on(newest)}>${t('law.orderNew')}</a></nav>
        <div class="law-cards" data-laws>${cards()}</div></section>
      ${lawSources(country)}</div>`,
    mount(root, signal) {
      const laws = root.querySelector('[data-laws]');
      onNewDay(laws, signal, () => { laws.innerHTML = String(cards()); });
      mountNews(root, { topic: 'vn', item: vnItem, lead: vnLead, split: true, pick: (n) => !topic || n.tag === topic });
      ['law', 'bus'].forEach((name) => mountNews(root, { topic: name, place: place('mo'), pick: (n) => !topic || topic === 'traffic' || n.tag === topic, extra: (n) => { const a = articleOfNews(n.id, today()); return a && html`<a class="nw-sum" href="#${PATH}/${a.id}">${icon('file-text')}${t('law.readSummary')}</a>`; } }));
    },
  };
}

const sourceLang = (url) => (/\/\/([\w-]+\.)*(chinhphu|gov)\.vn\/|baochinhphu\.vn/.test(url) ? 'law.inVietnamese' : /\/zh[-_]|_cn\.asp/.test(url) ? 'law.inChinese' : 'law.inEnglish');
const shortUrl = (url) => { const text = url.replace('https://', ''); return text.length > 70 ? `${text.slice(0, 67)}…` : text; };
export async function lawArticlePage({ id }) {
  const a = getArticle(id, today());
  if (!a) return { title: t('dc.law.title'), nav: 'home', body: html`${topBar({ title: t('dc.law.title'), back: `#${PATH}` })}${notFound(t('law.none'), t('law.noneText'), [`#${PATH}`, t('dc.law.title')])}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const part = (title, content) => html`<section><h3>${title}</h3>${content}</section>`;
  const next = a.next ? getArticle(a.next, today()) : null; // bài của năm kế tiếp, nếu đã viết
  return {
    title: a.title, nav: 'home',
    body: html`${topBar({ title: t(`news.tag.${a.topic}`), back: buildHash(PATH, { nuoc: COUNTRIES[a.country] }), actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<article class="dp law-page">
      <p class="law-top">${place(a.country)}${status(a)}</p><h2 class="law-title">${a.title}</h2>
      ${a.status === 'past' && html`<p class="notice">${icon('info')}<span>${t('law.pastNote', { date: formatDate(a.until) })}</span></p>`}
      ${next && html`<a class="nw-sum" href="#${PATH}/${next.id}">${icon('file-text')}${t('law.pastNext', { title: next.title })}</a>`}
      <div class="card law-body">${part(t('law.change'), html`<p>${a.change}</p>`)}${part(t('law.who'), html`<p>${a.who}</p>`)}${part(t('law.todo'), html`<ul>${a.todo.map((x) => html`<li>${x}</li>`)}</ul>`)}</div>
      <dl class="facts card law-facts">${fact(t('law.place'), t(`law.in.${a.country}`))}${fact(t('law.agency'), agencyName(a.agency))}${fact(t('law.number'), a.law)}${fact(t('law.issued'), a.issued ? formatDate(a.issued) : t('law.noIssued'))}${fact(t('law.updated'), a.updated && formatDate(a.updated))}
        ${a.from.map(([day, note]) => fact(t('law.from', { date: formatDate(day) }), note))}${fact(t('law.checked'), formatDate(a.checked))}</dl>
      <div class="law-src"><h3>${t('law.original')}</h3>${a.sources.map((url) => html`<a href="${url}" target="_blank" rel="noopener">${shortUrl(url)} <small>(${t(sourceLang(url))})</small>${icon('external-link')}</a>`)}</div>
      <p class="notice">${icon('info')}<span>${t('law.translated')} ${t('law.disclaimer')}</span></p></article>`,
  };
}
